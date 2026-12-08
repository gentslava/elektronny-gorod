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
from collections.abc import Callable, Generator
from types import SimpleNamespace
from http import HTTPStatus
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from homeassistant.components.camera import (
    CameraEntityFeature,
    CameraWebRTCProvider,
    StreamType,
    async_register_webrtc_provider,
    async_request_stream,
)
from homeassistant.components.camera.const import DATA_CAMERA_PREFS
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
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
from custom_components.elektronny_gorod.go2rtc import Go2RtcClient, Go2RtcRequestError
from custom_components.elektronny_gorod.user_agent import UserAgent

_CTRL = "custom_components.elektronny_gorod.sip.call_controller"
_CC = "custom_components.elektronny_gorod.call_camera"
_CALL_UID = "{domain}_{entry}_intercom_call"
_CALL_RTSP = "rtsp://127.0.0.1:8554/eg_intercom_call"
# Настоящий выбор видео камеры домофона: фикстура `call` его подменяет.
_REAL_VIDEO_RTSP = ElektronnyGorodCamera.async_go2rtc_video_rtsp


def _entry(**data: str) -> MockConfigEntry:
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
            **data,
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
        patch(f"{_CC}.put_call_stream", new=net.upsert),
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


async def _setup(hass: HomeAssistant, **data: str) -> MockConfigEntry:
    assert await async_setup_component(hass, "stream", {})
    entry = _entry(**data)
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


async def _spin_until(predicate, attempts: int = 100) -> None:
    """Прокрутить цикл, пока не выполнится условие; `block_till_done` здесь
    повис бы на задаче, которая ждёт задержанную сеть."""
    for _ in range(attempts):
        if predicate():
            return
        await asyncio.sleep(0)
    raise AssertionError("условие не наступило")


async def test_failed_audio_bridge_marks_call_video_unavailable(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
) -> None:
    """Мост не поднялся (нет ffmpeg, порт занят): разговор идёт, видео не придёт.

    Камера остаётся без `STREAM` и несёт `video_unavailable` — по нему карточка
    отличает «видео готовится» от «видео не будет». После звонка отметки нет."""
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    with patch(f"{_CTRL}.AudioBridge") as bridge_cls:
        bridge_cls.return_value.start = AsyncMock(side_effect=OSError("bind"))
        bridge_cls.return_value.stop = AsyncMock()
        controller = await _answer(hass, entry)

    state = hass.states.get(entity_id)
    assert controller.in_conversation
    assert not _features(hass, entity_id) & CameraEntityFeature.STREAM
    assert state.attributes["video_unavailable"] is True
    call.upsert.assert_not_awaited()

    await controller.async_hangup()
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).attributes["video_unavailable"] is False

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


@pytest.mark.parametrize("preload", [False, True], ids=["preload_off", "preload_on"])
@pytest.mark.parametrize("late", ["video_rtsp", "upsert", "upsert_http_400"])
async def test_late_call_stream_build_does_not_outlive_the_call(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
    preload: bool, late: str,
) -> None:
    """HLS-открытие ждёт первую сборку стрима вызова, а звонок за это время кончился.

    Поздно вернувшаяся сеть не должна ничего опубликовать: ни `eg_intercom_call`
    в go2rtc после его снятия, ни URL ядру — иначе `async_create_stream` создаёт и
    запускает Stream уже после teardown, и worker ретраит снятый источник.

    `upsert_http_400`: go2rtc создаёт стрим до записи конфига и отвечает 400,
    если запись не удалась (`streams.New`, затем `app.PatchConfig`). Стрим уже
    есть, хотя запрос — ошибка, и его тоже надо снять.
    """
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    camera = _camera(hass, entity_id)
    await _set_preload(hass, entity_id, preload)
    entered, release = asyncio.Event(), asyncio.Event()
    operations: list[str] = []
    in_go2rtc: set[str] = set()  # что go2rtc держит по итогу запросов

    async def _delayed() -> None:
        entered.set()
        await release.wait()

    async def video_rtsp(_self) -> str:
        if late == "video_rtsp":
            await _delayed()
        return "rtsp://127.0.0.1:8554/eg_100"

    async def upsert(*_args, **_kwargs) -> None:
        operations.append("upsert")  # запрос ушёл в go2rtc
        if late != "video_rtsp":
            await _delayed()
        in_go2rtc.add("eg_intercom_call")  # и применился, когда сеть ответила
        if late == "upsert_http_400":
            raise RuntimeError("go2rtc call stream PUT failed: HTTP 400")

    def remove(*_args, **_kwargs) -> None:
        operations.append("remove")
        in_go2rtc.discard("eg_intercom_call")

    call.upsert.side_effect = upsert
    call.remove.side_effect = remove

    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = hass.data[SIP_DATA][entry.entry_id]
    controller.handle_signal(_ring("c1"))
    await hass.async_block_till_done()
    with patch.object(ElektronnyGorodCamera, "async_go2rtc_video_rtsp", new=video_rtsp):
        await controller.async_answer()
        await asyncio.wait_for(entered.wait(), 2)  # прогрев начал сборку
        # Тот же публичный путь, что у WS `camera/stream` при HLS-открытии.
        opening = asyncio.create_task(async_request_stream(hass, entity_id, "hls"))
        await asyncio.sleep(0)
        await controller.async_hangup()
        await _spin_until(
            lambda: not _features(hass, entity_id) & CameraEntityFeature.STREAM
            and "remove" in operations
        )
        release.set()
        with pytest.raises(HomeAssistantError):
            await asyncio.wait_for(opening, 2)
        await hass.async_block_till_done()

    assert camera.stream is None, "Stream создан после конца звонка"
    assert worker.started == 0, "worker HA Stream запущен после конца звонка"
    # После снятия (teardown) — ни одного нового upsert; запрос, ушедший до конца
    # звонка и применившийся после снятия, снят повторно.
    teardown = operations.index("remove")
    assert "upsert" not in operations[teardown:], f"upsert после конца звонка: {operations}"
    assert not in_go2rtc, f"go2rtc-стрим пережил звонок: {operations}"
    assert await _camera(hass, entity_id).stream_source() is None
    assert hass.states.get(entity_id).state == "idle"
    assert not _features(hass, entity_id) & CameraEntityFeature.STREAM

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


@pytest.mark.parametrize("go2rtc_patch", ["ok", "http_500"])
async def test_call_stream_never_carries_the_operator_url(
    hass: HomeAssistant, mock_api, call: _Call, go2rtc_patch: str,
) -> None:
    """В PUT стрима вызова — видео go2rtc-стрима камеры без секретов.

    Настоящие камера домофона и менеджер стримов: без живого producer видео
    поднимается через `stream_source()`. PUT записывает источники в YAML go2rtc,
    поэтому секретов в них нет:
    - если go2rtc отказал в PATCH, менеджер отдаёт камере прямой URL оператора
      с токеном (fallback) — он в стрим вызова не идёт, звонок собирается из
      одного моста: голос гостя важнее видео;
    - URL камеры несёт логин и пароль go2rtc, а в YAML go2rtc они могут
      храниться ссылками `${ENV}`. go2rtc забирает видео у себя же по
      loopback, где RTSP-авторизация не спрашивается, — без учётных данных.
    """
    token = "SYNTHETIC_OPERATOR_TOKEN"
    password = "SYNTHETIC_GO2RTC_PASSWORD"
    mock_api.query_camera_stream.return_value = (
        f"https://operator.invalid:18081/rtsp/ACC/{token}/d=1"
    )
    patch_stream = AsyncMock(
        side_effect=None if go2rtc_patch == "ok"
        else Go2RtcRequestError("patch", "http_500")
    )
    entry = await _setup(hass, go2rtc_username="go2rtc_user", go2rtc_password=password)
    with (
        patch.object(ElektronnyGorodCamera, "async_go2rtc_video_rtsp", new=_REAL_VIDEO_RTSP),
        patch.object(Go2RtcClient, "async_get_stream", new=AsyncMock(return_value=None)),
        patch.object(Go2RtcClient, "async_patch_stream", new=patch_stream),
    ):
        controller = await _answer(hass, entry)

    call.upsert.assert_awaited_once()
    srcs = call.upsert.await_args.args[2]
    mock_api.query_camera_stream.assert_awaited()
    assert not any(token in src or password in src for src in srcs)
    if go2rtc_patch == "ok":
        assert srcs == ["rtsp://127.0.0.1:8554/eg_100#media=video", "ffmpeg:http://192.0.2.10:40020#audio=opus"]
    else:
        assert srcs == ["ffmpeg:http://192.0.2.10:40020#audio=opus"]

    await controller.async_hangup()
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


@pytest.mark.parametrize("credentials", [True, False], ids=["go2rtc_auth", "no_auth"])
async def test_call_stream_url_for_ha_carries_go2rtc_credentials(
    hass: HomeAssistant, mock_api, call: _Call, credentials: bool,
) -> None:
    """HA открывает стрим вызова с RTSP-логином go2rtc, как обычные камеры.

    С `rtsp.username/password` go2rtc отвечает 401 на подключение не с
    loopback: без учётных данных в URL HA (и go2rtc ядра в отдельном
    контейнере) не получает ни видео, ни голоса. В источники PUT они не идут —
    они записываются в YAML go2rtc (S-36).
    """
    password = "SYNTHETIC_GO2RTC_PASSWORD"
    data = {"go2rtc_username": "go2rtc_user", "go2rtc_password": password} if credentials else {}
    entry = await _setup(hass, **data)
    entity_id = _call_entity_id(hass, entry)
    controller = await _answer(hass, entry)

    url = await _camera(hass, entity_id).stream_source()
    if credentials:
        assert url == f"rtsp://go2rtc_user:{password}@127.0.0.1:8554/eg_intercom_call"
    else:
        assert url == _CALL_RTSP
    call.upsert.assert_awaited_once()
    assert not any(password in src for src in call.upsert.await_args.args[2])

    await controller.async_hangup()
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_call_end_between_build_and_waiting_open_gives_no_stream(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
) -> None:
    """Сборка (прогрев) успела при живом звонке, а BYE пришёл до того, как
    ждавшее её HLS-открытие проснулось. Открытие не получает URL снятого стрима."""
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    entered, release = asyncio.Event(), asyncio.Event()

    async def upsert(*_args, **_kwargs) -> None:
        entered.set()
        await release.wait()
        # BYE с панели встаёт в очередь цикла раньше пробуждения ждущего открытия.
        hass.loop.call_soon(call.on_ended)

    call.upsert.side_effect = upsert
    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = hass.data[SIP_DATA][entry.entry_id]
    controller.handle_signal(_ring("c1"))
    await hass.async_block_till_done()
    await controller.async_answer()
    await asyncio.wait_for(entered.wait(), 2)
    opening = asyncio.create_task(async_request_stream(hass, entity_id, "hls"))
    await asyncio.sleep(0)
    release.set()
    with pytest.raises(HomeAssistantError):
        await asyncio.wait_for(opening, 2)
    await hass.async_block_till_done()

    assert _camera(hass, entity_id).stream is None, "Stream создан после конца звонка"
    assert worker.started == 0, "worker HA Stream запущен после конца звонка"
    assert not _features(hass, entity_id) & CameraEntityFeature.STREAM

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_call_end_during_provider_choice_leaves_no_stream(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
) -> None:
    """Конец звонка приходит, пока начало выбирает провайдер (ждёт сборку источника).

    Начало и конец идут отдельными задачами; без сериализации конец проходил бы
    первым, а начало потом публиковало `STREAM` и провайдер уже после звонка.
    """
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    provider = _RtspProvider()
    unregister = async_register_webrtc_provider(hass, provider)
    await hass.async_block_till_done()
    entered, release = asyncio.Event(), asyncio.Event()

    async def video_rtsp(_self) -> str:
        entered.set()
        await release.wait()
        return "rtsp://127.0.0.1:8554/eg_100"

    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = hass.data[SIP_DATA][entry.entry_id]
    controller.handle_signal(_ring("c1"))
    await hass.async_block_till_done()
    with patch.object(ElektronnyGorodCamera, "async_go2rtc_video_rtsp", new=video_rtsp):
        await controller.async_answer()
        # Выбор провайдера спрашивает `stream_source()` — сборка висит на сети.
        await asyncio.wait_for(entered.wait(), 2)
        await controller.async_hangup()
        for _ in range(10):  # конец звонка получает цикл до ответа сети
            await asyncio.sleep(0)
        release.set()
        await hass.async_block_till_done()

    camera = _camera(hass, entity_id)
    assert not _features(hass, entity_id) & CameraEntityFeature.STREAM
    assert camera.webrtc_provider is None
    assert await camera.stream_source() is None

    unregister()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


class _Go2RtcRest:
    """REST-клиент go2rtc для настоящего `WebRTCProvider` ядра: preload и стримы
    в памяти; запрос, выбранный `hold`, ждёт `release`, как медленная сеть."""

    def __init__(self) -> None:
        self.preloads: set[str] = set()
        self._streams: dict[str, SimpleNamespace] = {}
        self.entered, self.release = asyncio.Event(), asyncio.Event()
        self.hold: Callable[[str], bool] = lambda _op: False
        self.schemes = SimpleNamespace(list=AsyncMock(return_value={"rtsp"}))
        self.preload = SimpleNamespace(
            list=AsyncMock(side_effect=self._list),
            enable=AsyncMock(side_effect=self._enable),
            disable=AsyncMock(side_effect=self.preloads.discard),
        )
        self.streams = SimpleNamespace(
            list=AsyncMock(side_effect=lambda: self._streams),
            add=AsyncMock(side_effect=self._add),
        )

    async def _held(self, op: str) -> None:
        if self.hold(op) and not self.release.is_set():
            self.entered.set()
            await self.release.wait()

    async def _list(self) -> set[str]:
        await self._held("preload.list")
        return set(self.preloads)

    async def _enable(self, name: str) -> None:
        await self._held("preload.enable")
        self.preloads.add(name)

    async def _add(self, name: str, sources) -> None:
        self._streams[name] = SimpleNamespace(
            producers=[SimpleNamespace(url=src) for src in sources]
        )


@pytest.mark.parametrize("ending", ["hangup", "remote_bye", "unload"])
@pytest.mark.parametrize(
    "preload", [False, True], ids=["preload_off-list", "preload_on-enable"],
)
async def test_call_end_during_go2rtc_registration_leaves_no_provider(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker,
    preload: bool, ending: str,
) -> None:
    """Источник собран при живом звонке, а регистрация провайдера go2rtc ещё ждёт
    REST (`preload.list`, при preload — `preload.enable`). Звонок кончается.

    Пока регистрация не закончилась, у камеры провайдера нет, и конец звонка
    снимать нечего; поздняя регистрация не должна оставить ни провайдера, ни
    preload `eg_intercom_call` в go2rtc после конца — ни при отбое, ни при BYE,
    ни при выгрузке записи.
    """
    # Настоящий провайдер go2rtc ядра; его клиент `go2rtc-client` ставится
    # вместе с интеграцией go2rtc (пин — в её manifest), без него — skip.
    go2rtc = pytest.importorskip("homeassistant.components.go2rtc")
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    camera = _camera(hass, entity_id)
    await _set_preload(hass, entity_id, preload)
    identifier = go2rtc.get_camera_identifier(camera)
    rest = _Go2RtcRest()
    held_op = "preload.enable" if preload else "preload.list"
    # Держим только регистрацию на время звонка: источник уже собран.
    rest.hold = lambda op: op == held_op and camera._media() is not None
    provider = go2rtc.WebRTCProvider(hass, "http://127.0.0.1:11984", MagicMock(), rest)
    await provider.initialize()
    unregister = async_register_webrtc_provider(hass, provider)
    await hass.async_block_till_done()

    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = hass.data[SIP_DATA][entry.entry_id]
    controller.handle_signal(_ring("c1"))
    await hass.async_block_till_done()
    await controller.async_answer()
    await asyncio.wait_for(rest.entered.wait(), 2)
    assert camera.webrtc_provider is None  # регистрация ещё идёт

    if ending == "hangup":
        await controller.async_hangup()
    elif ending == "remote_bye":
        call.on_ended()
    else:
        assert await hass.config_entries.async_unload(entry.entry_id)
    for _ in range(20):  # конец звонка получает цикл до ответа go2rtc
        await asyncio.sleep(0)
    rest.release.set()
    await hass.async_block_till_done()

    assert camera.webrtc_provider is None, "провайдер пережил конец звонка"
    assert identifier not in rest.preloads, "preload камеры вызова пережил конец звонка"
    assert not camera.supported_features & CameraEntityFeature.STREAM

    unregister()
    if ending != "unload":
        assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


@pytest.mark.parametrize(
    "preload", [False, True], ids=["preload_off-list", "preload_on-enable"],
)
async def test_core_provider_refresh_after_failed_build_does_not_outlive_the_call(
    hass: HomeAssistant, mock_api, call: _Call, worker: _Worker, preload: bool,
) -> None:
    """Первая сборка источника не удалась (go2rtc не принял стрим), и выбор
    провайдера на начале звонка остался без провайдера. Публикация `STREAM`
    заставляет ядро обновить провайдер ещё раз, своей задачей: та уже собирает
    источник и ждёт регистрацию в go2rtc, а звонок за это время кончается.

    Конец звонка не видел провайдера и снимать было нечего; поздняя регистрация
    ядра не должна оставить ни провайдера, ни preload после звонка.
    """
    go2rtc = pytest.importorskip("homeassistant.components.go2rtc")
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    camera = _camera(hass, entity_id)
    await _set_preload(hass, entity_id, preload)
    identifier = go2rtc.get_camera_identifier(camera)
    rest = _Go2RtcRest()
    rest.hold = lambda op: op == (
        "preload.enable" if preload else "preload.list"
    ) and camera._media() is not None
    provider = go2rtc.WebRTCProvider(hass, "http://127.0.0.1:11984", MagicMock(), rest)
    await provider.initialize()
    unregister = async_register_webrtc_provider(hass, provider)
    await hass.async_block_till_done()
    upserts = 0

    async def upsert(*_args, **_kwargs) -> None:
        nonlocal upserts
        upserts += 1
        if upserts == 1:  # первая сборка: go2rtc отказал, следующая проходит
            raise OSError("go2rtc")

    call.upsert.side_effect = upsert
    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = hass.data[SIP_DATA][entry.entry_id]
    controller.handle_signal(_ring("c1"))
    await hass.async_block_till_done()
    await controller.async_answer()
    await asyncio.wait_for(rest.entered.wait(), 2)  # регистрация ядра ждёт go2rtc
    assert upserts == 2
    assert camera.webrtc_provider is None

    await controller.async_hangup()
    for _ in range(20):  # конец звонка получает цикл до ответа go2rtc
        await asyncio.sleep(0)
    rest.release.set()
    await hass.async_block_till_done()

    assert camera.webrtc_provider is None, "провайдер пережил конец звонка"
    assert identifier not in rest.preloads, "preload камеры вызова пережил конец звонка"
    assert not _features(hass, entity_id) & CameraEntityFeature.STREAM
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

