"""Unit-тесты DoorbellCallController (sip/call_controller.py).

Чистая логика HA-glue: трекинг активного FCM-вызова (ring/ended/окно
CallInvalidated) + guard ответа (Call-ID binding, call-answer-model.md §6.5).
SIP-сеть (SipManager) замокана — её доказывает probe/живой звонок, не юнит.
"""
from __future__ import annotations

import asyncio
import errno
import logging
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from homeassistant.exceptions import HomeAssistantError, ServiceValidationError

from custom_components.elektronny_gorod.const import (
    CALL_STATE_ACTIVE,
    CALL_STATE_CONNECTING,
    CALL_STATE_ENDED,
    CALL_STATE_ERROR,
    CALL_STATE_IDLE,
    CALL_STATE_RINGING,
    EVENT_CALL_STATE,
)
from custom_components.elektronny_gorod.sip.call_controller import (
    EVENT_SIP_CALL,
    DoorbellCallController,
)

_MGR_PATH = "custom_components.elektronny_gorod.sip.call_controller.SipManager"


def _call_states(hass_mock) -> list[str]:
    """Состояния, опубликованные на EVENT_CALL_STATE (через hass.bus.async_fire)."""
    return [
        call.args[1]["state"]
        for call in hass_mock.bus.async_fire.call_args_list
        if call.args and call.args[0] == EVENT_CALL_STATE
    ]


def _call_state_payloads(hass_mock) -> list[dict]:
    return [
        call.args[1]
        for call in hass_mock.bus.async_fire.call_args_list
        if call.args and call.args[0] == EVENT_CALL_STATE
    ]


def _hass() -> MagicMock:
    """hass-мок: async_create_task закрывает корутину (hold-таск не виснет в unit)."""
    hass = MagicMock()
    hass.async_create_task = lambda coro, *a, **k: coro.close()
    return hass


def _ring(call_id="c1", place="P", ac="A", invalidated=None) -> dict:
    attrs: dict = {"call_id": call_id}
    if invalidated:
        attrs["call_invalidated"] = invalidated
    return {
        "event_type": "ring",
        "place_id": place,
        "access_control_id": ac,
        "attributes": attrs,
    }


def _ended(call_id="c1", place="P", ac="A") -> dict:
    return {
        "event_type": "ended",
        "place_id": place,
        "access_control_id": ac,
        "attributes": {"call_id": call_id},
    }


@pytest.fixture
def controller() -> DoorbellCallController:
    api = MagicMock()
    api.mint_sip_device = AsyncMock(
        return_value={"login": "l", "password": "p", "realm": "r"}
    )
    return DoorbellCallController(_hass(), api, lambda: "FCMTOK")


def test_ring_tracked_then_ended_cleared(controller):
    controller.handle_signal(_ring())
    assert controller.current_call() is not None
    controller.handle_signal(_ended())
    assert controller.current_call() is None


def test_no_ring_no_active_call(controller):
    assert controller.current_call() is None


def test_call_expired_after_invalidated_deadline(controller):
    past = (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()
    controller.handle_signal(_ring(invalidated=past))
    # дедлайн в прошлом → не считается активным.
    assert controller.current_call() is None


def test_ended_for_other_call_id_does_not_clear(controller):
    controller.handle_signal(_ring(call_id="c1"))
    controller.handle_signal(_ended(call_id="OTHER"))
    assert controller.current_call() is not None


def test_fcm_ended_ignored_during_active_call(controller):
    # A-90: HA сам ответил (in_call) → оператор снимает ring-уведомление со всех
    # устройств и шлёт FCM `ended` (answered_elsewhere) сразу после «Принять». Живой
    # разговор гасить нельзя — завершение придёт по SIP BYE (прод 2026-07-08 20:57).
    controller.handle_signal(_ring(call_id="c1"))
    mgr = MagicMock()
    mgr.in_call = True
    mgr.holding = False
    controller._manager = mgr
    controller.handle_signal(_ended(call_id="c1"))  # тот же call_id/ac
    assert controller.current_call() is not None  # вызов НЕ сброшен
    assert CALL_STATE_ENDED not in _call_states(controller._hass)


def test_fcm_ended_clears_held_call_when_not_in_call(controller):
    # Ответили НЕ в HA (in_call=False, держим held) → FCM `ended` (answered_elsewhere)
    # корректно завершает наш держимый вызов (гвард A-90 не мешает).
    controller.handle_signal(_ring(call_id="c1"))
    mgr = MagicMock()
    mgr.in_call = False
    mgr.holding = True
    controller._manager = mgr
    controller.handle_signal(_ended(call_id="c1"))
    assert controller.current_call() is None


# --- Phase B (A-89): смена активного звонящего при держимом вызове ---


def test_ring_switches_caller_while_holding(controller):
    # Держим вызов домофона №1 (ещё не ответили, holding). Приходит ring с ДРУГОГО
    # домофона №2 → активный звонящий переключается на №2 (требование: не два
    # разговора, а смена звонящего). Карта показывает №2 (RINGING на новых ids).
    controller.handle_signal(_ring(call_id="c1", place="P1", ac="A1"))
    mgr = MagicMock()
    mgr.in_call = False
    mgr.holding = True
    controller._manager = mgr
    controller.handle_signal(_ring(call_id="c2", place="P2", ac="A2"))
    active = controller.current_call()
    assert active is not None
    assert active.call_id == "c2"
    assert active.access_control_id == "A2"
    # Карта звонящего №2 поднимается только по СОБСТВЕННОМУ EVENT_CALL_STATE
    # (sensor фильтрует по своим ac/place) — дедуп фазы не должен его проглотить.
    switched = [
        p
        for p in _call_state_payloads(controller._hass)
        if p["state"] == CALL_STATE_RINGING and p["access_control_id"] == "A2"
    ]
    assert switched, "нет EVENT_CALL_STATE с ids звонящего №2 — карта не переключится"
    assert switched[-1]["place_id"] == "P2"
    assert switched[-1]["call_id"] == "c2"


def test_ring_same_held_caller_ignored(controller):
    # Повторный ring того же держимого вызова (реплей FCM) — дедуп, не пере-hold.
    controller.handle_signal(_ring(call_id="c1", place="P1", ac="A1"))
    mgr = MagicMock()
    mgr.in_call = False
    mgr.holding = True
    controller._manager = mgr
    controller.handle_signal(_ring(call_id="c1", place="P1", ac="A1"))
    assert controller.current_call().call_id == "c1"
    assert controller._manager is mgr  # тот же manager, не переустановлен


def test_ring_ignored_during_active_call(controller):
    # Идёт разговор (in_call) — ring другого домофона НЕ рвёт текущий (одновременный
    # второй разговор вне scope A-89).
    controller.handle_signal(_ring(call_id="c1", place="P1", ac="A1"))
    mgr = MagicMock()
    mgr.in_call = True
    mgr.holding = False
    controller._manager = mgr
    controller.handle_signal(_ring(call_id="c2", place="P2", ac="A2"))
    assert controller.current_call().call_id == "c1"
    assert controller._manager is mgr


async def test_switch_caller_releases_old_and_reholds_new(controller):
    # Orchestrator: снять старый держимый (BYE/release) и поднять held нового вызова.
    controller.handle_signal(_ring(call_id="c1", place="P1", ac="A1"))
    old = MagicMock()
    old.in_call = False
    old.holding = True
    old.async_hangup = AsyncMock()
    controller._manager = old
    # ring нового домофона: sync-часть переставила _active→c2 и запланировала switch
    # (в hass-моке корутина закрыта) — прогоняем orchestrator напрямую.
    controller.handle_signal(_ring(call_id="c2", place="P2", ac="A2"))
    assert controller._manager is None  # sync-часть обнулила старый manager
    assert controller.current_call().call_id == "c2"  # _active уже под новый вызов
    with patch(_MGR_PATH) as MgrCls:
        newmgr = MgrCls.return_value
        newmgr.register_and_hold = AsyncMock(return_value=True)
        await controller._async_switch_caller(old)
    old.async_hangup.assert_awaited_once()  # старый held снят
    assert controller._manager is newmgr  # новый вызов держим


def test_switch_detaches_old_manager_callbacks(controller):
    # P1-B: поздний CANCEL/BYE старого держимого не должен затирать новый вызов.
    # Колбэки старого manager снимаются СИНХРОННО при детаче (окно между sync-детачем
    # и `async_hangup` в таске, где old._held ещё жив, закрыто).
    controller.handle_signal(_ring(call_id="c1", place="P1", ac="A1"))
    old = MagicMock()
    old.in_call = False
    old.holding = True
    controller._manager = old
    controller.handle_signal(_ring(call_id="c2", place="P2", ac="A2"))
    old.detach.assert_called_once()  # колбэки on_ended/on_cancelled старого сняты


async def test_answer_refused_without_active_call(controller):
    with pytest.raises(ServiceValidationError) as err:
        await controller.async_answer()
    assert err.value.translation_key == "no_active_call"
    controller._api.mint_sip_device.assert_not_called()


async def test_answer_refused_without_fcm_token():
    api = MagicMock()
    api.mint_sip_device = AsyncMock()
    c = DoorbellCallController(_hass(), api, lambda: None)
    c.handle_signal(_ring())
    with pytest.raises(HomeAssistantError) as err:
        await c.async_answer()
    assert err.value.translation_key == "answer_failed"
    api.mint_sip_device.assert_not_called()


async def test_answer_mints_for_active_call_and_drives_manager(controller):
    controller.handle_signal(_ring(place="PLACE", ac="AC"))
    with patch(_MGR_PATH) as MgrCls:
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.async_answer = AsyncMock(return_value=True)
        await controller.async_answer()

    # SipManager сконструирован с FCM-токеном (для REGISTER push-params).
    assert MgrCls.call_args.args[0] == "FCMTOK"
    # mint привязан к ids активного вызова (Call-ID binding).
    creds_factory = mgr.async_answer.await_args.args[0]
    creds = await creds_factory()
    controller._api.mint_sip_device.assert_awaited_once_with("PLACE", "AC")
    assert creds == {"login": "l", "password": "p", "realm": "r"}


async def test_answer_refused_when_already_in_call(controller):
    controller.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls:
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.async_answer = AsyncMock(return_value=True)
        await controller.async_answer()
        # второй answer при активном разговоре → отказ, новый mint не вызывается.
        mgr.in_call = True
        controller._api.mint_sip_device.reset_mock()
        with pytest.raises(ServiceValidationError) as err:
            await controller.async_answer()
        assert err.value.translation_key == "call_already_active"
        controller._api.mint_sip_device.assert_not_called()


async def test_answer_after_window_during_conversation_names_the_conversation(
    controller, freezer
):
    """Второй answer, дождавшийся лока после окна ответа, видит разговор.

    Окно ответа истекает, а разговор идёт: `current_call()` уже `None`.
    Проверка разговора стоит первой, иначе причина была бы «нет вызова»
    на экране, где идёт разговор."""
    from datetime import timedelta

    from custom_components.elektronny_gorod.const import (
        DOORBELL_CALL_WINDOW_FALLBACK_SEC,
    )

    controller.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls:
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.async_answer = AsyncMock(return_value=True)
        await controller.async_answer()
        mgr.in_call = True
        freezer.tick(timedelta(seconds=DOORBELL_CALL_WINDOW_FALLBACK_SEC + 1))
        assert controller.current_call() is None
        with pytest.raises(ServiceValidationError) as err:
            await controller.async_answer()
        assert err.value.translation_key == "call_already_active"


_CC = "custom_components.elektronny_gorod.sip.call_controller"


async def test_answer_with_go2rtc_sets_up_bridge():
    from custom_components.elektronny_gorod.sip.call_controller import (
        DoorbellCallController,
        Go2RtcConfig,
    )

    api = MagicMock()
    api.mint_sip_device = AsyncMock(return_value={"login": "l", "password": "p", "realm": "r"})
    c = DoorbellCallController(
        _hass(), api, lambda: "TOK", go2rtc=Go2RtcConfig("http://g:1984", {}, "127.0.0.1")
    )
    c.handle_signal(_ring())  # hold-таск закрыт (_hass) → answer идёт fallback-путём

    with patch(_MGR_PATH) as MgrCls, patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock()
        bridge.go2rtc_src = "http://1.2.3.4:40020"
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.async_answer = AsyncMock(return_value=True)
        await c.async_answer()

    bridge.start.assert_awaited_once()
    # Кадры гостя расходятся по приёмникам разговора; первый — мост (ADR-0018).
    on_downlink = mgr.async_answer.await_args.kwargs["on_downlink"]
    assert on_downlink == c._dispatch_downlink
    on_downlink(b"\xff" * 160)
    bridge.feed_downlink.assert_called_once_with(b"\xff" * 160)
    # upsert на accept не происходит — gw проверяется отсутствием патча put_call_stream; реальная проверка в test_call_camera.py


async def test_answer_degrades_when_bridge_fails_and_logs_the_cause(caplog):
    """A-160: мост не поднялся → разговор идёт без медиа, в логе — причина.

    На проде bind порта моста падал `Address in use`, а предупреждение не
    называло ошибку: причину пришлось искать снаружи, по сокетам хоста.
    """
    from custom_components.elektronny_gorod.sip.call_controller import (
        DoorbellCallController,
        Go2RtcConfig,
    )

    api = MagicMock()
    api.mint_sip_device = AsyncMock(return_value={"login": "l", "password": "p", "realm": "r"})
    c = DoorbellCallController(
        _hass(), api, lambda: "TOK", go2rtc=Go2RtcConfig("http://g:1984", {}, "127.0.0.1")
    )
    c.handle_signal(_ring())

    with patch(_MGR_PATH) as MgrCls, patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock(side_effect=OSError(errno.EADDRINUSE, "Address in use"))
        bridge.stop = AsyncMock()
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.async_answer = AsyncMock(return_value=True)
        with caplog.at_level(logging.WARNING):
            await c.async_answer()

    bridge.stop.assert_awaited_once()
    assert c._bridge is None
    mgr.async_answer.await_args.kwargs["on_downlink"](b"\xff" * 160)
    assert c.downlink_packets == 1  # degrade: первый приёмник — счётчик
    warnings = [
        r.getMessage() for r in caplog.records if "Аудио-мост не поднялся" in r.getMessage()
    ]
    assert len(warnings) == 1
    assert warnings[0].endswith(f"OSError: [Errno {errno.EADDRINUSE}] Address in use")


async def test_answer_without_go2rtc_uses_counter_sink(controller):
    # go2rtc=None → мост не поднимается, on_downlink = счётчик (degrade).
    controller.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls, patch(f"{_CC}.AudioBridge") as BridgeCls:
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.async_answer = AsyncMock(return_value=True)
        await controller.async_answer()
    BridgeCls.assert_not_called()
    mgr.async_answer.await_args.kwargs["on_downlink"](b"\xff" * 160)
    assert controller.downlink_packets == 1


# ---- P1-1: bridge teardown при неуспешном/упавшем accept (нет утечки ffmpeg) ----
def _go2rtc_controller():
    from custom_components.elektronny_gorod.sip.call_controller import (
        DoorbellCallController,
        Go2RtcConfig,
    )

    api = MagicMock()
    api.mint_sip_device = AsyncMock(
        return_value={"login": "l", "password": "p", "realm": "r"}
    )
    return DoorbellCallController(
        _hass(), api, lambda: "TOK", go2rtc=Go2RtcConfig("http://g:1984", {}, "127.0.0.1")
    )


async def test_answer_tears_down_bridge_when_accept_returns_false():
    # accept держимого вернул False (malformed SDP degrade) → мост закрыт, не течёт.
    c = _go2rtc_controller()
    c.handle_signal(_ring())
    held = _manager_mock(holding=True, in_call=False)
    held.accept = AsyncMock(return_value=False)
    c._manager = held

    with patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()
        with pytest.raises(HomeAssistantError) as err:
            await c.async_answer()

    assert err.value.translation_key == "answer_failed"
    bridge.stop.assert_awaited_once()  # мост закрыт на неуспешном accept
    assert c._bridge is None  # не сохранён → не течёт


async def test_answer_tears_down_bridge_when_accept_raises():
    # accept бросил (untrusted-SDP краш не пойман на нижнем слое) → мост всё равно
    # закрыт. Это страховка: даже если SipManager.accept регрессирует и кинет,
    # контроллер не должен утечь ffmpeg + HTTP-сервер AudioBridge.
    c = _go2rtc_controller()
    c.handle_signal(_ring())
    held = _manager_mock(holding=True, in_call=False)
    held.accept = AsyncMock(side_effect=ValueError("malformed SDP"))
    c._manager = held

    with patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()
        with pytest.raises(HomeAssistantError) as err:
            await c.async_answer()

    assert err.value.translation_key == "answer_failed"
    bridge.stop.assert_awaited_once()  # мост закрыт несмотря на исключение в accept
    assert c._bridge is None


async def test_guest_hanging_up_during_answer_ends_call_not_error():
    """Гость повесил трубку, пока поднимался мост, — вызов `ended`, не `error`.

    CANCEL с панели приходит, пока ответ ещё строит мост: держимое плечо
    уже отпущено, и `accept` ему отказывает. Раньше контроллер принимал
    этот отказ за сбой связи и после «Завершён» показывал «Ошибка» — на
    звонке, который просто закончился. Ресурсы попытки ответа при этом
    всё равно откатываются.
    """
    c = _go2rtc_controller()
    c.handle_signal(_ring())
    held = _manager_mock(holding=True, in_call=False)
    held.accept = AsyncMock(return_value=False)  # плечо отпущено CANCEL-ом
    c._manager = held

    async def _start_while_guest_hangs_up() -> None:
        c._on_ring_cancelled()  # CANCEL пришёл, пока мост поднимался

    with patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock(side_effect=_start_while_guest_hangs_up)
        bridge.stop = AsyncMock()
        with pytest.raises(ServiceValidationError) as err:
            await c.async_answer()

    assert err.value.translation_key == "call_ended_during_answer"
    assert _call_states(c._hass) == [
        CALL_STATE_RINGING, CALL_STATE_CONNECTING, CALL_STATE_ENDED,
    ]
    bridge.stop.assert_awaited_once()  # мост попытки не утёк
    assert c._bridge is None
    assert c._uplink_sink is None


async def test_hangup_tears_down_manager(controller):
    controller._manager = MagicMock()
    controller._manager.async_end = AsyncMock()
    mgr = controller._manager
    await controller.async_hangup()
    mgr.async_end.assert_awaited_once()
    assert controller._manager is None


async def test_hangup_during_answer_does_not_orphan_bridge():
    # Гонка B P2-1: пока async_answer внутри _answer_lock await-ит bridge.start
    # (self._bridge ещё None), параллельный async_hangup НЕ должен забрать teardown
    # раньше времени. Лок сериализует: answer завершает setup → присваивает мост →
    # потом hangup снимает его. Итог: bridge.stop вызван, _bridge is None (нет
    # orphaned ffmpeg + HTTP-listener :40020).
    c = _go2rtc_controller()
    c.handle_signal(_ring())

    started = asyncio.Event()
    release = asyncio.Event()

    async def _blocking_start() -> None:
        started.set()  # answer вошёл в _setup_audio_bridge
        await release.wait()  # держим окно гонки открытым

    held = MagicMock()
    held.holding = True
    held.in_call = False
    held.accept = AsyncMock(return_value=True)
    held.async_hangup = AsyncMock()
    held.async_end = AsyncMock()
    c._manager = held

    with patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock(side_effect=_blocking_start)
        bridge.stop = AsyncMock()

        answer_task = asyncio.create_task(c.async_answer())
        await started.wait()  # answer держит лок, висит на bridge.start
        hangup_task = asyncio.create_task(c.async_hangup())
        await asyncio.sleep(0)  # дать hangup попытаться войти (должен ждать лок)
        release.set()  # отпускаем bridge.start → answer достроит мост
        await asyncio.gather(answer_task, hangup_task)  # ответ состоялся

    bridge.stop.assert_awaited_once()  # мост снят hangup'ом (не утёк)
    assert c._bridge is None  # нет orphaned ffmpeg/порта


# ---- register-on-ring (ADR-0012) ----
async def test_ring_holds_via_register_and_hold():
    # ring → _async_hold_current регистрирует и держит INVITE (mint привязан к вызову).
    api = MagicMock()
    api.mint_sip_device = AsyncMock(return_value={"login": "l", "password": "p", "realm": "r"})
    c = DoorbellCallController(_hass(), api, lambda: "TOK")
    c.handle_signal(_ring(place="PLACE", ac="AC"))
    with patch(_MGR_PATH) as MgrCls:
        mgr = MgrCls.return_value
        mgr.register_and_hold = AsyncMock(return_value=True)
        await c._async_hold_current()
    mgr.register_and_hold.assert_awaited_once()
    assert mgr.register_and_hold.await_args.kwargs == {"fcm_call_id": "c1"}
    assert c._manager is mgr  # держим менеджер
    mint_factory = mgr.register_and_hold.await_args.args[0]
    await mint_factory()
    api.mint_sip_device.assert_awaited_once_with("PLACE", "AC")


async def test_answer_accepts_held_invite_without_reregister():
    # Держим INVITE → answer вызывает accept (быстрый путь), не async_answer.
    api = MagicMock()
    api.mint_sip_device = AsyncMock(return_value={"login": "l", "password": "p", "realm": "r"})
    c = DoorbellCallController(_hass(), api, lambda: "TOK")
    c.handle_signal(_ring())
    held = _manager_mock(holding=True, in_call=False)
    held.accept = AsyncMock(return_value=True)
    c._manager = held  # имитируем поднятый hold
    await c.async_answer()
    held.accept.assert_awaited_once()  # accept держимого INVITE
    held.async_answer.assert_not_called()  # без повторного register-on-answer


async def test_cancel_dismisses_screen():
    # _on_ring_cancelled → EVENT_SIP_CALL active=false (чистит хелпер) + снят менеджер.
    c = DoorbellCallController(_hass(), MagicMock(), lambda: "TOK")
    c._manager = MagicMock()
    c._on_ring_cancelled()
    assert c._manager is None
    c._hass.bus.async_fire.assert_called_with(EVENT_SIP_CALL, {"active": False})


def test_active_call_media_returns_camera_and_bridge():
    from custom_components.elektronny_gorod.sip.call_controller import (
        DoorbellCallController,
        Go2RtcConfig,
    )

    api = MagicMock()
    api.mint_sip_device = AsyncMock(return_value={"login": "l", "password": "p", "realm": "r"})
    c = DoorbellCallController(
        _hass(), api, lambda: "TOK",
        go2rtc=Go2RtcConfig("http://g:1984", {}, "127.0.0.1"),
        camera_resolver=lambda ac: "1013" if ac == "AC" else None,
    )
    c.handle_signal(_ring(ac="AC"))
    bridge = MagicMock()
    c._manager = MagicMock(); c._manager.in_call = True
    c._bridge = bridge
    cam_id, br = c.active_call_media()
    assert cam_id == "1013" and br is bridge


def test_active_call_media_none_when_no_call():
    c = DoorbellCallController(_hass(), MagicMock(), lambda: "TOK")
    assert c.active_call_media() is None


# ---- Phase C: uplink-микрофон wiring (ADR-0013, механизм #1) ----
async def test_hold_passes_uplink_provider_to_manager():
    # На hold SipManager получает uplink_provider=_pull_uplink (не тишина).
    api = MagicMock()
    api.mint_sip_device = AsyncMock(
        return_value={"login": "l", "password": "p", "realm": "r"}
    )
    c = DoorbellCallController(_hass(), api, lambda: "TOK")
    c.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls:
        mgr = MgrCls.return_value
        mgr.register_and_hold = AsyncMock(return_value=True)
        await c._async_hold_current()
    assert MgrCls.call_args.kwargs["uplink_provider"] == c._pull_uplink


async def test_answer_fallback_passes_uplink_provider_to_manager(controller):
    # Fallback register-on-answer тоже подводит uplink_provider к SipManager.
    controller.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls:
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.holding = False
        mgr.async_answer = AsyncMock(return_value=True)
        await controller.async_answer()
    assert MgrCls.call_args.kwargs["uplink_provider"] == controller._pull_uplink
    assert mgr.async_answer.await_args.kwargs["fcm_call_id"] == "c1"


def test_pull_uplink_returns_none_without_sink(controller):
    # Нет активного вызова (sink None) → провайдер отдаёт None (тишина-keepalive).
    assert controller._uplink_sink is None
    assert controller._pull_uplink() is None


def test_pull_uplink_returns_next_frame_from_sink(controller):
    sink = MagicMock()
    sink.next_frame.return_value = b"\xff" * 160
    controller._uplink_sink = sink
    assert controller._pull_uplink() == b"\xff" * 160
    sink.next_frame.assert_called_once()


def test_feed_uplink_feeds_sink_when_active(controller):
    sink = MagicMock()
    controller._uplink_sink = sink
    controller.feed_uplink(b"\x00\x01\x02\x03", 48000)
    sink.feed.assert_called_once_with(b"\x00\x01\x02\x03", 48000)


def test_feed_uplink_drops_when_no_sink(controller):
    # Нет активного вызова → feed дропается без исключения.
    assert controller._uplink_sink is None
    controller.feed_uplink(b"\x00\x01", 48000)  # не должно бросить


async def test_answer_creates_uplink_sink_with_downlink_pt():
    # На answer (с go2rtc) создаётся UplinkSink с тем же PT, что и downlink-мост.
    from custom_components.elektronny_gorod.sip.call_controller import (
        DoorbellCallController,
        Go2RtcConfig,
        _DOWNLINK_PT,
    )

    api = MagicMock()
    api.mint_sip_device = AsyncMock(
        return_value={"login": "l", "password": "p", "realm": "r"}
    )
    c = DoorbellCallController(
        _hass(), api, lambda: "TOK",
        go2rtc=Go2RtcConfig("http://g:1984", {}, "127.0.0.1"),
    )
    c.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls, patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.UplinkSink") as SinkCls:
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock()
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.holding = False
        mgr.async_answer = AsyncMock(return_value=True)
        await c.async_answer()

    SinkCls.assert_called_once_with(_DOWNLINK_PT)
    assert c._uplink_sink is SinkCls.return_value


async def test_uplink_sink_cleared_on_hangup(controller):
    controller._manager = MagicMock()
    controller._manager.async_end = AsyncMock()
    controller._uplink_sink = MagicMock()
    await controller.async_hangup()
    assert controller._uplink_sink is None


async def test_uplink_sink_cleared_on_audio_cleanup(controller):
    # on_ended от SipManager (remote BYE) тоже снимает sink.
    controller._uplink_sink = MagicMock()
    controller._schedule_audio_cleanup()
    assert controller._uplink_sink is None


async def test_uplink_sink_cleared_on_release_held():
    # _async_release_held (FCM ended при держимом) тоже снимает sink (не течёт).
    c = _go2rtc_controller()
    held = MagicMock()
    held.holding = True
    held.async_hangup = AsyncMock()
    c._manager = held
    c._uplink_sink = MagicMock()
    await c._async_release_held()
    assert c._uplink_sink is None
    held.async_hangup.assert_awaited_once()
    assert c._manager is None


async def test_uplink_sink_cleared_on_ring_cancelled(controller):
    controller._uplink_sink = MagicMock()
    controller._on_ring_cancelled()
    assert controller._uplink_sink is None


async def test_uplink_sink_cleared_when_accept_fails():
    # accept вернул False → sink снят (не течёт в следующий вызов).
    c = _go2rtc_controller()
    c.handle_signal(_ring())
    held = _manager_mock(holding=True, in_call=False)
    held.accept = AsyncMock(return_value=False)
    c._manager = held

    with patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()
        with pytest.raises(HomeAssistantError) as err:
            await c.async_answer()

    assert err.value.translation_key == "answer_failed"
    assert c._uplink_sink is None


# ---- Slice 3a: публикация состояния вызова (EVENT_CALL_STATE) ----
def test_call_state_ringing_emitted_on_ring():
    c = DoorbellCallController(_hass(), MagicMock(), lambda: "TOK")
    c.handle_signal(_ring(place="P", ac="A", call_id="c1"))
    payloads = _call_state_payloads(c._hass)
    assert payloads, "EVENT_CALL_STATE не опубликован на ring"
    last = payloads[-1]
    assert last["state"] == CALL_STATE_RINGING
    assert last["access_control_id"] == "A"
    assert last["place_id"] == "P"
    assert last["call_id"] == "c1"


def test_call_state_ended_emitted_on_fcm_ended():
    c = DoorbellCallController(_hass(), MagicMock(), lambda: "TOK")
    c.handle_signal(_ring(ac="A", call_id="c1"))
    c.handle_signal(_ended(ac="A", call_id="c1"))
    assert _call_states(c._hass)[-1] == CALL_STATE_ENDED


async def test_call_state_connecting_then_active_on_answer(controller):
    controller.handle_signal(_ring())
    with patch(_MGR_PATH) as MgrCls:
        mgr = MgrCls.return_value
        mgr.in_call = False
        mgr.holding = False
        mgr.async_answer = AsyncMock(return_value=True)
        await controller.async_answer()
    states = _call_states(controller._hass)
    assert CALL_STATE_CONNECTING in states
    assert states[-1] == CALL_STATE_ACTIVE
    active = [p for p in _call_state_payloads(controller._hass)
              if p["state"] == CALL_STATE_ACTIVE][-1]
    assert active["started_at"] is not None  # таймер длительности отсчитывается отсюда


async def test_call_state_ended_on_hangup(controller):
    controller.handle_signal(_ring())
    controller._manager = MagicMock()
    controller._manager.async_end = AsyncMock()
    await controller.async_hangup()
    assert _call_states(controller._hass)[-1] == CALL_STATE_ENDED


async def test_call_state_error_emitted_when_accept_raises():
    c = _go2rtc_controller()
    c.handle_signal(_ring())
    held = _manager_mock(holding=True, in_call=False)
    held.accept = AsyncMock(side_effect=ValueError("malformed SDP"))
    c._manager = held
    with patch(f"{_CC}.AudioBridge") as BridgeCls, patch(
        f"{_CC}.detect_lan_ip", return_value="1.2.3.4"
    ), patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession"
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()
        with pytest.raises(HomeAssistantError) as err:
            await c.async_answer()
    assert err.value.translation_key == "answer_failed"
    assert CALL_STATE_ERROR in _call_states(c._hass)


def test_call_state_dedup_consecutive_ended():
    # Несколько terminal-путей (ended FCM → release held) не плодят дубль ended.
    c = DoorbellCallController(_hass(), MagicMock(), lambda: "TOK")
    c.handle_signal(_ring(ac="A", call_id="c1"))
    c.handle_signal(_ended(ac="A", call_id="c1"))
    ended_count = _call_states(c._hass).count(CALL_STATE_ENDED)
    assert ended_count == 1


# ---- ring-таймаут окна ответа + сброс терминальных фаз в idle (A-72) ----
# Баг: `ringing` держится, пока не придёт FCM `ended`. Если held не поднялся
# (degrade) или `ended` не пришёл (неотвеченный звонок / протухший реплей
# FCM-очереди после рестарта HA) — фаза залипает. Плюс `ended`/`error` не
# возвращаются в `idle` (терминал висит). Диагностика: логи прод-HA 2026-07-06.


def test_ring_schedules_answer_window_timeout(controller):
    # На `ring` планируется страховочный таймаут окна ответа.
    controller.handle_signal(_ring())
    controller._hass.loop.call_later.assert_called()
    delay = controller._hass.loop.call_later.call_args.args[0]
    # ≈ окно ответа (35с) + грейс; в любом случае положительный.
    assert delay > 0


def test_ring_expiry_ends_unanswered_ringing(controller):
    # Окно ответа истекло, никто не ответил, held не поднят → таймаут завершает
    # зависший `ringing` (ended), current_call сбрасывается.
    controller.handle_signal(_ring())
    assert _call_states(controller._hass)[-1] == CALL_STATE_RINGING
    controller._on_ring_expired()
    assert CALL_STATE_ENDED in _call_states(controller._hass)
    assert controller.current_call() is None


def test_ring_expiry_noop_after_answered(controller):
    # Если вызов уже отвечен (active) — таймаут окна ответа ничего не завершает.
    controller.handle_signal(_ring())
    controller._call_state = CALL_STATE_ACTIVE  # эмулируем состоявшийся ответ
    before = _call_states(controller._hass).count(CALL_STATE_ENDED)
    controller._on_ring_expired()
    assert _call_states(controller._hass).count(CALL_STATE_ENDED) == before


def test_stale_ring_past_deadline_ignored(controller):
    # Протухший `ring` (дедлайн уже в прошлом — реплей FCM-очереди после рестарта)
    # игнорируется: фаза `ringing` не публикуется, current_call пуст.
    past = (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()
    controller.handle_signal(_ring(invalidated=past))
    assert CALL_STATE_RINGING not in _call_states(controller._hass)
    assert controller.current_call() is None


def test_ended_resets_to_idle(controller):
    # `ended` не залипает: по таймеру состояние возвращается в `idle`.
    controller.handle_signal(_ring())
    controller.handle_signal(_ended())
    assert _call_states(controller._hass)[-1] == CALL_STATE_ENDED
    controller._on_idle_reset()
    assert _call_states(controller._hass)[-1] == CALL_STATE_IDLE
    assert controller.current_call() is None


def test_new_ring_cancels_pending_idle_reset(controller):
    # Новый звонок отменяет отложенный idle-reset прошлого — не клобберит `ringing`.
    controller.handle_signal(_ring(call_id="c1"))
    controller.handle_signal(_ended(call_id="c1"))
    controller.handle_signal(_ring(call_id="c2"))
    assert _call_states(controller._hass)[-1] == CALL_STATE_RINGING
    controller._on_idle_reset()  # state=ringing → no-op
    assert _call_states(controller._hass)[-1] == CALL_STATE_RINGING
    assert controller.current_call() is not None


# ---- cross-call guard (гонка двух звонков, прод 2026-07-08) ----
# Баг: один контроллер обслуживает все домофоны; запоздавший `ended` первого
# (сброшенного по таймауту) звонка приходил во время второго → снимал активный
# вызов другого домофона → «Завершён» на живом разговоре («Говорите» на панели).


def test_ended_for_other_doorbell_does_not_end_active(controller):
    # Активный вызов домофона B; прилетает `ended` домофона A (другой call_id+ac).
    controller.handle_signal(_ring(call_id="c2", ac="B"))
    assert _call_states(controller._hass)[-1] == CALL_STATE_RINGING
    before = _call_states(controller._hass).count(CALL_STATE_ENDED)
    controller.handle_signal(_ended(call_id="c1", ac="A"))
    # Активный вызов B не завершён чужим `ended`.
    assert _call_states(controller._hass).count(CALL_STATE_ENDED) == before
    assert controller.current_call() is not None


def test_ended_matching_call_id_ends_active(controller):
    controller.handle_signal(_ring(call_id="c1", ac="A"))
    controller.handle_signal(_ended(call_id="c1", ac="A"))
    assert _call_states(controller._hass)[-1] == CALL_STATE_ENDED
    assert controller.current_call() is None


def test_ended_null_call_id_same_doorbell_still_ends(controller):
    # `ended` без call_id, но тот же домофон (ac совпал) → завершает (одиночный кейс не сломан).
    controller.handle_signal(_ring(call_id="c1", ac="A"))
    controller.handle_signal(
        {"event_type": "ended", "place_id": "P", "access_control_id": "A", "attributes": {}}
    )
    assert _call_states(controller._hass)[-1] == CALL_STATE_ENDED
    assert controller.current_call() is None


async def test_hangup_clears_active_immediately(controller):
    # `_active` сбрасывается сразу на hangup (не висит до idle-reset → не путает след. звонок).
    controller.handle_signal(_ring())
    controller._manager = MagicMock()
    controller._manager.async_end = AsyncMock()
    await controller.async_hangup()
    assert controller.current_call() is None


# ─── Отбой сообщает, было ли что снимать ────────────────────────────────────


async def test_hangup_reports_nothing_to_tear_down(controller) -> None:
    """На покое отбой честно говорит, что снимать было нечего.

    По этому ответу сервис решает, отказать пользователю или промолчать.
    """
    assert await controller.async_hangup() is False


async def test_hangup_reports_a_dismissed_ringing_call(controller) -> None:
    """Отклонённый звонок — это тоже «было что снимать»."""
    controller.handle_signal(_ring())

    assert await controller.async_hangup() is True


async def test_hangup_reports_a_live_conversation_past_the_window(
    controller,
) -> None:
    """Разговор с истёкшим окном ответа снимать есть что.

    Дедлайн приходит от оператора при звонке и на ответ не продлевается.
    Судить о живости разговора по нему нельзя: `current_call()` уже пуст, а
    мост и микрофон работают. Именно на этой подмене строилась регрессия,
    из-за которой кнопка «Завершить» переставала работать.
    """
    controller.handle_signal(_ring())
    manager = MagicMock(async_end=AsyncMock())
    controller._manager = manager
    controller._active = None  # окно ответа истекло, разговор продолжается

    assert controller.current_call() is None, "предпосылка: окно закрыто"
    assert await controller.async_hangup() is True
    manager.async_end.assert_awaited_once()


# ─── Удержание вызова: условия, при которых оно не начинается ───────────────


async def test_hold_skipped_when_a_call_is_already_held(controller) -> None:
    """Второй звонок не поднимает вторую регистрацию поверх первой."""
    controller.handle_signal(_ring())
    controller._manager = MagicMock()

    await controller._async_hold_current()

    assert controller._manager is not None


async def test_hold_skipped_without_a_ringing_call(controller) -> None:
    """Держать нечего — регистрацию не поднимаем."""
    await controller._async_hold_current()

    assert controller._manager is None


async def test_hold_skipped_without_a_push_token(controller) -> None:
    """Без push-токена регистрация невозможна — деградируем молча для SIP.

    Токен нужен оператору, чтобы связать регистрацию с этим устройством;
    без него попытка обречена, и тратить на неё окно ответа незачем.
    """
    from custom_components.elektronny_gorod.sip.call_controller import (
        DoorbellCallController,
    )

    api = MagicMock()
    api.mint_sip_device = AsyncMock(return_value={})
    c = DoorbellCallController(_hass(), api, lambda: None)
    c.handle_signal(_ring())

    await c._async_hold_current()

    assert c._manager is None


async def test_media_is_absent_without_a_bridge(controller) -> None:
    """Пока моста нет, экрану вызова отдавать нечего."""
    controller.handle_signal(_ring())

    assert controller.active_call_media() is None


async def test_release_of_a_held_call_is_idempotent(controller) -> None:
    """Снять держимый вызов дважды безопасно — сигналы приходят с двух сторон."""
    controller._manager = MagicMock(holding=True, async_hangup=AsyncMock())

    await controller._async_release_held()
    await controller._async_release_held()

    assert controller._manager is None


async def test_downlink_counts_the_first_packet(controller) -> None:
    """Первый принятый пакет отмечается — по нему видно, что звук пошёл.

    Без этой отметки в журнале нельзя отличить «гость молчит» от «звук не
    доходит вовсе».
    """
    controller.downlink_packets = 0

    controller._on_downlink(b"\xff" * 160)

    assert controller.downlink_packets == 1


async def test_hangup_ends_a_ringing_call_that_never_got_a_sip_leg(controller):
    """Отклонение гасит звонок и тогда, когда SIP-плечо не поднялось.

    Ветка degrade штатная: не готов FCM-токен или не удался REGISTER/hold —
    экран вызова живёт от FCM, а SIP-менеджера нет вовсе. Раньше `ended` и
    `EVENT_SIP_CALL(active=false)` стояли под «есть менеджер», поэтому отбой
    отчитывался успехом, ничего не погасив: карточка продолжала звонить с
    обратным отсчётом до ring-таймаута, а второе нажатие отвечало «нет
    вызова» — на экране, где вызов виден.
    """
    controller.handle_signal(_ring())
    assert controller._manager is None, "ветка degrade: SIP-плеча нет"
    controller._hass.bus.async_fire.reset_mock()

    assert await controller.async_hangup() is True

    assert _call_states(controller._hass)[-1] == CALL_STATE_ENDED
    assert any(
        call.args[0] == EVENT_SIP_CALL and call.args[1] == {"active": False}
        for call in controller._hass.bus.async_fire.call_args_list
    ), "экран вызова не погашен"
    assert await controller.async_hangup() is False, "снимать больше нечего"


# ─── «Отклонить» и открытие двери завершают вызов на панели (A-120) ─────────


def _collecting_controller() -> tuple[DoorbellCallController, list]:
    """Контроллер, у которого `async_create_task` копит корутины, а не закрывает."""
    tasks: list = []
    hass = MagicMock()
    hass.async_create_task = lambda coro, *a, **k: tasks.append(coro)
    api = MagicMock()
    return DoorbellCallController(hass, api, lambda: "FCMTOK"), tasks


def _drop_tasks(tasks: list) -> None:
    """Закрыть накопленные корутины (hold-таск ring) и очистить список."""
    for coro in tasks:
        coro.close()
    tasks.clear()


def _manager_mock(**attrs) -> MagicMock:
    manager = MagicMock(**attrs)
    manager.async_end = AsyncMock()
    manager.async_hangup = AsyncMock()
    return manager


async def test_hangup_ends_ringing_at_panel(controller):
    """Пользовательский «Отклонить» снимает вызов через `async_end` (на панели)."""
    controller.handle_signal(_ring())
    manager = _manager_mock(holding=True, in_call=False)
    controller._manager = manager

    await controller.async_hangup()

    manager.async_end.assert_awaited_once()
    manager.async_hangup.assert_not_awaited()


async def test_hangup_without_end_ringing_releases_silently(controller):
    """Выгрузка записи отпускает вызов молча — панель не трогаем."""
    controller.handle_signal(_ring())
    manager = _manager_mock(holding=True, in_call=False)
    controller._manager = manager

    assert await controller.async_hangup(end_ringing=False) is True

    manager.async_hangup.assert_awaited_once()
    manager.async_end.assert_not_awaited()
    assert controller.current_call() is None


async def test_door_opened_for_ringing_panel_hangs_up():
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A"))
    _drop_tasks(tasks)  # ring ставит hold-таск; здесь важен только таск открытия
    manager = _manager_mock(holding=True, in_call=False)
    c._manager = manager

    c.handle_door_opened("A")

    assert len(tasks) == 1
    await tasks[0]
    manager.async_end.assert_awaited_once()
    manager.async_hangup.assert_not_awaited()
    assert c.current_call() is None
    assert _call_states(c._hass)[-1] == CALL_STATE_ENDED


async def test_door_opened_for_other_panel_is_ignored():
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A"))
    _drop_tasks(tasks)

    c.handle_door_opened("B")

    assert tasks == []
    assert c.current_call() is not None


def test_door_opened_without_call_is_ignored():
    c, tasks = _collecting_controller()

    c.handle_door_opened("A")

    assert tasks == []


async def test_door_opened_during_conversation_hangs_up():
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A"))
    _drop_tasks(tasks)
    manager = _manager_mock(holding=False, in_call=True)
    c._manager = manager

    c.handle_door_opened("A")

    assert len(tasks) == 1
    await tasks[0]
    manager.async_end.assert_awaited_once()


async def test_fcm_ended_while_holding_releases_silently(controller):
    """Конец вызова по FCM отпускает держимый молча: панель уже закончила сама."""
    controller.handle_signal(_ring(call_id="c1"))
    manager = _manager_mock(in_call=False, holding=True)
    controller._manager = manager

    await controller._async_release_held()

    manager.async_hangup.assert_awaited_once()
    manager.async_end.assert_not_awaited()


async def test_switch_caller_releases_old_silently(controller):
    """Смена звонящего отпускает старый вызов молча, без `200 OK → BYE`."""
    old = _manager_mock()
    controller._async_hold_current = AsyncMock()

    await controller._async_switch_caller(old)

    old.async_hangup.assert_awaited_once()
    old.async_end.assert_not_awaited()


async def test_ring_of_other_panel_during_hangup_survives():
    """Звонок другой панели, пришедший пока отбой ждёт ACK, не теряется.

    Держимый вызов гасится через `200 OK` → ожидание `ACK` (до двух секунд).
    FCM `ring` панели B в это окно ставит новый активный вызов; отбой панели A,
    закончив ожидание, не должен гасить и забывать звонок B — иначе B звонит
    на панели, а HA его уже не видит.
    """
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    gate = asyncio.Event()
    manager = _manager_mock(holding=True, in_call=False)
    manager.async_end = AsyncMock(side_effect=gate.wait)
    c._manager = manager

    hangup = asyncio.create_task(c.async_hangup())
    await asyncio.sleep(0)
    assert manager.async_end.called, "предпосылка: отбой ждёт ACK"
    c.handle_signal(_ring(ac="B", call_id="c2"))
    _drop_tasks(tasks)  # hold-таск B здесь не нужен
    c._hass.bus.async_fire.reset_mock()
    gate.set()

    assert await hangup is True

    call = c.current_call()
    assert call is not None and call.call_id == "c2", "звонок B потерян"
    fired = c._hass.bus.async_fire.call_args_list
    assert _call_states(c._hass) == [], "вызову B выставлен «Завершён»"
    assert not any(cl.args[0] == EVENT_SIP_CALL for cl in fired), "экран B погашен"


async def test_ring_of_other_panel_during_hangup_keeps_old_call_ended():
    """«Завершён» уходит за отклонённый вызов A — с его идентификаторами."""
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    gate = asyncio.Event()
    manager = _manager_mock(holding=True, in_call=False)
    manager.async_end = AsyncMock(side_effect=gate.wait)
    c._manager = manager

    hangup = asyncio.create_task(c.async_hangup())
    await asyncio.sleep(0)
    c.handle_signal(_ring(ac="B", call_id="c2"))
    _drop_tasks(tasks)
    gate.set()
    await hangup

    ended = [
        p["call_id"] for p in _call_state_payloads(c._hass) if p["state"] == CALL_STATE_ENDED
    ]
    assert ended == ["c1"]


async def test_hangup_releases_held_call_left_without_a_ring(controller):
    """Держимый вызов без активного звонка отпускается молча, без ответа панели.

    Так бывает, когда FCM `ended` пришёл, пока шли REGISTER/INVITE: вызов уже
    закончился, держимое плечо осталось. Отвечать `200 OK` на уже завершённый
    вызов нельзя — отбой только освобождает порт.
    """
    manager = _manager_mock(holding=True, in_call=False)
    controller._manager = manager
    assert controller._active is None, "предпосылка: активного звонка нет"

    assert await controller.async_hangup() is True

    manager.async_hangup.assert_awaited_once()
    manager.async_end.assert_not_awaited()


async def test_hangup_cleans_up_when_ending_at_panel_fails(controller):
    """Сбой сети при сбросе на панели не оставляет карточку звонить.

    Ошибка всплывает вызывающему, но экран гаснет, вызов забыт, мост снят.
    """
    controller.handle_signal(_ring())
    manager = _manager_mock(holding=True, in_call=False)
    manager.async_end.side_effect = OSError("sendto")
    controller._manager = manager
    bridge = MagicMock(stop=AsyncMock())
    controller._bridge = bridge

    with pytest.raises(OSError):
        await controller.async_hangup()

    assert controller.current_call() is None
    assert _call_states(controller._hass)[-1] == CALL_STATE_ENDED
    assert any(
        cl.args[0] == EVENT_SIP_CALL and cl.args[1] == {"active": False}
        for cl in controller._hass.bus.async_fire.call_args_list
    ), "экран вызова не погашен"
    bridge.stop.assert_awaited_once()


async def test_queued_door_open_does_not_end_the_next_caller():
    """Открытие двери A, ждущее лок, не гасит звонок панели B, пришедший за это время.

    Лок держит hold-таск A (REGISTER/INVITE — до десятка секунд). Пока отбой
    по открытию двери стоит в очереди, звонит панель B. Отбой — про вызов A:
    выставлять «Завершён» вызову B, забывать его и трогать SIP-плечо нельзя.
    """
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    await c._answer_lock.acquire()  # hold-таск A ещё держит лок
    c.handle_door_opened("A")
    assert len(tasks) == 1
    door_open = asyncio.create_task(tasks.pop())
    await asyncio.sleep(0)
    c.handle_signal(_ring(ac="B", call_id="c2"))
    _drop_tasks(tasks)  # hold-таск B здесь не нужен
    manager = _manager_mock(holding=True, in_call=False)
    c._manager = manager  # hold завершился, плечо уже не отличить по вызову
    c._hass.bus.async_fire.reset_mock()
    c._answer_lock.release()

    assert await door_open is False

    call = c.current_call()
    assert call is not None and call.call_id == "c2", "звонок B потерян"
    assert _call_states(c._hass) == [], "вызову B выставлен «Завершён»"
    fired = c._hass.bus.async_fire.call_args_list
    assert not any(cl.args[0] == EVENT_SIP_CALL for cl in fired), "экран B погашен"
    manager.async_end.assert_not_awaited()
    manager.async_hangup.assert_not_awaited()
    assert c._manager is manager


async def test_duplicate_ring_of_call_being_ended_is_ignored():
    """Повторный FCM `ring` отклоняемого вызова не оживляет его.

    Пока отбой ждёт ACK, менеджер уже забран, и дубль `ring` того же вызова
    выглядел бы новым звонком: карточка снова звонила бы до ring-таймаута, а
    HA слал бы лишний REGISTER.
    """
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    gate = asyncio.Event()
    manager = _manager_mock(holding=True, in_call=False)
    manager.async_end = AsyncMock(side_effect=gate.wait)
    c._manager = manager

    hangup = asyncio.create_task(c.async_hangup())
    await asyncio.sleep(0)
    assert manager.async_end.called, "предпосылка: отбой ждёт ACK"
    c.handle_signal(_ring(ac="A", call_id="c1"))

    assert tasks == [], "дубль поставил hold-таск"
    gate.set()
    assert await hangup is True

    assert c.current_call() is None
    states = _call_states(c._hass)
    assert CALL_STATE_RINGING not in states[states.index(CALL_STATE_ENDED):]


async def test_ring_after_hangup_is_a_new_call():
    """Отметка «вызов завершается» живёт только на время отбоя.

    Новый `ring` с теми же идентификаторами после отбоя — снова звонок.
    """
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    c._manager = _manager_mock(holding=True, in_call=False)
    await c.async_hangup()

    c.handle_signal(_ring(ac="A", call_id="c1"))

    assert c.current_call() is not None
    assert len(tasks) == 1, "hold-таск нового вызова не поставлен"
    _drop_tasks(tasks)


# ─── Плечо ставится только для всё ещё активного вызова (A-120) ─────────────


def _gated_manager(gate: asyncio.Event, method: str) -> MagicMock:
    """Мок SipManager: `method` (hold/answer) ждёт `gate`, затем успех."""
    manager = _manager_mock(holding=True, in_call=False)

    async def _wait(*_a, **_k) -> bool:
        await gate.wait()
        return True

    setattr(manager, method, AsyncMock(side_effect=_wait))
    return manager


async def test_stale_hold_leg_released_when_other_panel_rings():
    """Звонок панели B во время REGISTER/INVITE панели A: плечо A не ставится.

    Иначе карточка показывает B, а «Принять» отвечает держимому INVITE A,
    hold-таймаут A гасит B, а открытие двери A не находит своего вызова.
    """
    c, tasks = _collecting_controller()
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "register_and_hold")
    mgr_b = _manager_mock(holding=True, in_call=False)
    mgr_b.register_and_hold = AsyncMock(return_value=True)
    with patch(_MGR_PATH, side_effect=[mgr_a, mgr_b]):
        c.handle_signal(_ring(ac="A", call_id="c1"))
        hold_a = asyncio.create_task(tasks.pop())
        await asyncio.sleep(0)
        assert mgr_a.register_and_hold.called, "предпосылка: hold A ждёт сеть"
        c.handle_signal(_ring(ac="B", call_id="c2"))
        hold_b = asyncio.create_task(tasks.pop())
        gate.set()
        await hold_a

        mgr_a.async_hangup.assert_awaited_once()
        mgr_a.async_end.assert_not_awaited()
        assert c._manager is not mgr_a, "поставлено плечо сменившегося вызова"

        await hold_b

    assert c._manager is mgr_b, "вызов B не удержан"
    call = c.current_call()
    assert call is not None and call.call_id == "c2"


async def test_stale_hold_leg_released_after_fcm_ended():
    """FCM `ended` во время REGISTER/INVITE: плечо отпускается молча, не висит."""
    c, tasks = _collecting_controller()
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "register_and_hold")
    with patch(_MGR_PATH, return_value=mgr_a):
        c.handle_signal(_ring(ac="A", call_id="c1"))
        hold_a = asyncio.create_task(tasks.pop())
        await asyncio.sleep(0)
        c.handle_signal(_ended(ac="A", call_id="c1"))
        assert tasks == [], "предпосылка: снимать ещё нечего"
        gate.set()
        await hold_a

    mgr_a.async_hangup.assert_awaited_once()
    mgr_a.async_end.assert_not_awaited()
    assert c._manager is None


async def test_door_open_queued_behind_hold_ends_call_at_panel():
    """Открытие двери, ждущее hold того же вызова, гасит его на панели."""
    c, tasks = _collecting_controller()
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "register_and_hold")
    with patch(_MGR_PATH, return_value=mgr_a):
        c.handle_signal(_ring(ac="A", call_id="c1"))
        hold_a = asyncio.create_task(tasks.pop())
        await asyncio.sleep(0)
        c.handle_door_opened("A")
        door_open = asyncio.create_task(tasks.pop())
        gate.set()
        await hold_a

    assert await door_open is True
    mgr_a.async_end.assert_awaited_once()
    mgr_a.async_hangup.assert_not_awaited()
    assert c._manager is None
    assert c.current_call() is None


async def test_fallback_answer_keeps_call_when_other_panel_rings():
    """Звонок панели B во время ответа без held-плеча не перехватывает разговор A.

    Разговор с A уже поднят — это вызов, который принял пользователь. Звонок
    другой панели во время разговора игнорируется, как и в `handle_signal`.
    """
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)  # hold не поднялся — ответ пойдёт через fallback
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "async_answer")
    with patch(_MGR_PATH, return_value=mgr_a):
        answer = asyncio.create_task(c.async_answer())
        await asyncio.sleep(0)
        assert mgr_a.async_answer.called, "предпосылка: ответ ждёт сеть"
        c.handle_signal(_ring(ac="B", call_id="c2"))
        _drop_tasks(tasks)
        gate.set()
        await answer

    call = c.current_call()
    assert call is not None and call.call_id == "c1", "разговор приписан звонку B"
    active = [p for p in _call_state_payloads(c._hass) if p["state"] == CALL_STATE_ACTIVE]
    assert [p["call_id"] for p in active] == ["c1"]
    mgr_a.in_call = True
    c.handle_door_opened("A")
    assert len(tasks) == 1, "открытие двери A не нашло свой разговор"
    await tasks.pop()
    mgr_a.async_end.assert_awaited_once()


async def test_fallback_answer_keeps_call_after_fcm_ended():
    """FCM `ended` во время ответа без held-плеча не отвязывает поднятый разговор."""
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "async_answer")
    with patch(_MGR_PATH, return_value=mgr_a):
        answer = asyncio.create_task(c.async_answer())
        await asyncio.sleep(0)
        c.handle_signal(_ended(ac="A", call_id="c1"))
        gate.set()
        await answer

    call = c.current_call()
    assert call is not None and call.call_id == "c1"
    assert c._manager is mgr_a


# ─── Звонок во время ответа не перехватывает принимаемый вызов (A-120) ──────


def _answering_controller(gate: asyncio.Event, window: str):
    """Контроллер с держимым вызовом A, ответ на который застрял в окне `window`.

    `bridge` — подъём аудио-моста (плечо ещё `holding`); `accept` — внутри
    `SipManager.accept` (`_held` уже забран: ни `holding`, ни `in_call`).
    """
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    held = _manager_mock(holding=True, in_call=False)
    held.detach = MagicMock()
    c._manager = held
    real_setup = c._setup_audio_bridge

    async def _setup(call):
        if window == "bridge":
            await gate.wait()
        return await real_setup(call)

    async def _accept(**_k) -> bool:
        held.holding = False
        if window == "accept":
            await gate.wait()
        held.in_call = True
        return True

    c._setup_audio_bridge = _setup
    held.accept = AsyncMock(side_effect=_accept)
    return c, tasks, held


@pytest.mark.parametrize("window", ["bridge", "accept"])
async def test_ring_of_other_panel_during_answer_is_ignored(window):
    """Звонок панели B во время ответа A не уходит в смену звонящего.

    Иначе смена отвязывает и снимает принимаемое плечо A, мост и страховка
    разговора остаются сиротами, а «Разговор» уходит с идентификаторами B.
    """
    gate = asyncio.Event()
    c, tasks, held = _answering_controller(gate, window)
    answer = asyncio.create_task(c.async_answer())
    await asyncio.sleep(0)
    assert _call_states(c._hass)[-1] == CALL_STATE_CONNECTING, "предпосылка: ответ идёт"

    c.handle_signal(_ring(ac="B", call_id="c2"))

    assert tasks == [], "звонок B поставил смену звонящего"
    gate.set()
    await answer
    held.detach.assert_not_called()
    held.async_hangup.assert_not_awaited()
    held.async_end.assert_not_awaited()
    assert c._manager is held
    assert c.current_call().call_id == "c1"
    payloads = _call_state_payloads(c._hass)
    assert [p["call_id"] for p in payloads if p["state"] == CALL_STATE_RINGING] == ["c1"]
    assert [p["call_id"] for p in payloads if p["state"] == CALL_STATE_ACTIVE] == ["c1"]


async def test_ring_of_other_panel_during_fallback_answer_is_ignored():
    """Ответ без held-плеча: звонок B не поднимает `ringing` и hold на фикс-порту."""
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "async_answer")
    with patch(_MGR_PATH, return_value=mgr_a):
        answer = asyncio.create_task(c.async_answer())
        await asyncio.sleep(0)
        assert mgr_a.async_answer.called, "предпосылка: ответ ждёт сеть"

        c.handle_signal(_ring(ac="B", call_id="c2"))

        assert tasks == [], "звонок B поставил hold"
        gate.set()
        await answer

    payloads = _call_state_payloads(c._hass)
    assert [p["call_id"] for p in payloads if p["state"] == CALL_STATE_RINGING] == ["c1"]
    assert c.current_call().call_id == "c1"


async def test_duplicate_ring_during_fallback_answer_is_ignored():
    """Дубль `ring` принимаемого вызова не возвращает карточку в `ringing`."""
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "async_answer")
    with patch(_MGR_PATH, return_value=mgr_a):
        answer = asyncio.create_task(c.async_answer())
        await asyncio.sleep(0)

        c.handle_signal(_ring(ac="A", call_id="c1"))

        assert tasks == [], "дубль поставил hold"
        gate.set()
        await answer

    assert _call_states(c._hass) == [
        CALL_STATE_RINGING, CALL_STATE_CONNECTING, CALL_STATE_ACTIVE,
    ]


async def test_stale_hold_leg_released_after_ring_expiry():
    """Окно ответа истекло во время REGISTER/INVITE: плечо отпускается молча."""
    c, tasks = _collecting_controller()
    gate = asyncio.Event()
    mgr_a = _gated_manager(gate, "register_and_hold")
    with patch(_MGR_PATH, return_value=mgr_a):
        c.handle_signal(_ring(ac="A", call_id="c1"))
        hold_a = asyncio.create_task(tasks.pop())
        await asyncio.sleep(0)
        c._on_ring_expired()
        assert c._active is None, "предпосылка: ring-таймаут снял вызов"
        gate.set()
        await hold_a

    mgr_a.async_hangup.assert_awaited_once()
    mgr_a.async_end.assert_not_awaited()
    assert c._manager is None


async def test_ring_after_cancelled_answer_is_not_ignored():
    """Прерванный ответ (отмена задачи сервиса) не глушит следующие звонки и сбрасывает `connecting`.

    После отмены фаза выходит из `connecting` в `error`, а лок отпущен.
    """
    gate = asyncio.Event()
    c, tasks, _held = _answering_controller(gate, "accept")
    answer = asyncio.create_task(c.async_answer())
    await asyncio.sleep(0)
    answer.cancel()
    with pytest.raises(asyncio.CancelledError):
        await answer
    assert _call_states(c._hass)[-1] == CALL_STATE_ERROR, "фаза вышла из connecting"

    c.handle_signal(_ring(ac="B", call_id="c2"))

    assert len(tasks) == 1, "звонок B после прерванного ответа проигнорирован"
    _drop_tasks(tasks)
    assert c.current_call().call_id == "c2"


async def test_answer_cancel_during_bridge_start_stops_bridge_and_clears_sink():
    """A-122: отмена async_answer во время bridge.start() останавливает мост, sink и выходит из connecting."""
    c, tasks = _collecting_controller()
    c._go2rtc = MagicMock(base_url="http://127.0.0.1:1984", headers={})
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)

    started = asyncio.Event()
    never = asyncio.Event()

    async def _hang():
        started.set()
        await never.wait()

    with (
        patch(f"{_CC}.detect_lan_ip", return_value="192.0.2.10"),
        patch(f"{_CC}.AudioBridge") as BridgeCls,
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock(side_effect=_hang)
        bridge.stop = AsyncMock()

        answer = asyncio.create_task(c.async_answer())
        await asyncio.wait_for(started.wait(), 1.0)
        answer.cancel()
        with pytest.raises(asyncio.CancelledError):
            await answer

    bridge.stop.assert_awaited_once()
    assert c._bridge is None
    assert c._uplink_sink is None
    assert c._active is None
    assert _call_states(c._hass)[-1] == CALL_STATE_ERROR
    assert not c._answer_lock.locked()


async def test_answer_cancel_during_bridge_setup_releases_held_manager_and_watchdogs():
    """A-122: отмена до accept_started освобождает уже held-менеджер, снимает watchdogs и не держит connecting."""
    c, tasks = _collecting_controller()
    c._go2rtc = MagicMock(base_url="http://127.0.0.1:1984", headers={})
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    held = _manager_mock(holding=True, in_call=False)
    c._manager = held
    c._schedule_hold_timeout()
    assert c._hold_timeout is not None
    assert c._ring_timeout is not None

    started = asyncio.Event()
    never = asyncio.Event()

    async def _hang(_call):
        started.set()
        await never.wait()

    with patch.object(c, "_setup_audio_bridge", side_effect=_hang):
        answer = asyncio.create_task(c.async_answer())
        await asyncio.wait_for(started.wait(), 1.0)
        answer.cancel()
        with pytest.raises(asyncio.CancelledError):
            await answer

    held.detach.assert_called_once()
    held.async_hangup.assert_awaited_once()
    assert c._manager is None
    assert c._hold_timeout is None
    assert c._ring_timeout is None
    assert c._active is None
    assert _call_states(c._hass)[-1] == CALL_STATE_ERROR
    assert not c._answer_lock.locked()


async def test_answer_bridge_oserror_releases_held_manager_and_reports_failure():
    """A-122: OSError в _setup_audio_bridge до accept освобождает held_manager и не делает remote DELETE."""
    c, tasks = _collecting_controller()
    c._go2rtc = MagicMock(base_url="http://127.0.0.1:1984", headers={})
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)
    held = _manager_mock(holding=True, in_call=False)
    c._manager = held
    c._schedule_hold_timeout()
    assert c._hold_timeout is not None

    with (
        patch(f"{_CC}.detect_lan_ip", side_effect=OSError("no udp socket")),
        patch(f"{_CC}.remove_audio_stream", new=AsyncMock()) as remove_stream,
    ):
        with pytest.raises(HomeAssistantError) as err:
            await c.async_answer()

    assert err.value.translation_key == "answer_failed"
    held.detach.assert_called_once()
    held.async_hangup.assert_awaited_once()
    remove_stream.assert_not_awaited()
    assert c._manager is None
    assert c._hold_timeout is None
    assert c._uplink_sink is None
    assert _call_states(c._hass)[-1] == CALL_STATE_ERROR
    assert not c._answer_lock.locked()


async def test_answer_cancel_during_held_accept_cleans_bridge_manager_and_allows_next_call():
    """A-122: отмена accept() локально стопит непубликованный мост (без go2rtc DELETE) и пускает новый звонок."""
    c, tasks = _collecting_controller()
    c._go2rtc = MagicMock(base_url="http://127.0.0.1:1984", headers={})
    c.handle_signal(_ring(ac="A", call_id="c1"))
    _drop_tasks(tasks)

    accepting = asyncio.Event()
    never = asyncio.Event()

    async def _accept(**_k):
        accepting.set()
        await never.wait()

    held = _manager_mock(holding=True, in_call=False)
    held.accept = AsyncMock(side_effect=_accept)
    c._manager = held

    session = MagicMock()
    session.delete.return_value.__aenter__.side_effect = TimeoutError

    with (
        patch(f"{_CC}.detect_lan_ip", return_value="192.0.2.10"),
        patch(f"{_CC}.AudioBridge") as BridgeCls,
        patch(f"{_CC}.remove_audio_stream", new=AsyncMock()) as remove_stream,
        patch(f"{_CC}.async_get_clientsession", return_value=session),
    ):
        bridge = BridgeCls.return_value
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()

        answer = asyncio.create_task(c.async_answer())
        await asyncio.wait_for(accepting.wait(), 1.0)
        answer.cancel()
        with pytest.raises(asyncio.CancelledError):
            await answer

        bridge.stop.assert_awaited_once()
        remove_stream.assert_not_awaited()
        session.delete.assert_not_called()
        held.detach.assert_called_once()
        held.async_hangup.assert_awaited_once()
        assert c._bridge is None
        assert c._uplink_sink is None
        assert c._manager is None
        assert not c._answer_lock.locked()

        # Следующий вызов и ответ на этом же контроллере проходят без блокировок,
        # а штатный hangup опубликованного моста по-прежнему чистит go2rtc stream.
        c.handle_signal(_ring(ac="B", call_id="c2"))
        _drop_tasks(tasks)
        next_mgr = _manager_mock(holding=True, in_call=False)
        next_mgr.accept = AsyncMock(return_value=True)
        c._manager = next_mgr
        await c.async_answer()
        assert c._bridge is bridge
        assert await c.async_hangup() is True
        remove_stream.assert_awaited_once()


@pytest.mark.parametrize("call_ids", [("c1", "c2", "c3"), (None, None, None)])
@pytest.mark.parametrize("with_held_manager", [True, False])
async def test_switch_caller_resets_displaced_panel_to_idle_without_ended(
    with_held_manager: bool,
    call_ids: tuple[str | None, str | None, str | None],
):
    """A-121: при смене звонящего (с call_id или None) вытесненная панель уходит в `idle`, не в `ended`."""
    id1, id2, id3 = call_ids
    c, tasks = _collecting_controller()
    c.handle_signal(_ring(place="P1", ac="A", call_id=id1))
    if with_held_manager:
        c._manager = _manager_mock(holding=True, in_call=False)

    c.handle_signal(_ring(place="P1", ac="B", call_id=id2))
    _drop_tasks(tasks)

    payloads = _call_state_payloads(c._hass)
    a_states = [p for p in payloads if p["access_control_id"] == "A"]
    b_states = [p for p in payloads if p["access_control_id"] == "B"]
    assert [p["state"] for p in a_states] == [CALL_STATE_RINGING, CALL_STATE_IDLE]
    assert a_states[-1]["call_id"] is None
    assert a_states[-1]["started_at"] is None
    assert all(p["state"] != CALL_STATE_ENDED for p in payloads)
    assert [p["state"] for p in b_states] == [CALL_STATE_RINGING]

    # Повторный звонок на панель A даёт свежий переход в ringing.
    if with_held_manager:
        c._manager = _manager_mock(holding=True, in_call=False)
    c.handle_signal(_ring(place="P1", ac="A", call_id=id3))
    _drop_tasks(tasks)
    assert [
        p["state"] for p in _call_state_payloads(c._hass) if p["access_control_id"] == "A"
    ] == [CALL_STATE_RINGING, CALL_STATE_IDLE, CALL_STATE_RINGING]


@pytest.mark.parametrize("end_first", ["fcm_ended", "sip_cancel"])
def test_ended_panel_resets_to_idle_when_another_panel_rings(controller, end_first):
    """Звонок второй панели не оставляет первую в `ended`.

    После конца вызова фазу в `idle` возвращает таймер через несколько
    секунд. Если в эти секунды звонит другая панель, её `ringing` таймер
    отменяет, а сброс вытесненной панели (A-121) срабатывал только для
    звонящей, не для уже завершённой. Сенсор первой панели оставался в
    `ended` до её следующего звонка.
    """
    controller.handle_signal(_ring(place="P1", ac="A", call_id="c1"))
    if end_first == "fcm_ended":
        controller.handle_signal(_ended(place="P1", ac="A", call_id="c1"))
    else:
        controller._on_ring_cancelled()
    controller.handle_signal(_ring(place="P1", ac="B", call_id="c2"))

    payloads = _call_state_payloads(controller._hass)
    assert [(p["access_control_id"], p["state"]) for p in payloads] == [
        ("A", CALL_STATE_RINGING),
        ("A", CALL_STATE_ENDED),
        ("A", CALL_STATE_IDLE),
        ("B", CALL_STATE_RINGING),
    ]
    assert payloads[2]["place_id"] == "P1"
    assert payloads[2]["call_id"] is None
    assert payloads[2]["started_at"] is None
