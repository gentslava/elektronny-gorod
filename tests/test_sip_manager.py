"""Unit-тесты SipManager.accept() на malformed SDP из сети (P1-1).

INVITE body — untrusted network input. accept() обязан **degrade** (release held +
return False) на битом SDP, а не бросать ValueError/IndexError: иначе исключение
всплывает в DoorbellCallController.async_answer → AudioBridge (ffmpeg + HTTP-сервер)
течёт, а потреблённый _held не даёт повторить ответ.

Сетевой happy-path accept() (RTP latching) проверяется probe/живым звонком —
здесь только degrade-ветка, которая срабатывает ДО любого socket-I/O.
"""
from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from custom_components.elektronny_gorod.sip.manager import RTP_LOCAL_PORT, SipManager


def _held_with_body(body: str) -> MagicMock:
    """Фейковый HeldCall: только invite_msg.body нужен для degrade-ветки accept()."""
    held = MagicMock()
    held.invite_msg.body = body
    return held


def _manager_holding(body: str) -> tuple[SipManager, MagicMock]:
    mgr = SipManager(fcm_token="TOK", push_app_id="erth")
    held = _held_with_body(body)
    mgr._held = held
    return mgr, held


async def test_accept_degrades_on_non_numeric_media_port() -> None:
    # m=audio с нечисловым портом → release + False, без socket-I/O и без ValueError.
    mgr, held = _manager_holding(
        "v=0\r\nc=IN IP4 10.0.0.1\r\nm=audio NOTANUMBER RTP/AVP 0\r\n"
    )
    assert await mgr.accept() is False
    held.release.assert_called_once()
    assert mgr._held is None


async def test_accept_degrades_on_truncated_media_line() -> None:
    # m=audio без порта → release + False, без IndexError.
    mgr, held = _manager_holding("v=0\r\nc=IN IP4 10.0.0.1\r\nm=audio\r\n")
    assert await mgr.accept() is False
    held.release.assert_called_once()
    assert mgr._held is None


async def test_accept_degrades_on_empty_payload_types() -> None:
    # m=audio 7078 RTP/AVP с пустым списком payload → int(fmts[0]) бы кинул IndexError.
    mgr, held = _manager_holding("v=0\r\nc=IN IP4 10.0.0.1\r\nm=audio 7078 RTP/AVP\r\n")
    assert await mgr.accept() is False
    held.release.assert_called_once()
    assert mgr._held is None


async def test_accept_without_held_returns_false() -> None:
    # Без держимого вызова accept() — игнор (регресс-страховка существующего поведения).
    mgr = SipManager(fcm_token="TOK", push_app_id="erth")
    assert await mgr.accept() is False


async def test_register_and_hold_uses_official_app_registration_profile() -> None:
    """FCM ring registration mirrors the stock Android SIP Contact and headers."""
    registered = asyncio.get_running_loop().create_future()
    registered.set_result(True)
    invite = asyncio.get_running_loop().create_future()
    invite.set_result((MagicMock(), ("192.0.2.1", 5060)))
    protocol = MagicMock(registered=registered, invite=invite)
    transport = MagicMock()

    async def _open_endpoint(factory, **_kwargs):
        assert factory() is protocol
        return transport, protocol

    loop = asyncio.get_running_loop()
    with patch(
        "custom_components.elektronny_gorod.sip.manager.socket.gethostbyname",
        return_value="192.0.2.1",
    ), patch(
        "custom_components.elektronny_gorod.sip.manager._outbound_ip",
        return_value="192.0.2.2",
    ), patch(
        "custom_components.elektronny_gorod.sip.manager.SipProtocol",
        return_value=protocol,
    ) as protocol_cls, patch.object(
        loop, "create_datagram_endpoint", AsyncMock(side_effect=_open_endpoint)
    ):
        manager = SipManager(fcm_token="FCM", push_app_id="erth")
        held = await manager.register_and_hold(
            AsyncMock(
                return_value={"login": "user", "password": "secret", "realm": "sip.test"}
            ),
            fcm_call_id="FCM-CALL",
        )

    assert held is True
    assert protocol_cls.call_args.kwargs["fcm_call_id"] == "FCM-CALL"
    assert protocol_cls.call_args.kwargs["accept_sdp"] is True
    assert protocol_cls.call_args.kwargs["include_contact_transport"] is False
    assert protocol_cls.call_args.kwargs["push_app_id"] == "erth"


@pytest.mark.parametrize(
    "body",
    [
        "v=0\r\nc=IN IP4 10.0.0.1\r\nm=audio NOTANUMBER RTP/AVP 0\r\n",
        "v=0\r\nc=IN IP4 10.0.0.1\r\nm=audio\r\n",
        "v=0\r\nc=IN IP4 10.0.0.1\r\nm=audio 7078 RTP/AVP\r\n",
        "",  # пустой body
    ],
)
async def test_accept_never_raises_on_malformed_sdp(body: str) -> None:
    # Никакой malformed body не должен бросать исключение наружу (утечка моста).
    mgr, _ = _manager_holding(body)
    result = await mgr.accept()
    assert result is False


# --- async_end: завершить вызов на панели (200 OK → ACK → BYE) -----------------

_OFFER_PCMU = "v=0\r\nc=IN IP4 10.0.0.1\r\nm=audio 4000 RTP/AVP 0\r\n"


def _end_manager(acked: asyncio.Future | None) -> tuple[SipManager, MagicMock, MagicMock]:
    """Менеджер с держимым вызовом; `parent` пишет порядок answer → send_bye → release."""
    mgr, held = _manager_holding(_OFFER_PCMU)
    held.sip.acked = acked
    parent = MagicMock()
    parent.attach_mock(held.sip.answer, "answer")
    parent.attach_mock(held.sip.send_bye, "send_bye")
    parent.attach_mock(held.release, "release")
    return mgr, held, parent


async def test_end_answers_then_hangs_up_held_call() -> None:
    acked = asyncio.get_running_loop().create_future()
    acked.set_result(None)
    mgr, held, parent = _end_manager(acked)

    await mgr.async_end()

    names = [c[0] for c in parent.mock_calls]
    assert names == ["answer", "send_bye", "release"]
    answer_args = held.sip.answer.call_args.args
    assert answer_args[:2] == (held.invite_msg, held.addr)
    assert answer_args[2] == held.local_ip
    assert answer_args[3] == RTP_LOCAL_PORT
    assert answer_args[4] == 0
    assert answer_args[5] == "PCMU/8000"
    assert mgr.holding is False


async def test_end_sends_bye_even_without_ack() -> None:
    pending = asyncio.get_running_loop().create_future()
    mgr, held, parent = _end_manager(pending)

    with patch("custom_components.elektronny_gorod.sip.manager.ACK_TIMEOUT", 0.01):
        await mgr.async_end()

    assert [c[0] for c in parent.mock_calls] == ["answer", "send_bye", "release"]
    assert mgr.holding is False


async def test_end_skips_ack_wait_when_transport_closed() -> None:
    # answer() вернулся рано (транспорт закрыт) → acked остался None → не ждём.
    mgr, held, parent = _end_manager(None)

    await mgr.async_end()

    assert [c[0] for c in parent.mock_calls] == ["answer", "send_bye", "release"]


async def test_end_releases_silently_on_malformed_offer() -> None:
    mgr, held = _manager_holding("v=0\r\nc=IN IP4 10.0.0.1\r\n")

    await mgr.async_end()

    held.sip.answer.assert_not_called()
    held.sip.send_bye.assert_not_called()
    held.release.assert_called_once()
    assert mgr.holding is False


async def test_end_hangs_up_active_call() -> None:
    mgr = SipManager(fcm_token="TOK", push_app_id="erth")
    active = MagicMock()
    active.teardown = AsyncMock()
    mgr._active = active

    await mgr.async_end()

    active.teardown.assert_awaited_once_with(send_bye=True)
    assert mgr.in_call is False


async def test_end_without_call_is_noop() -> None:
    mgr = SipManager(fcm_token="TOK", push_app_id="erth")
    await mgr.async_end()
    assert mgr.in_call is False
    assert mgr.holding is False


async def test_end_waits_for_ack_before_bye() -> None:
    # BYE не должен уходить, пока ACK не пришёл (и не истёк ACK_TIMEOUT).
    loop = asyncio.get_running_loop()
    acked = loop.create_future()
    mgr, held, parent = _end_manager(acked)

    task = loop.create_task(mgr.async_end())
    await asyncio.sleep(0.05)
    assert not task.done()
    held.sip.answer.assert_called_once()
    held.sip.send_bye.assert_not_called()
    held.release.assert_not_called()

    acked.set_result(None)
    await task

    assert [c[0] for c in parent.mock_calls] == ["answer", "send_bye", "release"]


async def test_end_releases_held_call_when_cancelled_during_ack_wait() -> None:
    loop = asyncio.get_running_loop()
    mgr, held, _parent = _end_manager(loop.create_future())

    task = loop.create_task(mgr.async_end())
    await asyncio.sleep(0.05)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task

    held.sip.send_bye.assert_called_once()
    held.release.assert_called_once()
    assert mgr.holding is False


_MGR = "custom_components.elektronny_gorod.sip.manager"


async def test_end_resends_answer_while_waiting_for_ack() -> None:
    """Потерянный `200 OK` повторяется, пока нет ACK: иначе панель звонит до таймаута.

    Повтор ждём по событию, а не `sleep(0.05)` по часам: под нагрузкой
    синхронная часть `async_end` успевала занять больше 0,04 с, таймер теста
    срабатывал раньше таймера T1, и тест падал, оставляя задачу висеть до
    `ACK_TIMEOUT`. Повтор обязан прийти раньше, чем `async_end` сдастся и
    уйдёт в BYE, — это и проверяется.
    """
    loop = asyncio.get_running_loop()
    acked = loop.create_future()
    mgr, held, parent = _end_manager(acked)
    parent.attach_mock(held.sip.resend_answer, "resend_answer")
    resent_event = asyncio.Event()
    held.sip.resend_answer.side_effect = resent_event.set

    with patch(f"{_MGR}.ANSWER_RETRANSMIT_T1", 0.01), patch(f"{_MGR}.ACK_TIMEOUT", 5.0):
        task = loop.create_task(mgr.async_end())
        waiter = loop.create_task(resent_event.wait())
        try:
            done, _pending = await asyncio.wait(
                {task, waiter}, return_when=asyncio.FIRST_COMPLETED
            )
            assert waiter in done and not task.done(), "200 OK не повторён до BYE"
            held.sip.send_bye.assert_not_called()
            resent = held.sip.resend_answer.call_count

            acked.set_result(None)
            await task
        finally:
            waiter.cancel()
            task.cancel()

    assert held.sip.resend_answer.call_count == resent, "повтор после ACK"
    names = [c[0] for c in parent.mock_calls]
    assert names[0] == "answer"
    assert set(names[1:-2]) == {"resend_answer"}
    assert names[-2:] == ["send_bye", "release"]


async def test_end_doubles_resend_interval_while_waiting_for_ack() -> None:
    """Повтор `200 OK` реже с каждым разом: T1, 2·T1, 4·T1… (RFC 3261 §13.3.1.4).

    Без удвоения панель засыпали бы одинаковыми ответами всё ожидание ACK.
    Интервалы снимаем с таймаутов ожидания, а не с часов, — тест не зависит от
    нагрузки машины. После четвёртого ожидания приходит ACK.
    """
    loop = asyncio.get_running_loop()
    acked = loop.create_future()
    mgr, _held, _parent = _end_manager(acked)
    real_wait = asyncio.wait
    timeouts: list[float] = []

    async def recording_wait(fs, *, timeout):
        timeouts.append(timeout)
        if len(timeouts) == 4:
            acked.set_result(None)
        return await real_wait(fs, timeout=timeout)

    with (
        patch(f"{_MGR}.ANSWER_RETRANSMIT_T1", 0.01),
        patch(f"{_MGR}.ACK_TIMEOUT", 5.0),
        patch(f"{_MGR}.asyncio.wait", recording_wait),
    ):
        await mgr.async_end()

    assert timeouts == [0.01, 0.02, 0.04, 0.08]


async def test_end_does_not_resend_answer_once_acked() -> None:
    acked = asyncio.get_running_loop().create_future()
    acked.set_result(None)
    mgr, held, _parent = _end_manager(acked)

    with patch(f"{_MGR}.ANSWER_RETRANSMIT_T1", 0.001):
        await mgr.async_end()

    held.sip.resend_answer.assert_not_called()
    held.sip.send_bye.assert_called_once()


async def test_end_releases_held_call_when_answer_raises() -> None:
    mgr, held, _parent = _end_manager(None)
    held.sip.answer.side_effect = OSError("boom")

    with pytest.raises(OSError):
        await mgr.async_end()

    held.release.assert_called_once()
    assert mgr.holding is False


@pytest.mark.parametrize("stage", ["registered", "invite"])
async def test_register_and_hold_cancelled_closes_sip_and_reraises(stage: str) -> None:
    """A-122: отмена register_and_hold закрывает SipProtocol/transport и не течёт порт."""
    loop = asyncio.get_running_loop()
    registered = loop.create_future()
    invite = loop.create_future()
    if stage == "invite":
        registered.set_result(True)
    protocol = MagicMock(registered=registered, invite=invite)
    transport = MagicMock()
    opened = asyncio.Event()

    async def _open_endpoint(factory, **_kwargs):
        factory()
        opened.set()
        return transport, protocol

    mgr = SipManager(fcm_token="FCM", push_app_id="erth")
    with (
        patch(f"{_MGR}.socket.gethostbyname", return_value="192.0.2.1"),
        patch(f"{_MGR}._outbound_ip", return_value="192.0.2.2"),
        patch(f"{_MGR}.SipProtocol", return_value=protocol),
        patch.object(loop, "create_datagram_endpoint", AsyncMock(side_effect=_open_endpoint)),
    ):
        task = asyncio.create_task(
            mgr.register_and_hold(
                AsyncMock(return_value={"login": "u", "password": "p", "realm": "sip.test"}),
                fcm_call_id="c1",
            )
        )
        await asyncio.wait_for(opened.wait(), 1.0)
        await asyncio.sleep(0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    protocol.close.assert_called_once()
    transport.close.assert_called_once()
    assert mgr.holding is False
    assert mgr._held is None


@pytest.mark.parametrize("error", [asyncio.CancelledError, OSError])
async def test_accept_partial_open_error_or_cancel_releases_held(
    error: type[BaseException],
) -> None:
    """A-122: отмена или OSError при открытии RTP отпускает _held и пробрасывает ошибку."""
    sdp = "v=0\r\nc=IN IP4 192.0.2.1\r\nm=audio 7078 RTP/AVP 0\r\n"
    mgr, held = _manager_holding(sdp)
    loop = asyncio.get_running_loop()

    with patch.object(loop, "create_datagram_endpoint", AsyncMock(side_effect=error)):
        with pytest.raises(error):
            await mgr.accept()

    assert mgr._held is None
    assert mgr._active is None
    held.release.assert_called_once()

    # Следующий hold/accept на том же менеджере не заблокирован.
    held2 = _held_with_body(sdp)
    mgr._held = held2
    rtp_transport = MagicMock()
    rtp_session = MagicMock()
    rtp_session.run_uplink = AsyncMock(return_value=None)
    with patch.object(
        loop, "create_datagram_endpoint", AsyncMock(return_value=(rtp_transport, rtp_session))
    ):
        assert await mgr.accept() is True
    await mgr.async_hangup()


async def test_accept_answer_failure_closes_opened_rtp_transport_and_releases_held() -> None:
    """A-122: сбой sip.answer() после создания RTP-сокета закрывает RTP и held."""
    mgr, held = _manager_holding("v=0\r\nc=IN IP4 192.0.2.1\r\nm=audio 7078 RTP/AVP 0\r\n")
    held.sip.answer.side_effect = OSError("tx fail")
    rtp_transport = MagicMock()
    rtp_session = MagicMock()
    loop = asyncio.get_running_loop()

    with patch.object(
        loop, "create_datagram_endpoint", AsyncMock(return_value=(rtp_transport, rtp_session))
    ):
        with pytest.raises(OSError):
            await mgr.accept()

    rtp_transport.close.assert_called_once()
    held.release.assert_called_once()
    assert mgr._active is None
    assert mgr._held is None


async def test_async_answer_fallback_cancel_releases_held() -> None:
    """A-122: отмена fallback async_answer после register_and_hold не теряет _held."""
    sdp = "v=0\r\nc=IN IP4 192.0.2.1\r\nm=audio 7078 RTP/AVP 0\r\n"
    mgr = SipManager(fcm_token="FCM", push_app_id="erth")
    held = _held_with_body(sdp)

    async def _hold(*_a, **_k):
        mgr._held = held
        return True

    with (
        patch.object(mgr, "register_and_hold", AsyncMock(side_effect=_hold)),
        patch.object(
            asyncio.get_running_loop(),
            "create_datagram_endpoint",
            AsyncMock(side_effect=asyncio.CancelledError),
        ),
    ):
        with pytest.raises(asyncio.CancelledError):
            await mgr.async_answer(AsyncMock(return_value={}))

    assert mgr._held is None
    held.release.assert_called_once()


class _WireTransport:
    """UDP-транспорт, который только записывает отправленные датаграммы."""

    def __init__(self) -> None:
        self.sent: list[bytes] = []

    def get_extra_info(self, name: str):
        return ("192.0.2.2", 5066) if name == "sockname" else None

    def sendto(self, data: bytes, addr: tuple | None = None) -> None:
        self.sent.append(data)

    def close(self) -> None:
        pass


@pytest.mark.parametrize(
    ("brand_code", "app_id"),
    [("ntk", "com.novotelecom.domophone"), ("erth", "erth")],
)
async def test_register_on_the_wire_carries_the_app_of_the_manager(
    brand_code: str, app_id: str
) -> None:
    """`push_app_id` менеджера доходит до байтов REGISTER (A-156).

    Протокол настоящий: проверяется не аргумент конструктора, а то, что
    ушло в сокет. Регистратор не отвечает — hold отменяется по таймауту,
    но REGISTER к этому моменту уже отправлен.
    """
    wire = _WireTransport()

    async def _open_endpoint(factory, **_kwargs):
        protocol = factory()
        protocol.connection_made(wire)
        return wire, protocol

    loop = asyncio.get_running_loop()
    with patch(
        "custom_components.elektronny_gorod.sip.manager.socket.gethostbyname",
        return_value="192.0.2.1",
    ), patch(
        "custom_components.elektronny_gorod.sip.manager._outbound_ip",
        return_value="192.0.2.2",
    ), patch(
        "custom_components.elektronny_gorod.sip.manager.REGISTER_TIMEOUT", 0.01
    ), patch.object(
        loop, "create_datagram_endpoint", AsyncMock(side_effect=_open_endpoint)
    ):
        manager = SipManager(fcm_token="FCM", push_app_id=app_id)
        held = await manager.register_and_hold(
            AsyncMock(
                return_value={"login": "user", "password": "secret", "realm": "sip.test"}
            ),
            fcm_call_id="FCM-CALL",
        )

    assert held is False
    register = wire.sent[0].decode()
    assert register.startswith("REGISTER ")
    contact = next(line for line in register.split("\r\n") if line.startswith("Contact:"))
    assert f";app-id={app_id};pn-type=google;" in contact
