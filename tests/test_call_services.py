"""Сервисы ответа и отбоя должны отказывать внятно.

Успешно завершиться, ничего не сделав, — значит соврать вызывающему.
Автоматизация не отличит ответ на звонок от промаха по времени, а человек в
интерфейсе не поймёт, почему кнопка молчит. Тот же класс, что кнопка
«Закрыть» у замка, и то же правило Silver `action-exceptions`.
"""
from __future__ import annotations

import asyncio
from datetime import timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from aiohttp import ClientTimeout
from pytest_homeassistant_custom_component.common import (
    async_capture_events,
    async_fire_time_changed,
)

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.util import dt as dt_util

from custom_components.elektronny_gorod import (
    SERVICE_ANSWER,
    SERVICE_HANGUP,
    _async_register_services,
)
from custom_components.elektronny_gorod.const import DOMAIN, EVENT_CALL_STATE
from custom_components.elektronny_gorod.sip.call_controller import (
    DoorbellCallController,
    Go2RtcConfig,
)

_SIP_DATA = f"{DOMAIN}_sip"
_CC = "custom_components.elektronny_gorod.sip.call_controller"
_MGR_PATH = f"{_CC}.SipManager"


def _ring() -> dict:
    """FCM-звонок одной панели, как его рассылает `fcm.py`."""
    return {
        "event_type": "ring",
        "place_id": "P",
        "access_control_id": "A",
        "attributes": {"call_id": "c1"},
    }


def _real_controller(hass: HomeAssistant, *, token: str | None) -> DoorbellCallController:
    """Настоящий контроллер с дублёром API оператора; SIP подменяется в тесте."""
    api = MagicMock()
    api.mint_sip_device = AsyncMock(
        return_value={"login": "l", "password": "p", "realm": "r"}
    )
    return DoorbellCallController(hass, api, lambda: token)


@pytest.fixture
def make_controller(hass: HomeAssistant):
    """Настоящие контроллеры, чьи таймеры гасятся и при упавшем тесте."""
    made: list[DoorbellCallController] = []

    def _make(*, token: str | None) -> DoorbellCallController:
        controller = _real_controller(hass, token=token)
        made.append(controller)
        return controller

    yield _make
    for controller in made:
        controller.shutdown()


def _controller(*, ringing: bool = False, live: bool | None = None) -> MagicMock:
    """Дублёр контроллера.

    `ringing` — открыто ли окно ответа (это и решает, кому отвечать).
    `live` — есть ли что снимать при отбое. По умолчанию совпадает с
    `ringing`, но их можно развести: у отвеченного разговора окно ответа
    давно истекло, а снимать есть что — мост и микрофон работают.
    """
    controller = MagicMock()
    controller.current_call.return_value = object() if ringing else None
    controller.in_conversation = False
    controller.async_answer = AsyncMock(return_value=True)
    controller.async_hangup = AsyncMock(
        return_value=ringing if live is None else live
    )
    return controller


def _register(hass: HomeAssistant, *controllers: MagicMock) -> None:
    hass.data[_SIP_DATA] = {f"entry-{i}": c for i, c in enumerate(controllers)}
    _async_register_services(hass)


@pytest.mark.parametrize("service", [SERVICE_ANSWER, SERVICE_HANGUP])
async def test_service_refuses_without_active_call(
    hass: HomeAssistant, service: str
) -> None:
    """Нет вызова вовсе — отказ с причиной, а не тишина."""
    controller = _controller(ringing=False, live=False)
    _register(hass, controller)

    with pytest.raises(ServiceValidationError) as err:
        await hass.services.async_call(DOMAIN, service, {}, blocking=True)

    assert err.value.translation_key == "no_active_call"
    assert controller.async_answer.await_count == 0


async def test_hangup_ends_a_conversation_past_the_answer_window(
    hass: HomeAssistant,
) -> None:
    """Разговор завершается и после того, как окно ответа истекло.

    Дедлайн приходит от оператора при звонке и на ответ не продлевается, а
    разговор живёт до страховки в две минуты. Отбой, спрашивающий «идёт ли
    вызов» вместо «есть ли что снимать», отказывался завершать живой
    разговор — с открытым микрофоном, до срабатывания страховки.
    """
    talking = _controller(ringing=False, live=True)
    _register(hass, talking)

    await hass.services.async_call(DOMAIN, SERVICE_HANGUP, {}, blocking=True)

    talking.async_hangup.assert_awaited_once()


async def test_answer_picks_the_ringing_intercom(hass: HomeAssistant) -> None:
    """Отвечаем тому домофону, который звонит, а не первому попавшемуся."""
    silent = _controller(ringing=False)
    ringing = _controller(ringing=True)
    _register(hass, silent, ringing)

    await hass.services.async_call(DOMAIN, SERVICE_ANSWER, {}, blocking=True)

    ringing.async_answer.assert_awaited_once()
    assert silent.async_answer.await_count == 0


async def _answer(hass: HomeAssistant) -> None:
    await hass.services.async_call(DOMAIN, SERVICE_ANSWER, {}, blocking=True)


async def test_answer_without_push_token_is_reported(
    hass: HomeAssistant, make_controller
) -> None:
    """Без push-токена ответить нельзя — и действие так и говорит.

    REGISTER несёт push-параметры, без токена его не отправить. Раньше
    контроллер молча возвращал отказ, а действие завершалось успехом:
    автоматизация считала звонок принятым, а карточка продолжала звонить.
    """
    controller = make_controller(token=None)
    _register(hass, controller)
    controller.handle_signal(_ring())
    await hass.async_block_till_done()

    with pytest.raises(HomeAssistantError) as err:
        await _answer(hass)

    assert err.value.translation_key == "answer_failed"
    assert not isinstance(err.value, ServiceValidationError)


@pytest.mark.parametrize(
    "sip_answer_kwargs",
    [{"return_value": False}, {"side_effect": OSError("sip")}],
    ids=["refused", "raised"],
)
async def test_answer_reports_a_link_that_did_not_come_up(
    hass: HomeAssistant, make_controller, sip_answer_kwargs: dict
) -> None:
    """REGISTER/INVITE не прошли — отказ, а не успех без разговора.

    Держимое плечо не поднялось, и ответ идёт запасным путём
    register-on-answer. Если и он не поднял связь (отказ или исключение
    сети), разговора нет, и действие обязано сказать об этом.
    """
    # Мок — на каждый запуск case: созданный при сборе parametrize копил бы
    # вызовы между повторами, и `assert_awaited_once` ломался бы.
    sip_answer = AsyncMock(**sip_answer_kwargs)
    controller = make_controller(token="FCMTOK")
    _register(hass, controller)
    with patch(_MGR_PATH) as manager_cls:
        manager = manager_cls.return_value
        manager.register_and_hold = AsyncMock(return_value=False)
        manager.async_answer = sip_answer
        manager.async_hangup = AsyncMock()
        controller.handle_signal(_ring())
        await hass.async_block_till_done()

        with pytest.raises(HomeAssistantError) as err:
            await _answer(hass)

    assert err.value.translation_key == "answer_failed"
    assert not isinstance(err.value, ServiceValidationError)
    sip_answer.assert_awaited_once()


async def test_second_answer_during_a_conversation_is_refused(
    hass: HomeAssistant, make_controller
) -> None:
    """Второй ответ во время разговора — отказ с причиной, разговор цел."""
    controller = make_controller(token="FCMTOK")
    _register(hass, controller)
    with patch(_MGR_PATH) as manager_cls:
        manager = manager_cls.return_value
        manager.register_and_hold = AsyncMock(return_value=False)
        manager.async_answer = AsyncMock(return_value=True)
        manager.in_call = False
        controller.handle_signal(_ring())
        await hass.async_block_till_done()
        await _answer(hass)
        manager.in_call = True

        with pytest.raises(ServiceValidationError) as err:
            await _answer(hass)

    assert err.value.translation_key == "call_already_active"
    manager.async_answer.assert_awaited_once()


async def test_answer_past_the_answer_window_names_the_conversation(
    hass: HomeAssistant, make_controller, freezer
) -> None:
    """Разговор дольше окна ответа: повторный ответ — «уже идёт», а не «нет вызова».

    Окно ответа задаёт дедлайн звонка, а разговор живёт дальше. После
    дедлайна `current_call()` пуст, и сервис отвечал `no_active_call` —
    человек искал пропущенный звонок, пока шёл разговор.
    """
    from custom_components.elektronny_gorod.const import (
        DOORBELL_CALL_WINDOW_FALLBACK_SEC,
    )

    controller = make_controller(token="FCMTOK")
    _register(hass, controller)
    with patch(_MGR_PATH) as manager_cls:
        manager = manager_cls.return_value
        manager.register_and_hold = AsyncMock(return_value=False)
        manager.async_answer = AsyncMock(return_value=True)
        manager.in_call = False
        controller.handle_signal(_ring())
        await hass.async_block_till_done()
        await _answer(hass)
        manager.in_call = True
        freezer.tick(timedelta(seconds=DOORBELL_CALL_WINDOW_FALLBACK_SEC + 1))
        assert controller.current_call() is None

        with pytest.raises(ServiceValidationError) as err:
            await _answer(hass)

    assert err.value.translation_key == "call_already_active"
    manager.async_answer.assert_awaited_once()


async def test_guest_hanging_up_during_answer_is_named(
    hass: HomeAssistant, make_controller
) -> None:
    """Гость повесил трубку, пока шёл ответ, — так и сказать.

    Это не сбой связи и не ошибка человека: звонок кончился раньше, чем
    его успели принять. Отдельная причина не отправит искать неполадку.
    """
    controller = make_controller(token="FCMTOK")
    _register(hass, controller)

    async def _accept_after_cancel(**_kwargs) -> bool:
        controller._on_ring_cancelled()  # CANCEL с панели во время ответа
        return False

    with patch(_MGR_PATH) as manager_cls:
        manager = manager_cls.return_value
        manager.register_and_hold = AsyncMock(return_value=True)
        manager.holding = True
        manager.in_call = False
        manager.accept = AsyncMock(side_effect=_accept_after_cancel)
        controller.handle_signal(_ring())
        await hass.async_block_till_done()

        with pytest.raises(ServiceValidationError) as err:
            await _answer(hass)

    assert err.value.translation_key == "call_ended_during_answer"
    manager.accept.assert_awaited_once()


async def test_hangup_asks_every_controller(hass: HomeAssistant) -> None:
    """Отбой спрашивает все контроллеры: снимать умеет только каждый сам.

    Судить снаружи о том, есть ли что снимать, нельзя — именно на этом и
    строилась регрессия.
    """
    idle = _controller(ringing=False, live=False)
    talking = _controller(ringing=False, live=True)
    _register(hass, idle, talking)

    await hass.services.async_call(DOMAIN, SERVICE_HANGUP, {}, blocking=True)

    idle.async_hangup.assert_awaited_once()
    talking.async_hangup.assert_awaited_once()


async def test_refusal_message_is_translated() -> None:
    """У отказа есть текст во всех трёх файлах переводов."""
    import json
    import pathlib

    base = pathlib.Path(__file__).resolve().parent.parent / "custom_components/elektronny_gorod"
    for name in ("strings.json", "translations/ru.json", "translations/en.json"):
        data = json.loads((base / name).read_text(encoding="utf-8"))
        exceptions = data.get("exceptions", {})
        for key in (
            "no_active_call",
            "integration_not_loaded",
            "answer_failed",
            "call_already_active",
            "call_ended_during_answer",
        ):
            assert exceptions.get(key, {}).get("message"), f"{name}: {key}"


async def test_services_exist_before_any_entry_is_loaded(hass: HomeAssistant) -> None:
    """Действия существуют до загрузки записи.

    Правило Bronze `action-setup`. Иначе автоматизация, ссылающаяся на
    `answer`, падает при проверке с «сервис не найден», и человек ищет
    ошибку у себя, хотя дело в недоступной интеграции.
    """
    from custom_components.elektronny_gorod import async_setup

    assert await async_setup(hass, {}) is True

    assert hass.services.has_service(DOMAIN, SERVICE_ANSWER)
    assert hass.services.has_service(DOMAIN, SERVICE_HANGUP)


@pytest.mark.parametrize("service", [SERVICE_ANSWER, SERVICE_HANGUP])
async def test_service_without_any_entry_names_the_real_reason(
    hass: HomeAssistant, service: str
) -> None:
    """Без загруженных записей причина названа своя, а не «нет вызова».

    Раз действие существует всегда, отказ «сейчас нет входящего вызова»
    отправил бы человека искать пропущенный звонок вместо выгруженной
    интеграции.
    """
    from custom_components.elektronny_gorod import async_setup

    await async_setup(hass, {})

    with pytest.raises(ServiceValidationError) as err:
        await hass.services.async_call(DOMAIN, service, {}, blocking=True)

    assert err.value.translation_key == "integration_not_loaded"


async def test_actions_survive_the_unload_of_the_last_entry(
    hass: HomeAssistant,
) -> None:
    """Действия переживают выгрузку последней записи.

    Регистрация живёт в `async_setup`, а его Home Assistant зовёт один раз за
    запуск: домен уже в `hass.config.components`, и при повторной загрузке
    записи туда не возвращается. Снимать сервисы на выгрузке последней записи
    означало бы, что после смены опций, переавторизации или «Перезагрузить»
    кнопки экрана вызова отвечают «сервис не найден» до перезапуска HA.
    """
    from custom_components.elektronny_gorod import async_setup, async_unload_entry

    await async_setup(hass, {})
    entry = MagicMock()
    entry.entry_id = "entry-1"
    controller = _controller(ringing=True)
    hass.data[_SIP_DATA] = {entry.entry_id: controller}

    with patch.object(
        hass.config_entries,
        "async_unload_platforms",
        new=AsyncMock(return_value=True),
    ):
        assert await async_unload_entry(hass, entry) is True

    controller.async_hangup.assert_awaited_once_with(end_ringing=False)
    assert hass.services.has_service(DOMAIN, SERVICE_ANSWER)
    assert hass.services.has_service(DOMAIN, SERVICE_HANGUP)


async def test_yaml_configuration_is_rejected_rather_than_ignored(
    hass: HomeAssistant, caplog
) -> None:
    """Блок `elektronny_gorod:` в `configuration.yaml` не проходит молча.

    Интеграция настраивается только через интерфейс. Без схемы такой блок
    игнорировался бы без единого слова, и человек ждал бы от него эффекта.
    Ядро на такой блок не бросает, а пишет в журнал и заводит проблему в
    «Ремонте» — проверяем именно это, а не отказ схемы.
    """
    import logging

    from homeassistant.helpers import issue_registry as ir

    from custom_components.elektronny_gorod import CONFIG_SCHEMA

    assert CONFIG_SCHEMA({}) == {}

    with caplog.at_level(logging.ERROR):
        CONFIG_SCHEMA({DOMAIN: {"phone": "+70000000000"}})

    assert "does not support YAML setup" in caplog.text
    assert any(
        issue.issue_id.endswith(DOMAIN)
        for issue in ir.async_get(hass).issues.values()
    ), "проблема в «Ремонте» не заведена"


async def test_unloaded_controller_publishes_nothing(hass: HomeAssistant) -> None:
    """Выгруженная запись больше ничего не публикует.

    Выгрузка тихо снимает вызов, и фаза уходит в `ended`. Возврат в `idle`
    контроллер откладывает таймером, чтобы карточка успела показать
    «Завершён». Таймер, переживший выгрузку, через несколько секунд
    публиковал `idle` от мёртвого контроллера — уже после того, как записи
    не стало. После перезагрузки записи такой поздний `idle` гасил бы
    фазу звонка, который успел начаться у нового контроллера.
    """
    from custom_components.elektronny_gorod import async_setup, async_unload_entry

    await async_setup(hass, {})
    entry = MagicMock()
    entry.entry_id = "entry-1"
    controller = _real_controller(hass, token=None)
    hass.data[_SIP_DATA] = {entry.entry_id: controller}
    controller.handle_signal(_ring())
    await hass.async_block_till_done()

    with patch.object(
        hass.config_entries,
        "async_unload_platforms",
        new=AsyncMock(return_value=True),
    ):
        assert await async_unload_entry(hass, entry) is True
    after_unload = async_capture_events(hass, EVENT_CALL_STATE)

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=5))
    await hass.async_block_till_done()

    assert after_unload == []


class _HungGo2rtc:
    """go2rtc, который принял соединение и молчит.

    aiohttp в таком случае ждёт ответа до `timeout` запроса и бросает
    `TimeoutError` — не `ClientError`. Без `timeout` действует бюджет общей
    сессии HA, пять минут; дублёр тогда висит, пока его не отменят.
    """

    def __init__(self) -> None:
        self.timeouts: list[ClientTimeout | None] = []

    def delete(self, _url: str, *, headers=None, timeout=None):
        self.timeouts.append(timeout)
        return self._Request(timeout)

    class _Request:
        def __init__(self, timeout: ClientTimeout | None) -> None:
            self._timeout = timeout

        async def __aenter__(self):
            if self._timeout is None:
                await asyncio.Event().wait()
            raise TimeoutError

        async def __aexit__(self, *_exc) -> bool:
            return False


async def test_hangup_survives_a_hung_go2rtc(hass: HomeAssistant, make_controller) -> None:
    """Повисший go2rtc не держит отбой минутами и не роняет его.

    Отбой снимает стрим вызова в go2rtc под тем же локом, что и ответ.
    Без своего таймаута DELETE ждал пять минут общей сессии HA. Всё это
    время лок держался, следующий звонок нельзя было принять, а потом
    сырой `TimeoutError` уходил из действия и из задачи открытия двери.
    Снятие стрима — уборка: разговор к этому моменту уже завершён.
    """
    controller = make_controller(token="FCMTOK")
    controller._go2rtc = Go2RtcConfig("http://127.0.0.1:1984", {}, "127.0.0.1")
    _register(hass, controller)
    go2rtc = _HungGo2rtc()
    with (
        patch(_MGR_PATH) as manager_cls,
        patch(f"{_CC}.AudioBridge") as bridge_cls,
        patch(f"{_CC}.detect_lan_ip", return_value="192.0.2.10"),
        patch(f"{_CC}.async_get_clientsession", return_value=go2rtc),
    ):
        manager = manager_cls.return_value
        manager.register_and_hold = AsyncMock(return_value=False)
        manager.async_answer = AsyncMock(return_value=True)
        manager.async_end = AsyncMock()
        manager.in_call = False
        bridge = bridge_cls.return_value
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()
        controller.handle_signal(_ring())
        await hass.async_block_till_done()
        await _answer(hass)
        manager.in_call = True

        async with asyncio.timeout(5):
            await hass.services.async_call(DOMAIN, SERVICE_HANGUP, {}, blocking=True)

    manager.async_end.assert_awaited_once()
    bridge.stop.assert_awaited_once()
    (timeout,) = go2rtc.timeouts
    assert timeout is not None and timeout.total is not None
    assert timeout.total <= 10
