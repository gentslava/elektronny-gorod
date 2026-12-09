"""WS-команды гостя учебного вызова: start, resume, hangup, guest_mic, guest_audio.

Гость — админ, который звонит в свою панель из карточки. Его «домофон» —
`TestCallPeer` внутри контроллера записи; эти команды — весь протокол гостя.
Все пять — только для админа.

1. `start` — единственная команда, создающая вызов, и только по явному
   нажатию «Позвонить». Допуск атомарен на все записи: в одном шаге цикла
   событий все контроллеры свободны (`idle_for_test_call`), общий стрим
   вызова никто не убирает (`CallStreamCleanup.busy`), и контроллер записи
   панели стартует вызов. Иначе — `call_in_progress`.
2. `resume` — возврат к идущему вызову после переподключения; никогда не
   создаёт новый. Кончился или id чужой — сразу фаза `ended`.
3. Разрыв сокета гостя снимает только подписки этого соединения, вызов идёт
   дальше (ADR-0018 §3, A-161). Кончается он отбоем гостя (`hangup`) или
   жителя, настоящим звонком и страховками контроллера.
4. `guest_mic` — binary-обработчик, привязанный к собеседнику своего вызова.
   Конец вызова снимает обработчик и запись подписки: слотов на соединение в
   ядре HA не больше 255, а кадры через старый обработчик никогда не дойдут
   до следующего вызова.
5. `guest_audio` — голос жителя тем же форматом событий, что `intercom_downlink`.

Голос не пишется в лог ни на каком уровне. INFO старта и конца пишет контроллер.
"""
from __future__ import annotations

from collections.abc import Callable
from typing import Any

import probatio as vol
from homeassistant.components import websocket_api
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from .call_stream_barrier import get_call_stream_cleanup
from .const import (
    CALL_STATE_ENDED,
    CALL_STATE_RINGING,
    DOMAIN,
    EVENT_CALL_STATE,
    LOGGER,
    SIP_DATA,
)
from .coordinator import async_get_coordinator
from .device import dedupe_access_controls
from .downlink_ws import _DownlinkSubscription
from .sensor import call_state_unique_id
from .sip.call_controller import DoorbellCallController
from .sip.test_call_peer import TestCallPeer
from .uplink_ws import _DEFAULT_SAMPLE_RATE, _MAX_SAMPLE_RATE, _MIN_SAMPLE_RATE

_PREFIX = "elektronny_gorod/test_call/"
_ERR_CALL_IN_PROGRESS = "call_in_progress"


def _resolve_panel(hass: HomeAssistant, entity_id: str) -> tuple[str, str, str] | None:
    """Панель сенсора `*_call_state` загруженной записи: (entry_id, place_id, ac)."""
    registry_entry = er.async_get(hass).async_get(entity_id)
    if (
        registry_entry is None
        or registry_entry.platform != DOMAIN
        or not registry_entry.config_entry_id
    ):
        return None
    coordinator = async_get_coordinator(hass, registry_entry.config_entry_id)
    if coordinator is None:
        return None
    locks = (coordinator.data or {}).get("locks") or []
    for place_id, access_control_id in dedupe_access_controls(locks):
        if registry_entry.unique_id == call_state_unique_id(place_id, access_control_id):
            return registry_entry.config_entry_id, str(place_id), str(access_control_id)
    return None


@callback
def _try_start(
    hass: HomeAssistant, entry_id: str, place_id: str, access_control_id: str
) -> str | None:
    """Старт учебного вызова, если заняты ни запись, ни общий стрим; иначе None.

    Проверка и старт — синхронно, в одном шаге цикла событий: второй `start`
    того же шага видит уже идущий вызов."""
    controllers: dict[str, DoorbellCallController] = hass.data[SIP_DATA]
    if get_call_stream_cleanup(hass).busy or not all(
        controller.idle_for_test_call for controller in controllers.values()
    ):
        return None
    return controllers[entry_id].start_test_call(place_id, access_control_id)


def _find_test_call(hass: HomeAssistant, test_call_id: str) -> tuple[TestCallPeer, str] | None:
    """Собеседник и фаза идущего учебного вызова с этим id, иначе None."""
    for controller in hass.data[SIP_DATA].values():
        live = controller.live_test_call(test_call_id)
        if live is not None:
            return live
    return None


@callback
def _send_phase(
    connection: websocket_api.ActiveConnection,
    msg_id: int,
    test_call_id: str,
    state: str,
    reason: str | None = None,
) -> None:
    event: dict[str, Any] = {"test_call_id": test_call_id, "state": state}
    if reason is not None:
        event["reason"] = reason
    connection.send_message(websocket_api.event_message(msg_id, event))


@callback
def _subscribe_phases(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg_id: int,
    test_call_id: str,
    state: str,
) -> None:
    """Снимок текущей фазы, затем фазы вызова из `EVENT_CALL_STATE`.

    Фазы учебного вызова несут `test`; возврат сенсора в `idle` фазой вызова
    не является и гостю не пересылается."""

    @callback
    def _forward(event: Event) -> None:
        data = event.data
        if data.get("call_id") != test_call_id or not data.get("test"):
            return
        _send_phase(connection, msg_id, test_call_id, data["state"], data.get("reason"))

    connection.subscriptions[msg_id] = hass.bus.async_listen(EVENT_CALL_STATE, _forward)
    connection.send_result(msg_id)
    _send_phase(connection, msg_id, test_call_id, state)


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): _PREFIX + "start", vol.Required("entity_id"): str}
)
@callback
def ws_start(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Новый учебный вызов на панель сенсора фазы; подписка на его фазы."""
    panel = _resolve_panel(hass, msg["entity_id"])
    if panel is None:
        connection.send_error(
            msg["id"], websocket_api.ERR_NOT_FOUND, "Нет сенсора фазы вызова домофона"
        )
        return
    test_call_id = _try_start(hass, *panel)
    if test_call_id is None:
        connection.send_error(msg["id"], _ERR_CALL_IN_PROGRESS, "Домофон занят вызовом")
        return
    _subscribe_phases(hass, connection, msg["id"], test_call_id, CALL_STATE_RINGING)
    LOGGER.debug("test_call/start: подписка на фазы (msg_id=%s)", msg["id"])


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): _PREFIX + "resume", vol.Required("test_call_id"): str}
)
@callback
def ws_resume(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Вернуться к идущему учебному вызову; новый не создаётся никогда."""
    test_call_id = msg["test_call_id"]
    found = _find_test_call(hass, test_call_id)
    if found is not None:
        _subscribe_phases(hass, connection, msg["id"], test_call_id, found[1])
        return
    # Карточка снимает подписку как обычно — запись для unsubscribe нужна и здесь.
    connection.subscriptions[msg["id"]] = lambda: None
    connection.send_result(msg["id"])
    _send_phase(connection, msg["id"], test_call_id, CALL_STATE_ENDED)


def _not_found(connection: websocket_api.ActiveConnection, msg_id: int) -> None:
    connection.send_error(msg_id, websocket_api.ERR_NOT_FOUND, "Учебный вызов не идёт")


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): _PREFIX + "hangup", vol.Required("test_call_id"): str}
)
@callback
def ws_hangup(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Отбой гостя: до ответа — как CANCEL, в разговоре — как BYE."""
    found = _find_test_call(hass, msg["test_call_id"])
    if found is None:
        _not_found(connection, msg["id"])
        return
    found[0].guest_hangup()
    connection.send_result(msg["id"])


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        vol.Required("type"): _PREFIX + "guest_mic",
        vol.Required("test_call_id"): str,
        vol.Optional("sample_rate", default=_DEFAULT_SAMPLE_RATE): vol.All(
            int, vol.Range(min=_MIN_SAMPLE_RATE, max=_MAX_SAMPLE_RATE)
        ),
    }
)
@callback
def ws_guest_mic(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Микрофон гостя: binary-кадры int16 PCM → собеседник этого вызова."""
    found = _find_test_call(hass, msg["test_call_id"])
    if found is None:
        _not_found(connection, msg["id"])
        return
    peer, sample_rate, msg_id = found[0], msg["sample_rate"], msg["id"]

    @callback
    def _on_binary(
        _hass: HomeAssistant, _connection: websocket_api.ActiveConnection, data: bytes
    ) -> None:
        peer.feed_guest(data, sample_rate)

    handler_id, unregister = connection.async_register_binary_handler(_on_binary)

    # Конец вызова и снятие подписки исключают друг друга: снятие убирает
    # слушателя конца, конец убирает запись подписки. Так `unregister` зовётся
    # ровно один раз — слот, отданный ядром другому обработчику, не сбросится.
    @callback
    def _on_call_end() -> None:
        unregister()
        connection.subscriptions.pop(msg_id, None)

    remove_end = peer.add_guest_listener(None, on_end=_on_call_end)

    @callback
    def _unsubscribe() -> None:
        remove_end()
        unregister()

    connection.subscriptions[msg_id] = _unsubscribe
    connection.send_result(msg_id, {"handler_id": handler_id})
    LOGGER.debug(
        "test_call/guest_mic: подписка (handler_id=%s, %dГц)", handler_id, sample_rate
    )


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): _PREFIX + "guest_audio", vol.Required("test_call_id"): str}
)
@callback
def ws_guest_audio(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Голос жителя гостю: события формата `intercom_downlink`."""
    found = _find_test_call(hass, msg["test_call_id"])
    if found is None:
        _not_found(connection, msg["id"])
        return
    subscription = _DownlinkSubscription(connection, msg["id"])
    remove: Callable[[], None] = found[0].add_guest_listener(
        subscription.feed, on_end=subscription.end
    )

    @callback
    def _unsubscribe() -> None:
        remove()
        subscription.close()

    connection.subscriptions[msg["id"]] = _unsubscribe
    connection.send_result(msg["id"])
    LOGGER.debug("test_call/guest_audio: подписка (msg_id=%s)", msg["id"])


# Флаг-ключ в hass.data: команды регистрируются один раз на интеграцию.
_WS_REGISTERED = f"{DOMAIN}_test_call_ws_registered"


@callback
def async_register_test_call_ws_commands(hass: HomeAssistant) -> None:
    """Зарегистрировать WS-команды гостя учебного вызова (один раз на интеграцию)."""
    if hass.data.get(_WS_REGISTERED):
        return
    for command in (ws_start, ws_resume, ws_hangup, ws_guest_mic, ws_guest_audio):
        websocket_api.async_register_command(hass, command)
    hass.data[_WS_REGISTERED] = True
