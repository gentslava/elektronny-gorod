# tests/test_call_camera.py
import asyncio

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from custom_components.elektronny_gorod.call_camera import (
    IDLE_FRAME,
    ElektronnyGorodCallCamera,
)
from custom_components.elektronny_gorod.const import (
    CALL_STATE_ENDED,
    CALL_STATE_ERROR,
    EVENT_CALL_STATE,
)
from homeassistant.components.camera import Camera, CameraEntityFeature
from homeassistant.core import Event

_CC = "custom_components.elektronny_gorod.call_camera"


def _cam(controller, doorbell_lookup, entry_id="e1"):
    return ElektronnyGorodCallCamera(
        controller_getter=lambda: controller,
        go2rtc_base_url="http://g:1984",
        go2rtc_headers={}, rtsp_host="127.0.0.1",
        rtsp_url="rtsp://127.0.0.1:8554/eg_intercom_call",
        doorbell_lookup=doorbell_lookup,
        entry_id=entry_id,
    )


async def test_stream_source_none_without_active_call():
    c = MagicMock(); c.active_call_media.return_value = None
    cam = _cam(c, lambda cid: None)
    assert await cam.stream_source() is None


async def test_stream_source_none_when_controller_not_ready():
    """controller_getter() возвращает None (контроллер ещё не создан) → None без падения."""
    cam = ElektronnyGorodCallCamera(
        controller_getter=lambda: None,
        go2rtc_base_url="http://g:1984",
        go2rtc_headers={}, rtsp_host="127.0.0.1",
        rtsp_url="rtsp://127.0.0.1:8554/eg_intercom_call",
        doorbell_lookup=lambda cid: None,
        entry_id="e1",
    )
    assert await cam.stream_source() is None


async def test_stream_source_builds_fresh_combined_and_returns_rtsp():
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://1.2.3.4:40020#audio=aac#audio=opus"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(return_value="rtsp://127.0.0.1:8554/eg_1013")
    upsert = AsyncMock()
    cam = _cam(c, lambda cid: doorbell if cid == "1013" else None)
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        url = await cam.stream_source()
    doorbell.stream_source.assert_awaited_once()  # bootstrap видео-источника (mock doorbell)
    # eg_intercom_call собран: только видео камеры + аудио моста. `#media=video`
    # оставляет от rtsp-источника одно видео: иначе go2rtc берёт звук камеры из
    # первого источника и до моста не доходит (A-157).
    srcs = upsert.await_args.args[2]
    assert srcs == [
        "rtsp://127.0.0.1:8554/eg_1013#media=video",
        "ffmpeg:http://1.2.3.4:40020#audio=aac#audio=opus",
    ]
    assert url == "rtsp://127.0.0.1:8554/eg_intercom_call"


async def test_unique_id_includes_entry_id():
    """unique_id должен содержать entry_id для scoping по entry."""
    c = MagicMock()
    cam = _cam(c, lambda cid: None, entry_id="abc123")
    assert cam.unique_id == "elektronny_gorod_abc123_intercom_call"


async def test_stream_source_none_when_no_doorbell_for_camera_id():
    """Нет doorbell-камеры для данного camera_id → None."""
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://1.2.3.4:40020#audio=aac"
    c = MagicMock(); c.active_call_media.return_value = ("999", bridge)
    cam = _cam(c, lambda cid: None)  # doorbell не найден
    assert await cam.stream_source() is None


@pytest.mark.parametrize(
    "video",
    [None, "https://operator.invalid:18081/rtsp/ACC/SYNTHETIC_TOKEN/d=1"],
    ids=["no_video", "operator_fallback"],
)
async def test_call_stream_without_local_video_carries_only_the_bridge(video):
    """Видео не из go2rtc-стрима этой камеры в стрим вызова не идёт: только мост.

    PUT записывает источники в YAML-конфиг go2rtc. Прямой URL оператора — это
    fallback камеры, когда go2rtc отказал, — несёт токен, и на диске ему не
    место. Голос гостя по SIP важнее видео, поэтому звонок остаётся со звуком.
    """
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://1.2.3.4:40020#audio=aac"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(return_value=video)
    upsert = AsyncMock()
    cam = _cam(c, lambda cid: doorbell)
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        result = await cam.stream_source()
    assert upsert.await_args.args[2] == ["ffmpeg:http://1.2.3.4:40020#audio=aac"]
    assert result == "rtsp://127.0.0.1:8554/eg_intercom_call"


async def test_stream_source_none_when_upsert_fails():
    """upsert стрима упал (напр. раздутый go2rtc-конфиг) → None, а не мёртвый URL (404)."""
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://1.2.3.4:40020#audio=aac"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(return_value="rtsp://127.0.0.1:8554/eg_1013")
    upsert = AsyncMock(side_effect=RuntimeError("go2rtc audio PUT failed: HTTP 400"))
    cam = _cam(c, lambda cid: doorbell)
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        result = await cam.stream_source()
    assert result is None


async def test_available_outside_call_without_stream_feature():
    """A-155: вне вызова камера доступна, но потока не объявляет.

    «Нет вызова» — штатное состояние, а не неисправность: «Работоспособность»
    HA считает проблемой любую `unavailable`. Поток защищает отсутствие
    `STREAM`, а не недоступность.
    """
    c = MagicMock()
    c.active_call_media.return_value = None
    cam = _cam(c, lambda cid: None)
    assert cam.available is True
    assert not cam.supported_features & CameraEntityFeature.STREAM


async def test_available_when_controller_not_ready():
    cam = ElektronnyGorodCallCamera(
        controller_getter=lambda: None,
        go2rtc_base_url="http://g:1984",
        go2rtc_headers={}, rtsp_host="127.0.0.1",
        rtsp_url="rtsp://127.0.0.1:8554/eg_intercom_call",
        doorbell_lookup=lambda cid: None,
        entry_id="e1",
    )
    assert cam.available is True


async def test_camera_image_delegates_to_doorbell_snapshot():
    """async_camera_image → снапшот камеры домофона (не NotImplementedError)."""
    c = MagicMock()
    c.active_call_media.return_value = ("1013", MagicMock())
    doorbell = MagicMock()
    doorbell.async_fresh_camera_image = AsyncMock(return_value=b"jpeg-bytes")
    cam = _cam(c, lambda cid: doorbell if cid == "1013" else None)
    img = await cam.async_camera_image(300, 200)
    assert img == b"jpeg-bytes"
    doorbell.async_fresh_camera_image.assert_awaited_once_with(300, 200)


async def test_call_screen_snapshot_bypasses_cache():
    """Экран вызова показывает живой кадр, а не последний просмотренный.

    Гость стоит у двери сейчас; кадр из кэша показал бы прошлое. Приложение
    оператора в этот момент тоже перезапрашивает снимок (api-reference).
    """
    c = MagicMock()
    c.active_call_media.return_value = ("1013", MagicMock())
    doorbell = MagicMock()
    doorbell.async_fresh_camera_image = AsyncMock(return_value=b"live")
    doorbell.async_camera_image = AsyncMock(return_value=b"cached")
    cam = _cam(c, lambda cid: doorbell if cid == "1013" else None)

    assert await cam.async_camera_image(300, 200) == b"live"
    doorbell.async_camera_image.assert_not_awaited()


async def test_mjpeg_fallback_does_not_poll_the_operator_at_stream_rate():
    """MJPEG-фолбэк экрана вызова не гоняет оператора по кадру за полсекунды.

    Кадр здесь идёт мимо кэша и мимо паузы, то есть каждый оборот лупа ядра —
    настоящий запрос. На дефолтном интервале это две штуки в секунду на всё
    время разговора, и ровно тот `/snapshots`, который под нагрузкой отдаёт
    отказ.
    """
    cam = _cam(MagicMock(), lambda cid: None)

    # Верхняя граница тоже нужна: без неё «живой вид» гостя вырождается в
    # стоп-кадр на весь разговор, и тест этого не заметит.
    assert 1.0 <= cam.frame_interval <= 5.0


async def test_camera_image_is_local_placeholder_without_active_call():
    """Вне вызова — валидный JPEG-заглушка из памяти, без обращения к домофону."""
    c = MagicMock()
    c.active_call_media.return_value = None
    lookup = MagicMock()
    cam = _cam(c, lookup)
    img = await cam.async_camera_image()
    assert img is IDLE_FRAME
    assert img[:3] == b"\xff\xd8\xff" and img[-2:] == b"\xff\xd9"
    lookup.assert_not_called()


def test_on_call_state_ignores_non_terminal_phases():
    """ringing/connecting не трогают камеру: поток объявляется только на `active`."""
    c = MagicMock()
    c.active_call_media.return_value = None
    cam = _cam(c, lambda cid: None)
    cam.hass = MagicMock()
    cam.async_write_ha_state = MagicMock()
    for phase in ("ringing", "connecting", "idle"):
        cam._on_call_state(Event(EVENT_CALL_STATE, {"state": phase}))
    cam.hass.async_create_task.assert_not_called()
    cam.async_write_ha_state.assert_not_called()


async def test_active_of_another_entry_changes_nothing(hass):
    """`active` чужой записи (у нашего контроллера разговора нет) — камера молчит."""
    c = MagicMock()
    c.active_call_media.return_value = None
    c.in_conversation = False
    cam = _cam(c, lambda cid: None)
    cam.hass = hass
    cam.async_write_ha_state = MagicMock()
    cam._warm_up = AsyncMock()

    await cam._async_call_started()

    assert not cam.supported_features & CameraEntityFeature.STREAM
    assert cam.extra_state_attributes == {"video_unavailable": False}
    cam.async_write_ha_state.assert_not_called()
    cam._warm_up.assert_not_awaited()


async def test_own_call_without_media_marks_video_unavailable(hass):
    """Наш разговор идёт, а media нет (мост не поднялся): видео не придёт.

    Камера без `STREAM`, но с отметкой — карточка показывает «Видео недоступно»,
    а не «Загрузка видео…» до отбоя. Конец звонка отметку снимает."""
    c = MagicMock()
    c.active_call_media.return_value = None
    c.in_conversation = True
    cam = _cam(c, lambda cid: None)
    cam.hass = hass
    cam.async_write_ha_state = MagicMock()
    cam._warm_up = AsyncMock()

    await cam._async_call_started()

    assert not cam.supported_features & CameraEntityFeature.STREAM
    assert cam.extra_state_attributes == {"video_unavailable": True}
    cam.async_write_ha_state.assert_called_once()
    cam._warm_up.assert_not_awaited()

    with patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        await cam._async_call_finished()
    assert cam.extra_state_attributes == {"video_unavailable": False}


async def test_stream_source_dedup_same_call_no_rebuild():
    """A-88: повторный stream_source в пределах одного звонка НЕ пересобирает стрим
    (второй клиент/WebRTC re-offer подключается к тому же продюсеру)."""
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://1.2.3.4:40020#audio=aac#audio=opus"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(return_value="rtsp://127.0.0.1:8554/eg_1013")
    upsert = AsyncMock()
    cam = _cam(c, lambda cid: doorbell)
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        url1 = await cam.stream_source()
        url2 = await cam.stream_source()  # тот же звонок (тот же bridge)
    assert url1 == url2 == "rtsp://127.0.0.1:8554/eg_intercom_call"
    assert upsert.await_count == 1  # собрано ОДИН раз
    assert doorbell.stream_source.await_count == 1  # operator-URL не пере-фетчен


async def test_stream_source_concurrent_opens_deduped():
    """A-88: два ОДНОВРЕМЕННЫХ первых открытия (warm-up + фронтенд) собирают стрим
    один раз — второй ждёт in-flight future, а не пере-собирает (double upsert)."""
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:audio"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    gate = asyncio.Event()

    async def slow_stream_source():
        await gate.wait()  # держим первую сборку, пока не войдёт вторая
        return "rtsp://127.0.0.1:8554/eg_1013"

    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(side_effect=slow_stream_source)
    upsert = AsyncMock()
    cam = _cam(c, lambda cid: doorbell)
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        t1 = asyncio.create_task(cam.stream_source())
        t2 = asyncio.create_task(cam.stream_source())
        await asyncio.sleep(0.01)  # оба вошли: t1 занял future, t2 ждёт его
        gate.set()
        url1, url2 = await asyncio.gather(t1, t2)
    assert url1 == url2 == "rtsp://127.0.0.1:8554/eg_intercom_call"
    assert upsert.await_count == 1  # собрано ОДИН раз, второй ждал future
    assert doorbell.stream_source.await_count == 1  # operator-URL не пере-фетчен


async def test_stream_source_rebuilds_on_new_call():
    """Новый звонок (новый bridge) → пересборка; кэш сбрасывается между звонками."""
    b1 = MagicMock(); b1.go2rtc_src = "ffmpeg:a"
    b2 = MagicMock(); b2.go2rtc_src = "ffmpeg:b"
    c = MagicMock()
    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(return_value="rtsp://127.0.0.1:8554/eg_1013")
    upsert = AsyncMock()
    cam = _cam(c, lambda cid: doorbell)
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        c.active_call_media.return_value = ("1013", b1)
        await cam.stream_source()
        c.active_call_media.return_value = None  # звонок кончился → сброс кэша
        await cam.stream_source()
        c.active_call_media.return_value = ("1013", b2)  # новый звонок
        await cam.stream_source()
    assert upsert.await_count == 2  # пересобрано на новый звонок, не на каждое открытие


async def test_teardown_on_ended_removes_stream_and_clears_cache():
    """A-88 A1: на `ended` снимаем go2rtc-стрим и сбрасываем кэш."""
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://1.2.3.4:40020#audio=aac"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(return_value="rtsp://127.0.0.1:8554/eg_1013")
    remove = AsyncMock()
    cam = _cam(c, lambda cid: doorbell)
    session = MagicMock()
    with patch(f"{_CC}.put_call_stream", new=AsyncMock()), patch(
        f"{_CC}.remove_audio_stream", new=remove
    ), patch(f"{_CC}.async_get_clientsession", return_value=session):
        cam.hass = MagicMock()
        await cam.stream_source()
        assert cam._call_stream_cache is not None
        await cam._teardown_call_stream()
    assert cam._call_stream_cache is None
    remove.assert_awaited_once_with(
        "http://g:1984", "eg_intercom_call", session, {}
    )


async def test_teardown_idempotent_after_ended():
    """Повторный teardown идемпотентен (best-effort remove)."""
    cam = _cam(MagicMock(), lambda cid: None)
    remove = AsyncMock()
    with patch(f"{_CC}.remove_audio_stream", new=remove), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        await cam._teardown_call_stream()
        await cam._teardown_call_stream()
    assert remove.await_count == 2


async def test_stream_source_none_after_teardown():
    """После teardown и конца вызова stream_source → None."""
    c = MagicMock(); c.active_call_media.return_value = None
    cam = _cam(c, lambda cid: None)
    cam._call_stream_cache = (1, "rtsp://127.0.0.1:8554/eg_intercom_call")
    assert await cam.stream_source() is None
    assert cam._call_stream_cache is None


async def test_on_call_state_schedules_teardown_on_ended():
    """EVENT_CALL_STATE `ended` → задача teardown."""
    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = MagicMock()
    cam.async_write_ha_state = MagicMock()
    created: list = []

    def _capture(coro):
        created.append(coro)
        return MagicMock()

    cam.hass.async_create_task.side_effect = _capture
    with patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam._on_call_state(Event(EVENT_CALL_STATE, {"state": CALL_STATE_ENDED}))
        assert len(created) == 1
        await created[0]
    cam.async_write_ha_state.assert_called_once()


async def test_on_call_state_schedules_teardown_on_error():
    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = MagicMock()
    cam.async_write_ha_state = MagicMock()
    created: list = []

    def _capture(coro):
        created.append(coro)
        return MagicMock()

    cam.hass.async_create_task.side_effect = _capture
    with patch(f"{_CC}.remove_audio_stream", new=AsyncMock()), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam._on_call_state(Event(EVENT_CALL_STATE, {"state": CALL_STATE_ERROR}))
        assert len(created) == 1
        await created[0]


async def test_call_stream_video_comes_over_loopback_without_go2rtc_credentials():
    """Видео камеры go2rtc берёт у себя же по loopback, без логина и пароля.

    URL камеры несёт учётные данные RTSP go2rtc, а PUT пишет источники в YAML
    go2rtc — там пароль может храниться ссылкой `${ENV}`. RTSP-сервер go2rtc
    1.9.15 и 1.10.0 не спрашивает авторизацию у loopback-подключений (так же
    go2rtc сам открывает `ffmpeg:<имя стрима>`), поэтому они не нужны.
    """
    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://192.0.2.10:40020#audio=aac"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    doorbell = MagicMock()
    doorbell.stream_source = AsyncMock(
        return_value="rtsp://go2rtc_user:SYNTHETIC_PASSWORD@192.0.2.20:8554/eg_1013"
    )
    upsert = AsyncMock()
    cam = ElektronnyGorodCallCamera(
        controller_getter=lambda: c,
        go2rtc_base_url="http://192.0.2.20:1984",
        go2rtc_headers={}, rtsp_host="192.0.2.20",
        rtsp_url="rtsp://go2rtc_user:SYNTHETIC_PASSWORD@192.0.2.20:8554/eg_intercom_call",
        doorbell_lookup=lambda cid: doorbell,
        entry_id="e1",
    )
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        url = await cam.stream_source()
    assert upsert.await_args.args[2] == [
        "rtsp://127.0.0.1:8554/eg_1013#media=video",
        "ffmpeg:http://192.0.2.10:40020#audio=aac",
    ]
    # HA открывает стрим вызова по настроенному адресу go2rtc со своим логином:
    # с LAN go2rtc без него отвечает 401.
    assert url == "rtsp://go2rtc_user:SYNTHETIC_PASSWORD@192.0.2.20:8554/eg_intercom_call"


async def test_stream_source_uses_shared_go2rtc_rtsp_not_operator_pull():
    """A-88 A3: call stream берёт RTSP eg_<id> через async_go2rtc_video_rtsp."""
    from custom_components.elektronny_gorod.camera import ElektronnyGorodCamera

    bridge = MagicMock(); bridge.go2rtc_src = "ffmpeg:http://1.2.3.4:40020#audio=aac#audio=opus"
    c = MagicMock(); c.active_call_media.return_value = ("1013", bridge)
    doorbell = ElektronnyGorodCamera.__new__(ElektronnyGorodCamera)
    doorbell.async_go2rtc_video_rtsp = AsyncMock(
        return_value="rtsp://127.0.0.1:8554/eg_1013"
    )
    doorbell.stream_source = AsyncMock()
    upsert = AsyncMock()
    cam = _cam(c, lambda cid: doorbell if cid == "1013" else None)
    with patch(f"{_CC}.put_call_stream", new=upsert), patch(
        f"{_CC}.async_get_clientsession", return_value=MagicMock()
    ):
        cam.hass = MagicMock()
        url = await cam.stream_source()
    doorbell.async_go2rtc_video_rtsp.assert_awaited_once()
    doorbell.stream_source.assert_not_awaited()
    srcs = upsert.await_args.args[2]
    assert srcs[0] == "rtsp://127.0.0.1:8554/eg_1013#media=video"
    assert url == "rtsp://127.0.0.1:8554/eg_intercom_call"


# ─── Прогрев и снятие стрима вызова ─────────────────────────────────────────


async def _bridge_ready(cam, url: str = "rtsp://127.0.0.1:8554/eg_intercom_call"):
    """Подменить сборку стрима готовым адресом."""
    cam.stream_source = AsyncMock(return_value=url)


async def test_warm_up_nudges_go2rtc_before_the_card_opens(hass) -> None:
    """Стрим собирается и прогревается заранее, до открытия карточки.

    Иначе видео вызова поднимается с задержкой в несколько секунд — ровно
    тогда, когда человек смотрит, кто пришёл.
    """
    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = hass
    await _bridge_ready(cam)
    session = MagicMock()
    response = MagicMock()
    response.read = AsyncMock(return_value=b"jpeg")
    session.get.return_value.__aenter__ = AsyncMock(return_value=response)
    session.get.return_value.__aexit__ = AsyncMock(return_value=False)

    with patch(f"{_CC}.async_get_clientsession", return_value=session):
        await cam._warm_up()

    probe_url = session.get.call_args.args[0]
    assert "frame.jpeg" in probe_url and "eg_intercom_call" in probe_url


async def test_warm_up_without_a_stream_does_nothing(hass) -> None:
    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = hass
    cam.stream_source = AsyncMock(return_value=None)
    with patch(f"{_CC}.async_get_clientsession") as session:
        await cam._warm_up()
    session.assert_not_called()


async def test_warm_up_failure_does_not_break_the_call(hass) -> None:
    """Прогрев — необязательный шаг: его отказ не должен рушить приём вызова."""
    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = hass
    cam.stream_source = AsyncMock(side_effect=RuntimeError("go2rtc недоступен"))

    await cam._warm_up()  # не должно бросить


async def test_teardown_removes_the_call_stream(hass) -> None:
    """После звонка стрим снимается — иначе HA бесконечно ретраит мёртвый."""
    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = hass
    cam._call_stream_cache = ("bridge", "rtsp://x")

    with (
        patch(f"{_CC}.async_get_clientsession", return_value=MagicMock()),
        patch(f"{_CC}.remove_audio_stream", new=AsyncMock()) as remove,
    ):
        await cam._teardown_call_stream()

    remove.assert_awaited_once()
    assert cam._call_stream_cache is None


async def test_teardown_failure_is_swallowed(hass) -> None:
    """Снятие стрима — best-effort: его отказ не должен всплывать наверх."""
    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = hass

    with (
        patch(f"{_CC}.async_get_clientsession", return_value=MagicMock()),
        patch(f"{_CC}.remove_audio_stream", new=AsyncMock(side_effect=RuntimeError)),
    ):
        await cam._teardown_call_stream()


async def test_teardown_without_go2rtc_is_a_noop(hass) -> None:
    cam = ElektronnyGorodCallCamera(
        controller_getter=lambda: None,
        go2rtc_base_url="",
        go2rtc_headers={}, rtsp_host="127.0.0.1",
        rtsp_url="rtsp://127.0.0.1:8554/eg_intercom_call",
        doorbell_lookup=lambda cid: None,
        entry_id="e1",
    )
    cam.hass = hass
    cam._call_stream_cache = ("bridge", "rtsp://x")

    await cam._teardown_call_stream()

    assert cam._call_stream_cache is None


async def test_stream_build_failure_reaches_every_waiter(hass) -> None:
    """Сбой сборки стрима доезжает до всех, кто её ждал.

    Прогрев и открытие карточки идут одновременно и делят одну сборку.
    Проглотить исключение значило бы, что второй ждущий завис бы навсегда.
    """
    controller = MagicMock()
    bridge = MagicMock(go2rtc_src="ffmpeg:http://x")
    controller.active_call_media.return_value = ("100", bridge)
    cam = _cam(controller, lambda cid: MagicMock())
    cam.hass = hass
    cam._build_call_stream = AsyncMock(side_effect=RuntimeError("go2rtc упал"))

    with pytest.raises(RuntimeError):
        await cam.stream_source()

    assert cam._inflight_stream_future is None, "сборка не должна залипнуть"


async def test_answered_call_warms_the_stream_up(hass) -> None:
    """На ответе стрим начинает собираться заранее, не дожидаясь карточки."""
    from custom_components.elektronny_gorod.const import CALL_STATE_ACTIVE

    cam = _cam(MagicMock(), lambda cid: None)
    cam.hass = hass
    cam.async_write_ha_state = MagicMock()
    cam._warm_up = AsyncMock()

    cam._on_call_state(MagicMock(data={"state": CALL_STATE_ACTIVE}))
    await hass.async_block_till_done()

    cam._warm_up.assert_awaited_once()


async def test_failed_provider_choice_still_publishes_the_call(hass) -> None:
    """Сбор стрима упал при выборе провайдера — звонок всё равно объявляет поток.

    Сборка — та же, что у прогрева, и так же best-effort: плеер повторит её
    при открытии. Без публикации карточка ждала бы видео весь разговор.
    """
    c = MagicMock()
    c.active_call_media.return_value = ("1013", MagicMock())
    cam = _cam(c, lambda cid: None)
    cam.hass = hass
    cam.async_write_ha_state = MagicMock()
    cam._warm_up = AsyncMock()

    # Начало звонка уже держит лок и зовёт базовый выбор провайдера мимо
    # своего `async_refresh_providers`, поэтому ошибка подставляется в базовый.
    with patch.object(
        Camera,
        "async_refresh_providers",
        AsyncMock(side_effect=RuntimeError("go2rtc упал")),
    ):
        await cam._async_call_started()

    assert cam.supported_features & CameraEntityFeature.STREAM
    cam.async_write_ha_state.assert_called_once()
    cam._warm_up.assert_awaited_once()
