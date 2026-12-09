"""Учебный вызов в DoorbellCallController: старт, допуск, завершения, режим «тихо».

Учебный собеседник (`TestCallPeer`) настоящий, SIP-сеть (`SipManager`), мост и
go2rtc замоканы. Каждая развилка «учебный или настоящий» проверяется на оба
исхода: настоящий путь — регрессией рядом с учебным.
"""
from __future__ import annotations

import asyncio
import logging
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from homeassistant.exceptions import HomeAssistantError, ServiceValidationError

from custom_components.elektronny_gorod.call_stream_barrier import (
    CallStreamCleanup,
    get_call_stream_cleanup,
)
from custom_components.elektronny_gorod.const import (
    CALL_STATE_ACTIVE,
    CALL_STATE_ENDED,
    CALL_STATE_ERROR,
    CALL_STATE_IDLE,
    CALL_STATE_RINGING,
    EVENT_CALL_STATE,
)
from custom_components.elektronny_gorod.sip.call_controller import (
    _IDLE_RESET_SEC,
    _MAX_CALL_SEC,
    EVENT_SIP_CALL,
    TEST_CALL_ID_PREFIX,
    TEST_END_REASON_ERROR,
    TEST_END_REASON_GUEST_HANGUP,
    TEST_END_REASON_HANGUP,
    TEST_END_REASON_TIMEOUT,
    DoorbellCallController,
    Go2RtcConfig,
)
from custom_components.elektronny_gorod.sip.test_call_peer import TestCallPeer

_CC = "custom_components.elektronny_gorod.sip.call_controller"
_MGR_PATH = f"{_CC}.SipManager"


# ─── хелперы (как в test_sip_call_controller.py) ────────────────────────────


def _call_states(hass_mock) -> list[str]:
    return [p["state"] for p in _call_state_payloads(hass_mock)]


def _call_state_payloads(hass_mock) -> list[dict]:
    return [
        call.args[1]
        for call in hass_mock.bus.async_fire.call_args_list
        if call.args and call.args[0] == EVENT_CALL_STATE
    ]


def _sip_call_events(hass_mock) -> list[dict]:
    return [
        call.args[1]
        for call in hass_mock.bus.async_fire.call_args_list
        if call.args and call.args[0] == EVENT_SIP_CALL
    ]


def _ring(call_id="c1", place="P", ac="A") -> dict:
    return {
        "event_type": "ring",
        "place_id": place,
        "access_control_id": ac,
        "attributes": {"call_id": call_id},
    }


def _ended(call_id="c1", place="P", ac="A") -> dict:
    return {
        "event_type": "ended",
        "place_id": place,
        "access_control_id": ac,
        "attributes": {"call_id": call_id},
    }


def _collecting_controller(
    fcm_token: str | None = "FCMTOK",
    go2rtc: Go2RtcConfig | None = None,
) -> tuple[DoorbellCallController, list]:
    """Контроллер, у которого `async_create_task` ставит настоящие задачи и копит их.

    Таймеры (`hass.loop.call_later`) — мок: колбэк таймера тест зовёт сам."""
    tasks: list[asyncio.Task] = []
    hass = MagicMock()
    hass.data = {}

    def _create_task(coro, *_a, **_k) -> asyncio.Task:
        task = asyncio.get_running_loop().create_task(coro)
        tasks.append(task)
        return task

    hass.async_create_task = _create_task
    api = MagicMock()
    api.mint_sip_device = AsyncMock(
        return_value={"login": "l", "password": "p", "realm": "r"}
    )
    return DoorbellCallController(hass, api, lambda: fcm_token, go2rtc=go2rtc), tasks


def _sync_controller() -> DoorbellCallController:
    """Контроллер без цикла событий: `async_create_task` закрывает корутину."""
    hass = MagicMock()
    hass.data = {}
    hass.async_create_task = lambda coro, *a, **k: coro.close()
    return DoorbellCallController(hass, MagicMock(), lambda: "FCMTOK")


def _sip_manager_mock() -> MagicMock:
    """Мок SipManager: hold и accept успешны и ведут флаги, как настоящий."""
    mgr = MagicMock()
    mgr.holding = False
    mgr.in_call = False

    async def _hold(*_a, **_k) -> bool:
        mgr.holding = True
        return True

    async def _accept(*_a, **_k) -> bool:
        mgr.holding = False
        mgr.in_call = True
        return True

    mgr.register_and_hold = AsyncMock(side_effect=_hold)
    mgr.accept = AsyncMock(side_effect=_accept)
    mgr.async_end = AsyncMock()
    mgr.async_hangup = AsyncMock()
    return mgr


def _timer_callback(c: DoorbellCallController, delay: float):
    """Колбэк последнего таймера `call_later` с данной задержкой."""
    callbacks = [
        cl.args[1] for cl in c._hass.loop.call_later.call_args_list if cl.args[0] == delay
    ]
    assert callbacks, f"таймер на {delay} с не взведён"
    return callbacks[-1]


async def _settle() -> None:
    for _ in range(5):
        await asyncio.sleep(0)


@contextmanager
def _go2rtc_patches(delete_gate: asyncio.Event | None = None) -> Iterator[MagicMock]:
    """Мост и go2rtc замоканы; DELETE стрима ждёт `delete_gate`, если он задан."""

    async def _delete(*_a, **_k) -> None:
        if delete_gate is not None:
            await delete_gate.wait()

    remove = AsyncMock(side_effect=_delete)
    with patch(f"{_CC}.AudioBridge") as bridge_cls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.async_get_clientsession"), patch(
        f"{_CC}.remove_audio_stream", new=remove
    ):
        bridge = bridge_cls.return_value
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()
        yield remove


_GO2RTC = Go2RtcConfig("http://g:1984", {}, "127.0.0.1")


async def _real_conversation(c: DoorbellCallController, mgr: MagicMock) -> None:
    """Настоящий вызов публичным путём: ring → hold → answer."""
    c.handle_signal(_ring())
    await _settle()
    assert c._manager is mgr, "предпосылка: держимое плечо поднято"
    await c.async_answer()
    assert c.in_conversation


def _finish_peer(c: DoorbellCallController) -> None:
    """Остановить ритм собеседника, если тест оставил разговор открытым."""
    if isinstance(c._manager, TestCallPeer):
        c._manager.detach()


# ─── старт и допуск ─────────────────────────────────────────────────────────


def test_start_publishes_ringing_with_test_flag():
    c = _sync_controller()

    call_id = c.start_test_call("P", "A")

    assert call_id.startswith(TEST_CALL_ID_PREFIX)
    assert _call_state_payloads(c._hass)[-1] == {
        "place_id": "P",
        "access_control_id": "A",
        "state": CALL_STATE_RINGING,
        "call_id": call_id,
        "started_at": None,
        "test": True,
    }
    assert isinstance(c._manager, TestCallPeer)
    assert c._manager.holding
    assert _sip_call_events(c._hass) == []


def test_idle_for_test_call_true_on_fresh_controller():
    c = _sync_controller()

    assert c.idle_for_test_call is True


@pytest.mark.parametrize(
    "busy",
    [
        "real_ringing",
        "real_conversation",
        "held_leg_past_deadline",
        "hangup_in_flight",
        "answer_lock_busy",
        "teardown_pending",
        "bridge_published",
    ],
)
async def test_idle_for_test_call_false_when_busy(busy):
    go2rtc = _GO2RTC if busy in ("teardown_pending", "bridge_published") else None
    c, tasks = _collecting_controller(go2rtc=go2rtc)
    gate = asyncio.Event()
    mgr = _sip_manager_mock()
    with patch(_MGR_PATH, return_value=mgr) as mgr_cls, _go2rtc_patches(gate):
        if busy == "real_ringing":
            c.handle_signal(_ring())
            await _settle()
            assert c._manager is mgr
        elif busy == "real_conversation":
            await _real_conversation(c, mgr)
        elif busy == "held_leg_past_deadline":
            c.handle_signal(_ring())
            await _settle()
            assert c._manager is mgr
            past = c._active.deadline + timedelta(seconds=1)
            with patch(f"{_CC}.dt_util.utcnow", return_value=past):
                assert c.current_call() is None
                assert c.in_conversation is False
                assert c.idle_for_test_call is False
        elif busy == "hangup_in_flight":
            c.handle_signal(_ring())
            await _settle()
            mgr.async_end = AsyncMock(side_effect=gate.wait)
            hangup = asyncio.create_task(c.async_hangup())
            await _settle()
            assert mgr.async_end.called, "предпосылка: отбой ждёт ACK"
        elif busy == "answer_lock_busy":
            # FCM `ended` во время REGISTER/INVITE: вызова и плеча нет, лок у hold.
            async def _hold_on_gate(*_a, **_k) -> bool:
                await gate.wait()
                return True

            mgr.register_and_hold = AsyncMock(side_effect=_hold_on_gate)
            c.handle_signal(_ring())
            await _settle()
            c.handle_signal(_ended())
            assert c._active is None and c._manager is None
            assert c._answer_lock.locked()
        elif busy == "teardown_pending":
            await _real_conversation(c, mgr)
            mgr_cls.call_args.kwargs["on_ended"]()  # remote BYE, DELETE на gate
            assert c._active is None and c._manager is None and c._bridge is None
            assert c._pending_teardowns == 1
        elif busy == "bridge_published":
            await _real_conversation(c, mgr)
            assert c._bridge is not None

        assert c.idle_for_test_call is False

        gate.set()
        if busy == "hangup_in_flight":
            await hangup
        await _settle()
        await asyncio.gather(*tasks)


def test_start_during_ended_hold_of_other_panel_resets_it_to_idle():
    c = _sync_controller()
    c.handle_signal(_ring(call_id="c1", place="P", ac="A"))
    c.handle_signal(_ended(call_id="c1", place="P", ac="A"))
    assert _call_states(c._hass)[-1] == CALL_STATE_ENDED
    assert c.idle_for_test_call is True
    c._hass.bus.async_fire.reset_mock()

    call_id = c.start_test_call("P", "B")

    payloads = _call_state_payloads(c._hass)
    assert [(p["access_control_id"], p["state"]) for p in payloads] == [
        ("A", CALL_STATE_IDLE),
        ("B", CALL_STATE_RINGING),
    ]
    assert "test" not in payloads[0]
    assert payloads[1]["test"] is True
    assert payloads[1]["call_id"] == call_id


def test_live_test_call_returns_peer_only_for_its_id():
    c = _sync_controller()
    assert c.live_test_call("test-x") is None

    call_id = c.start_test_call("P", "A")

    assert c.live_test_call(call_id) == (c._manager, CALL_STATE_RINGING)
    assert c.live_test_call(call_id + "x") is None
    c._manager.guest_hangup()
    assert c.live_test_call(call_id) is None


# ─── ответ ──────────────────────────────────────────────────────────────────


async def test_test_answer_without_fcm_token():
    c, tasks = _collecting_controller(fcm_token=None)
    call_id = c.start_test_call("P", "A")
    peer = c._manager

    with patch(_MGR_PATH) as mgr_cls:
        await c.async_answer()

    try:
        mgr_cls.assert_not_called()
        assert peer.in_call
        payload = _call_state_payloads(c._hass)[-1]
        assert payload["state"] == CALL_STATE_ACTIVE
        assert payload["test"] is True
        assert payload["call_id"] == call_id
        assert c.live_test_call(call_id) == (peer, CALL_STATE_ACTIVE)
        assert _sip_call_events(c._hass) == []
    finally:
        _finish_peer(c)
    await asyncio.gather(*tasks)


async def test_real_answer_without_fcm_token_still_refused():
    c, tasks = _collecting_controller(fcm_token=None)
    c.handle_signal(_ring())
    await asyncio.gather(*tasks)  # hold без токена — degrade, плеча нет

    with patch(_MGR_PATH) as mgr_cls, pytest.raises(HomeAssistantError) as err:
        await c.async_answer()

    assert err.value.translation_key == "answer_failed"
    mgr_cls.assert_not_called()


async def test_failed_test_answer_ends_call_and_retry_never_reaches_sip():
    """Сбой подготовки звука кончает учебный вызов: повтор не уходит в SIP."""
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    call_id = c.start_test_call("P", "A")
    peer = c._manager

    with patch(_MGR_PATH) as mgr_cls, patch(
        f"{_CC}.detect_lan_ip", side_effect=OSError("no udp socket")
    ):
        with pytest.raises(HomeAssistantError) as err:
            await c.async_answer()
        assert err.value.translation_key == "answer_failed"

        with pytest.raises(ServiceValidationError) as err:
            await c.async_answer()
        assert err.value.translation_key == "no_active_call"

    mgr_cls.assert_not_called()
    c._api.mint_sip_device.assert_not_called()
    payload = _call_state_payloads(c._hass)[-1]
    assert payload["state"] == CALL_STATE_ERROR
    assert payload["test"] is True
    assert payload["reason"] == TEST_END_REASON_ERROR
    assert payload["call_id"] == call_id
    assert peer.finished
    assert _sip_call_events(c._hass) == []
    assert c.idle_for_test_call is True

    next_id = c.start_test_call("P", "A")
    assert next_id != call_id
    assert _call_state_payloads(c._hass)[-1]["state"] == CALL_STATE_RINGING
    _finish_peer(c)
    await asyncio.gather(*tasks)


async def test_failed_real_answer_keeps_call_for_register_on_answer_retry():
    """Настоящий вызов после сбоя ответа жив: повтор идёт через register-on-answer."""
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    held = _sip_manager_mock()
    fallback = _sip_manager_mock()
    fallback.async_answer = AsyncMock(return_value=True)
    with patch(_MGR_PATH, side_effect=[held, fallback]) as mgr_cls:
        c.handle_signal(_ring())
        await _settle()
        assert c._manager is held, "предпосылка: держимое плечо поднято"
        with patch(f"{_CC}.detect_lan_ip", side_effect=OSError("no udp socket")):
            with pytest.raises(HomeAssistantError) as err:
                await c.async_answer()
        assert err.value.translation_key == "answer_failed"
        assert c.current_call() is not None

        with _go2rtc_patches():
            await c.async_answer()

    assert mgr_cls.call_count == 2
    fallback.async_answer.assert_awaited_once()
    assert _call_states(c._hass)[-1] == CALL_STATE_ACTIVE
    await asyncio.gather(*tasks)


async def test_test_answer_cancelled_during_bridge_start():
    """Отмена ответа на подъёме моста: учебный кончается `error` с причиной, тихо."""
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    c.start_test_call("P", "A")
    peer = c._manager
    assert c._ring_timeout is not None and c._hold_timeout is not None
    started = asyncio.Event()

    async def _hang() -> None:
        started.set()
        await asyncio.Event().wait()

    with _go2rtc_patches(), patch(f"{_CC}.AudioBridge") as bridge_cls:
        bridge_cls.return_value.start = AsyncMock(side_effect=_hang)
        bridge_cls.return_value.stop = AsyncMock()
        answer = asyncio.create_task(c.async_answer())
        await asyncio.wait_for(started.wait(), 1)
        answer.cancel()
        with pytest.raises(asyncio.CancelledError):
            await answer

    payload = _call_state_payloads(c._hass)[-1]
    assert payload["state"] == CALL_STATE_ERROR
    assert payload["test"] is True
    assert payload["reason"] == TEST_END_REASON_ERROR
    assert peer.finished
    assert not c._answer_lock.locked()
    assert c._ring_timeout is None and c._hold_timeout is None
    assert c._active is None and c._manager is None
    assert _sip_call_events(c._hass) == []
    await asyncio.gather(*tasks)


# ─── завершения учебного вызова ─────────────────────────────────────────────


@pytest.mark.parametrize(
    ("path", "reason"),
    [
        ("resident_hangup", TEST_END_REASON_HANGUP),
        ("guest_hangup_ringing", TEST_END_REASON_GUEST_HANGUP),
        ("guest_hangup_in_call", TEST_END_REASON_GUEST_HANGUP),
        ("ring_timeout", TEST_END_REASON_TIMEOUT),
        ("call_timeout", TEST_END_REASON_HANGUP),
        ("door_opened", TEST_END_REASON_HANGUP),
        ("unload", TEST_END_REASON_HANGUP),
    ],
)
async def test_test_call_ends_silently(path, reason, caplog):
    caplog.set_level(logging.INFO)
    c, tasks = _collecting_controller()
    c.start_test_call("P", "A")
    peer = c._manager
    if path in ("resident_hangup", "guest_hangup_in_call", "call_timeout", "unload"):
        await c.async_answer()
        assert peer.in_call

    try:
        if path == "resident_hangup":
            assert await c.async_hangup() is True
        elif path in ("guest_hangup_ringing", "guest_hangup_in_call"):
            peer.guest_hangup()
        elif path == "ring_timeout":
            c._on_ring_expired()
        elif path == "call_timeout":
            _timer_callback(c, _MAX_CALL_SEC)()
        elif path == "door_opened":
            c.handle_door_opened("A")
        elif path == "unload":
            assert await c.async_hangup(end_ringing=False) is True
            c.shutdown()
        await _settle()
        await asyncio.gather(*tasks)
    finally:
        _finish_peer(c)

    payload = _call_state_payloads(c._hass)[-1]
    assert payload["state"] == CALL_STATE_ENDED
    assert payload["test"] is True
    assert payload["reason"] == reason
    assert payload["access_control_id"] == "A"
    ends = [r.getMessage() for r in caplog.records if "Учебный вызов: завершён" in r.getMessage()]
    assert len(ends) == 1 and reason in ends[0]
    assert _sip_call_events(c._hass) == []
    assert peer.finished
    assert c._active is None and c._manager is None
    assert c.idle_for_test_call is True


async def test_real_call_still_fires_sip_call_events():
    c, tasks = _collecting_controller()
    mgr = _sip_manager_mock()
    with patch(_MGR_PATH, return_value=mgr):
        await _real_conversation(c, mgr)
        assert _sip_call_events(c._hass) == [{"active": True}]

        await c.async_hangup()

    assert _sip_call_events(c._hass) == [{"active": True}, {"active": False}]
    await asyncio.gather(*tasks)


# ─── сетевая уборка: учебный в фоне, настоящий под локом ────────────────────


async def test_test_hangup_cleans_network_in_background():
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    gate = asyncio.Event()
    cleanup = get_call_stream_cleanup(c._hass)
    with _go2rtc_patches(gate) as remove:
        c.start_test_call("P", "A")
        await c.async_answer()
        assert c._bridge is not None

        # Возвращается, не дожидаясь DELETE (иначе — таймаут, а не зависание).
        await asyncio.wait_for(c.async_hangup(), 1)

        await _settle()
        assert remove.await_count == 1, "предпосылка: DELETE начат и удержан"
        assert c._pending_teardowns == 1
        assert cleanup.test_pending is True
        assert c.idle_for_test_call is False

        gate.set()
        await asyncio.gather(*tasks)

    assert c._pending_teardowns == 0
    assert cleanup.test_pending is False
    assert c.idle_for_test_call is True


async def test_real_hangup_cleans_network_inline():
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    gate = asyncio.Event()
    mgr = _sip_manager_mock()
    with patch(_MGR_PATH, return_value=mgr), _go2rtc_patches(gate) as remove:
        await _real_conversation(c, mgr)

        hangup = asyncio.create_task(c.async_hangup())
        await _settle()
        assert remove.await_count == 1, "предпосылка: DELETE начат и удержан"
        assert not hangup.done(), "настоящий отбой не ждёт DELETE"
        assert c._pending_teardowns == 0

        gate.set()
        assert await hangup is True
    await asyncio.gather(*tasks)


async def test_remote_bye_of_real_call_counts_pending_teardown():
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    gate = asyncio.Event()
    mgr = _sip_manager_mock()
    cleanup = get_call_stream_cleanup(c._hass)
    with patch(_MGR_PATH, return_value=mgr) as mgr_cls, _go2rtc_patches(gate):
        await _real_conversation(c, mgr)

        mgr_cls.call_args.kwargs["on_ended"]()  # remote BYE
        await _settle()
        assert c._pending_teardowns == 1
        assert cleanup.test_pending is False, "уборка настоящего — не учебная"
        assert _sip_call_events(c._hass)[-1] == {"active": False}

        gate.set()
        await asyncio.gather(*tasks)

    assert c._pending_teardowns == 0


# ─── лог и фаза idle ────────────────────────────────────────────────────────


def test_start_and_end_logged_at_info_without_audio(caplog):
    caplog.set_level(logging.DEBUG)
    c = _sync_controller()

    c.start_test_call("P", "A")
    c._manager.guest_hangup()

    infos = [
        r.getMessage()
        for r in caplog.records
        if r.levelno == logging.INFO and "Учебный вызов" in r.getMessage()
    ]
    assert len(infos) == 2
    assert all("ac=A" in message for message in infos)
    assert TEST_END_REASON_GUEST_HANGUP in infos[1]
    for record in caplog.records:
        args = record.args if isinstance(record.args, tuple) else (record.args,)
        assert not any(isinstance(a, (bytes, bytearray, memoryview)) for a in args)


async def test_idle_after_test_call_drops_test_flag():
    c, tasks = _collecting_controller()
    c.start_test_call("P", "A")
    await c.async_hangup()

    _timer_callback(c, _IDLE_RESET_SEC)()

    payloads = _call_state_payloads(c._hass)
    assert payloads[-2]["state"] == CALL_STATE_ENDED
    assert payloads[-2]["test"] is True
    assert payloads[-1]["state"] == CALL_STATE_IDLE
    assert "test" not in payloads[-1]
    assert "reason" not in payloads[-1]
    await asyncio.gather(*tasks)


async def test_real_payload_has_no_test_keys():
    c, tasks = _collecting_controller()
    mgr = _sip_manager_mock()
    with patch(_MGR_PATH, return_value=mgr):
        await _real_conversation(c, mgr)
        await c.async_hangup()
    _timer_callback(c, _IDLE_RESET_SEC)()

    payloads = _call_state_payloads(c._hass)
    assert [p["state"] for p in payloads][-1] == CALL_STATE_IDLE
    assert CALL_STATE_ACTIVE in [p["state"] for p in payloads]
    for payload in payloads:
        assert "test" not in payload
        assert "reason" not in payload
    await asyncio.gather(*tasks)


# ─── CallStreamCleanup ──────────────────────────────────────────────────────


def test_call_stream_cleanup_is_one_per_hass():
    hass = MagicMock()
    hass.data = {}

    assert get_call_stream_cleanup(hass) is get_call_stream_cleanup(hass)


async def test_call_stream_cleanup_waits_test_and_swallows_errors():
    cleanup = CallStreamCleanup()
    gate = asyncio.Event()

    async def _failing() -> None:
        await gate.wait()
        raise OSError("go2rtc")

    task = asyncio.get_running_loop().create_task(_failing())
    cleanup.track_test(task)
    assert cleanup.test_pending is True
    assert cleanup.busy is True

    waiter = asyncio.create_task(cleanup.wait_test())
    await _settle()
    assert not waiter.done()
    gate.set()
    await waiter  # ошибка уборки не пробрасывается

    assert isinstance(task.exception(), OSError)
    assert cleanup.test_pending is False
    assert cleanup.busy is False


async def test_call_stream_cleanup_busy_counts_camera_and_builds_not_waited():
    cleanup = CallStreamCleanup()
    assert cleanup.busy is False

    cleanup.camera_teardown_started()
    assert cleanup.busy is True
    assert cleanup.test_pending is False
    cleanup.camera_teardown_finished()
    assert cleanup.busy is False

    build: asyncio.Future = asyncio.get_running_loop().create_future()
    cleanup.track_build(build)
    assert cleanup.busy is True
    await asyncio.wait_for(cleanup.wait_test(), 1)  # сборку настоящего не ждёт
    build.set_result(None)
    assert cleanup.busy is False
