"""Tests for A-71: auto-recovery стрима при истечении operator session (~30 мин).

Контекст (A-71 / ADR-0009):
- Operator forpost live-stream живёт ~30 мин, потом backend закрывает сессию
  → go2rtc producer EOF, HA Stream worker ретраит мёртвый `self.source` и
  `stream_source()` повторно НЕ зовётся → видео заморожено до ручного reopen.
- Fix: оборачиваем HA Stream update-callback. При переходе
  `stream.available → False` делаем throttled re-fetch свежего URL +
  `update_source()` — те же вызовы, что reopen в приложении / WebRTC re-offer.

Acceptance:
- available=False → recovery: fresh `get_camera_stream` + `update_source`.
- available=True → no recovery.
- cooldown: частые False-сигналы → не более 1 recovery в окне.
- entity unavailable (нет в coordinator.data) → no recovery.
- empty stream url → graceful (no `update_source`).
- go2rtc-path → recovery идёт через stream manager (PATCH + restart).
"""
from __future__ import annotations

import asyncio
import json
import logging
import time
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from aiohttp import ClientError
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from custom_components.elektronny_gorod.const import (
    CONF_ACCESS_TOKEN,
    CONF_OPERATOR_ID,
    CONF_REFRESH_TOKEN,
    CONF_USER_AGENT,
    DOMAIN,
)
from custom_components.elektronny_gorod import camera as camera_module
from custom_components.elektronny_gorod.go2rtc import Go2RtcStreamInfo
from custom_components.elektronny_gorod.user_agent import UserAgent

CAM_A = "100"
PLACE_ID = "P1"


def _places() -> list[dict[str, Any]]:
    return [{
        "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
        "place": {"id": PLACE_ID, "address": "addr"},
    }]


def _public_cameras() -> list[dict[str, Any]]:
    return [{"id": int(CAM_A), "externalCameraId": None, "name": "CamA"}]


def _screens_visible() -> dict[str, Any]:
    return {"screens": [
        {"type": "PUBLIC_CAMERAS",
         "entities": [{"id": int(CAM_A), "type": "PUBLIC_CAMERA", "order": 0}],
         "hidden": []},
        {"type": "ACCESS_CONTROLS", "entities": [], "hidden": []},
    ]}


@pytest.fixture
def mock_api():
    """API mock: `query_camera_stream` возвращает unique URL per call."""
    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as mock_cls:
        instance = mock_cls.return_value
        instance.http = AsyncMock()
        instance.http.user_agent = AsyncMock()
        instance.query_places = AsyncMock(return_value=_places())
        instance.query_balance = AsyncMock(return_value={})
        instance.query_access_controls = AsyncMock(return_value=[])
        instance.query_cameras = AsyncMock(return_value=[])
        instance.query_sections = AsyncMock(return_value=[])
        instance.query_public_cameras = AsyncMock(return_value=_public_cameras())
        instance.query_screens_settings = AsyncMock(return_value=_screens_visible())
        instance.query_dnd_settings = AsyncMock(return_value=[])

        counter = {"n": 0}

        async def _stream(camera_id: str):
            counter["n"] += 1
            return f"https://op.example/stream/{camera_id}/token{counter['n']}.flv"

        instance.query_camera_stream = AsyncMock(side_effect=_stream)
        instance.query_camera_snapshot = AsyncMock(return_value=b"\x89PNG\r\n")
        yield mock_cls


def _make_config_entry(*, use_go2rtc: bool = False) -> MockConfigEntry:
    ua = UserAgent()
    ua.operator_id = "1"
    return MockConfigEntry(
        domain=DOMAIN,
        version=3,
        unique_id="test_unique_subscriber_S1",
        title="Test",
        data={
            CONF_ACCESS_TOKEN: "T1",
            CONF_REFRESH_TOKEN: "R1",
            CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(ua.json()),
            "account_id": "A1",
            "subscriber_id": "S1",
            "use_go2rtc": use_go2rtc,
            "go2rtc_base_url": "http://127.0.0.1:1984",
            "go2rtc_rtsp_host": "127.0.0.1",
        },
    )


def _get_camera_entity(hass: HomeAssistant, unique_id: str):
    from homeassistant.components.camera import DOMAIN as CAMERA_DOMAIN
    component = hass.data.get(CAMERA_DOMAIN)
    if component is None:
        return None
    registry = er.async_get(hass)
    entity_id = registry.async_get_entity_id("camera", DOMAIN, unique_id)
    if entity_id is None:
        return None
    return component.get_entity(entity_id)


async def _setup_camera(hass: HomeAssistant, *, use_go2rtc: bool = False):
    entry = _make_config_entry(use_go2rtc=use_go2rtc)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    cam = _get_camera_entity(hass, f"{DOMAIN}_camera_{CAM_A}")
    assert cam is not None
    return cam


def _fake_stream(available: bool) -> MagicMock:
    """Mock HA Stream объект: .available + .update_source()."""
    stream = MagicMock()
    stream.available = available
    return stream


# ─── Test A: unavailable → recovery (fresh fetch + update_source) ──────────


async def test_unavailable_stream_triggers_recovery(hass: HomeAssistant, mock_api):
    """available=False → fresh `get_camera_stream` + `update_source(fresh_url)`."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()

    stream = _fake_stream(available=False)
    cam.stream = stream

    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 1
    stream.update_source.assert_called_once()
    assert stream.update_source.call_args.args[0] is not None


# ─── Test B: available → no recovery ───────────────────────────────────────


async def test_available_stream_no_recovery(hass: HomeAssistant, mock_api):
    """available=True → recovery не запускается."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()

    stream = _fake_stream(available=True)
    cam.stream = stream

    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0
    stream.update_source.assert_not_called()


# ─── Test C: cooldown — частые сигналы дают 1 recovery ─────────────────────


async def test_recovery_respects_cooldown(hass: HomeAssistant, mock_api):
    """Два быстрых available=False подряд → только 1 fetch (cooldown)."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()

    stream = _fake_stream(available=False)
    cam.stream = stream

    cam._on_stream_state_change()
    cam._on_stream_state_change()  # сразу второй — внутри cooldown-окна
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 1


# ─── Test D: entity unavailable → no recovery ──────────────────────────────


async def test_no_recovery_when_entity_unavailable(hass: HomeAssistant, mock_api):
    """Камера отсутствует в coordinator.data (available=False у entity) →
    recovery не делает HTTP (нечего восстанавливать)."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()

    # Убираем камеру из снапшота координатора → cam.available == False.
    cam.coordinator.data = {"cameras": [], "locks": [], "balances": [],
                            "places": _places(), "dnd": {}}
    assert cam.available is False

    stream = _fake_stream(available=False)
    cam.stream = stream

    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0
    stream.update_source.assert_not_called()


# ─── Test E: empty stream url → graceful ───────────────────────────────────


async def test_recovery_empty_url_graceful(hass: HomeAssistant, mock_api):
    """Operator вернул empty URL → recovery не зовёт `update_source` (no crash)."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream = AsyncMock(return_value=None)

    stream = _fake_stream(available=False)
    cam.stream = stream

    cam._on_stream_state_change()
    await hass.async_block_till_done()

    stream.update_source.assert_not_called()


# ─── Test F: go2rtc-path → recovery через stream manager ──────────


async def test_recovery_go2rtc_path_calls_manager(hass: HomeAssistant, mock_api):
    """Proxied recovery PATCHes go2rtc without restarting the stable HA URL."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()

    stream = _fake_stream(available=False)
    cam.stream = stream

    with patch.object(
        cam._stream_manager.client,
        "async_patch_stream",
        new=AsyncMock(),
    ) as mock_patch:
        cam._on_stream_state_change()
        await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 1
    mock_patch.assert_awaited_once()
    stream.update_source.assert_not_called()


# ─── A-71 v2: go2rtc producer-health poll (go2rtc/WebRTC-only, лифты) ──────
#
# Контекст: камеры без legacy HA Stream worker (обслуживаются только через
# go2rtc/WebRTC — напр. лифты) не дают сигнала `stream.available → False`.
# Для них поллим go2rtc `/api/streams` producer `bytes_recv`: заморожен при
# наличии consumers → producer мёртв (operator EOF) → тот же recovery.


async def test_go2rtc_poll_frozen_triggers_recovery(hass: HomeAssistant, mock_api):
    """bytes_recv не растёт между опросами при consumers>0 → recovery."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._fetch_go2rtc_stream_info = AsyncMock(
        return_value=([{"bytes_recv": 1000}], [{}])
    )

    with patch.object(
        cam._stream_manager.client,
        "async_patch_stream",
        new=AsyncMock(),
    ) as mock_patch:
        await cam._async_poll_go2rtc_health()  # baseline (prev=None) — без recovery
        await cam._async_poll_go2rtc_health()  # тот же bytes_recv → frozen → recovery
        await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 1
    mock_patch.assert_awaited_once()


async def test_go2rtc_poll_first_call_only_baselines(hass: HomeAssistant, mock_api):
    """Первый опрос лишь ставит baseline — recovery не запускается."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._fetch_go2rtc_stream_info = AsyncMock(
        return_value=([{"bytes_recv": 1000}], [{}])
    )

    await cam._async_poll_go2rtc_health()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0
    assert cam._go2rtc_last_bytes_recv == 1000


async def test_go2rtc_poll_growing_no_recovery(hass: HomeAssistant, mock_api):
    """bytes_recv растёт (живой поток) → recovery не запускается."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._fetch_go2rtc_stream_info = AsyncMock(side_effect=[
        ([{"bytes_recv": 1000}], [{}]),
        ([{"bytes_recv": 2000}], [{}]),
        ([{"bytes_recv": 3000}], [{}]),
    ])

    for _ in range(3):
        await cam._async_poll_go2rtc_health()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0


async def test_go2rtc_poll_no_consumers_resets_baseline(hass: HomeAssistant, mock_api):
    """Нет consumers (никто не смотрит) → baseline сброшен, recovery нет даже
    при «замороженном» bytes_recv."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._fetch_go2rtc_stream_info = AsyncMock(
        return_value=([{"bytes_recv": 1000}], [])
    )

    await cam._async_poll_go2rtc_health()
    await cam._async_poll_go2rtc_health()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0
    assert cam._go2rtc_last_bytes_recv is None


async def test_go2rtc_poll_fetch_failure_graceful(hass: HomeAssistant, mock_api):
    """go2rtc недоступен / не-JSON (_fetch вернул None) → no-op, без падения."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._fetch_go2rtc_stream_info = AsyncMock(return_value=None)

    await cam._async_poll_go2rtc_health()
    await cam._async_poll_go2rtc_health()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0


async def test_health_poll_registered_only_for_go2rtc(hass: HomeAssistant, mock_api):
    """Таймер health-poll регистрируется для use_go2rtc, и НЕ для прямого FLV."""
    cam_go2rtc = await _setup_camera(hass, use_go2rtc=True)
    assert cam_go2rtc._unsub_health_poll is not None


async def test_health_poll_not_registered_without_go2rtc(
    hass: HomeAssistant, mock_api
):
    cam_direct = await _setup_camera(hass, use_go2rtc=False)
    assert cam_direct._unsub_health_poll is None


async def test_fetch_go2rtc_stream_info_parses_response(
    hass: HomeAssistant, mock_api
):
    """`_fetch_go2rtc_stream_info` парсит реальный shape go2rtc /api/streams.

    NB: используем прямой mock session.get вместо `aioresponses` — последний
    leak'ает aiohttp `_run_safe_shutdown_loop` thread на старых комбах
    HA/Python, что валит `verify_cleanup` фикстуру pytest-homeassistant.
    """
    cam = await _setup_camera(hass, use_go2rtc=True)

    cam._stream_manager.client.async_get_stream = AsyncMock(
        return_value=Go2RtcStreamInfo(
            producers=({"bytes_recv": 42},),
            consumer_count=1,
            producer_active=True,
        )
    )

    info = await cam._fetch_go2rtc_stream_info()

    assert info is not None
    producers, consumers = info
    assert producers[0]["bytes_recv"] == 42
    assert isinstance(consumers, list) and len(consumers) == 1


# ─── A-71 v3: proactive keep-alive refresh (active streams only) ───────────
#
# DIAG (T20-08, 17ч): v1/v2 не покрывают реальный кейс — consumers падает с
# >0 до 0 ВНУТРИ 30с poll-окна, session-level cutoff операторского бэкенда
# бьёт ВСЕ потоки разом. Решение: proactive refresh ~25 мин, ТОЛЬКО для
# streams с активными consumers (не нагружаем сеть впустую).


async def test_proactive_refresh_active_consumers_triggers_recovery(
    hass: HomeAssistant, mock_api
):
    """consumers > 0 + cooldown прошёл → recovery scheduled."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    # Cooldown давно прошёл. NB: используем relative offset от
    # `time.monotonic()`, а не 0.0 — в CI-контейнерах с малым uptime
    # `monotonic()-0.0` может быть < `min_age` (855s) → proactive skip.
    cam._last_recovery_monotonic = time.monotonic() - 10000.0
    cam._fetch_go2rtc_stream_info = AsyncMock(
        return_value=([{"bytes_recv": 100000}], [{}])
    )

    with patch.object(
        cam._stream_manager.client,
        "async_patch_stream",
        new=AsyncMock(),
    ) as mock_patch:
        await cam._async_proactive_refresh()
        await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 1
    mock_patch.assert_awaited_once()


async def test_proactive_refresh_no_consumers_skips(
    hass: HomeAssistant, mock_api
):
    """consumers == 0 → skip (нет смысла рефрешить кого никто не смотрит)."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._last_recovery_monotonic = time.monotonic() - 10000.0
    cam._fetch_go2rtc_stream_info = AsyncMock(
        return_value=([{"bytes_recv": 100000}], [])
    )

    await cam._async_proactive_refresh()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0


async def test_proactive_refresh_skips_background_eligible_manager_stream(
    hass: HomeAssistant,
    mock_api,
) -> None:
    """Manager preload is not an external viewer and owns its own cadence."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._stream_manager.keep_warm = True
    assert cam._stream_manager.is_camera_eligible(cam._id) is True
    cam._fetch_go2rtc_stream_info = AsyncMock(
        return_value=([{"bytes_recv": 100000}], [{}])
    )

    await cam._async_proactive_refresh()
    await hass.async_block_till_done()

    cam._fetch_go2rtc_stream_info.assert_not_awaited()
    instance.query_camera_stream.assert_not_awaited()


async def test_proactive_refresh_recent_cooldown_skips(
    hass: HomeAssistant, mock_api
):
    """Recent v1/v2 recovery → cooldown активен → skip."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    # Только что было recovery (cooldown активен — refresh не нужен).
    cam._last_recovery_monotonic = time.monotonic()
    cam._fetch_go2rtc_stream_info = AsyncMock(
        return_value=([{"bytes_recv": 100000}], [{}])
    )

    await cam._async_proactive_refresh()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0


async def test_proactive_refresh_fetch_failure_graceful(
    hass: HomeAssistant, mock_api
):
    """go2rtc недоступен → skip без падений."""
    cam = await _setup_camera(hass, use_go2rtc=True)
    instance = mock_api.return_value
    instance.query_camera_stream.reset_mock()
    cam._last_recovery_monotonic = time.monotonic() - 10000.0
    cam._fetch_go2rtc_stream_info = AsyncMock(return_value=None)

    await cam._async_proactive_refresh()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 0


async def test_proactive_refresh_registered_only_for_go2rtc(
    hass: HomeAssistant, mock_api
):
    cam_go2rtc = await _setup_camera(hass, use_go2rtc=True)
    assert cam_go2rtc._unsub_proactive_refresh is not None


async def test_proactive_refresh_not_registered_without_go2rtc(
    hass: HomeAssistant, mock_api
):
    cam_direct = await _setup_camera(hass, use_go2rtc=False)
    assert cam_direct._unsub_proactive_refresh is None


# ─── Backoff при устойчивых отказах оператора ──────────────────────────────


async def test_failed_recovery_widens_cooldown(hass: HomeAssistant, mock_api):
    """Неудачная попытка удваивает паузу до следующей.

    Оператор умеет отвечать 500 часами подряд. Без backoff health-poll дёргал
    recovery раз в минуту бесконечно — впустую и для нас, и для оператора.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream = AsyncMock(return_value=None)

    assert cam._recovery_cooldown == camera_module.STREAM_RECOVERY_COOLDOWN

    stream = _fake_stream(available=False)
    cam.stream = stream
    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert cam._recovery_failures == 1
    assert cam._recovery_cooldown == camera_module.STREAM_RECOVERY_COOLDOWN * 2

    # Вторая неудача — ещё вдвое.
    cam._last_recovery_monotonic = time.monotonic() - 10000.0
    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert cam._recovery_failures == 2
    assert cam._recovery_cooldown == camera_module.STREAM_RECOVERY_COOLDOWN * 4


@pytest.mark.parametrize("failures", [7, 99, 1023, 1024, 4096, 100_000])
async def test_backoff_is_capped(hass: HomeAssistant, mock_api, failures):
    """Пауза не растёт бесконечно и не переполняет float.

    Счётчик ничем не ограничен, а `2 ** failures` перестаёт помещаться во
    float примерно на 1024-й неудаче подряд. Прежний тест пинил только 99 и
    проходил даже без ограничения показателя, поэтому граница проверяется
    явно: исключение отсюда летит из `@callback`, который зовут HA Stream и
    оба таймера, и авто-recovery для камеры умерла бы насовсем.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)

    cam._recovery_failures = failures

    assert cam._recovery_cooldown == camera_module.STREAM_RECOVERY_BACKOFF_MAX


async def test_successful_recovery_resets_backoff(hass: HomeAssistant, mock_api):
    """Первый успех возвращает обычную паузу — накопленные отказы не липнут."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream = AsyncMock(return_value=None)

    stream = _fake_stream(available=False)
    cam.stream = stream
    cam._on_stream_state_change()
    await hass.async_block_till_done()
    assert cam._recovery_failures == 1

    instance.query_camera_stream = AsyncMock(return_value="rtsp://ok/stream")
    cam._last_recovery_monotonic = time.monotonic() - 10000.0
    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert cam._recovery_failures == 0
    assert cam._recovery_cooldown == camera_module.STREAM_RECOVERY_COOLDOWN


async def test_backoff_suppresses_repeat_attempts(hass: HomeAssistant, mock_api):
    """Пока backoff не истёк, фоновая попытка не идёт к оператору.

    Это и есть суть фикса: при устойчивом отказе мы перестаём долбить API
    каждую минуту.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream = AsyncMock(return_value=None)

    stream = _fake_stream(available=False)
    cam.stream = stream
    cam._on_stream_state_change()
    await hass.async_block_till_done()
    assert instance.query_camera_stream.await_count == 1

    # Прошло 45 секунд: старого cooldown (30с) хватило бы, нового (60с) — нет.
    cam._last_recovery_monotonic = time.monotonic() - 45.0
    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert instance.query_camera_stream.await_count == 1


async def test_manual_open_ignores_backoff(hass: HomeAssistant, mock_api):
    """Ручное открытие камеры пробует поток независимо от накопленных отказов.

    Backoff гасит только фоновые попытки: пользователь, открывший карточку,
    должен получить свежую попытку сразу.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    cam._recovery_failures = 99

    instance.query_camera_stream = AsyncMock(return_value="rtsp://ok/stream")
    url = await cam.stream_source()

    assert url == "rtsp://ok/stream"
    assert instance.query_camera_stream.await_count == 1


async def test_successful_open_clears_recovery_backoff(hass: HomeAssistant, mock_api):
    """Успешное открытие камеры возвращает обычный ритм фоновых попыток.

    Иначе камера уносила бы накопленный получасовой интервал в уже здоровый
    период: оператор отвечает, а первая фоновая попытка ждёт до получаса.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    cam._recovery_failures = 6
    assert cam._recovery_cooldown == camera_module.STREAM_RECOVERY_BACKOFF_MAX

    instance.query_camera_stream = AsyncMock(return_value="rtsp://ok/stream")
    assert await cam.stream_source() == "rtsp://ok/stream"

    assert cam._recovery_failures == 0
    assert cam._recovery_cooldown == camera_module.STREAM_RECOVERY_COOLDOWN


# ─── Снимок: кэш и фоновое обновление ──────────────────────────────────────

# Реальные кадры начинаются с JPEG SOI; проверка сигнатуры — часть защиты от
# того, чтобы тело ошибки оператора попало в кэш как «картинка».
_JPEG_1 = b"\xff\xd8" + b"FRAME-1"
_JPEG_2 = b"\xff\xd8" + b"FRAME-2"
_JPEG_FULL = b"\xff\xd8" + b"FRAME-FULL"
_JPEG_ICON = b"\xff\xd8" + b"FRAME-ICON"
_OPERATOR_ERROR_BODY = b'{"error":"internal server error"}'

_SIZE = (320, 180)


def _age_snapshot(cam, size, seconds: float) -> None:
    """Состарить закэшированный кадр на заданное число секунд."""
    image, taken = cam._snapshots[size]
    cam._snapshots[size] = (image, taken - seconds)


async def _settle_snapshot(cam) -> None:
    """Дождаться фонового обновления детерминированно.

    `async_block_till_done()` фоновые задачи записи не ждёт, а зелёный прогон
    держался лишь на том, что мок резолвится без реальной приостановки.
    """
    task = cam._snapshot_task
    if task is not None:
        async with asyncio.timeout(5):
            await asyncio.shield(task)


async def test_snapshot_served_from_cache_while_fresh(hass: HomeAssistant, mock_api):
    """Свежий кадр отдаётся из памяти, оператора не беспокоим."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)

    first = await cam.async_camera_image(*_SIZE)
    second = await cam.async_camera_image(*_SIZE)

    assert first == second == _JPEG_1
    assert instance.query_camera_snapshot.await_count == 1
    # Счётчик один и без этой строки: фоновая задача стартует не сразу, и
    # проверять надо сам факт её постановки, а не результат.
    assert cam._snapshot_task is None, "свежий кадр не нуждается в обновлении"


async def test_stale_snapshot_returned_immediately_and_refreshed(
    hass: HomeAssistant, mock_api
):
    """Устаревший кадр отдаётся сразу, новый едет в фоне."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_FRESH_SECONDS + 1)
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_2)

    stale = await cam.async_camera_image(*_SIZE)

    assert stale == _JPEG_1, "ответ не должен ждать оператора"
    await _settle_snapshot(cam)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_2


async def test_too_stale_snapshot_waits_for_fresh_frame(hass: HomeAssistant, mock_api):
    """Слишком старый кадр не выдаётся за текущий.

    `camera.snapshot` в автоматизации и постер экрана вызова не поллят камеру,
    поэтому фонового обновления не дождались бы и приложили бы вид «с момента
    последнего просмотра».
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_MAX_STALE_SECONDS + 1)
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_2)

    assert await cam.async_camera_image(*_SIZE) == _JPEG_2


async def test_operator_error_body_never_becomes_the_frame(
    hass: HomeAssistant, mock_api
):
    """Тело ошибки оператора не подменяет собой кадр.

    Бинарный путь раньше отдавал тело любого ответа, поэтому 500 приходила
    непустыми байтами, проходила проверку «есть картинка» и залипала в кэше:
    прошлый исправный кадр уничтожался, а ошибка показывалась как превью.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_FRESH_SECONDS + 1)
    instance.query_camera_snapshot = AsyncMock(return_value=_OPERATOR_ERROR_BODY)

    assert await cam.async_camera_image(*_SIZE) == _JPEG_1
    await _settle_snapshot(cam)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1


async def test_background_snapshot_failure_keeps_previous_frame(
    hass: HomeAssistant, mock_api
):
    """Отказ оператора в фоне не оставляет карточку без картинки."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_FRESH_SECONDS + 1)
    instance.query_camera_snapshot = AsyncMock(side_effect=RuntimeError("operator 500"))

    assert await cam.async_camera_image(*_SIZE) == _JPEG_1
    await _settle_snapshot(cam)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1


async def test_first_snapshot_waits_for_operator(hass: HomeAssistant, mock_api):
    """Показать нечего — ждём; и это единственный запрос, без фонового дубля."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)

    assert await cam.async_camera_image(*_SIZE) == _JPEG_1
    assert instance.query_camera_snapshot.await_count == 1
    # Иначе первое открытие стоило бы оператору двух запросов вместо одного.
    assert cam._snapshot_task is None


async def test_concurrent_first_open_makes_one_request(hass: HomeAssistant, mock_api):
    """Одновременные зрители на холодном кэше не размножают запросы.

    Оператор рвёт параллельные сессии — та же причина, по которой
    дедуплицирован `stream_source` (A-68).
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value

    async def _slow_snapshot(*_args, **_kwargs):
        await asyncio.sleep(0)
        return _JPEG_1

    instance.query_camera_snapshot = AsyncMock(side_effect=_slow_snapshot)

    results = await asyncio.gather(*(cam.async_camera_image(*_SIZE) for _ in range(5)))

    assert results == [_JPEG_1] * 5
    assert instance.query_camera_snapshot.await_count == 1


async def test_snapshot_refresh_is_not_duplicated(hass: HomeAssistant, mock_api):
    """Несколько запросов подряд не плодят фоновых задач."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_FRESH_SECONDS + 1)
    for _ in range(5):
        await cam.async_camera_image(*_SIZE)
    await _settle_snapshot(cam)

    assert instance.query_camera_snapshot.await_count == 2


async def test_snapshot_key_follows_operator_request(hass: HomeAssistant, mock_api):
    """Запрос без размеров и с размерами по умолчанию — одна и та же запись.

    Координатор всё равно подставляет ширину по умолчанию, поэтому раздельные
    ячейки означали бы поход за одинаковым кадром дважды.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_FULL)

    await cam.async_camera_image(None, None)
    # Размеры сверяем с проводом и литералом, а не с самой нормализацией:
    # иначе любая согласованная поломка ключа осталась бы незамеченной.
    assert instance.query_camera_snapshot.await_args.args[1:] == (300, 169)
    assert (300, 169) in cam._snapshots

    assert await cam.async_camera_image(300, 169) == _JPEG_FULL
    assert instance.query_camera_snapshot.await_count == 1

    # Другой размер — отдельная запись, чужую не вытесняет.
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)
    await _settle_snapshot(cam)
    assert await cam.async_camera_image(None, None) == _JPEG_FULL


async def test_hidden_camera_serves_no_cached_frame(hass: HomeAssistant, mock_api):
    """Скрытая камера не отдаёт даже прогретый кадр.

    Guard стоит до кэша; если его переставить ниже, скрытая камера начала бы
    показывать картинку — молча, вопреки A-63.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)
    instance.query_camera_snapshot.reset_mock()

    with patch.object(cam, "_is_hidden", return_value=True):
        assert await cam.async_camera_image(*_SIZE) is None

    assert instance.query_camera_snapshot.await_count == 0


async def test_unavailable_camera_serves_no_cached_frame(
    hass: HomeAssistant, mock_api
):
    """Камера выпала из снапшота координатора — кадр из кэша тоже не отдаём."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    cam.coordinator.data = {"cameras": [], "locks": [], "balances": [],
                            "places": _places(), "dnd": {}}
    assert cam.available is False

    assert await cam.async_camera_image(*_SIZE) is None


async def test_larger_cached_frame_covers_a_smaller_request(
    hass: HomeAssistant, mock_api
):
    """Крупный кадр годится вместо мелкого: ядро уменьшит его само.

    HA просит разные размеры для списка, карточки и полноэкранного вида
    (в проде наблюдались 80x80, 300x169, 390x219, 490x276, 1024x576), и
    ожидание на каждом новом размере снова давало бы белый экран.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_FULL)
    await cam.async_camera_image(1024, 576)

    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    immediate = await cam.async_camera_image(*_SIZE)

    assert immediate == _JPEG_FULL, "ответ не должен ждать оператора"
    await _settle_snapshot(cam)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1


async def test_icon_sized_frame_is_not_stretched_over_a_card(
    hass: HomeAssistant, mock_api
):
    """Иконочный кадр не растягивается на большую карточку.

    Подстановка спасает от белого экрана, но `80x80`, растянутый на всю
    карточку, — нечитаемое месиво: пользователь видит пиксельную кашу вместо
    камеры. Здесь лучше подождать оператора.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_ICON)
    await cam.async_camera_image(80, 80)

    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_FULL)
    shown = await cam.async_camera_image(490, 276)

    assert shown == _JPEG_FULL, "иконку показывать нельзя, нужен нормальный кадр"


async def test_smaller_frame_is_never_upscaled(hass: HomeAssistant, mock_api):
    """Меньший кадр не подставляется вовсе, даже если разница невелика.

    Увеличение всегда портит картинку, поэтому правило простое: годится
    только кадр не мельче запрошенного. Уменьшение безвредно.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(390, 219)

    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_FULL)

    assert await cam.async_camera_image(490, 276) == _JPEG_FULL


async def test_operator_refusal_pauses_snapshot_requests(
    hass: HomeAssistant, mock_api
):
    """Отказ оператора выдерживает паузу вместо запроса на каждый рендер.

    Прод: `531` на `/snapshots` для трёх камер подряд. Кадра это всё равно не
    даёт, а карточка перерисовывается постоянно.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))

    assert await cam.async_camera_image(*_SIZE) is None
    assert instance.query_camera_snapshot.await_count == 1

    for _ in range(5):
        assert await cam.async_camera_image(*_SIZE) is None

    assert instance.query_camera_snapshot.await_count == 1, (
        "пауза после отказа не соблюдается"
    )


@pytest.mark.parametrize("failures", [0, 6, 1023, 99_999])
async def test_snapshot_retry_pause_is_capped(
    hass: HomeAssistant, mock_api, failures
):
    """Пауза растёт, но не переполняется — урок A-104.

    Смотрим на состояние после реального отказа, а не на арифметику,
    переписанную в теле теста: та проходила при любом продовом коде, включая
    буквальный рецидив переполнения.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))
    cam._snapshot_failures = failures

    await cam._async_fetch_snapshot_impl(_SIZE)

    # Метку берём после запроса: остаток паузы заведомо не больше потолка.
    pause = cam._snapshot_retry_after - time.monotonic()
    assert 0 < pause <= camera_module.SNAPSHOT_RETRY_MAX_SECONDS


async def test_recovered_operator_clears_snapshot_pause(
    hass: HomeAssistant, mock_api
):
    """Первый успешный кадр возвращает обычный ритм."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))
    await cam.async_camera_image(*_SIZE)
    assert cam._snapshot_retry_after > 0

    cam._snapshot_retry_after = 0.0
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)

    assert await cam.async_camera_image(*_SIZE) == _JPEG_1
    assert cam._snapshot_failures == 0
    assert cam._snapshot_retry_after == 0.0


async def test_operator_refusal_pauses_background_refresh(
    hass: HomeAssistant, mock_api
):
    """Пауза действует и на фоновое обновление, а не только на первый кадр.

    Прод-триггер наступает при открытых карточках, то есть на прогретом кэше:
    карточка перерисовывается каждые несколько секунд, кадр каждый раз
    устаревший, и без этой проверки каждый рендер уходил к оператору — ровно
    то, против чего пауза и заведена.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))
    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_FRESH_SECONDS + 1)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1
    await _settle_snapshot(cam)
    assert instance.query_camera_snapshot.await_count == 1

    # Пауза после первого отказа — не символическая.
    assert cam._snapshot_retry_after - time.monotonic() > 10.0

    for _ in range(5):
        assert await cam.async_camera_image(*_SIZE) == _JPEG_1
        await _settle_snapshot(cam)

    assert instance.query_camera_snapshot.await_count == 1, (
        "фоновое обновление игнорирует паузу"
    )


async def test_refusal_does_not_serve_a_frame_past_the_ceiling(
    hass: HomeAssistant, mock_api
):
    """Отказ оператора не повод показать протухший кадр как текущий.

    Иначе автоматизация «позвонили в дверь → снимок» молча сохранила бы
    вчерашний вид вместо честного отсутствия кадра.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_MAX_STALE_SECONDS + 1)
    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))

    assert await cam.async_camera_image(*_SIZE) is None


async def test_refusal_does_not_stretch_an_icon_over_a_card(
    hass: HomeAssistant, mock_api
):
    """При отказе оператора правило размера тоже действует.

    Запрет на растягивание иконки зафиксирован отдельным тестом, но обходился
    через путь отказа — два правила в одном файле противоречили друг другу.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_ICON)
    await cam.async_camera_image(80, 80)

    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))

    assert await cam.async_camera_image(490, 276) is None


async def test_snapshot_cache_stays_within_budget(hass: HomeAssistant, mock_api):
    """Кэш не растёт бесконечно: размер задаёт запрос, а не мы.

    Ширина приходит из query-строки `/api/camera_proxy`, поэтому число разных
    ключей ограничено только числом обращений.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)

    widths = list(range(100, 100 + 3 * camera_module.SNAPSHOT_CACHE_ENTRIES))
    for width in widths:
        await cam.async_camera_image(width, 100)

    assert len(cam._snapshots) <= camera_module.SNAPSHOT_CACHE_ENTRIES
    # Вытесняется самый старый, а не самый свежий: иначе бюджет соблюдён, но
    # только что загруженный кадр каждый раз выбрасывается — то есть A-105
    # возвращается, как только размеров становится больше бюджета.
    assert (widths[-1], 100) in cam._snapshots
    assert (widths[0], 100) not in cam._snapshots


async def test_cancelled_wait_does_not_start_a_second_request(
    hass: HomeAssistant, mock_api
):
    """Отмена ожидания не открывает вторую сессию к оператору.

    Ядро рвёт ожидание снимка через 10 с, а запрос живёт до 60 с. Снятие
    записи о запросе в `finally` ожидающего кадра означало бы, что медленный
    оператор — тот самый, ради которого дедупликация и нужна, — получает два
    параллельных запроса.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    release = asyncio.Event()

    async def _slow(*_args, **_kwargs):
        await release.wait()
        return _JPEG_1

    instance.query_camera_snapshot = AsyncMock(side_effect=_slow)

    first = asyncio.create_task(cam.async_camera_image(*_SIZE))
    for _ in range(3):
        await asyncio.sleep(0)
    first.cancel()
    with pytest.raises(asyncio.CancelledError):
        await first

    second = asyncio.create_task(cam.async_camera_image(*_SIZE))
    for _ in range(3):
        await asyncio.sleep(0)
    release.set()

    assert await second == _JPEG_1
    assert instance.query_camera_snapshot.await_count == 1, (
        "отмена ожидания открыла второй запрос к оператору"
    )


async def test_fresh_image_bypasses_the_cache(hass: HomeAssistant, mock_api):
    """Экран вызова получает текущий кадр, а не прошлый.

    Гость стоит у двери сейчас; кадр из кэша показал бы предыдущего.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1

    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_2)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1, "кэш ещё свеж"

    assert await cam.async_fresh_camera_image(*_SIZE) == _JPEG_2


async def test_removal_cancels_background_refresh(hass: HomeAssistant, mock_api):
    """Удаление сущности снимает фоновый фетч, а не оставляет его на мёртвой."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)
    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_FRESH_SECONDS + 1)

    release = asyncio.Event()

    async def _slow(*_args, **_kwargs):
        await release.wait()
        return _JPEG_2

    instance.query_camera_snapshot = AsyncMock(side_effect=_slow)
    await cam.async_camera_image(*_SIZE)
    task = cam._snapshot_task
    assert task is not None and not task.done()

    await cam.async_will_remove_from_hass()
    release.set()

    with pytest.raises(asyncio.CancelledError):
        await task


async def test_call_screen_shows_nothing_rather_than_a_past_visitor(
    hass: HomeAssistant, mock_api
):
    """Экран вызова при отказе оператора не подставляет кадр из кэша.

    Кадр пятиминутной давности от текущего не отличить, а смотрят на него
    ровно чтобы понять, кто стоит у двери прямо сейчас. Пустое место честнее.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)
    assert cam._snapshots[_SIZE][0] == _JPEG_1

    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))

    assert await cam.async_fresh_camera_image(*_SIZE) is None


async def test_substitution_picks_the_freshest_admissible_frame(
    hass: HomeAssistant, mock_api
):
    """Из годных кадров подставляется свежайший, а не первый попавшийся."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(640, 360)
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_2)
    await cam.async_camera_image(800, 450)

    # Больший кадр устарел, меньший (но всё ещё годный) свеж.
    _age_snapshot(cam, (800, 450), 200.0)

    assert await cam.async_camera_image(320, 180) == _JPEG_1


async def test_operator_request_belongs_to_the_entry(
    hass: HomeAssistant, mock_api
):
    """Запрос к оператору снимается вместе с выгрузкой записи.

    Запрос живёт до минуты. Оставшись за `hass`, он пережил бы выгрузку и
    перезагрузку интеграции.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    release = asyncio.Event()

    async def _slow(*_args, **_kwargs):
        await release.wait()
        return _JPEG_1

    instance.query_camera_snapshot = AsyncMock(side_effect=_slow)
    pending = asyncio.create_task(cam.async_camera_image(*_SIZE))
    for _ in range(3):
        await asyncio.sleep(0)
    task = cam._snapshot_inflight[_SIZE]

    assert await hass.config_entries.async_unload(cam._entry.entry_id)
    release.set()

    assert task.cancelled(), "операторский запрос пережил выгрузку записи"
    pending.cancel()


async def test_mjpeg_interval_stays_inside_the_freshness_window(
    hass: HomeAssistant, mock_api
):
    """Интервал MJPEG строго меньше окна свежести.

    При равенстве ядро отмеряет период до запроса, кадр на каждом тике
    оказывается ровно на границе окна, и обновление срабатывает через раз —
    половина показанных кадров минутной давности при той же нагрузке.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)

    # Нижняя граница — против дефолта ядра (0.5 с), ради замены которого
    # атрибут и заведён; `0 <` было бы истинно всегда.
    assert 1.0 <= cam.frame_interval < camera_module.SNAPSHOT_FRESH_SECONDS


async def test_operator_refusal_is_logged_once_per_outage(
    hass: HomeAssistant, mock_api, caplog
):
    """Отказ виден в журнале, но одной строкой, а не на каждый рендер.

    Прежний ERROR на каждый запрос и был спамом; молчание же означает, что
    длительный отказ не виден вообще — а обе прошлые находки по этому
    эндпоинту нашлись именно разбором прод-логов.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))

    with caplog.at_level(logging.INFO):
        for _ in range(5):
            await cam._async_fetch_snapshot_impl(_SIZE)

        refusals = [r for r in caplog.records if "не отдаёт снимок" in r.msg]
        assert len(refusals) == 1, "отказ должен логироваться по фронту"
        assert refusals[0].levelno == logging.WARNING

        instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
        await cam._async_fetch_snapshot_impl(_SIZE)

    recovered = [r for r in caplog.records if "снова отдаёт снимки" in r.msg]
    assert len(recovered) == 1


async def test_freshness_window_is_half_a_minute(hass: HomeAssistant, mock_api):
    """Окно свежести — тридцать секунд, а не десять.

    Число подобрано по проду: карточка опрашивает камеру примерно раз в
    десять секунд, и при равном окне почти каждый опрос уходил в фон.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    _age_snapshot(cam, _SIZE, 25.0)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1
    assert cam._snapshot_task is None, "кадр 25 с ещё свежий"

    _age_snapshot(cam, _SIZE, 10.0)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1
    assert cam._snapshot_task is not None, "кадр 35 с пора обновить"
    await _settle_snapshot(cam)
    assert instance.query_camera_snapshot.await_count == 2


async def test_staleness_ceiling_is_five_minutes(hass: HomeAssistant, mock_api):
    """Потолок устаревания — пять минут, а не одна.

    При коротком потолке кадр протухал, пока страница закрыта, и возвращение
    пользователя снова встречало белым экраном.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    instance.query_camera_snapshot = AsyncMock(side_effect=ClientError("531"))
    _age_snapshot(cam, _SIZE, 290.0)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_1, (
        "кадр моложе потолка ещё показываем"
    )
    await _settle_snapshot(cam)

    _age_snapshot(cam, _SIZE, 20.0)
    assert await cam.async_camera_image(*_SIZE) is None, (
        "кадр старше потолка выдавать нельзя"
    )


async def test_frame_survives_a_closed_page(hass: HomeAssistant, mock_api):
    """Кадр переживает закрытие страницы и возврат через несколько минут.

    Фоновое обновление кладёт кадр в память, но забрать его некому, пока
    карточку не откроют снова. При коротком потолке кадр протухал раньше
    возвращения пользователя: запрос потрачен, а белый экран остался.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)

    # Пользователь ушёл на две минуты.
    _age_snapshot(cam, _SIZE, 120.0)
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_2)

    assert await cam.async_camera_image(*_SIZE) == _JPEG_1, (
        "возврат на страницу не должен ждать оператора"
    )
    await _settle_snapshot(cam)
    assert await cam.async_camera_image(*_SIZE) == _JPEG_2


# ─── Восстановление потока: отказы оператора ───────────────────────────────


async def test_recovery_survives_operator_failure(hass: HomeAssistant, mock_api):
    """Отказ оператора при восстановлении не должен всплывать наружу.

    Восстановление запускается из колбэка состояния потока; исключение оттуда
    ушло бы в журнал трассировкой и не дало бы отработать backoff.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream = AsyncMock(side_effect=ClientError("531"))
    cam.stream = _fake_stream(available=False)

    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert cam._recovery_failures == 1, "неудача должна учитываться в паузе"


async def test_recovery_without_url_counts_as_failure(hass: HomeAssistant, mock_api):
    """Пустой адрес — тоже неудача: восстанавливать нечем."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_stream = AsyncMock(return_value=None)
    stream = _fake_stream(available=False)
    cam.stream = stream

    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert cam._recovery_failures == 1
    stream.update_source.assert_not_called()


async def test_recovery_survives_a_failing_stream_worker(
    hass: HomeAssistant, mock_api
):
    """Отказ самого HA Stream при подстановке адреса не роняет камеру."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    stream = _fake_stream(available=False)
    stream.update_source.side_effect = RuntimeError("worker занят")
    cam.stream = stream

    cam._on_stream_state_change()
    await hass.async_block_till_done()

    assert cam._recovery_failures == 0, "адрес получен — попытка удачная"



# ─── Вспомогательные пути камеры ────────────────────────────────────────────


async def test_rtsp_urls_require_go2rtc(hass: HomeAssistant, mock_api):
    """Без go2rtc адреса потока не существует, и об этом говорится прямо.

    Скрытый адрес с пустыми полями увёл бы отладку в сторону: человек искал
    бы проблему в сети, а go2rtc просто не настроен.
    """
    cam = await _setup_camera(hass, use_go2rtc=False)

    assert cam._rtsp_url_redacted() == "<unconfigured>"
    with pytest.raises(RuntimeError):
        cam._rtsp_url()


async def test_hidden_camera_gives_no_fresh_frame(hass: HomeAssistant, mock_api):
    """Скрытая камера не отдаёт кадр даже экрану вызова."""
    from homeassistant.helpers import entity_registry as er

    cam = await _setup_camera(hass, use_go2rtc=False)
    registry = er.async_get(hass)
    registry.async_update_entity(cam.entity_id, hidden_by=er.RegistryEntryHider.USER)
    await hass.async_block_till_done()

    assert await cam.async_fresh_camera_image(*_SIZE) is None


async def test_background_refresh_stops_for_a_hidden_camera(
    hass: HomeAssistant, mock_api
):
    """Пока фоновая задача ждала очереди, камеру скрыли — к оператору не идём."""
    from homeassistant.helpers import entity_registry as er

    cam = await _setup_camera(hass, use_go2rtc=False)
    instance = mock_api.return_value
    instance.query_camera_snapshot = AsyncMock(return_value=_JPEG_1)
    await cam.async_camera_image(*_SIZE)
    _age_snapshot(cam, _SIZE, camera_module.SNAPSHOT_FRESH_SECONDS + 1)

    await cam.async_camera_image(*_SIZE)  # ставит фоновую задачу
    registry = er.async_get(hass)
    registry.async_update_entity(cam.entity_id, hidden_by=er.RegistryEntryHider.USER)
    await hass.async_block_till_done()
    await _settle_snapshot(cam)

    assert instance.query_camera_snapshot.await_count == 1


async def test_indoor_camera_gets_its_own_model(
    hass: HomeAssistant, mock_api, device_info_fields
):
    """Личная камера отличается от общедомовой моделью и зоной.

    Оператор их не разделяет в одном списке, а в интерфейсе разница видна.
    """
    coordinator = MagicMock()
    coordinator.data = {"cameras": []}
    entry = _make_config_entry()
    entry.runtime_data = coordinator

    cam = camera_module.ElektronnyGorodCamera(
        coordinator,
        {"id": "900", "name": "Кухня", "source": "place"},
        entry=entry,
        stream_manager=None,
    )

    assert device_info_fields(cam.device_info)["model"] == "Indoor Camera"


async def test_doorbell_lookup_finds_the_camera_of_the_call(
    hass: HomeAssistant, mock_api
):
    """Экран вызова находит камеру звонящего домофона по её идентификатору.

    Не найдя, он остался бы без видео — при том что камера в системе есть.
    """
    await _setup_camera(hass, use_go2rtc=True)
    call_cam = next(
        ent
        for ent in hass.data["camera"].entities
        if type(ent).__name__ == "ElektronnyGorodCallCamera"
    )

    assert call_cam._doorbell_lookup(CAM_A) is not None
    assert call_cam._doorbell_lookup("нет такой камеры") is None


async def test_stream_creation_subscribes_to_stalls(hass: HomeAssistant, mock_api):
    """Созданный поток подписывается на срыв — иначе восстановление не запустится."""
    cam = await _setup_camera(hass, use_go2rtc=False)
    stream = _fake_stream(available=True)

    with patch(
        "homeassistant.components.camera.Camera.async_create_stream",
        new=AsyncMock(return_value=stream),
    ):
        assert await cam.async_create_stream() is stream

    stream.set_update_callback.assert_called_once_with(cam._on_stream_state_change)


async def test_stream_creation_without_a_stream_is_harmless(
    hass: HomeAssistant, mock_api
):
    cam = await _setup_camera(hass, use_go2rtc=False)

    with patch(
        "homeassistant.components.camera.Camera.async_create_stream",
        new=AsyncMock(return_value=None),
    ):
        assert await cam.async_create_stream() is None
