"""Тесты WS-подписки на голос гостя (downlink_ws.py, ADR-0018).

Команда `elektronny_gorod/intercom_downlink` подключает подписчика к приёмникам
downlink контроллера вызова. Контроллер настоящий: кадры идут тем же путём, что
от `SipManager` (`_dispatch_downlink` — его `on_downlink`). Соединение HA замокано:
сетевой слой WS доказывается живым вызовом.
"""
from __future__ import annotations

import asyncio
import base64
import errno
from unittest.mock import AsyncMock, MagicMock, patch

from custom_components.elektronny_gorod.const import DOMAIN
from custom_components.elektronny_gorod.downlink_ws import (
    _BATCH_FRAMES,
    _PARTIAL_DEADLINE_SEC,
    async_register_downlink_ws_command,
    ws_intercom_downlink,
)
from custom_components.elektronny_gorod.sip.call_controller import (
    DoorbellCallController,
    Go2RtcConfig,
)
from custom_components.elektronny_gorod.uplink_ws import _SIP_DATA

_CC = "custom_components.elektronny_gorod.sip.call_controller"
_MGR_PATH = f"{_CC}.SipManager"

_F1 = bytes(range(160))
_F2 = bytes(range(160, 256)) + bytes(range(64))
_F3 = b"\x7f" * 160


def _hass_mock() -> MagicMock:
    hass = MagicMock()
    hass.async_create_task = lambda coro, *a, **k: coro.close()
    return hass


def _ring() -> dict:
    return {
        "event_type": "ring",
        "place_id": "P",
        "access_control_id": "A",
        "attributes": {"call_id": "c1"},
    }


def _controller(go2rtc: Go2RtcConfig | None = None) -> DoorbellCallController:
    api = MagicMock()
    api.mint_sip_device = AsyncMock(return_value={"login": "l", "password": "p", "realm": "r"})
    return DoorbellCallController(_hass_mock(), api, lambda: "TOK", go2rtc=go2rtc)


async def _answered(c: DoorbellCallController, *, bridge_error: Exception | None = None):
    """Отвеченный вызов (fallback-путь register-on-answer), SipManager — мок."""
    c.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls, patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="192.0.2.10"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock(side_effect=bridge_error)
        bridge.stop = AsyncMock()
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.async_answer = AsyncMock(return_value=True)
        await c.async_answer()
    mgr.in_call = True
    return mgr, bridge


def _connection() -> MagicMock:
    conn = MagicMock()
    conn.subscriptions = {}
    return conn


def _hass_with(*controllers) -> MagicMock:
    hass = MagicMock()
    hass.data = {_SIP_DATA: {f"e{i}": c for i, c in enumerate(controllers)}}
    return hass


def _subscribe(hass, conn, msg_id: int = 5) -> None:
    ws_intercom_downlink(hass, conn, {"id": msg_id, "type": "elektronny_gorod/intercom_downlink"})


def _events(conn) -> list[dict]:
    return [call.args[0]["event"] for call in conn.send_message.call_args_list]


def _audio(conn) -> bytes:
    return b"".join(base64.b64decode(e["data"]) for e in _events(conn) if "data" in e)


def test_subscribe_without_active_call_sends_error():
    c = _controller()
    conn = _connection()

    _subscribe(_hass_with(c), conn)

    conn.send_error.assert_called_once()
    assert conn.send_error.call_args.args[:2] == (5, "no_active_call")
    conn.send_result.assert_not_called()
    assert conn.subscriptions == {}
    assert c._downlink_sinks == []


async def test_frames_fan_out_to_subscriber_in_batches():
    c = _controller()
    await _answered(c)
    conn = _connection()

    _subscribe(_hass_with(c), conn)
    conn.send_result.assert_called_once_with(5)

    assert _BATCH_FRAMES == 2
    c._dispatch_downlink(_F1)
    conn.send_message.assert_not_called()  # пакет ещё не набран
    c._dispatch_downlink(_F2)

    conn.send_message.assert_called_once()
    msg = conn.send_message.call_args.args[0]
    assert msg["id"] == 5
    assert msg["type"] == "event"
    assert msg["event"] == {
        "codec": "PCMU",
        "sample_rate": 8000,
        "frame_ms": 20,
        "data": base64.b64encode(_F1 + _F2).decode("ascii"),
    }
    # Первый приёмник (счётчик без go2rtc) тоже получил кадры.
    assert c.downlink_packets == 2


async def test_unsubscribe_stops_delivery():
    c = _controller()
    await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)

    conn.subscriptions[5]()  # HA зовёт его на unsubscribe и при разрыве соединения
    c._dispatch_downlink(_F1)
    c._dispatch_downlink(_F2)

    conn.send_message.assert_not_called()
    assert c.downlink_packets == 2  # остальные приёмники разговора не задеты
    conn.subscriptions[5]()  # повторное снятие безопасно


async def test_call_end_flushes_and_sends_ended_then_stops():
    c = _controller()
    await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)
    c._dispatch_downlink(_F1)  # неполный пакет

    c._schedule_audio_cleanup()  # remote BYE

    assert _events(conn) == [
        {"codec": "PCMU", "sample_rate": 8000, "frame_ms": 20,
         "data": base64.b64encode(_F1).decode("ascii")},
        {"ended": True},
    ]
    c._dispatch_downlink(_F2)
    c._dispatch_downlink(_F3)
    assert len(_events(conn)) == 2
    assert c._downlink_sinks == []
    conn.subscriptions[5]()  # снятие после конца разговора не бросает


async def test_hangup_ends_subscription():
    c = _controller()
    mgr, _ = await _answered(c)
    mgr.async_end = AsyncMock()
    conn = _connection()
    _subscribe(_hass_with(c), conn)

    assert await c.async_hangup() is True

    assert _events(conn) == [{"ended": True}]


async def test_degrade_without_bridge_still_delivers():
    """Мост не поднялся (A-160) — голос гостя всё равно доходит до карточки."""
    c = _controller(Go2RtcConfig("http://g:1984", {}, "127.0.0.1"))
    _, bridge = await _answered(
        c, bridge_error=OSError(errno.EADDRINUSE, "Address in use")
    )
    assert c._bridge is None
    conn = _connection()

    _subscribe(_hass_with(c), conn)
    c._dispatch_downlink(_F1)
    c._dispatch_downlink(_F2)

    assert _audio(conn) == _F1 + _F2
    bridge.feed_downlink.assert_not_called()


async def test_bridge_and_subscriber_both_receive():
    c = _controller(Go2RtcConfig("http://g:1984", {}, "127.0.0.1"))
    _, bridge = await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)

    c._dispatch_downlink(_F1)
    c._dispatch_downlink(_F2)

    assert [call.args[0] for call in bridge.feed_downlink.call_args_list] == [_F1, _F2]
    assert _audio(conn) == _F1 + _F2


async def test_multiple_subscribers_each_receive():
    c = _controller()
    await _answered(c)
    hass = _hass_with(c)
    phone, panel = _connection(), _connection()
    _subscribe(hass, phone, msg_id=5)
    _subscribe(hass, panel, msg_id=9)

    c._dispatch_downlink(_F1)
    c._dispatch_downlink(_F2)
    phone.subscriptions[5]()
    c._dispatch_downlink(_F3)
    c._dispatch_downlink(_F1)

    assert _audio(phone) == _F1 + _F2
    assert _audio(panel) == _F1 + _F2 + _F3 + _F1
    assert {call.args[0]["id"] for call in panel.send_message.call_args_list} == {9}


async def test_failing_subscriber_does_not_starve_others():
    c = _controller()
    await _answered(c)
    hass = _hass_with(c)
    broken, ok = _connection(), _connection()
    broken.send_message.side_effect = RuntimeError("closed")
    _subscribe(hass, broken, msg_id=5)
    _subscribe(hass, ok, msg_id=6)

    c._dispatch_downlink(_F1)
    c._dispatch_downlink(_F2)

    assert _audio(ok) == _F1 + _F2
    assert c.downlink_packets == 2


async def test_next_call_does_not_inherit_subscribers():
    c = _controller()
    await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)
    c._schedule_audio_cleanup()

    await _answered(c)
    c._dispatch_downlink(_F1)
    c._dispatch_downlink(_F2)

    assert _events(conn) == [{"ended": True}]


async def test_partial_batch_flushes_after_deadline_on_rtp_gap():
    """Разрыв RTP: одиночный кадр уходит по сроку, а не ждёт следующего кадра."""
    c = _controller()
    await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)

    c._dispatch_downlink(_F1)
    conn.send_message.assert_not_called()
    await asyncio.sleep(_PARTIAL_DEADLINE_SEC * 2)
    assert _audio(conn) == _F1

    c._dispatch_downlink(_F2)  # после разрыва поток снова пакетами по счёту
    c._dispatch_downlink(_F3)
    assert _audio(conn) == _F1 + _F2 + _F3
    assert len(_events(conn)) == 2


async def test_full_batch_cancels_deadline():
    c = _controller()
    await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)

    c._dispatch_downlink(_F1)
    c._dispatch_downlink(_F2)
    await asyncio.sleep(_PARTIAL_DEADLINE_SEC * 2)
    assert len(_events(conn)) == 1  # срок не отправил пустой или повторный пакет


async def test_unsubscribe_cancels_partial_batch():
    c = _controller()
    await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)

    c._dispatch_downlink(_F1)
    conn.subscriptions[5]()
    await asyncio.sleep(_PARTIAL_DEADLINE_SEC * 2)
    conn.send_message.assert_not_called()


async def test_call_end_flushes_partial_once():
    c = _controller()
    await _answered(c)
    conn = _connection()
    _subscribe(_hass_with(c), conn)

    c._dispatch_downlink(_F1)
    c._schedule_audio_cleanup()
    await asyncio.sleep(_PARTIAL_DEADLINE_SEC * 2)
    assert _events(conn) == [
        {"codec": "PCMU", "sample_rate": 8000, "frame_ms": 20,
         "data": base64.b64encode(_F1).decode("ascii")},
        {"ended": True},
    ]


def test_register_command_once():
    hass = MagicMock()
    hass.data = {}
    with patch(
        "custom_components.elektronny_gorod.downlink_ws.websocket_api.async_register_command"
    ) as reg:
        async_register_downlink_ws_command(hass)
        async_register_downlink_ws_command(hass)
    reg.assert_called_once_with(hass, ws_intercom_downlink)
    assert hass.data[f"{DOMAIN}_downlink_ws_registered"] is True
