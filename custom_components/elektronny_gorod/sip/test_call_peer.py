"""TestCallPeer — учебный собеседник: «домофон» внутри HA для учебного вызова.

Принимает голос гостя (микрофон админа) через UplinkSink и отдаёт его в downlink
контроллера кадрами G.711 PCMU 20 мс; голос жителя (uplink контроллера) раздаёт
слушателям гостя. Панели и сети нет. Голос не логируется ни на каком уровне.
"""
from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable

from .audio import PCMU_PAYLOAD_TYPE
from .rtp import FRAME_BYTES, PTIME_SEC, _pace_step
from .uplink import UplinkSink

LOGGER = logging.getLogger(__name__)

_SILENCE = bytes([0xFF]) * FRAME_BYTES  # тишина PCMU, как в RtpSession


class _GuestListener:
    """Слушатель голоса жителя на стороне гостя."""

    __slots__ = ("feed", "on_end")

    def __init__(
        self,
        feed: Callable[[bytes], None] | None,
        on_end: Callable[[], None] | None,
    ) -> None:
        self.feed = feed
        self.on_end = on_end


class TestCallPeer:
    """Учебный собеседник с ритмом 20 мс поверх UplinkSink."""

    __test__ = False  # не тест-класс для pytest

    def __init__(
        self,
        *,
        uplink_provider: Callable[[], bytes | None],
        on_ended: Callable[[], None] | None,
        on_cancelled: Callable[[], None] | None,
    ) -> None:
        self._uplink_provider: Callable[[], bytes | None] | None = uplink_provider
        self._on_ended = on_ended
        self._on_cancelled = on_cancelled
        self._on_downlink: Callable[[bytes], None] | None = None
        self._guest_sink = UplinkSink(PCMU_PAYLOAD_TYPE)
        self._listeners: list[_GuestListener] = []
        self._task: asyncio.Task[None] | None = None
        self._holding = True
        self._in_call = False
        self._finished = False

    @property
    def holding(self) -> bool:
        return self._holding

    @property
    def in_call(self) -> bool:
        return self._in_call

    @property
    def finished(self) -> bool:
        return self._finished

    async def accept(self, on_downlink: Callable[[bytes], None] | None = None) -> bool:
        """Принять вызов; False, если уже принят или закончен."""
        if not self._holding:
            return False
        self._holding = False
        self._in_call = True
        self._on_downlink = on_downlink
        self._task = asyncio.get_running_loop().create_task(self._run())
        return True

    def detach(self) -> None:
        """Тихий синхронный конец: колбэки контроллера не зовутся."""
        self._finish()

    async def async_hangup(self) -> None:
        self.detach()

    async def async_end(self) -> None:
        self.detach()

    def feed_guest(self, pcm: bytes, sample_rate: int) -> None:
        """Голос гостя; до принятия вызова отбрасывается."""
        if self._in_call:
            self._guest_sink.feed(pcm, sample_rate)

    def guest_hangup(self) -> None:
        """Гость положил трубку: до приёма — отмена, в разговоре — BYE."""
        if self._finished:
            return
        callback = self._on_cancelled if self._holding else self._on_ended
        self._finish()
        if callback is not None:
            callback()

    def add_guest_listener(
        self,
        feed: Callable[[bytes], None] | None,
        on_end: Callable[[], None] | None = None,
    ) -> Callable[[], None]:
        """Подписать гостя на голос жителя; возвращает идемпотентное снятие."""
        listener = _GuestListener(feed, on_end)
        if self._finished:
            self._notify_end(listener)
            return lambda: None
        self._listeners.append(listener)

        def remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return remove

    def _finish(self) -> None:
        if self._finished:
            return
        self._finished = True
        self._holding = False
        self._in_call = False
        self._on_ended = None
        self._on_cancelled = None
        self._uplink_provider = None
        self._on_downlink = None
        self._guest_sink.clear()
        task, self._task = self._task, None
        if task is not None and task is not asyncio.current_task():
            task.cancel()
        listeners, self._listeners = self._listeners, []
        for listener in listeners:
            self._notify_end(listener)

    @staticmethod
    def _notify_end(listener: _GuestListener) -> None:
        if listener.on_end is None:
            return
        try:
            listener.on_end()
        except Exception:  # noqa: BLE001 — сбой слушателя не мешает остальным
            LOGGER.debug("test call guest listener end failed")

    async def _run(self) -> None:
        loop = asyncio.get_running_loop()
        next_send = loop.time()
        while not self._finished:
            self._tick()
            next_send, sleep_sec = _pace_step(next_send, loop.time())
            await asyncio.sleep(sleep_sec)

    def _tick(self) -> None:
        """Один обмен кадрами за 20 мс."""
        if self._finished:
            return
        if self._on_downlink is not None:
            self._on_downlink(self._guest_sink.next_frame() or _SILENCE)
        provider = self._uplink_provider
        frame = (provider() if provider is not None else None) or _SILENCE
        for listener in list(self._listeners):
            if listener.feed is None:
                continue
            try:
                listener.feed(frame)
            except Exception:  # noqa: BLE001 — сбой слушателя не мешает остальным
                LOGGER.debug("test call guest listener feed failed")
