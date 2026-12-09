"""CallStreamCleanup — учёт всего, что ещё может удалить общий стрим вызова go2rtc.

Стрим вызова (`CALL_STREAM_NAME`) один на все записи интеграции. Его удаляют
уборка учебного вызова, уборка `camera.intercom_call` любого вызова и поздний
DELETE незавершённой сборки стрима. Настоящий вызов перед публикацией своего
стрима ждёт только учебную часть (`wait_test`); `busy` читает допуск старта
учебного вызова: пока что-то из этого идёт, учебный не стартует.
"""
from __future__ import annotations

import asyncio
from typing import Any

from homeassistant.core import HomeAssistant

from .const import DOMAIN

_DATA_KEY = f"{DOMAIN}_call_stream_cleanup"


class CallStreamCleanup:
    """Незавершённые операции, способные удалить общий стрим вызова."""

    def __init__(self) -> None:
        self._test: set[asyncio.Future[Any]] = set()
        self._builds: set[asyncio.Future[Any]] = set()
        self._camera_teardowns = 0

    def track_test(self, aw: asyncio.Future[Any]) -> None:
        """Уборка или in-flight сборка стрима учебного вызова."""
        self._test.add(aw)
        aw.add_done_callback(self._test.discard)

    @property
    def test_pending(self) -> bool:
        return any(not aw.done() for aw in self._test)

    async def wait_test(self) -> None:
        """Дождаться учебных операций на момент вызова; их ошибки не пробрасываются."""
        pending = [aw for aw in self._test if not aw.done()]
        if pending:
            await asyncio.wait(pending)

    def camera_teardown_started(self) -> None:
        self._camera_teardowns += 1

    def camera_teardown_finished(self) -> None:
        self._camera_teardowns -= 1

    def track_build(self, fut: asyncio.Future[Any]) -> None:
        """In-flight сборка стрима любого вызова, включая её поздний DELETE."""
        self._builds.add(fut)
        fut.add_done_callback(self._builds.discard)

    @property
    def busy(self) -> bool:
        return (
            self.test_pending
            or self._camera_teardowns > 0
            or any(not fut.done() for fut in self._builds)
        )


def get_call_stream_cleanup(hass: HomeAssistant) -> CallStreamCleanup:
    """Единственный экземпляр учёта на `hass`."""
    cleanup = hass.data.get(_DATA_KEY)
    if cleanup is None:
        cleanup = hass.data[_DATA_KEY] = CallStreamCleanup()
    return cleanup
