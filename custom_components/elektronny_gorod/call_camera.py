"""camera.intercom_call — экран вызова через HA-native (call-screen-display-design.md).

Одна сущность на entry. stream_source() при активном вызове пересобирает go2rtc-стрим
eg_intercom_call (СВЕЖИЙ video-RTSP домофона + аудио-мост) → RTSP. Рефреш-на-открытии
убирает EOF (как у камер). HA-native отдаёт video+audio (4G, без экспозиции go2rtc).
camera.py stream-lifecycle не трогаем.

Вне вызова (A-155) камера доступна и в `idle`: без `STREAM`, без источника, снимок —
локальная заглушка. `STREAM` объявляется, только пока media вызова готово.
"""
from __future__ import annotations

import asyncio
import base64
from collections.abc import Callable
from dataclasses import replace
from typing import Any

from aiohttp import ClientTimeout

from homeassistant.components.camera import Camera, CameraEntityFeature
from homeassistant.core import Event, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.device_registry import DeviceInfo
from yarl import URL

from .call_stream_barrier import CallStreamCleanup, get_call_stream_cleanup
from .const import (
    CALL_STATE_ACTIVE,
    CALL_STATE_ENDED,
    CALL_STATE_ERROR,
    DOMAIN,
    EVENT_CALL_STATE,
    GO2RTC_RTSP_PORT,
    LOGGER,
)
from .go2rtc import put_call_stream, remove_audio_stream
from .sip.call_controller import CALL_STREAM_NAME, DoorbellCallController


# Как часто MJPEG-фолбэк экрана вызова просит новый кадр. Дефолтные 0.5 с
# ядра здесь дороже, чем у обычной камеры: кадр вызова идёт мимо кэша и мимо
# паузы, то есть каждый оборот — реальный запрос к оператору, и на всё время
# разговора это две штуки в секунду. Две секунды всё ещё «живой» вид гостя.
CALL_FRAME_INTERVAL_SECONDS = 2.0

# Кадр вне вызова: тёмный JPEG 16×9 из готовых байтов. Снимок, постер и MJPEG
# штатного плеера получают валидную картинку без обращений к оператору.
IDLE_FRAME = base64.b64decode(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkz"
    "ODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/wAALCAAJABABAREA/8QAFQABAQAAAAAA"
    "AAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAA/AIcB/9k="
)


class ElektronnyGorodCallCamera(Camera):
    """Camera-сущность активного вызова (video домофона + downlink-аудио)."""

    _attr_has_entity_name = True
    _attr_name = None  # имя берётся из DeviceInfo(name="Вызов домофона")
    # `STREAM` — только на время готового media вызова (`_async_call_started`).
    _attr_supported_features = CameraEntityFeature(0)
    _attr_frame_interval = CALL_FRAME_INTERVAL_SECONDS

    def __init__(
        self,
        controller_getter: Callable[[], "DoorbellCallController | None"],
        go2rtc_base_url: str,
        go2rtc_headers: dict,
        rtsp_host: str,
        rtsp_url: str,
        doorbell_lookup: Callable[[str], Camera | None],
        entry_id: str,
    ) -> None:
        super().__init__()
        self._controller_getter = controller_getter
        self._base_url = go2rtc_base_url
        self._headers = go2rtc_headers
        self._rtsp_host = rtsp_host
        # RTSP `eg_intercom_call` для HA — с логином go2rtc, если он задан, как
        # у обычных камер (`Go2RtcClient.rtsp_url`): с LAN go2rtc без него
        # отвечает 401. Только для HA: в источники PUT учётные данные не идут.
        self._rtsp_url = rtsp_url
        # camera_id → entity домофона (для рефреша её source); из camera-платформы.
        self._doorbell_lookup = doorbell_lookup
        # A-88 anti-churn: (bridge, rtsp_url) собранного стрима текущего звонка.
        # Ключ — сам объект bridge (сравнение через `is`): кэш держит на него
        # ссылку, поэтому его id не переиспользуется под следующий звонок (в
        # отличие от id()-ключа). Сбор — один раз на звонок; последующие открытия
        # отдают готовый URL. Сброс — на конце звонка (`media is None` / teardown).
        self._call_stream_cache: tuple[Any, str] | None = None
        # A-88 dedup: future текущей сборки стрима. warm-up (на `answer`) и открытие
        # карточки фронтендом стартуют почти одновременно — без дедупа оба проходят
        # окно `cache is None` и пере-собирают стрим (double upsert + double
        # operator-pull). Зеркалит A-68 future-паттерн из `camera.stream_source`.
        self._inflight_stream_future: asyncio.Future[str | None] | None = None
        # Наш разговор идёт, а media нет (аудио-мост не поднялся): видео этого
        # звонка не придёт. Без отметки карточка не отличит это от «media ещё
        # готовится» и ждала бы видео до отбоя.
        self._video_unavailable = False
        # Начало и конец вызова идут задачами. Выбор провайдера ждёт регистрацию
        # в go2rtc (REST: preload), и провайдер присваивается камере только по её
        # окончании. Без лока конец, пришедший в это окно, не видел бы провайдера
        # и не снимал его, а поздняя регистрация оставляла бы провайдера и
        # preload после звонка. Лок заставляет конец дождаться начатого выбора и
        # снять всё уже после него. Под ним идёт любой выбор провайдера, не
        # только наш: ядро запускает свой отдельной задачей на смену `STREAM` в
        # записи состояния и на регистрацию провайдера (`async_refresh_providers`).
        self._call_lock = asyncio.Lock()
        self._attr_unique_id = f"{DOMAIN}_{entry_id}_intercom_call"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, f"{entry_id}_intercom_call")}, name="Вызов домофона"
        )

    async def async_added_to_hass(self) -> None:
        """Слушать смену фазы вызова: `STREAM` камеры следует за media вызова.

        Контроллер шлёт `EVENT_CALL_STATE` на каждой смене фазы. На `active`
        камера объявляет `STREAM`, на `ended`/`error` снимает его и гасит HA
        Stream, иначе фронтенд не узнает, что видео появилось или кончилось."""
        await super().async_added_to_hass()
        self.async_on_remove(
            self.hass.bus.async_listen(EVENT_CALL_STATE, self._on_call_state)
        )

    @callback
    def _on_call_state(self, event: Event) -> None:
        """Фаза вызова изменилась: `active` — объявить поток, конец — снять.

        Уборка конца удаляет общий стрим вызова, поэтому учитывается с этого
        же шага до своего конца: пока она идёт, учебный вызов не стартует, а
        уборку учебного ещё и ждёт публикация стрима настоящего."""
        data = getattr(event, "data", None) or {}
        state = data.get("state")
        if state == CALL_STATE_ACTIVE:
            self.hass.async_create_task(self._async_call_started())
        elif state in (CALL_STATE_ENDED, CALL_STATE_ERROR):
            cleanup = get_call_stream_cleanup(self.hass)
            cleanup.camera_teardown_started()
            task = self.hass.async_create_task(
                self._async_counted_call_finished(cleanup)
            )
            if data.get("test"):
                cleanup.track_test(task)

    async def _async_call_started(self) -> None:
        """Media вызова готово → `STREAM`, провайдер, публикация, прогрев.

        Провайдер (WebRTC через go2rtc ядра) выбирается до публикации `STREAM`:
        карточка монтирует плеер по опубликованному биту, а frontend читает
        capabilities один раз на плеер. Опубликуй бит раньше — плеер получил бы
        их без WebRTC и так бы и остался."""
        async with self._call_lock:
            if self._media() is None:
                controller = self._controller_getter()
                if controller is not None and controller.in_conversation:
                    # Наш вызов, но мост не поднялся: видео не будет до конца звонка.
                    self._video_unavailable = True
                    self.async_write_ha_state()
                # Иначе `active` чужой записи — эта камера ни при чём.
                return
            self._attr_supported_features = CameraEntityFeature.STREAM
            try:
                await super().async_refresh_providers(write_state=False)
            except Exception:  # noqa: BLE001 — сбор стрима best-effort, как warm-up
                LOGGER.debug("call-camera: выбор провайдера не удался", exc_info=True)
            self.async_write_ha_state()
        await self._warm_up()

    async def _async_counted_call_finished(self, cleanup: CallStreamCleanup) -> None:
        """`_async_call_finished` под учётом уборок камеры; поведение то же."""
        try:
            await self._async_call_finished()
        finally:
            cleanup.camera_teardown_finished()

    async def _async_call_finished(self) -> None:
        """Конец вызова: снять `STREAM` и провайдер, погасить HA Stream и go2rtc-стрим.

        Ждёт начатый выбор провайдера (`_call_lock`) — начала звонка или ядра:
        провайдер, чья регистрация ещё шла, снимается вместе с preload уже после
        неё. Источник при этом закрыт проверками `_is_current`: HLS-открытие
        идёт мимо лока."""
        async with self._call_lock:
            self._attr_supported_features = CameraEntityFeature(0)
            self._video_unavailable = False
            # Без `STREAM` провайдера нет: refresh снимает WebRTC-провайдер,
            # его preload и сессии до того, как исчезнет источник.
            await super().async_refresh_providers(write_state=False)
            self.async_write_ha_state()
            await self._async_stop_ha_stream()
            # A-88: снять go2rtc-стрим вызова — иначе HA Stream worker ретраит
            # мёртвый `eg_intercom_call` (404 каждые ~60–90 с после звонка).
            await self._teardown_call_stream()

    async def async_refresh_providers(self, *, write_state: bool = True) -> None:
        """Выбор провайдера ядром — под тем же локом, что начало и конец звонка.

        Публикация `STREAM` в записи состояния запускает этот выбор ещё раз
        отдельной задачей. Если первая сборка источника на начале не удалась, он
        повторяет её, а затем ждёт регистрацию в go2rtc; без лока конец звонка
        проходил бы в этом окне, и провайдер с preload доставались бы камере уже
        вне звонка. Начало и конец, сами держащие лок, зовут базовый выбор
        напрямую (`asyncio.Lock` не реентерабелен); запись состояния под локом
        только ставит задачу и этот метод не ждёт."""
        async with self._call_lock:
            await super().async_refresh_providers(write_state=write_state)

    async def _async_stop_ha_stream(self) -> None:
        """Отсоединить HA Stream вызова и остановить его worker.

        `None` из `stream_source()` не останавливает уже созданный Stream: ядро
        отдаёт сохранённый `self.stream` следующему открытию, а worker ретраит
        снятый источник. С preload `Stream.stop()` worker не останавливает
        вовсе. Preload — настройка пользователя в общем объекте prefs ядра, его
        не трогаем: отсоединяемый Stream получает свою копию без keepalive."""
        stream, self.stream = self.stream, None
        if stream is None:
            return
        if stream.dynamic_stream_settings.preload_stream:
            stream.dynamic_stream_settings = replace(
                stream.dynamic_stream_settings, preload_stream=False
            )
        await stream.stop()
        LOGGER.debug("call-camera: HA Stream вызова остановлен")

    async def _teardown_call_stream(self) -> None:
        """Best-effort снятие `eg_intercom_call` из go2rtc + сброс anti-churn кэша."""
        self._call_stream_cache = None
        if not self._base_url:
            return
        try:
            session = async_get_clientsession(self.hass)
            await remove_audio_stream(
                self._base_url, CALL_STREAM_NAME, session, self._headers
            )
            LOGGER.debug("call-camera teardown: стрим %s снят из go2rtc", CALL_STREAM_NAME)
        except Exception:  # noqa: BLE001 — teardown best-effort
            LOGGER.debug("call-camera teardown не удался", exc_info=True)

    async def _warm_up(self) -> None:
        """Anti-delay: на answer заранее собрать `eg_intercom_call` и поднять
        producer (первый keyframe) ДО открытия карточки — иначе видео вызова
        поднимается с ~3с задержкой (сборка стрима + первый keyframe в момент
        открытия). Идемпотентно с последующим `stream_source()` от фронтенда."""
        try:
            url = await self.stream_source()  # строит eg_intercom_call в go2rtc
            if not url:
                return
            # Нудж go2rtc поднять producer (и первый keyframe) — GET frame.jpeg.
            session = async_get_clientsession(self.hass)
            probe = f"{self._base_url}/api/frame.jpeg?src={CALL_STREAM_NAME}"
            async with session.get(
                probe, headers=self._headers, timeout=ClientTimeout(total=8)
            ) as resp:
                await resp.read()
            LOGGER.debug("call-camera warm-up: producer прогрет (keyframe запрошен)")
        except Exception:  # noqa: BLE001 — прогрев best-effort, не влияет на вызов
            LOGGER.debug("call-camera warm-up не удался", exc_info=True)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """`video_unavailable`: идёт наш звонок, а видео не придёт (A-155).

        Отличает для карточки «видео готовится» (нет `STREAM`, отметки нет) от
        «видео не будет» (нет `STREAM`, отметка есть)."""
        return {"video_unavailable": self._video_unavailable}

    def _media(self) -> tuple[str, Any] | None:
        """(camera_id, bridge) активного вызова этой записи, либо None."""
        controller = self._controller_getter()
        if controller is None:
            return None
        return controller.active_call_media()

    def _is_current(self, bridge: Any) -> bool:
        """Мост `bridge` всё ещё принадлежит идущему вызову.

        Сборка стрима ждёт сеть, звонок за это время может кончиться. Поздний
        результат не должен пережить teardown: ни стримом в go2rtc, ни URL,
        по которому ядро создаст и запустит Stream."""
        media = self._media()
        return media is not None and media[1] is bridge

    def _is_go2rtc_camera_stream(self, video: str, camera_id: str) -> bool:
        """`video` — RTSP go2rtc-стрима `eg_<camera_id>`, а не URL оператора."""
        url = URL(video)
        return (
            url.scheme == "rtsp"
            and url.host == self._rtsp_host
            and url.port == GO2RTC_RTSP_PORT
            and url.path == f"/eg_{camera_id}"
        )

    def _active_doorbell(self) -> Camera | None:
        """Камера домофона активного вызова (для снапшота), либо None."""
        media = self._media()
        if media is None:
            return None
        camera_id, _bridge = media
        return self._doorbell_lookup(camera_id)

    async def async_camera_image(
        self, width: int | None = None, height: int | None = None
    ) -> bytes | None:
        """Снимок/постер экрана вызова = снапшот камеры домофона.

        Базовый `Camera.camera_image()` кидает `NotImplementedError` — раньше это
        валило постер `ha-camera-stream` и любой снапшот (серый прямоугольник +
        спам ошибок в логе). Делегируем на камеру домофона активного вызова; вне
        вызова — локальная заглушка: оператора не трогаем, HTTP-снимок валиден."""
        doorbell = self._active_doorbell()
        if doorbell is None:
            return IDLE_FRAME
        # Во время звонка кадр нужен живой: гость стоит у двери сейчас, а не
        # когда камеру смотрели в прошлый раз. Приложение оператора здесь тоже
        # перезапрашивает снимок (api-reference §Snapshot). `getattr` — потому
        # что тип поиска объявлен как базовая `Camera`: у чужой камеры метода
        # нет, и тогда работает обычный путь.
        fresh = getattr(doorbell, "async_fresh_camera_image", None)
        if fresh is not None:
            return await fresh(width, height)
        return await doorbell.async_camera_image(width, height)

    async def stream_source(self) -> str | None:
        """Активный вызов → combined-стрим eg_intercom_call → RTSP; иначе None.

        A-88 anti-churn: стрим собирается ОДИН раз на звонок. Повторные открытия
        (второй клиент, WebRTC re-offer) отдают готовый URL из кэша — подключаются
        к тому же go2rtc-продюсеру без пересборки. Конкурентные ПЕРВЫЕ открытия
        (warm-up + фронтенд одновременно) дедуплицируются in-flight future, иначе
        оба пере-фетчат operator-URL и пере-собирают общий forpost-продюсер → у
        второго клиента видео пустое / рвётся. Паттерн зеркалит `camera` (A-68).
        """
        media = self._media()
        if media is None:
            self._call_stream_cache = None  # звонок кончился → сброс кэша
            return None
        camera_id, bridge = media
        cached = self._call_stream_cache
        if cached is not None and cached[0] is bridge:
            return cached[1]
        # dedup конкурентных сборок в пределах одного звонка (A-68-паттерн).
        if self._inflight_stream_future is not None:
            # Отмена ожидающего (таймаут `async_create_stream` ядра) не трогает
            # саму future: она — учёт сборки, которая идёт дальше, и её
            # завершает только владелец.
            result = await asyncio.shield(self._inflight_stream_future)
            # Пока ждали чужую сборку, звонок мог кончиться: URL ядру уже не нужен.
            return result if self._is_current(bridge) else None
        loop = asyncio.get_running_loop()
        fut: asyncio.Future[str | None] = loop.create_future()
        self._inflight_stream_future = fut
        try:
            result = await self._build_call_stream(camera_id, bridge, fut)
            if not fut.done():
                fut.set_result(result)
            return result
        except BaseException as exc:
            if not fut.done():
                fut.set_exception(exc)
            raise
        finally:
            # Safety net: unresolved future → cancel, чтобы waiters не зависли.
            if not fut.done():
                fut.cancel()
            self._inflight_stream_future = None

    def _track_build(self, fut: asyncio.Future[str | None]) -> bool:
        """Учесть сборку в общем учёте стрима; True — она для учебного вызова.

        С этого шага и до своего конца, включая поздний DELETE, сборка может
        удалить общий стрим: учебный не стартует, пока она идёт. Сборка
        учебного — ещё и часть его уборки, её ждёт стрим настоящего. Вызов —
        тот, чьё media в этом же шаге нашёл `_media()`."""
        controller = self._controller_getter()
        call = controller.current_call() if controller is not None else None
        test = call is not None and call.test
        cleanup = get_call_stream_cleanup(self.hass)
        cleanup.track_build(fut)
        if test:
            cleanup.track_test(fut)
        return test

    async def _wait_test_cleanup(self, bridge: Any, *, test: bool) -> bool:
        """Настоящий вызов перед PUT ждёт уборку учебного; True — вызов ещё идёт.

        Поздний DELETE уборки учебного удалил бы стрим, собранный раньше него.
        Ждёт только видео: голос идёт мимо go2rtc-стрима. Учебный не ждёт —
        его собственная сборка сама в этой уборке."""
        if not test:
            await get_call_stream_cleanup(self.hass).wait_test()
        return self._is_current(bridge)

    async def _build_call_stream(
        self, camera_id: str, bridge: Any, fut: asyncio.Future[str | None]
    ) -> str | None:
        """Собрать `eg_intercom_call` (видео домофона + аудио-мост) → RTSP URL.

        Под защитой in-flight future `fut` из `stream_source` — не звать напрямую."""
        doorbell = self._doorbell_lookup(camera_id)
        if doorbell is None:
            return None
        test = self._track_build(fut)
        # A-88 A3: видео = copy с уже поднятого eg_<id>, не второй operator-pull.
        from .camera import ElektronnyGorodCamera

        if isinstance(doorbell, ElektronnyGorodCamera):
            video_rtsp = await doorbell.async_go2rtc_video_rtsp()
        else:
            video_rtsp = await doorbell.stream_source()
        if not self._is_current(bridge):
            # Звонок кончился, пока ждали видео: teardown прошёл, собирать нечего.
            return None
        srcs = [bridge.go2rtc_src]
        if video_rtsp and self._is_go2rtc_camera_stream(video_rtsp, camera_id):
            # go2rtc берёт видео у себя же по loopback: там RTSP-авторизация не
            # спрашивается, и логин с паролем go2rtc из URL камеры не попадают в
            # его YAML (они могут храниться там ссылками `${ENV}`).
            # `#media=video`: только видео, кодек как есть. Без фильтра go2rtc
            # отдаёт звук камеры из первого источника и до моста с голосом гостя
            # по SIP не доходит (A-157).
            srcs.insert(
                0, f"rtsp://127.0.0.1:{GO2RTC_RTSP_PORT}/eg_{camera_id}#media=video"
            )
        # Иначе видео камеры не проксировано через go2rtc: это прямой URL
        # оператора с токеном (fallback камеры), а PUT пишет источники в YAML
        # go2rtc. Звонок собирается из одного моста — голос важнее видео.
        if not await self._wait_test_cleanup(bridge, test=test):
            # Звонок кончился, пока ждали уборку: teardown прошёл, PUT его воскресил бы.
            return None
        failed = False
        try:
            await put_call_stream(
                self._base_url, CALL_STREAM_NAME, srcs,
                async_get_clientsession(self.hass), self._headers,
            )
        except Exception as exc:  # noqa: BLE001
            # go2rtc отказал (напр. раздутый конфиг, A-84) — НЕ отдаём RTSP-URL,
            # иначе HA Stream worker ловит 404 и спамит. Лучше None → сущность без
            # потока (карточка покажет плейсхолдер).
            LOGGER.warning(
                "Стрим вызова не собран в go2rtc (%s) — поток вызова недоступен",
                type(exc).__name__,
            )
            failed = True
        if not self._is_current(bridge):
            # Звонок кончился, пока go2rtc принимал стрим: teardown уже снял его,
            # а этот PUT воскресил. И при ошибке тоже: go2rtc создаёт стрим до
            # записи конфига и отвечает 400, если запись не удалась. Снять снова
            # и не отдавать URL ядру.
            await self._teardown_call_stream()
            return None
        if failed:
            return None
        url = self._rtsp_url
        self._call_stream_cache = (bridge, url)  # anti-churn: собрано на звонок
        LOGGER.debug("Стрим вызова собран (HA-native): %s", CALL_STREAM_NAME)
        return url
