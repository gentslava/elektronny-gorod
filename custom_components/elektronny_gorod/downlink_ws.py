"""WS-подписка на голос гостя: SIP downlink → HA-WebSocket → карточка вызова.

ADR-0018. Голос гостя не зависит от видеоплеера: карточка подписывается командой
`elektronny_gorod/intercom_downlink` и сама проигрывает G.711 через Web Audio.

1. Подписка требует отвеченного вызова (`_find_active_controller`, как uplink);
   без него — ошибка `no_active_call`.
2. Подписчик — ещё один приёмник downlink контроллера (`add_downlink_sink`),
   рядом с аудио-мостом go2rtc: мост и AAC-дорожка стрима вызова остаются для
   других поверхностей HA. Мост не поднялся — подписчик всё равно слышит гостя.
3. Кадры копятся по `_BATCH_FRAMES` и уходят JSON-событием с base64: писатель
   WebSocket в ядре HA шлёт любое исходящее сообщение TEXT-фреймом, бинарного
   исходящего канала у команды нет.
4. Снятие — unsubscribe/разрыв соединения (`connection.subscriptions[msg_id]`)
   и конец разговора: тогда подписчик дошлёт остаток и событие `ended`.

Аудио в лог не пишется ни на каком уровне.
"""
from __future__ import annotations

import base64
from collections.abc import Callable
from typing import Any

import probatio as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN, LOGGER
from .sip.call_controller import DOWNLINK_CODEC
from .uplink_ws import _find_active_controller

# Кадров G.711 (20 мс) в одном событии. 2 кадра = 40 мс: ожидание пакета не больше
# одного кадра (+20 мс к задержке), а событий вдвое меньше, чем покадрово
# (25/с вместо 50/с) — меньше JSON-конвертов и записей в очередь соединения HA,
# которая рвёт клиента, отставшего на 1024 сообщения дольше 10 с.
_BATCH_FRAMES = 2
_SAMPLE_RATE = 8000
_FRAME_MS = 20


class _DownlinkSubscription:
    """Подписчик одной WS-команды: копит кадры и шлёт их событиями."""

    def __init__(self, connection: websocket_api.ActiveConnection, msg_id: int) -> None:
        self._connection = connection
        self._msg_id = msg_id
        self._buf = bytearray()
        self._frames = 0

    @callback
    def feed(self, frame: bytes) -> None:
        """Кадр гостя → буфер; набралось `_BATCH_FRAMES` — событие карточке."""
        self._buf += frame
        self._frames += 1
        if self._frames >= _BATCH_FRAMES:
            self._flush()

    @callback
    def end(self) -> None:
        """Разговор окончен: дослать остаток и сообщить карточке."""
        self._flush()
        self._connection.send_message(
            websocket_api.event_message(self._msg_id, {"ended": True})
        )

    @callback
    def _flush(self) -> None:
        if not self._buf:
            return
        data = base64.b64encode(self._buf).decode("ascii")
        self._buf = bytearray()
        self._frames = 0
        self._connection.send_message(
            websocket_api.event_message(
                self._msg_id,
                {
                    "codec": DOWNLINK_CODEC,
                    "sample_rate": _SAMPLE_RATE,
                    "frame_ms": _FRAME_MS,
                    "data": data,
                },
            )
        )


@callback
@websocket_api.websocket_command(
    {vol.Required("type"): "elektronny_gorod/intercom_downlink"}
)
def ws_intercom_downlink(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Подписка на голос гостя активного вызова."""
    controller = _find_active_controller(hass)
    if controller is None:
        connection.send_error(
            msg["id"], "no_active_call", "Нет активного вызова домофона для downlink"
        )
        return

    subscription = _DownlinkSubscription(connection, msg["id"])
    remove: Callable[[], None] = controller.add_downlink_sink(
        subscription.feed, on_end=subscription.end
    )
    # Снятие при unsubscribe команды и при разрыве соединения — силами HA.
    connection.subscriptions[msg["id"]] = remove
    connection.send_result(msg["id"])
    LOGGER.debug("intercom_downlink: подписка на голос гостя (msg_id=%s)", msg["id"])


# Флаг-ключ в hass.data: команда регистрируется один раз на интеграцию.
_WS_REGISTERED = f"{DOMAIN}_downlink_ws_registered"


@callback
def async_register_downlink_ws_command(hass: HomeAssistant) -> None:
    """Зарегистрировать WS-команду intercom_downlink (один раз на интеграцию)."""
    if hass.data.get(_WS_REGISTERED):
        return
    websocket_api.async_register_command(hass, ws_intercom_downlink)
    hass.data[_WS_REGISTERED] = True

