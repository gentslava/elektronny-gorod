"""WS-команды гостя учебного вызова (`test_call_ws.py`).

Пять команд, все только для админа: `start` (только создаёт), `resume`
(никогда не создаёт), `hangup`, `guest_mic` (binary-обработчик, привязанный к
своему вызову), `guest_audio` (голос жителя в формате `intercom_downlink`).

Записи поднимаются целиком, соединение — настоящее `ActiveConnection` ядра:
маршрутизация команд, схема, проверка админа, binary-слоты и снятие подписок
при разрыве идут кодом HA. Замоканы SIP-сеть настоящего вызова, аудио-мост и
go2rtc (общий, с журналом PUT/DELETE и гейтами).
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import struct
from collections.abc import Awaitable, Callable
from contextlib import ExitStack
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
    async_fire_time_changed,
)

from custom_components.elektronny_gorod.call_stream_barrier import (
    get_call_stream_cleanup,
)
from custom_components.elektronny_gorod.const import (
    DOMAIN,
    EVENT_CALL_STATE,
    SIGNAL_DOORBELL,
    SIP_DATA,
)
from custom_components.elektronny_gorod.sensor import call_state_unique_id
from custom_components.elektronny_gorod.sip.call_controller import (
    CALL_STREAM_NAME,
    TEST_CALL_ID_PREFIX,
    DoorbellCallController,
)
from custom_components.elektronny_gorod.test_call_ws import (
    async_register_test_call_ws_commands,
)
from custom_components.elektronny_gorod.uplink_ws import (
    _DEFAULT_SAMPLE_RATE,
    _MAX_SAMPLE_RATE,
    _MIN_SAMPLE_RATE,
)

from test_call_camera_lifecycle import _CC, _Worker, _call_entity_id, _ring, _setup
from test_call_camera_lifecycle import mock_api, worker  # noqa: F401 — фикстуры
from test_call_camera_test_call import _Net, _second_entry, _until
from test_call_camera_test_call import net  # noqa: F401 — фикстура

_PREFIX = "elektronny_gorod/test_call/"
_COMMANDS = ("start", "resume", "hangup", "guest_mic", "guest_audio")
_SILENCE = 0xFF  # тишина PCMU
# Громкий int16 PCM 8 кГц: 20 мс, меандр ±8000 — кодируется заведомо не в тишину.
_LOUD_PCM = struct.pack("<160h", *[8000 if i % 2 else -8000 for i in range(160)])


class _Ws:
    """Настоящее соединение HA-WebSocket без сети: входящие — `async_handle`."""

    def __init__(self, hass: HomeAssistant, user: Any) -> None:
        self.messages: list[dict[str, Any]] = []
        self.conn = ActiveConnection(
            logging.getLogger("tests.test_call_ws"), hass, self._send, user, None, None
        )
        self._last_id = 0

    def _send(self, msg: Any) -> None:
        self.messages.append(json.loads(msg) if isinstance(msg, (bytes, str)) else msg)

    def raw(self, type_: str, **fields: Any) -> int:
        self._last_id += 1
        self.conn.async_handle({"id": self._last_id, "type": type_, **fields})
        return self._last_id

    def send(self, command: str, **fields: Any) -> int:
        return self.raw(_PREFIX + command, **fields)

    def result(self, msg_id: int) -> dict[str, Any]:
        [msg] = [m for m in self.messages if m["id"] == msg_id and m["type"] == "result"]
        return msg

    def error_code(self, msg_id: int) -> str:
        msg = self.result(msg_id)
        assert not msg["success"], msg
        return msg["error"]["code"]

    def events(self, msg_id: int) -> list[dict[str, Any]]:
        return [m["event"] for m in self.messages if m["id"] == msg_id and m["type"] == "event"]

    def start(self, entity_id: str) -> tuple[int, str]:
        msg_id = self.send("start", entity_id=entity_id)
        assert self.result(msg_id)["success"], self.result(msg_id)
        return msg_id, self.events(msg_id)[0]["test_call_id"]

    def guest_mic(self, test_call_id: str, **fields: Any) -> tuple[int, int]:
        msg_id = self.send("guest_mic", test_call_id=test_call_id, **fields)
        result = self.result(msg_id)
        assert result["success"], result
        return msg_id, result["result"]["handler_id"]

    def close(self) -> None:
        self.conn.async_handle_close()


def _controllers(hass: HomeAssistant) -> list[DoorbellCallController]:
    return list(hass.data[SIP_DATA].values())


def _controller(hass: HomeAssistant, entry: MockConfigEntry) -> DoorbellCallController:
    return hass.data[SIP_DATA][entry.entry_id]


def _call_state_entity(hass: HomeAssistant, place: str = "P1", ac: str = "AC1") -> str:
    entity_id = er.async_get(hass).async_get_entity_id(
        "sensor", DOMAIN, call_state_unique_id(place, ac)
    )
    assert entity_id is not None
    return entity_id


def _no_test_call(hass: HomeAssistant) -> bool:
    return not any(c._active is not None and c._active.test for c in _controllers(hass))


def _peer(hass: HomeAssistant, test_call_id: str):
    for controller in _controllers(hass):
        live = controller.live_test_call(test_call_id)
        if live is not None:
            return live[0]
    raise AssertionError("учебный вызов не идёт")


def _occupied_slots(ws: _Ws) -> int:
    return sum(handler is not None for handler in ws.conn.binary_handlers)


async def _two_entries(hass: HomeAssistant, mock_api: MagicMock) -> tuple[MockConfigEntry, MockConfigEntry]:
    entry_a = await _setup(hass)
    entry_b = _second_entry(mock_api)
    entry_b.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry_b.entry_id)
    await hass.async_block_till_done()
    return entry_a, entry_b


async def _real_answer(hass: HomeAssistant, entry: MockConfigEntry) -> DoorbellCallController:
    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = _controller(hass, entry)
    controller.handle_signal(_ring("c1"))
    await controller.async_answer()
    return controller


async def _finish(hass: HomeAssistant, *entries: MockConfigEntry) -> None:
    for entry in entries:
        await _controller(hass, entry).async_hangup()
    await hass.async_block_till_done()
    for entry in entries:
        assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


# ─── доступ и регистрация ───────────────────────────────────────────────────


@pytest.mark.parametrize("command", _COMMANDS)
async def test_every_guest_command_requires_admin(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_read_only_user, command: str,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    call_id = None if command == "start" else controller.start_test_call("P1", "AC1")
    fields = {"entity_id": _call_state_entity(hass)} if call_id is None else {
        "test_call_id": call_id
    }
    ws = _Ws(hass, hass_read_only_user)

    msg_id = ws.send(command, **fields)

    assert ws.error_code(msg_id) == "unauthorized"
    assert ws.events(msg_id) == []
    assert ws.conn.subscriptions == {}
    assert ws.conn.binary_handlers == []
    if call_id is None:
        assert all(c.idle_for_test_call for c in _controllers(hass))
    else:
        peer, phase = controller.live_test_call(call_id)
        assert phase == "ringing"
        assert not peer.finished
        assert peer._listeners == []
    await _finish(hass, entry)


def test_register_commands_once() -> None:
    hass = MagicMock()
    hass.data = {}
    with patch.object(websocket_api, "async_register_command") as register:
        async_register_test_call_ws_commands(hass)
        async_register_test_call_ws_commands(hass)

    assert sorted(c.args[1]._ws_command for c in register.call_args_list) == sorted(
        _PREFIX + command for command in _COMMANDS
    )


# ─── start ──────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("target", ["missing", "not_call_state", "unloaded_entry"])
async def test_start_unknown_entity_is_not_found(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_admin_user, target: str,
) -> None:
    entry = await _setup(hass)
    entity_id = {
        "missing": "sensor.no_such_intercom_call_state",
        "not_call_state": _call_entity_id(hass, entry),
        "unloaded_entry": _call_state_entity(hass),
    }[target]
    if target == "unloaded_entry":
        assert await hass.config_entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()
    ws = _Ws(hass, hass_admin_user)

    msg_id = ws.send("start", entity_id=entity_id)

    assert ws.error_code(msg_id) == "not_found"
    assert ws.conn.subscriptions == {}
    if target != "unloaded_entry":
        assert _no_test_call(hass)
        await _finish(hass, entry)


async def _busy_real_ringing_other_entry(hass, net, entry_a, entry_b):
    hass.data[f"{DOMAIN}_fcm_listeners"][entry_a.entry_id].fcm_token = "FCMTOK"
    _controller(hass, entry_a).handle_signal(_ring("c1"))
    await hass.async_block_till_done()
    return entry_b, None


async def _busy_real_conversation_other_entry(hass, net, entry_a, entry_b):
    await _real_answer(hass, entry_a)
    await hass.async_block_till_done()
    return entry_b, None


async def _busy_test_cleanup_pending(hass, net, entry_a, entry_b):
    """Учебный кончился, контроллеры свободны, DELETE его камеры ещё идёт."""
    controller = _controller(hass, entry_a)
    controller.start_test_call("P1", "AC1")
    await controller.async_answer()
    await hass.async_block_till_done()
    gate = asyncio.Event()
    net.delete_gates["camera"] = gate
    await controller.async_hangup()
    await _until(lambda: "camera" in net.held and "delete:controller" in net.ops)
    assert get_call_stream_cleanup(hass).test_pending
    return entry_a, gate


async def _camera_teardown_after_real_call(hass, net, entry_a):
    gate = asyncio.Event()
    controller = await _real_answer(hass, entry_a)
    await hass.async_block_till_done()
    net.delete_gates["camera"] = gate
    await controller.async_hangup()  # публичный путь отбоя настоящего
    await _until(lambda: "camera" in net.held)
    assert not get_call_stream_cleanup(hass).test_pending
    return gate


async def _busy_camera_teardown_after_real_call(hass, net, entry_a, entry_b):
    return entry_a, await _camera_teardown_after_real_call(hass, net, entry_a)


async def _busy_camera_teardown_after_real_call_other_entry(hass, net, entry_a, entry_b):
    return entry_b, await _camera_teardown_after_real_call(hass, net, entry_a)


async def _late_real_build(hass, net, entry_a, stack: ExitStack, *, http_400: bool):
    """Настоящий R в записи A кончился, его PUT ещё не вернулся (успех / HTTP 400)."""
    gate = asyncio.Event()
    net.put_gate = gate
    fail = [http_400]

    async def put(*args, **kwargs) -> None:
        await net.put(*args, **kwargs)
        if fail[0]:
            fail[0] = False
            raise RuntimeError("go2rtc call stream PUT failed: HTTP 400")

    stack.enter_context(patch(f"{_CC}.put_call_stream", new=AsyncMock(side_effect=put)))
    controller = await _real_answer(hass, entry_a)
    await _until(net.put_issued.is_set)
    await controller.async_hangup()
    cleanup = get_call_stream_cleanup(hass)
    await _until(
        lambda: cleanup._camera_teardowns == 0
        and all(c._pending_teardowns == 0 for c in _controllers(hass))
    )
    assert all(c.idle_for_test_call for c in _controllers(hass))
    assert cleanup.busy, "сборка R ещё жива"
    return gate


@pytest.mark.parametrize(
    "busy",
    [
        "real_ringing_other_entry",
        "real_conversation_other_entry",
        "test_cleanup_pending",
        "camera_teardown_after_real_call",
        "camera_teardown_after_real_call_other_entry",
        "late_real_build_other_entry_success",
        "late_real_build_other_entry_http_400",
    ],
)
async def test_start_refused_when_any_entry_busy(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_admin_user, busy: str,
) -> None:
    entry_a, entry_b = await _two_entries(hass, mock_api)
    test_events = async_capture_events(hass, EVENT_CALL_STATE)
    stack = ExitStack()
    late_build = busy.startswith("late_real_build")
    if late_build:
        gate = await _late_real_build(
            hass, net, entry_a, stack, http_400=busy.endswith("http_400")
        )
        target = entry_b
    else:
        target, gate = await {
            "real_ringing_other_entry": _busy_real_ringing_other_entry,
            "real_conversation_other_entry": _busy_real_conversation_other_entry,
            "test_cleanup_pending": _busy_test_cleanup_pending,
            "camera_teardown_after_real_call": _busy_camera_teardown_after_real_call,
            "camera_teardown_after_real_call_other_entry":
                _busy_camera_teardown_after_real_call_other_entry,
        }[busy](hass, net, entry_a, entry_b)
    entity_id = _call_state_entity(hass, *(("P1", "AC1") if target is entry_a else ("P2", "AC2")))
    ws = _Ws(hass, hass_admin_user)
    started_before = sum(e.data.get("test", False) and e.data["state"] == "ringing" for e in test_events)

    msg_id = ws.send("start", entity_id=entity_id)

    assert ws.error_code(msg_id) == "call_in_progress"
    assert ws.conn.subscriptions == {}
    assert _no_test_call(hass), "контроллер начал учебный вызов при отказе"
    ringing = sum(e.data.get("test", False) and e.data["state"] == "ringing" for e in test_events)
    assert ringing == started_before

    with stack:
        if gate is not None:
            gate.set()
            await hass.async_block_till_done()
            assert not get_call_stream_cleanup(hass).busy
            start_id, test_call_id = ws.start(entity_id)
            assert ws.events(start_id) == [{"test_call_id": test_call_id, "state": "ringing"}]
        if late_build:
            # Поздний DELETE сборки R уже прошёл: стрим T его не переживёт.
            assert net.ops[-1] == "delete:camera", net.ops
            ops_before = len(net.ops)
            await _controller(hass, target).async_answer(call_id=test_call_id)
            await hass.async_block_till_done()
            assert net.ops[ops_before:] == ["put"], net.ops
            assert CALL_STREAM_NAME in net.streams, f"стрим учебного удалён: {net.ops}"
        await _finish(hass, entry_a, entry_b)


async def test_second_start_is_refused(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    """Два админа почти одновременно жмут «Позвонить»: вызов один."""
    entry = await _setup(hass)
    entity_id = _call_state_entity(hass)
    first, second = _Ws(hass, hass_admin_user), _Ws(hass, hass_admin_user)
    events = async_capture_events(hass, EVENT_CALL_STATE)

    first_id = first.send("start", entity_id=entity_id)
    second_id = second.send("start", entity_id=entity_id)

    assert first.result(first_id)["success"]
    assert second.error_code(second_id) == "call_in_progress"
    assert second.conn.subscriptions == {}
    assert [e.data["state"] for e in events] == ["ringing"]
    test_call_id = first.events(first_id)[0]["test_call_id"]
    assert _controller(hass, entry).live_test_call(test_call_id) is not None
    await _finish(hass, entry)


@pytest.mark.parametrize(
    ("end", "reason"), [("resident_hangup", "hangup"), ("real_ring", "preempted")]
)
async def test_start_sends_id_and_ringing_then_phases(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_admin_user, end: str, reason: str,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    ws = _Ws(hass, hass_admin_user)

    msg_id, test_call_id = ws.start(_call_state_entity(hass))
    assert test_call_id.startswith(TEST_CALL_ID_PREFIX)
    assert ws.events(msg_id) == [{"test_call_id": test_call_id, "state": "ringing"}]

    await controller.async_answer(call_id=test_call_id)
    await hass.async_block_till_done()
    if end == "resident_hangup":
        await controller.async_hangup()
    else:
        hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
        controller.handle_signal(_ring("c2"))
    await hass.async_block_till_done()

    assert ws.events(msg_id) == [
        {"test_call_id": test_call_id, "state": "ringing"},
        {"test_call_id": test_call_id, "state": "connecting"},
        {"test_call_id": test_call_id, "state": "active"},
        {"test_call_id": test_call_id, "state": "ended", "reason": reason},
    ]
    # Возврат сенсора в `idle` фазой учебного вызова не является.
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=7))
    await hass.async_block_till_done()
    assert len(ws.events(msg_id)) == 4
    await _finish(hass, entry)


async def test_test_call_never_reaches_doorbell_signal(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    entry = await _setup(hass)
    doorbell: list[dict] = []
    unsub = async_dispatcher_connect(hass, SIGNAL_DOORBELL, doorbell.append)
    ws = _Ws(hass, hass_admin_user)

    msg_id, test_call_id = ws.start(_call_state_entity(hass))
    await _controller(hass, entry).async_answer(call_id=test_call_id)
    hangup_id = ws.send("hangup", test_call_id=test_call_id)
    await hass.async_block_till_done()

    assert ws.result(hangup_id)["success"]
    assert ws.events(msg_id)[-1]["state"] == "ended"
    assert doorbell == []
    unsub()
    await _finish(hass, entry)


async def test_disconnect_keeps_call(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    """Разрыв сокета гостя снимает его подписки, но не завершает вызов."""
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    ws = _Ws(hass, hass_admin_user)
    _, test_call_id = ws.start(_call_state_entity(hass))
    _, handler_id = ws.guest_mic(test_call_id)
    audio_id = ws.send("guest_audio", test_call_id=test_call_id)
    assert ws.result(audio_id)["success"]
    peer = _peer(hass, test_call_id)
    sent = len(ws.messages)

    ws.close()

    assert ws.conn.subscriptions == {}
    assert ws.conn.binary_handlers[handler_id - 1] is None
    assert peer._listeners == []
    assert controller.live_test_call(test_call_id) == (peer, "ringing")
    await controller.async_answer(call_id=test_call_id)
    await hass.async_block_till_done()
    assert controller.live_test_call(test_call_id) == (peer, "active")
    assert len(ws.messages) == sent, "закрытое соединение получило события"
    await _finish(hass, entry)


# ─── resume ─────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("phase", ["ringing", "active"])
async def test_resume_snapshots_live_phase(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_admin_user, phase: str,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    before = _Ws(hass, hass_admin_user)
    _, test_call_id = before.start(_call_state_entity(hass))
    if phase == "active":
        await controller.async_answer(call_id=test_call_id)
        await hass.async_block_till_done()
    before.close()
    after = _Ws(hass, hass_admin_user)
    events = async_capture_events(hass, EVENT_CALL_STATE)

    msg_id = after.send("resume", test_call_id=test_call_id)

    assert after.result(msg_id)["success"]
    assert after.events(msg_id) == [{"test_call_id": test_call_id, "state": phase}]
    assert events == [], "resume опубликовал фазу (новый вызов?)"
    await controller.async_hangup()
    await hass.async_block_till_done()
    assert after.events(msg_id)[1:] == [
        {"test_call_id": test_call_id, "state": "ended", "reason": "hangup"}
    ]
    await _finish(hass, entry)


async def test_resume_after_end_while_offline_sends_ended_and_starts_nothing(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    before = _Ws(hass, hass_admin_user)
    _, test_call_id = before.start(_call_state_entity(hass))
    before.close()
    await controller.async_hangup()  # отбой жителя, пока гость офлайн
    await hass.async_block_till_done()
    after = _Ws(hass, hass_admin_user)
    events = async_capture_events(hass, EVENT_CALL_STATE)

    msg_id = after.send("resume", test_call_id=test_call_id)

    assert after.result(msg_id)["success"]
    assert after.events(msg_id) == [{"test_call_id": test_call_id, "state": "ended"}]
    assert events == []
    assert all(c.idle_for_test_call for c in _controllers(hass))
    after.conn.subscriptions.pop(msg_id)()  # unsubscribe карточки проходит
    await _finish(hass, entry)


async def test_resume_unknown_id_sends_ended(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    entry = await _setup(hass)
    ws = _Ws(hass, hass_admin_user)

    msg_id = ws.send("resume", test_call_id=TEST_CALL_ID_PREFIX + "unknown")

    assert ws.result(msg_id)["success"]
    assert ws.events(msg_id) == [
        {"test_call_id": TEST_CALL_ID_PREFIX + "unknown", "state": "ended"}
    ]
    assert all(c.idle_for_test_call for c in _controllers(hass))
    await _finish(hass, entry)


# ─── hangup ─────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("when", ["before_answer", "after_answer"])
async def test_guest_hangup_before_and_after_answer(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_admin_user, when: str,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    with (
        patch.object(
            controller, "_on_ring_cancelled", wraps=controller._on_ring_cancelled
        ) as cancelled,
        patch.object(
            controller, "_schedule_audio_cleanup", wraps=controller._schedule_audio_cleanup
        ) as ended,
    ):
        ws = _Ws(hass, hass_admin_user)
        msg_id, test_call_id = ws.start(_call_state_entity(hass))
        if when == "after_answer":
            await controller.async_answer(call_id=test_call_id)
            await hass.async_block_till_done()

        hangup_id = ws.send("hangup", test_call_id=test_call_id)
        await hass.async_block_till_done()

    assert ws.result(hangup_id)["success"]
    assert ws.events(msg_id)[-1] == {
        "test_call_id": test_call_id, "state": "ended", "reason": "guest_hangup",
    }
    assert controller.live_test_call(test_call_id) is None
    if when == "before_answer":
        cancelled.assert_called_once_with()
        ended.assert_not_called()
    else:
        ended.assert_called_once_with()
        cancelled.assert_not_called()
    await _finish(hass, entry)


@pytest.mark.parametrize("command", ["hangup", "guest_mic", "guest_audio"])
@pytest.mark.parametrize("call", ["unknown", "ended"])
async def test_call_commands_without_live_call_are_not_found(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_admin_user, command: str, call: str,
) -> None:
    entry = await _setup(hass)
    ws = _Ws(hass, hass_admin_user)
    test_call_id = TEST_CALL_ID_PREFIX + "unknown"
    if call == "ended":
        test_call_id = _controller(hass, entry).start_test_call("P1", "AC1")
        await _controller(hass, entry).async_hangup()
        await hass.async_block_till_done()

    msg_id = ws.send(command, test_call_id=test_call_id)

    assert ws.error_code(msg_id) == "not_found"
    assert ws.conn.subscriptions == {}
    assert ws.conn.binary_handlers == []
    assert all(c.idle_for_test_call for c in _controllers(hass))
    await _finish(hass, entry)


# ─── guest_mic ──────────────────────────────────────────────────────────────


async def test_guest_mic_schema_matches_intercom_uplink(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    assert (_MIN_SAMPLE_RATE, _MAX_SAMPLE_RATE, _DEFAULT_SAMPLE_RATE) == (8000, 192000, 48000)
    entry = await _setup(hass)
    ws = _Ws(hass, hass_admin_user)
    _, test_call_id = ws.start(_call_state_entity(hass))
    peer = _peer(hass, test_call_id)

    for rate in (7999, 192001):
        assert ws.error_code(
            ws.send("guest_mic", test_call_id=test_call_id, sample_rate=rate)
        ) == "invalid_format"
    _, h_44k = ws.guest_mic(test_call_id, sample_rate=44100)
    _, h_default = ws.guest_mic(test_call_id)
    with patch.object(peer, "feed_guest") as feed:
        ws.conn.async_handle_binary(h_44k, _LOUD_PCM)
        ws.conn.async_handle_binary(h_default, _LOUD_PCM)

    assert [c.args for c in feed.call_args_list] == [(_LOUD_PCM, 44100), (_LOUD_PCM, 48000)]
    await _finish(hass, entry)


async def test_guest_mic_frames_reach_resident_downlink_after_answer(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    guest, resident = _Ws(hass, hass_admin_user), _Ws(hass, hass_admin_user)
    _, test_call_id = guest.start(_call_state_entity(hass))
    _, handler_id = guest.guest_mic(test_call_id, sample_rate=8000)
    for _ in range(10):
        guest.conn.async_handle_binary(handler_id, _LOUD_PCM)  # до ответа

    await controller.async_answer(call_id=test_call_id)
    downlink_id = resident.raw("elektronny_gorod/intercom_downlink")
    assert resident.result(downlink_id)["success"]

    def heard() -> list[bytes]:
        return [base64.b64decode(e["data"]) for e in resident.events(downlink_id) if "data" in e]

    await _until(lambda: len(heard()) >= 3)
    assert all(set(packet) == {_SILENCE} for packet in heard()), "голос до ответа дошёл"

    for _ in range(4):
        guest.conn.async_handle_binary(handler_id, _LOUD_PCM)
    await _until(lambda: any(set(packet) != {_SILENCE} for packet in heard()))
    await _finish(hass, entry)


async def test_guest_mic_handler_of_ended_call_never_feeds_next_call(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    ws = _Ws(hass, hass_admin_user)
    entity_id = _call_state_entity(hass)
    _, first_id = ws.start(entity_id)
    _, h1 = ws.guest_mic(first_id)
    ws.send("hangup", test_call_id=first_id)
    await hass.async_block_till_done()

    _, second_id = ws.start(entity_id)
    await controller.async_answer(call_id=second_id)
    second = _peer(hass, second_id)
    _, h2 = ws.guest_mic(second_id)
    with patch.object(second, "feed_guest") as feed:
        ws.conn.async_handle_binary(h1, _LOUD_PCM)
        feed.assert_not_called()
        ws.conn.async_handle_binary(h2, _LOUD_PCM)
        feed.assert_called_once_with(_LOUD_PCM, _DEFAULT_SAMPLE_RATE)
    await _finish(hass, entry)


async def test_guest_mic_handler_is_released_when_its_call_ends(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    """Конец вызова снимает его binary-обработчик: слоты соединения не копятся."""
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    ws = _Ws(hass, hass_admin_user)
    entity_id = _call_state_entity(hass)

    async def guest_hangup_ringing(test_call_id: str) -> None:
        ws.send("hangup", test_call_id=test_call_id)

    async def resident_hangup_active(test_call_id: str) -> None:
        await controller.async_answer(call_id=test_call_id)
        await controller.async_hangup()

    async def guest_hangup_active(test_call_id: str) -> None:
        await controller.async_answer(call_id=test_call_id)
        ws.send("hangup", test_call_id=test_call_id)

    ends: list[Callable[[str], Awaitable[None]]] = [
        guest_hangup_ringing, resident_hangup_active, guest_hangup_active,
    ]
    for end in ends:
        start_id, test_call_id = ws.start(entity_id)
        mic_id, handler_id = ws.guest_mic(test_call_id)
        assert ws.conn.binary_handlers[handler_id - 1] is not None
        await end(test_call_id)
        await hass.async_block_till_done()
        assert ws.conn.binary_handlers[handler_id - 1] is None, end.__name__
        assert mic_id not in ws.conn.subscriptions, end.__name__
        assert _occupied_slots(ws) == 0
        ws.conn.subscriptions.pop(start_id)()  # карточка снимает подписку фаз

    _, test_call_id = ws.start(entity_id)
    _, handler_id = ws.guest_mic(test_call_id)
    ws.close()
    assert ws.conn.binary_handlers[handler_id - 1] is None
    assert controller.live_test_call(test_call_id) is not None
    await _finish(hass, entry)


# ─── guest_audio и логи ─────────────────────────────────────────────────────


async def test_guest_audio_events_match_intercom_downlink_format(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, hass_admin_user,
) -> None:
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    ws = _Ws(hass, hass_admin_user)
    _, test_call_id = ws.start(_call_state_entity(hass))
    audio_id = ws.send("guest_audio", test_call_id=test_call_id)
    assert ws.result(audio_id)["success"]

    await controller.async_answer(call_id=test_call_id)
    for _ in range(4):
        controller.feed_uplink(_LOUD_PCM, 8000)  # голос жителя
    await _until(lambda: len(ws.events(audio_id)) >= 3)
    await controller.async_hangup()
    await hass.async_block_till_done()

    events = ws.events(audio_id)
    assert events[-1] == {"ended": True}
    packets = events[:-1]
    assert packets
    for event in packets:
        assert event.keys() == {"codec", "sample_rate", "frame_ms", "data"}
        assert (event["codec"], event["sample_rate"], event["frame_ms"]) == ("PCMU", 8000, 20)
    # Пакеты по 2 кадра по 160 байт; последний может быть неполным остатком.
    assert all(len(base64.b64decode(e["data"])) == 320 for e in packets[:-1])
    assert any(set(base64.b64decode(e["data"])) != {_SILENCE} for e in packets)
    await _finish(hass, entry)


async def test_guest_ws_debug_logs_carry_no_audio(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
    hass_admin_user, caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.DEBUG)
    entry = await _setup(hass)
    controller = _controller(hass, entry)
    ws = _Ws(hass, hass_admin_user)
    _, test_call_id = ws.start(_call_state_entity(hass))
    _, handler_id = ws.guest_mic(test_call_id, sample_rate=8000)
    audio_id = ws.send("guest_audio", test_call_id=test_call_id)
    await controller.async_answer(call_id=test_call_id)

    for _ in range(4):
        ws.conn.async_handle_binary(handler_id, _LOUD_PCM)
        controller.feed_uplink(_LOUD_PCM, 8000)
    await _until(lambda: len(ws.events(audio_id)) >= 3)
    await controller.async_hangup()
    await hass.async_block_till_done()

    datas = [e["data"] for e in ws.events(audio_id) if "data" in e]
    assert datas
    log = caplog.text
    for data in datas:
        assert data not in log
        assert base64.b64decode(data).hex() not in log
    assert base64.b64encode(_LOUD_PCM).decode() not in log
    assert _LOUD_PCM.hex() not in log
    assert repr(_LOUD_PCM)[2:40] not in log
    await _finish(hass, entry)
