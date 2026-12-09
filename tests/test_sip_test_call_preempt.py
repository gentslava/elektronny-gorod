"""Настоящий FCM `ring` вытесняет учебный вызов в любой фазе (шаги 1–6 дизайна).

Учебный собеседник (`TestCallPeer`) настоящий, SIP-сеть (`SipManager`), мост и
go2rtc замоканы. Учебный ответ удерживается так же, как в регрессиях A-120
(`_answering_controller`): на подъёме моста или внутри `accept` собеседника.
Исход «настоящий» развилки (гварды `connecting` и разговора игнорируют `ring`)
покрывают регрессии `tests/test_sip_call_controller.py`.
"""
from __future__ import annotations

import asyncio
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pytest_homeassistant_custom_component.common import async_capture_events

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.dispatcher import (
    async_dispatcher_connect,
    async_dispatcher_send,
)
from homeassistant.util import dt as dt_util

from custom_components.elektronny_gorod.call_stream_barrier import (
    get_call_stream_cleanup,
)
from custom_components.elektronny_gorod.const import (
    CALL_STATE_ACTIVE,
    CALL_STATE_CONNECTING,
    CALL_STATE_ENDED,
    CALL_STATE_IDLE,
    CALL_STATE_RINGING,
    EVENT_CALL_STATE,
    SIGNAL_DOORBELL,
)
from custom_components.elektronny_gorod.sip.call_controller import (
    TEST_END_REASON_PREEMPTED,
    DoorbellCallController,
)
from custom_components.elektronny_gorod.sip.test_call_peer import TestCallPeer

from test_sip_test_call import (
    _GO2RTC,
    _MGR_PATH,
    _call_state_payloads,
    _collecting_controller,
    _ended,
    _ring,
    _settle,
    _sip_call_events,
    _sip_manager_mock,
)

_CC = "custom_components.elektronny_gorod.sip.call_controller"


@contextmanager
def _media(
    *,
    start_gate: asyncio.Event | None = None,
    bridge_up: bool = True,
    delete_gate: asyncio.Event | None = None,
) -> Iterator[tuple[list[MagicMock], AsyncMock, asyncio.Event]]:
    """Свой мост на каждый ответ; `bridge.start` ждёт `start_gate`, DELETE — `delete_gate`.

    `bridge_up=False` — мост не поднялся (`start` падает), ответ идёт штатной
    деградацией: первый приёмник downlink — fallback-счётчик."""
    bridges: list[MagicMock] = []
    started = asyncio.Event()

    def _new_bridge(*_a, **_k) -> MagicMock:
        bridge = MagicMock()

        async def _start() -> None:
            started.set()
            if start_gate is not None:
                await start_gate.wait()
            if not bridge_up:
                raise OSError("bind failed")

        bridge.start = AsyncMock(side_effect=_start)
        bridge.stop = AsyncMock()
        bridges.append(bridge)
        return bridge

    async def _delete(*_a, **_k) -> None:
        if delete_gate is not None:
            await delete_gate.wait()

    remove = AsyncMock(side_effect=_delete)
    with patch(f"{_CC}.AudioBridge", side_effect=_new_bridge), patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.async_get_clientsession"), patch(
        f"{_CC}.remove_audio_stream", new=remove
    ):
        yield bridges, remove, started


async def _held_test_answer(
    c: DoorbellCallController, gate: asyncio.Event, window: str, started: asyncio.Event
) -> asyncio.Task:
    """Учебный ответ, удержанный в окне `window`: `bridge` — подъём моста (гейт
    в `_media`), `accept` — внутри `accept` собеседника."""
    if window == "accept":
        peer = c._manager
        real_accept = peer.accept
        reached = asyncio.Event()

        async def _accept(**kwargs) -> bool:
            reached.set()
            await gate.wait()
            return await real_accept(**kwargs)

        peer.accept = _accept
    else:
        reached = started
    answer = asyncio.create_task(c.async_answer())
    await asyncio.wait_for(reached.wait(), 1)
    assert c._call_state == CALL_STATE_CONNECTING, "предпосылка: учебный ответ идёт"
    assert c._answer_lock.locked()
    return answer


def _payloads_of(c: DoorbellCallController, call_id: str) -> list[dict]:
    return [p for p in _call_state_payloads(c._hass) if p["call_id"] == call_id]


def _is_hold_task(task: asyncio.Task) -> bool:
    return task.get_coro().__qualname__.endswith("._async_hold_current")


# ─── вытеснение в каждой фазе ───────────────────────────────────────────────


@pytest.mark.parametrize(
    "phase", ["ringing", "connecting_bridge", "connecting_accept", "active"]
)
async def test_real_ring_preempts_test_call(phase):
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    gate = asyncio.Event()
    mgr = _sip_manager_mock()
    sink_ends: list[str] = []
    answer: asyncio.Task | None = None
    with patch(_MGR_PATH, return_value=mgr), _media(
        start_gate=gate if phase == "connecting_bridge" else None
    ) as (_bridges, _remove, started):
        test_id = c.start_test_call("P", "A")
        peer = c._manager
        if phase == "active":
            await c.async_answer()
        elif phase.startswith("connecting_"):
            answer = await _held_test_answer(
                c, gate, phase.removeprefix("connecting_"), started
            )
        c.add_downlink_sink(lambda _frame: None, on_end=lambda: sink_ends.append("end"))
        seen = len(_call_state_payloads(c._hass))

        c.handle_signal(_ring(ac="B", call_id="c2"))

        assert _call_state_payloads(c._hass)[seen:] == [
            {
                "place_id": "P",
                "access_control_id": "A",
                "state": CALL_STATE_ENDED,
                "call_id": test_id,
                "started_at": None,
                "test": True,
                "reason": TEST_END_REASON_PREEMPTED,
            },
            # Панель учебного уходит в `idle` (A-121): `ringing` другой панели
            # снимает таймер её возврата из `ended`.
            {
                "place_id": "P",
                "access_control_id": "A",
                "state": CALL_STATE_IDLE,
                "call_id": None,
                "started_at": None,
            },
            {
                "place_id": "P",
                "access_control_id": "B",
                "state": CALL_STATE_RINGING,
                "call_id": "c2",
                "started_at": None,
            },
        ]
        assert c.current_call().call_id == "c2"
        assert _is_hold_task(tasks[-1]), "hold настоящего не поставлен"
        assert peer.finished
        assert sink_ends == ["end"]

        gate.set()
        if answer is not None:
            with pytest.raises(ServiceValidationError):
                await answer
        await _settle()
        await asyncio.gather(*tasks)

    mgr.register_and_hold.assert_awaited_once()
    assert c._manager is mgr
    assert _sip_call_events(c._hass) == []


@pytest.mark.parametrize("window", ["bridge", "accept"])
@pytest.mark.parametrize("bridge_up", [True, False])
async def test_preempted_test_answer_exits_locally_and_releases_lock(window, bridge_up):
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    gate = asyncio.Event()
    mgr = _sip_manager_mock()
    sink_ends: list[str] = []
    with patch(_MGR_PATH, return_value=mgr), _media(
        start_gate=gate if window == "bridge" else None, bridge_up=bridge_up
    ) as (bridges, remove, started):
        test_id = c.start_test_call("P", "A")
        peer = c._manager
        answer = await _held_test_answer(c, gate, window, started)
        if window == "bridge":
            # Вытесненный на подъёме моста ответ к собеседнику уже не идёт.
            peer.accept = AsyncMock(wraps=peer.accept)
        c.add_downlink_sink(lambda _frame: None, on_end=lambda: sink_ends.append("end"))
        clear = MagicMock(wraps=c._clear_uplink_sink)
        fail = MagicMock(wraps=c._fail_answer)
        rollback = AsyncMock(wraps=c._rollback_aborted_answer)
        c._clear_uplink_sink = clear
        c._fail_answer = fail
        c._rollback_aborted_answer = rollback

        c.handle_signal(_ring(ac="B", call_id="c2"))
        gate.set()
        with pytest.raises(ServiceValidationError) as err:
            await answer
        assert err.value.translation_key == "call_ended_during_answer"
        await _settle()
        await asyncio.gather(*tasks)

        assert [p["state"] for p in _payloads_of(c, test_id)] == [
            CALL_STATE_RINGING, CALL_STATE_CONNECTING, CALL_STATE_ENDED,
        ]
        assert not c._answer_lock.locked()
        mgr.register_and_hold.assert_awaited_once()  # hold настоящего взял лок
        clear.assert_called_once()  # только синхронным вытеснением
        fail.assert_not_called()
        rollback.assert_not_called()
        if bridge_up:
            bridges[0].stop.assert_awaited_once()
        if window == "bridge":
            peer.accept.assert_not_called()
        remove.assert_not_awaited()
    assert c._bridge is None
    assert c._downlink_sinks == []
    assert c._uplink_sink is None
    assert sink_ends == ["end"]
    assert c._manager is mgr


# ─── настоящий вызов не ждёт сетевую уборку учебного ────────────────────────


async def _preempt_answered_test_call(
    c: DoorbellCallController, remove: AsyncMock
) -> TestCallPeer:
    """Учебный в разговоре с мостом; настоящий `ring` c2 вытесняет его."""
    c.start_test_call("P", "A")
    peer = c._manager
    await c.async_answer()
    assert c._bridge is not None, "предпосылка: мост учебного опубликован"
    c.handle_signal(_ring(ac="B", call_id="c2"))
    await _settle()
    assert remove.await_count == 1, "предпосылка: DELETE учебного начат и удержан"
    return peer


async def test_real_hold_starts_while_test_delete_is_held():
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    delete_gate = asyncio.Event()
    mgr = _sip_manager_mock()
    cleanup = get_call_stream_cleanup(c._hass)
    with patch(_MGR_PATH, return_value=mgr), _media(delete_gate=delete_gate) as (
        _bridges, remove, _started,
    ):
        peer = await _preempt_answered_test_call(c, remove)

        assert cleanup.test_pending is True
        mgr.register_and_hold.assert_awaited_once()
        assert c._manager is mgr and mgr.holding
        assert peer.finished
        assert not delete_gate.is_set()

        delete_gate.set()
        await asyncio.gather(*tasks)
    assert cleanup.test_pending is False


async def test_real_answer_reaches_active_and_ws_voice_while_test_delete_is_held():
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    delete_gate = asyncio.Event()
    mgr = _sip_manager_mock()
    with patch(_MGR_PATH, return_value=mgr), _media(delete_gate=delete_gate) as (
        bridges, remove, _started,
    ):
        await _preempt_answered_test_call(c, remove)

        await asyncio.wait_for(c.async_answer(), 1)

        mgr.accept.assert_awaited_once()
        payload = _call_state_payloads(c._hass)[-1]
        assert payload["state"] == CALL_STATE_ACTIVE
        assert payload["call_id"] == "c2"
        assert "test" not in payload
        assert _sip_call_events(c._hass) == [{"active": True}]
        assert c._bridge is bridges[1], "мост настоящего — свой"
        frames: list[bytes] = []
        c.add_downlink_sink(frames.append)
        mgr.accept.call_args.kwargs["on_downlink"](b"\x01" * 160)
        assert frames == [b"\x01" * 160]
        assert not delete_gate.is_set()
        assert remove.await_count == 1, "DELETE учебного всё ещё удержан"

        delete_gate.set()
        await c.async_hangup()
        await asyncio.gather(*tasks)


async def test_real_fcm_ended_during_test_cleanup_ends_real_once():
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    delete_gate = asyncio.Event()
    mgr = _sip_manager_mock()
    with patch(_MGR_PATH, return_value=mgr), _media(delete_gate=delete_gate) as (
        _bridges, remove, _started,
    ):
        await _preempt_answered_test_call(c, remove)

        c.handle_signal(_ended(ac="B", call_id="c2"))
        await _settle()

        assert [p["state"] for p in _payloads_of(c, "c2")] == [
            CALL_STATE_RINGING, CALL_STATE_ENDED,
        ]
        mgr.async_hangup.assert_awaited_once()  # держимое плечо снято
        assert c._active is None and c._manager is None

        delete_gate.set()
        await asyncio.gather(*tasks)

    assert [p["state"] for p in _payloads_of(c, "c2")] == [
        CALL_STATE_RINGING, CALL_STATE_ENDED,
    ]


async def test_test_cleanup_does_not_suppress_real_sip_call_events():
    c, tasks = _collecting_controller(go2rtc=_GO2RTC)
    delete_gate = asyncio.Event()
    mgr = _sip_manager_mock()
    cleanup = get_call_stream_cleanup(c._hass)
    with patch(_MGR_PATH, return_value=mgr), _media(delete_gate=delete_gate) as (
        _bridges, remove, _started,
    ):
        await _preempt_answered_test_call(c, remove)

        await c.async_answer()
        hangup = asyncio.create_task(c.async_hangup())
        await _settle()

        assert cleanup.test_pending is True, "предпосылка: уборка учебного идёт"
        assert _sip_call_events(c._hass) == [{"active": True}, {"active": False}]

        delete_gate.set()
        assert await hangup is True
        await asyncio.gather(*tasks)


# ─── протухший ring и несколько записей ─────────────────────────────────────


async def test_stale_ring_does_not_preempt_test_call():
    """Реплей FCM после рестарта (A-72): дедлайн в прошлом — учебный продолжается."""
    c, tasks = _collecting_controller()
    test_id = c.start_test_call("P", "A")
    peer = c._manager
    seen = len(_call_state_payloads(c._hass))
    stale = _ring(ac="B", call_id="c2")
    stale["attributes"]["call_invalidated"] = (
        dt_util.utcnow() - timedelta(seconds=5)
    ).isoformat()

    c.handle_signal(stale)

    assert _call_state_payloads(c._hass)[seen:] == []
    assert c.live_test_call(test_id) == (peer, CALL_STATE_RINGING)
    assert not peer.finished
    assert tasks == []
    peer.detach()


async def test_ring_preempts_test_call_in_every_controller(hass: HomeAssistant):
    api = MagicMock()
    api.mint_sip_device = AsyncMock(
        return_value={"login": "l", "password": "p", "realm": "r"}
    )
    first, second = (
        DoorbellCallController(hass, api, lambda: "FCMTOK") for _ in range(2)
    )
    # Как в `async_setup_entry`: каждый контроллер слушает общий SIGNAL_DOORBELL.
    unsubs = [
        async_dispatcher_connect(hass, SIGNAL_DOORBELL, c.handle_signal)
        for c in (first, second)
    ]
    events = async_capture_events(hass, EVENT_CALL_STATE)
    try:
        with patch(_MGR_PATH, side_effect=lambda *_a, **_k: _sip_manager_mock()):
            test_id = first.start_test_call("P", "A")
            peer = first._manager

            async_dispatcher_send(hass, SIGNAL_DOORBELL, _ring(ac="B", call_id="c2"))

            assert peer.finished
            for controller in (first, second):
                assert controller.current_call().call_id == "c2"
                assert controller._call_state == CALL_STATE_RINGING
            await hass.async_block_till_done()
            assert first._manager is not None and first._manager.holding
            assert second._manager is not None and second._manager.holding
    finally:
        for unsub in unsubs:
            unsub()
        for controller in (first, second):
            controller.shutdown()

    test_ends = [
        e.data for e in events
        if e.data["call_id"] == test_id and e.data["state"] == CALL_STATE_ENDED
    ]
    assert test_ends == [
        {
            "place_id": "P",
            "access_control_id": "A",
            "state": CALL_STATE_ENDED,
            "call_id": test_id,
            "started_at": None,
            "test": True,
            "reason": TEST_END_REASON_PREEMPTED,
        }
    ]
