"""Камера вызова на настоящих `Camera` и `Stream` ядра: idle вне звонка, поток в звонке.

A-155, часть 2. Запись поднимается целиком (`async_setup`), звонок проходит
через публичный путь контроллера: FCM `ring` → `async_answer` → `async_hangup`
или BYE с панели. Замоканы только сеть SIP, аудио-мост и go2rtc; камера, её
провайдеры и HA Stream — настоящие из ядра.
"""

from __future__ import annotations

import asyncio
import json
import threading
from collections.abc import Generator
from http import HTTPStatus
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from homeassistant.components.camera import (
    CameraEntityFeature,
    CameraWebRTCProvider,
    StreamType,
    async_register_webrtc_provider,
)
from homeassistant.components.camera.const import DATA_CAMERA_PREFS
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.elektronny_gorod.camera import ElektronnyGorodCamera
from custom_components.elektronny_gorod.const import (
    CONF_ACCESS_TOKEN,
    CONF_OPERATOR_ID,
    CONF_REFRESH_TOKEN,
    CONF_USER_AGENT,
    DOMAIN,
    SIP_DATA,
)
from custom_components.elektronny_gorod.go2rtc import Go2RtcClient
from custom_components.elektronny_gorod.user_agent import UserAgent

_CTRL = "custom_components.elektronny_gorod.sip.call_controller"
_CC = "custom_components.elektronny_gorod.call_camera"
_CALL_UID = "{domain}_{entry}_intercom_call"
_CALL_RTSP = "rtsp://127.0.0.1:8554/eg_intercom_call"


def _entry() -> MockConfigEntry:
    user_agent = UserAgent()
    user_agent.operator_id = "1"
    return MockConfigEntry(
        domain=DOMAIN,
        version=3,
        unique_id="test_subscriber_S1",
        title="Test",
        data={
            CONF_ACCESS_TOKEN: "AT",
            CONF_REFRESH_TOKEN: "RT",
            CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(user_agent.json()),
            "account_id": "A1", "subscriber_id": "S1",
            "visibility_migration_v2": True,
            "use_go2rtc": True,
            "go2rtc_base_url": "http://127.0.0.1:1984",
            "go2rtc_rtsp_host": "127.0.0.1",
            "go2rtc_keep_warm": False,
        },
    )


def _ring(call_id: str) -> dict:
    return {
        "event_type": "ring",
        "place_id": "P1",
        "access_control_id": "AC1",
        "attributes": {"call_id": call_id},
    }


class _Call:
    """Сеть звонка: SIP, аудио-мост, go2rtc. Считает сборки стрима вызова."""

    def __init__(self) -> None:
        self.manager = MagicMock()
        self.manager.in_call = False
        self.manager.register_and_hold = AsyncMock(return_value=False)
        self.manager.async_end = AsyncMock(side_effect=self._hang_up)
        self.manager.async_hangup = AsyncMock(side_effect=self._hang_up)
        self.manager.async_answer = AsyncMock(side_effect=self._answer)
        self.upsert = AsyncMock()
        self.remove = AsyncMock()
        self.on_ended = None

    async def _answer(self, *_args, **_kwargs) -> bool:
        # Настоящий SipManager считает себя в разговоре, как только accept вернул True.
        self.manager.in_call = True
        return True

    async def _hang_up(self) -> None:
        self.manager.in_call = False

    def manager_factory(self, *_args, on_ended=None, **_kwargs):
        self.on_ended = on_ended
        return self.manager


class _Worker:
    """Подменяет `stream_worker`: «держит» RTSP, пока ядро не попросит выйти."""

    def __init__(self) -> None:
        self.started = 0
        self.running = threading.Event()

    def __call__(self, _source, _options, _settings, _state, _kf, interrupt) -> None:
        self.started += 1
        self.running.set()
        interrupt.wait()


async def _doorbell_rtsp(_self) -> str:
    # Настоящий путь ходит в go2rtc и уступает цикл; AsyncMock не уступает, и
    # фоновые задачи ядра успевали бы целиком до записи состояния.
    await asyncio.sleep(0)
    return "rtsp://127.0.0.1:8554/eg_100"


@pytest.fixture
def mock_api() -> Generator[MagicMock]:
    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as api_cls:
        api = api_cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": "P1", "address": "Address"},
        }])
        api.query_balance = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[{
            "id": "AC1",
            "name": "Intercom",
            "entrances": [{
                "id": "E1", "name": "Entrance", "allowOpen": True,
                "externalCameraId": 100,
            }],
        }])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_screens_settings = AsyncMock(return_value={"screens": []})
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_camera_stream = AsyncMock(return_value="https://operator/video")
        api.mint_sip_device = AsyncMock(
            return_value={"login": "l", "password": "p", "realm": "r"}
        )
        yield api


@pytest.fixture
def call() -> Generator[_Call]:
    net = _Call()
    bridge = MagicMock()
    bridge.start = AsyncMock()
    bridge.stop = AsyncMock()
    bridge.go2rtc_src = "ffmpeg:http://192.0.2.10:40020#audio=opus"
    with (
        patch(f"{_CTRL}.SipManager", side_effect=net.manager_factory),
        patch(f"{_CTRL}.AudioBridge", return_value=bridge),
        patch(f"{_CTRL}.detect_lan_ip", return_value="192.0.2.10"),
        patch(f"{_CTRL}.remove_audio_stream", new=net.remove),
        patch(f"{_CC}.remove_audio_stream", new=net.remove),
        patch(f"{_CC}.upsert_audio_stream", new=net.upsert),
        patch(f"{_CC}.async_get_clientsession", return_value=MagicMock()),
        patch.object(
            ElektronnyGorodCamera, "async_go2rtc_video_rtsp", new=_doorbell_rtsp,
        ),
        patch.object(Go2RtcClient, "async_list_streams", new=AsyncMock(return_value={})),
        patch.object(Go2RtcClient, "async_list_preloads", new=AsyncMock(return_value=set())),
        patch.object(Go2RtcClient, "async_patch_stream", new=AsyncMock()),
        patch.object(Go2RtcClient, "async_enable_preload", new=AsyncMock(return_value=True)),
        patch.object(Go2RtcClient, "async_disable_preload", new=AsyncMock(return_value=True)),
    ):
        yield net


@pytest.fixture
def worker() -> Generator[_Worker]:
    fake = _Worker()
    with patch("homeassistant.components.stream.worker.stream_worker", new=fake):
        yield fake


async def _setup(hass: HomeAssistant) -> MockConfigEntry:
    assert await async_setup_component(hass, "stream", {})
    entry = _entry()
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _call_entity_id(hass: HomeAssistant, entry: MockConfigEntry) -> str:
    entity_id = er.async_get(hass).async_get_entity_id(
        "camera", DOMAIN, _CALL_UID.format(domain=DOMAIN, entry=entry.entry_id)
    )
    assert entity_id is not None
    return entity_id


def _camera(hass: HomeAssistant, entity_id: str):
    return hass.data["camera"].get_entity(entity_id)


async def _answer(hass: HomeAssistant, entry: MockConfigEntry, call_id: str = "c1"):
    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = hass.data[SIP_DATA][entry.entry_id]
    controller.handle_signal(_ring(call_id))
    await hass.async_block_till_done()
    await controller.async_answer()
    await hass.async_block_till_done()
    return controller


async def _open_hls(hass: HomeAssistant, entity_id: str):
    """То, что делает `camera/stream` при HLS-открытии: Stream + провайдер + старт."""
    stream = await _camera(hass, entity_id).async_create_stream()
    assert stream is not None
    stream.add_provider("hls")
    await stream.start()
    return stream


async def _set_preload(hass: HomeAssistant, entity_id: str, preload: bool) -> None:
    await hass.data[DATA_CAMERA_PREFS].async_update(entity_id, preload_stream=preload)


async def _preload(hass: HomeAssistant, entity_id: str) -> bool:
    settings = await hass.data[DATA_CAMERA_PREFS].get_dynamic_stream_settings(entity_id)
    return settings.preload_stream


class _RtspProvider(CameraWebRTCProvider):
    """WebRTC-провайдер для rtsp-источников, как go2rtc ядра; запоминает снятия."""

    def __init__(self) -> None:
        self.unregistered: list[str] = []

    @property
    def domain(self) -> str:
        return "test"

    def async_is_supported(self, stream_source: str) -> bool:
        return stream_source.startswith("rtsp://")

    async def async_handle_async_webrtc_offer(self, *_args) -> None:
        raise AssertionError("в тесте offer не шлют")

    async def async_on_webrtc_candidate(self, *_args) -> None:
        raise AssertionError("в тесте candidate не шлют")

    async def async_unregister_camera(self, camera) -> None:
        self.unregistered.append(camera.entity_id)


def _features(hass: HomeAssistant, entity_id: str) -> int:
    return hass.states.get(entity_id).attributes.get("supported_features", 0)


@pytest.mark.parametrize("preload", [False, True], ids=["preload_off", "preload_on"])
@pytest.mark.parametrize("ending", ["hangup", "remote_bye"])
async def test_call_end_stops_and_detaches_ha_stream(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
    preload: bool, ending: str,
) -> None:
    """После звонка HA Stream камеры вызова остановлен и отсоединён.

    Иначе worker продолжает ретраить снятый `eg_intercom_call` — при preload
    вечно, без него до idle-таймаута HLS, — а следующий звонок получает старый
    Stream вместо нового.
    """
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    await _set_preload(hass, entity_id, preload)
    controller = await _answer(hass, entry)
    stream = await _open_hls(hass, entity_id)
    assert worker.running.wait(timeout=5)

    if ending == "hangup":
        await controller.async_hangup()
    else:
        call.on_ended()
    await hass.async_block_till_done()

    camera = _camera(hass, entity_id)
    assert camera.stream is None, "Stream камеры вызова остался прикреплён после звонка"
    assert await _preload(hass, entity_id) is preload, "настройка пользователя изменена"
    assert stream._thread is None or not stream._thread.is_alive(), (
        "worker HA Stream жив после звонка"
    )
    state = hass.states.get(entity_id)
    assert state.state == "idle"
    assert not _features(hass, entity_id) & CameraEntityFeature.STREAM
    assert call.remove.await_count >= 1

    # Следующий звонок — новый Stream, а не воскрешённый старый.
    await _answer(hass, entry, call_id="c2")
    second = await _open_hls(hass, entity_id)
    assert second is not stream

    await controller.async_hangup()
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_idle_camera_is_available_without_stream(
    hass: HomeAssistant, hass_client, mock_api, call: _Call, worker: _Worker,
) -> None:
    """Вне звонка камера `idle`, без `STREAM`, без операторских запросов и HA Stream.

    «Работоспособность» HA 2026.12 считает проблемой только `unavailable` и
    отсутствующее состояние; `idle` — норма.
    """
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)

    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "idle"
    assert not _features(hass, entity_id) & CameraEntityFeature.STREAM
    assert await _camera(hass, entity_id).async_create_stream() is None
    assert _camera(hass, entity_id).stream is None

    client = await hass_client()
    resp = await client.get(f"/api/camera_proxy/{entity_id}")
    assert resp.status == HTTPStatus.OK
    body = await resp.read()
    assert body[:3] == b"\xff\xd8\xff" and body[-2:] == b"\xff\xd9"

    call.upsert.assert_not_awaited()
    mock_api.query_camera_stream.assert_not_awaited()
    assert worker.started == 0
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_answered_call_publishes_stream_after_media_is_ready(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
) -> None:
    """`STREAM` появляется на ответе, когда media вызова готово; поток — стрим вызова."""
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    seen: list[int] = []
    hass.bus.async_listen(
        "state_changed",
        lambda ev: seen.append(ev.data["new_state"].attributes.get("supported_features", 0))
        if ev.data["entity_id"] == entity_id and ev.data["new_state"] else None,
    )

    controller = await _answer(hass, entry)

    assert _features(hass, entity_id) & CameraEntityFeature.STREAM
    assert hass.states.get(entity_id).state == "idle"
    assert await _camera(hass, entity_id).stream_source() == _CALL_RTSP
    # A-88: прогрев, провайдеры и открытие делят одну сборку на звонок.
    assert call.upsert.await_count == 1
    assert any(f & CameraEntityFeature.STREAM for f in seen)

    await controller.async_hangup()
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_webrtc_provider_is_ready_when_stream_is_published(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
) -> None:
    """Первое состояние со `STREAM` уже несёт WebRTC: плеер, смонтированный по нему,
    получает свежие capabilities (frontend их потом не перечитывает).

    На конце звонка провайдер снимается вместе с битом.
    """
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    provider = _RtspProvider()
    unregister = async_register_webrtc_provider(hass, provider)
    await hass.async_block_till_done()
    camera = _camera(hass, entity_id)
    assert camera.webrtc_provider is None  # вне звонка источника нет — провайдера тоже

    at_publish: list = []

    @callback  # синхронно с записью состояния, до любых задач ядра
    def _on_state(event) -> None:
        new = event.data["new_state"]
        if (
            event.data["entity_id"] == entity_id and new is not None
            and new.attributes.get("supported_features", 0) & CameraEntityFeature.STREAM
            and not at_publish
        ):
            at_publish.append(camera.camera_capabilities.frontend_stream_types)

    hass.bus.async_listen("state_changed", _on_state)
    controller = await _answer(hass, entry)

    assert at_publish and StreamType.WEB_RTC in at_publish[0]
    assert camera.webrtc_provider is provider

    await controller.async_hangup()
    await hass.async_block_till_done()
    assert camera.webrtc_provider is None
    assert entity_id in provider.unregistered
    assert camera.camera_capabilities.frontend_stream_types == set()

    unregister()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_unload_during_call_stops_ha_stream(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
) -> None:
    """Выгрузка записи во время звонка тоже не оставляет живой worker."""
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    await _answer(hass, entry)
    stream = await _open_hls(hass, entity_id)
    assert worker.running.wait(timeout=5)

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()

    assert stream._thread is None or not stream._thread.is_alive()

