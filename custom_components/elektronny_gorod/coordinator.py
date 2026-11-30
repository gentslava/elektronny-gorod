"""DataUpdateCoordinator для Elektronny Gorod.

См. ADR-0002 (CoordinatorEntity + update_interval) и ADR-0003 (iot_class).

Slice 3a (текущий PR):
- `update_interval=timedelta(minutes=5)`.
- `_async_update_data` собирает все runtime-данные за один тик и возвращает
  dict `{places, balances, cameras, locks}`. HA-core кэширует это в
  `coordinator.data`.
- Старые методы (`get_*_info`, `update_*_state`) сохранены как shims над
  `self.data` — entities продолжают работать через них без изменений.
- Snapshot / stream / open_lock — on-demand actions (не data).

Slice 3b (будущий PR):
- Entities наследуют `CoordinatorEntity`, читают `self.coordinator.data` напрямую.
- Старые shim-методы удалить.

⚠️ Concurrency: `self._api.http.user_agent.place_id` — shared state, которое
читается в момент построения HTTP-headers (см. `mirror-app-behavior` memory:
UA — load-bearing fingerprint). Поэтому ВЕСЬ refresh идёт **последовательно**
по places. Race-free; параллелизация — отдельная задача, требующая
рефакторинга `HTTP` (передавать `place_id` per-request, не через state).
"""
from __future__ import annotations

from collections.abc import Awaitable, Callable, Iterator, Mapping
from datetime import timedelta
import json
from typing import Any, TypeVar

from homeassistant.components import persistent_notification
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import Entity
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import ElektronnyGorodAPI
from .http import ServicePipeBlockError, is_unauthorized
from .const import (
    CONF_ACCESS_TOKEN,
    CONF_OPERATOR_ID,
    CONF_REFRESH_TOKEN,
    CONF_USER_AGENT,
    DEFAULT_SNAPSHOT_WIDTH,
    DOMAIN,
    LOGGER,
)
from .helpers import dedupe_by_id
from .user_agent import UserAgent

_T = TypeVar("_T")

UPDATE_INTERVAL = timedelta(minutes=5)


# Запись с уже разобранным координатором. Состояние снимает ядро, поэтому
# забыть подчистить его невозможно — в отличие от `hass.data[DOMAIN][entry_id]`,
# который снимался вручную.
type ElektronnyGorodConfigEntry = ConfigEntry[ElektronnyGorodUpdateCoordinator]

_CREDENTIAL_KEYS = (
    CONF_ACCESS_TOKEN,
    CONF_REFRESH_TOKEN,
    CONF_OPERATOR_ID,
    CONF_USER_AGENT,
)


def operator_credentials(data: Mapping[str, Any]) -> tuple[Any, ...]:
    """Поля записи, из которых координатор собирает клиент оператора.

    Клиент читает их один раз, при создании, поэтому новые учётные данные
    после повторного входа начинают действовать только с перезагрузкой
    записи.
    """
    return tuple(data.get(key) for key in _CREDENTIAL_KEYS)


def snapshot_dimensions(
    width: int | None, height: int | None
) -> tuple[int, int]:
    """Normalize snapshot width/height to the dimensions sent to the operator."""
    w = width or DEFAULT_SNAPSHOT_WIDTH
    h = height or round(w / 16 * 9)
    return (w, h)


def balance_info_for_place(
    data: Mapping[str, Any] | None,
    place_id: str,
) -> dict[str, Any] | None:
    """Find the cached balance entry for `place_id` in coordinator data."""
    for entry in (data or {}).get("balances") or []:
        if entry.get("place_id") == place_id:
            return entry
    return None


@callback
def async_get_coordinator(
    hass: HomeAssistant, entry_id: str
) -> "ElektronnyGorodUpdateCoordinator | None":
    """Координатор загруженной записи, либо None.

    Проверка состояния обязательна: после успешной выгрузки ядро удаляет
    `runtime_data`, и обращение к нему у выгруженной записи упало бы.
    """
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None or entry.domain != DOMAIN:
        # Реестр записей глобальный. Раньше домен проверялся неявно — поиск шёл
        # по нашему словарю, — и чужой идентификатор просто не находился. Без
        # этой строки он доходит до `runtime_data` чужой интеграции: у media
        # source идентификатор приходит из пользовательского `media-source://`.
        return None
    if entry.state is not ConfigEntryState.LOADED:
        return None
    return entry.runtime_data


@callback
def async_add_cameras_as_discovered(
    entry: ElektronnyGorodConfigEntry,
    async_add_entities: AddEntitiesCallback,
    build: Callable[[dict[str, Any]], Entity | None],
) -> None:
    """Add a platform entity for each camera, including ones first seen later.

    Первый снимок оператора бывает неполным, а камера, появившаяся после
    setup, без этого получала бы сущность только после перезагрузки записи
    (A-125). `build` возвращает `None` для камеры, которой эта платформа не
    нужна: такая камера не запоминается и проверяется на следующем снимке,
    ведь источник камеры может смениться при устранении дублей.
    """
    coordinator = entry.runtime_data
    known_camera_ids: set[str] = set()

    @callback
    def _async_discover() -> None:
        new_entities: list[Entity] = []
        for camera_info in (coordinator.data or {}).get("cameras") or []:
            camera_id = str(camera_info.get("id") or "")
            if not camera_id or camera_id in known_camera_ids:
                continue
            entity = build(camera_info)
            if entity is None:
                continue
            # Резерв до добавления в HA: несколько обновлений успевают прийти
            # раньше, чем платформа зарегистрирует первую пачку.
            known_camera_ids.add(camera_id)
            new_entities.append(entity)
        if new_entities:
            async_add_entities(new_entities)

    _async_discover()
    entry.async_on_unload(coordinator.async_add_listener(_async_discover))


class ElektronnyGorodUpdateCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """Coordinator: периодически опрашивает API, кэширует в self.data."""

    def __init__(self, hass: HomeAssistant, *, entry: ConfigEntry) -> None:
        """Initialize coordinator."""
        user_agent = UserAgent()
        user_agent.from_json(json.loads(entry.data[CONF_USER_AGENT]))

        self._api = ElektronnyGorodAPI(
            hass,
            user_agent,
            access_token=entry.data[CONF_ACCESS_TOKEN],
            refresh_token=entry.data[CONF_REFRESH_TOKEN],
            operator=str(entry.data[CONF_OPERATOR_ID]),
        )
        self.credentials = operator_credentials(entry.data)

        LOGGER.info("Integration loading entry %s", entry.entry_id)

        # Виды данных, по которым оператор сейчас молчит: `(что, place_id)`.
        # Нужны, чтобы сообщить об отказе один раз, а не каждый цикл.
        self._failing: set[tuple[str, str]] = set()
        self.last_waf_block: dict[str, Any] | None = None
        self._waf_blocked_this_tick: bool = False

        # Dispatcher listener (для будущих фич; сейчас no-op).
        self._unsub_notifications: Callable[[], None] = async_dispatcher_connect(
            hass,
            persistent_notification.SIGNAL_PERSISTENT_NOTIFICATIONS_UPDATED,
            self._notification_dismiss_listener,
        )

        super().__init__(
            hass,
            LOGGER,
            name=DOMAIN,
            update_interval=UPDATE_INTERVAL,
        )

    @callback
    def _notification_dismiss_listener(self, _type: Any, _data: Any) -> None:
        """Hook для HA persistent notifications (placeholder)."""
        return

    @property
    def api(self) -> ElektronnyGorodAPI:
        """Read-only доступ к API-обёртке (для FCM push-registration в fcm.py)."""
        return self._api

    @property
    def auth_failed(self) -> bool:
        """Опрос остановлен отказом в токене и сам не возобновится.

        После `ConfigEntryAuthFailed` ядро не планирует следующий опрос
        (`if not auth_failed` в `_async_refresh`), поэтому поднять такую
        запись может только перезагрузка. Своего флага у ядра нет:
        `last_exception` не сбрасывается при успехе, отсюда пара с
        `last_update_success` — вместе они описывают именно последний опрос.
        """
        return not self.last_update_success and isinstance(
            self.last_exception, ConfigEntryAuthFailed
        )

    # ------------------------------------------------------------------ #
    # Public service methods (вызываются entity-слоем)                   #
    # ------------------------------------------------------------------ #

    async def async_set_dnd(
        self,
        place_id: str,
        items: list[dict[str, Any]],
    ) -> bool:
        """Update DND settings for a place.

        Caller (switch entity) формирует полный payload (3 items с обновлёнными
        `status`).

        ⚠️ Inter-task race с `_async_update_data` теоретически возможен (оба
        мутируют shared `user_agent.place_id`), но **не affecting корректность**:
        backend идентифицирует место по `place_id` в URL `.../places/{id}/...`,
        UA-поле — лишь metadata о клиенте. Worst case — UA содержит чужой
        place_id в момент DND POST; backend всё равно обрабатывает запрос
        корректно по URL. Полноценный `asyncio.Lock` — overengineering для
        этой semantics.

        Returns True если backend принял.
        """
        self._api.http.user_agent.place_id = place_id
        if not await self._api.post_dnd_settings(place_id, items):
            return False
        # Принятый payload — и есть новое состояние. Без записи в снимок
        # следующий переключатель того же адреса построит свой payload из
        # старых данных и вернёт назад только что включённое.
        #
        # Дебаунсер `async_request_refresh` первый вызов в окне выполняет
        # немедленно (`REQUEST_REFRESH_DEFAULT_IMMEDIATE`), поэтому после
        # первого переключения снимок и так перечитывается у оператора — эта
        # запись нужна для всех последующих, которые дебаунсер уже отложил на
        # десять секунд. Вторая половина защиты — сериализация действий
        # (`PARALLEL_UPDATES = 1` в `switch.py`): без неё переключатели
        # строят payload одновременно, и записывать в снимок уже поздно.
        if isinstance(self.data, dict):
            self.data.setdefault("dnd", {})[str(place_id)] = [dict(i) for i in items]
            # Без этого снимок и состояние в Home Assistant расходятся до
            # следующего отложенного обновления: тумблер на глазах
            # отскакивает назад, а сценарий, читающий соседний переключатель
            # сразу после переключения, видит доизменённое значение.
            self.async_update_listeners()
        return True

    # ------------------------------------------------------------------ #
    # Periodic refresh (`_async_update_data`)                            #
    # ------------------------------------------------------------------ #

    async def _async_update_data(self) -> dict[str, Any]:
        """Обновить весь снапшот данных за один тик.

        Возвращает dict:
            {
                "places":   list[dict],            # subscriber places
                "balances": list[dict],            # per-place balance info
                "cameras":  list[dict],            # уникальные камеры (по id)
                "locks":    list[dict],            # по entrance (или AC, если нет entrances)
                "dnd":      dict[str, list[dict]], # do_not_disturb per place_id
            }

        Стратегия ошибок:
        - Если `query_places` упал — поднимаем `UpdateFailed` (без places никого
          не построить).
        - Per-place sub-задачи (balance/cameras/locks) ловятся индивидуально;
          partial data допустима. Логируется warning-ом, не tracebackом, чтобы
          не спамить лог при стабильном per-place failure.

        ⚠️ Race-safety: serial по places (см. module docstring).
        """
        self._waf_blocked_this_tick = False
        places = await self._fetch_places()

        if not places:
            # Тоже один раз: у заблокированного аккаунта список пуст сутками.
            self.last_waf_block = None
            self._note_failure("Список адресов", None, "оператор вернул пустой список")
            return {"places": [], "balances": [], "cameras": [], "locks": [], "dnd": {}}

        self._note_success("Список адресов", None)

        balances: list[dict[str, Any]] = []
        cameras: list[dict[str, Any]] = []
        locks: list[dict[str, Any]] = []
        dnd: dict[str, list[dict[str, Any]]] = {}
        screens_failed_places: set[str] = set()

        for _, place_id in self._iter_place_ids(places):
            await self._refresh_place(
                place_id,
                balances=balances,
                cameras=cameras,
                locks=locks,
                dnd=dnd,
                screens_failed_places=screens_failed_places,
            )

        cameras = dedupe_by_id(cameras) if cameras else []
        if not self._waf_blocked_this_tick:
            self.last_waf_block = None

        LOGGER.debug(
            "Coordinator refresh: %d places, %d balances, %d cameras, %d locks, %d dnd",
            len(places), len(balances), len(cameras), len(locks), len(dnd),
        )

        result: dict[str, Any] = {
            "places": places,
            "balances": balances,
            "cameras": cameras,
            "locks": locks,
            "dnd": dnd,
        }
        if screens_failed_places:
            result["screens_failed_places"] = sorted(screens_failed_places)
        return result

    async def _fetch_places(self) -> list[dict[str, Any]]:
        """Fetch top-level subscriber places and classify fatal tick failures."""
        try:
            return await self._api.query_places()
        except Exception as ex:  # noqa: BLE001
            if isinstance(ex, ServicePipeBlockError):
                self._record_waf_block(ex)
                raise UpdateFailed("places: ServicePipeBlockError") from ex
            # 401 повтором не лечится: токен отозван, и ждать нечего. Home
            # Assistant по этому исключению сам предложит войти заново, а
            # раньше запись просто уходила в «недоступна» без объяснения.
            if is_unauthorized(ex):
                LOGGER.warning("Оператор отверг токен — нужна повторная авторизация")
                raise ConfigEntryAuthFailed("token rejected by operator") from ex
            # Своего лога здесь быть не должно: ядро само пишет об отказе
            # один раз на переходе и о возвращении данных
            # (`Error fetching … data` / `Fetching … data recovered` в
            # `update_coordinator.py`). Прежний `LOGGER.exception` дублировал
            # его трейсбеком на КАЖДОМ цикле — под три сотни за сутки молчания
            # оператора, ровно против правила Silver `log-when-unavailable`.
            # Тип, а не текст: в тексте оператора может быть адрес или id.
            raise UpdateFailed(f"places: {type(ex).__name__}") from ex

    async def _run_place_step(
        self,
        what: str,
        place_id: str,
        coro: Awaitable[_T],
        default: _T,
    ) -> _T:
        """Run one per-place async fetch/collect step and update failure state."""
        try:
            result = await coro
        except Exception as ex:  # noqa: BLE001
            self._note_failure(what, place_id, ex)
            return default
        self._note_success(what, place_id)
        return result

    async def _fetch_place_screens(
        self, place_id: str
    ) -> tuple[set[str], set[str], bool]:
        """Fetch `/settings/screens` once per place (A-61) and track drift/failure."""
        # Разбор — под тем же фронтом, что и запрос: настройки видимости
        # приходят от оператора, и форма, на которой разбор бросает,
        # должна садиться на этот фронт, а не улетать наружу — обработчик
        # неожиданных исключений в ядре пишет трейсбек безусловно, без
        # ограничения по фронту.
        try:
            screens = await self._api.query_screens_settings(place_id)
            hidden_cam_ids, cam_usable = self._extract_hidden_ids(
                screens, "PUBLIC_CAMERAS"
            )
            hidden_entrance_ids, ent_usable = self._extract_hidden_ids(
                screens, "ACCESS_CONTROLS"
            )
        except Exception as ex:  # noqa: BLE001
            self._note_failure("Настройки экранов", place_id, ex)
            return set(), set(), True
        if cam_usable and ent_usable:
            self._note_success("Настройки экранов", place_id)
            return hidden_cam_ids, hidden_entrance_ids, False
        return hidden_cam_ids, hidden_entrance_ids, True

    async def _refresh_place(
        self,
        place_id: str,
        *,
        balances: list[dict[str, Any]],
        cameras: list[dict[str, Any]],
        locks: list[dict[str, Any]],
        dnd: dict[str, list[dict[str, Any]]],
        screens_failed_places: set[str],
    ) -> None:
        """Fetch and collect all per-place entities serially."""
        # Установка `place_id` в shared UA — критично сделать ДО любого
        # запроса для этого place. Поскольку refresh serial — race нет.
        self._api.http.user_agent.place_id = place_id

        balance = await self._run_place_step(
            "Баланс", place_id, self._fetch_balance(place_id), None
        )
        if balance:
            balances.append(balance)

        # Pre-fetch shared per-place data (A-61): screens + access_controls
        # нужны и для cameras (для hidden), и для locks. Раньше каждый
        # collector делал свой fetch — двойной HTTP.
        hidden_cam_ids, hidden_entrance_ids, screens_failed = (
            await self._fetch_place_screens(place_id)
        )
        if screens_failed:
            screens_failed_places.add(str(place_id))

        access_controls = _access_control_rows(
            await self._run_place_step(
                "Домофоны",
                place_id,
                _operator_list(self._api.query_access_controls(place_id)),
                [],
            )
        )
        cameras.extend(
            await self._run_place_step(
                "Сборка камер",
                place_id,
                self._collect_cameras_for_place(
                    place_id, access_controls, hidden_cam_ids, hidden_entrance_ids
                ),
                [],
            )
        )
        try:
            locks.extend(
                self._collect_locks_for_place(
                    place_id, access_controls, hidden_entrance_ids
                )
            )
        except Exception as ex:  # noqa: BLE001
            self._note_failure("Замки", place_id, ex)
        else:
            self._note_success("Замки", place_id)

        dnd_items = await self._run_place_step(
            "Режим «не беспокоить»",
            place_id,
            self._api.query_dnd_settings(place_id),
            None,
        )
        if dnd_items:
            dnd[str(place_id)] = dnd_items

    @callback
    def _record_waf_block(self, err: ServicePipeBlockError) -> None:
        """Зафиксировать последнюю WAF-блокировку (только UTC timestamp и redacted id)."""
        self.last_waf_block = {
            "at": dt_util.utcnow().isoformat(),
            "request_id": err.request_id,
        }

    @callback
    def _note_failure(
        self, what: str, place_id: str | None, err: Exception | str
    ) -> None:
        """Сообщить об отказе один раз, а не на каждом цикле обновления.

        Отказ отдельного подзапроса устойчив: оператор молчит про баланс или
        камеры сутками. Прежний `warning` на каждом цикле давал под три сотни
        одинаковых строк в сутки на каждый отказавший вид данных — правило
        Silver `log-when-unavailable` требует обратного: сказать о пропаже
        один раз и один раз о возвращении. Пишем тип исключения, а не текст:
        в тексте оператора может оказаться адрес или идентификатор.
        """
        if isinstance(err, ServicePipeBlockError):
            self._record_waf_block(err)
            self._waf_blocked_this_tick = True
        key = (what, str(place_id or ""))
        if key in self._failing:
            return
        self._failing.add(key)
        # Строкой — когда причина не исключение: иначе пришлось бы сочинять
        # его, и лог утверждал бы поломку там, где оператор просто ничего не
        # прислал.
        reason = err if isinstance(err, str) else type(err).__name__
        if place_id is None:
            LOGGER.warning("%s: нет данных (%s)", what, reason)
            return
        LOGGER.warning("%s: нет данных для place_id=%s (%s)", what, place_id, reason)

    @callback
    def _note_success(self, what: str, place_id: str | None) -> None:
        """Сообщить о возвращении данных, если до этого был отказ."""
        key = (what, str(place_id or ""))
        if key not in self._failing:
            return
        self._failing.discard(key)
        if place_id is None:
            LOGGER.info("%s: данные снова приходят", what)
            return
        LOGGER.info("%s: данные снова приходят для place_id=%s", what, place_id)

    @staticmethod
    def _iter_place_ids(
        places: list[dict[str, Any]],
    ) -> Iterator[tuple[dict[str, Any], str]]:
        """Yield `(subscriber_place, place_id)` для каждого валидного place."""
        for subscriber_place in places:
            place = subscriber_place.get("place") or {}
            place_id = place.get("id")
            if not place_id:
                continue
            yield subscriber_place, place_id

    # ------------------------------------------------------------------ #
    # Per-place collectors (вызываются сериально из `_async_update_data`)#
    # ------------------------------------------------------------------ #

    async def _fetch_balance(self, place_id: str) -> dict[str, Any] | None:
        """Балансовая запись для одного place."""
        finance = await self._api.query_balance(place_id)
        if not finance:
            return None
        return {
            "place_id": place_id,
            "balance": finance.get("balance"),
            "block_type": finance.get("blockType"),
            "blocked": finance.get("blocked"),
            "payment_date": finance.get("targetDate"),
            "payment_sum": finance.get("amountSum"),
            "payment_link": finance.get("paymentLink"),
            "days_to_block": finance.get("daysToBlock"),
            "days_to_warning": finance.get("daysToWarning"),
            "company": finance.get("company"),
        }

    async def _collect_cameras_for_place(
        self,
        place_id: str,
        access_controls: list[dict[str, Any]],
        hidden_cam_ids: set[str],
        hidden_entrance_ids: set[str],
    ) -> list[dict[str, Any]]:
        """Камеры одного place — три источника (access_controls + public + cameras).

        Args:
            place_id: ID места.
            access_controls: pre-fetched access controls (общий результат с
                _collect_locks_for_place; раньше каждый делал свой запрос —
                A-61).
            hidden_cam_ids: pre-extracted из `/settings/screens` PUBLIC_CAMERAS
                раздел (общий с locks для ACCESS_CONTROLS hidden — A-61).
            hidden_entrance_ids: pre-extracted из ACCESS_CONTROLS раздел.

        ⚠️ **Структура API** (см. api-reference §Access controls):
        `externalCameraId` существует на ДВУХ уровнях:
        - `access_control.externalCameraId` — общая камера домофона;
        - `access_control.entrances[*].externalCameraId` — камера конкретного
          entrance (подъезд/калитка). Это **разные** камеры — у каждой entrance
          обычно своя.

        Поэтому для intercom-камер группировка идёт **по entrance**, не по ac.
        Coordinator передаёт `place_id` + `access_control_id` + `entrance_id`
        в camera dict — entity-слой делает device identifier
        `entrance_{place}_{ac}_{entrance_id|main}`, общий с lock того же entrance.

        Категоризация по `source`:
        - intercom — от access_controls (домофоны);
        - place — от `/rest/v1/.../cameras` (личные подписочные камеры);
        - public — от `/rest/v2/.../public/cameras` (общедомовые + городские —
          API не различает, оба идут одним списком).

        Пользовательская видимость из `/settings/screens` прокидывается флагом
        `hidden`; скрытие выставляет `_sync_visibility` через
        `hidden_by=INTEGRATION` в реестре, а не `entity_registry_enabled_default`
        — тот механизм отменён (сущность должна существовать и работать,
        скрыт только показ).
        """
        # 1. Access controls (домофоны).
        # hidden для intercom-камеры берётся из ACCESS_CONTROLS.hidden — если
        # user скрыл entrance в приложении, и lock и camera этого entrance
        # будут скрыты через `hidden_by=INTEGRATION`.
        cameras = _collect_intercom_cameras(
            place_id, access_controls, hidden_entrance_ids
        )

        # 2. Place-cameras (личные подписочные камеры).
        # Идут ВТОРЫМИ чтобы dedupe_by_id отдал приоритет intercom > place > public.
        # Каждый источник — под своим фронтом: отказ одного не должен уносить
        # камеры остальных. Домофонные уже собраны выше и от этого запроса не
        # зависят.
        place_cameras = await self._run_place_step(
            "Камеры места",
            place_id,
            _operator_list(self._api.query_cameras(place_id)),
            [],
        )
        _append_camera_entries(cameras, place_id, place_cameras, source="place")

        # 3. Public cameras (общедомовые + городские, API не разделяет).
        # Видимость берётся из /settings/screens — user в приложении сам решает
        # какие camera ему интересны, какие скрыть.
        public_cameras = await self._run_place_step(
            "Общедомовые камеры",
            place_id,
            _operator_list(self._api.query_public_cameras(place_id)),
            [],
        )
        _append_camera_entries(
            cameras,
            place_id,
            public_cameras,
            source="public",
            hidden_ids=hidden_cam_ids,
        )

        return cameras

    @staticmethod
    def _extract_hidden_ids(screens: Any, screen_type: str) -> tuple[set[str], bool]:
        """Из ответа `/settings/screens` достать id-шки скрытых entities и признак валидности снимка.

        Возвращает `(hidden_ids, usable)`. Если ответ `{}` — пустой set и `usable=True`
        (пользователь ничего не скрывал). Берём то, что разобралось, а любой дрейф
        формы (включая корень не-dict, `screens: null`, раздел без `type`, `hidden` не
        список или элемент без корректного `id`) отмечаем на `debug` и помечаем
        `usable=False`, чтобы `_sync_visibility` не стирал пользовательские override.
        Неизвестные `type` разделов (непустые строки) игнорируются без потери валидности.

        Неитерируемое вместо списка `screens` бросает `TypeError` — и это намеренно:
        такой ответ садится на фронт «Настройки экранов» под его `try`.
        """
        result: set[str] = set()
        drift: set[str] = set()
        raw_screens, empty_snapshot = _extract_screens_list(screens, drift)
        if empty_snapshot:
            return result, True

        for screen in raw_screens:
            _collect_screen_hidden_items(screen, screen_type, drift, result)
        if drift:
            # Молчать нельзя: иначе дрейф схемы оператора неотличим от
            # «пользователь ничего не прятал», а последствие видимое —
            # скрытые сущности вернутся в панель. Что не так и в каком
            # разделе, без тела: в теле идентификаторы и раскладка видимости.
            LOGGER.debug(
                "Настройки видимости (%s): непонятная форма (%s) — учли, что смогли",
                screen_type,
                ", ".join(sorted(drift)),
            )
        return result, not drift

    def _collect_locks_for_place(
        self,
        place_id: str,
        access_controls: list[dict[str, Any]],
        hidden_entrance_ids: set[str],
    ) -> list[dict[str, Any]]:
        """Locks одного place (один per entrance, либо per AC если без entrances).

        Args:
            place_id: ID места.
            access_controls: pre-fetched (общий результат с
                _collect_cameras_for_place; раньше каждый делал свой запрос —
                A-61).
            hidden_entrance_ids: pre-extracted из `/settings/screens`
                ACCESS_CONTROLS раздел.

        `name` — entrance.name (для UI entity, чтобы различать "Подъезд 1" /
        "Калитка 2"). `ac_name` — имя access_control (физического домофона),
        используется как `device_info.name` — общее для всех entrances + camera
        этого домофона. `hidden` — из ACCESS_CONTROLS.hidden в `/settings/screens`
        (user в приложении скрыл entrance) → entity скрывается через `hidden_by`.
        """
        locks: list[dict[str, Any]] = []
        for ac in access_controls:
            ac_name = ac.get("name")
            entrances = ac.get("entrances") or []
            if entrances:
                for entrance in entrances:
                    eid = entrance.get("id")
                    locks.append({
                        "place_id": place_id,
                        "access_control_id": ac.get("id"),
                        "entrance_id": eid,
                        "name": entrance.get("name"),
                        "ac_name": ac_name,
                        "openable": entrance.get("allowOpen"),
                        "hidden": str(eid) in hidden_entrance_ids,
                    })
            else:
                locks.append({
                    "place_id": place_id,
                    "access_control_id": ac.get("id"),
                    "entrance_id": None,
                    "name": ac_name,
                    "ac_name": ac_name,
                    "openable": ac.get("allowOpen"),
                    "hidden": False,
                })
        return locks

    # ------------------------------------------------------------------ #
    # Lifecycle                                                          #
    # ------------------------------------------------------------------ #

    def async_unsubscribe(self) -> None:
        """Отписаться от dispatcher listener. Вызывается из async_unload_entry."""
        self._unsub_notifications()

    # ------------------------------------------------------------------ #
    # On-demand actions (не кэшируются в self.data)                      #
    # ------------------------------------------------------------------ #

    async def get_camera_stream(self, camera_id: str) -> str | None:
        """Fetch a single-use camera stream URL. On-demand action."""
        LOGGER.debug("Fetching camera %s stream URL", camera_id)
        return await self._api.query_camera_stream(camera_id)

    async def get_camera_snapshot(
        self,
        camera_id: str,
        width: int | None,
        height: int | None,
    ) -> bytes:
        """Fetch camera snapshot bytes. On-demand action."""
        w, h = snapshot_dimensions(width, height)
        LOGGER.debug("Fetching camera %s snapshot %sx%s", camera_id, w, h)
        return await self._api.query_camera_snapshot(camera_id, w, h)

    async def open_lock(
        self,
        place_id: str,
        access_control_id: str,
        entrance_id: str | None,
    ) -> None:
        """Send open lock command. On-demand action."""
        LOGGER.info(
            "Opening lock place_id=%s ac=%s entrance=%s",
            place_id, access_control_id, entrance_id,
        )
        await self._api.open_lock(place_id, access_control_id, entrance_id)


def _collect_intercom_cameras(
    place_id: str,
    access_controls: list[dict[str, Any]],
    hidden_entrance_ids: set[str],
) -> list[dict[str, Any]]:
    """Build intercom camera entries grouped by entrance (or AC without entrances)."""
    cameras: list[dict[str, Any]] = []
    for ac in access_controls:
        ac_id = ac.get("id")
        entrances = ac.get("entrances") or []
        if entrances:
            # Каждая entrance со своим externalCameraId → отдельная intercom-камера.
            for entrance in entrances:
                eid = entrance.get("externalCameraId")
                if not eid:
                    continue
                entrance_id = entrance.get("id")
                cameras.append({
                    "id": eid,
                    "name": entrance.get("name"),
                    "place_id": place_id,
                    "access_control_id": ac_id,
                    "entrance_id": entrance_id,
                    "source": "intercom",
                    "hidden": str(entrance_id) in hidden_entrance_ids,
                })
        elif cid := ac.get("externalCameraId"):
            # AC без entrances — сам по себе door. Используем ac.externalCameraId.
            cameras.append({
                "id": cid,
                "name": ac.get("name"),
                "place_id": place_id,
                "access_control_id": ac_id,
                "entrance_id": None,
                "source": "intercom",
                "hidden": False,  # AC без entrance не отображается в screens
            })
    return cameras


def _append_camera_entries(
    cameras: list[dict[str, Any]],
    place_id: str,
    raw_cameras: object,
    *,
    source: str,
    hidden_ids: set[str] | None = None,
) -> None:
    """Normalize place or public camera records and skip malformed rows."""
    for cam in _dict_rows(raw_cameras):
        cid = cam.get("externalCameraId") or cam.get("id")
        cameras.append({
            "id": cid,
            "name": _row_name(cam),
            "place_id": place_id,
            "source": source,
            "hidden": bool(hidden_ids is not None and str(cid) in hidden_ids),
        })


async def _operator_list(coro: Awaitable[object]) -> list[Any]:
    """Await an operator list answer; anything but a list fails the step.

    `api.py` отдаёт поле `data` ответа как есть, и оператор может прислать
    `{"data": null}` или объект. Разобранный как пустой, такой ответ убирал
    камеры и замки адреса, а шаг считался успешным — без строки в журнале.
    `TypeError` сажает его на фронт вида данных: одна жалоба на пропажу и
    одна строка о возвращении (правило Silver `log-when-unavailable`).
    Законный пустой список — успех.
    """
    rows = await coro
    if not isinstance(rows, list):
        raise TypeError(f"operator list answer is {type(rows).__name__}")
    return rows


def _dict_rows(raw: object) -> list[dict[str, Any]]:
    """Return the object rows of an operator list; anything else counts as empty.

    Оператор может прислать `null` среди строк, а вложенный список вроде
    `entrances` — не списком. Обходить такое значение без проверки нельзя:
    исключение на одной строке уносит под фронтом сборки все камеры и замки
    адреса, хотя остальные строки исправны. Отбрасывание строк — не отказ
    шага; не-список вместо всего ответа отсекает `_operator_list`.
    """
    if not isinstance(raw, list):
        return []
    return [row for row in raw if isinstance(row, dict)]


def _access_control_rows(raw: object) -> list[dict[str, Any]]:
    """Normalize access controls once for both camera and lock collectors.

    После нормализации `entrances` каждого домофона — список объектов.
    Домофон, у которого подъезды пришли, но ни один не разобрался,
    пропускается целиком: без этого он выглядел бы дверью без подъездов и
    дал бы камеру и замок уровня домофона, которых у адреса нет.
    """
    access_controls: list[dict[str, Any]] = []
    for ac in _dict_rows(raw):
        raw_entrances = ac.get("entrances")
        entrances = _dict_rows(raw_entrances)
        if raw_entrances and not entrances:
            continue
        access_controls.append({
            **ac,
            "name": _row_name(ac),
            "entrances": [
                {**entrance, "name": _row_name(entrance)} for entrance in entrances
            ],
        })
    return access_controls


def _row_name(row: Mapping[str, Any]) -> str | None:
    """Return the display name of an operator row as text, or `None`.

    Имя становится именем устройства, а ядро собирает из него `entity_id`
    склейкой строк: число или объект вместо строки роняет `TypeError` на
    добавлении каждой сущности устройства (на всех линиях HA с 2026.8),
    хотя само устройство создаётся. Число — законное имя вроде номера
    подъезда, объект — нет: без имени сработает запасная подпись.
    """
    name = row.get("name")
    if isinstance(name, str):
        return name
    if isinstance(name, int | float) and not isinstance(name, bool):
        return str(name)
    return None


def _extract_screens_list(screens: Any, drift: set[str]) -> tuple[list[Any], bool]:
    """Extract raw `/settings/screens` sections or report top-level schema drift."""
    if not isinstance(screens, dict):
        drift.add(f"корень {type(screens).__name__}")
        return [], False
    if not screens:
        return [], True
    if "screens" not in screens:
        drift.add("нет ключа screens")
        return [], False
    raw_screens = screens["screens"]
    if not isinstance(raw_screens, list):
        if not isinstance(raw_screens, (dict, str)) and raw_screens is not None:
            # Неитерируемый `screens` (например, int 5) пробрасывается в
            # TypeError на фронт «Настройки экранов».
            iter(raw_screens)
        drift.add("поле screens не список")
        return [], False
    return raw_screens, False


def _extract_screen_item_id(item: Any, drift: set[str]) -> str | None:
    """Validate and stringify one hidden-item ID from a `/settings/screens` entry."""
    if not isinstance(item, dict):
        drift.add("скрытый элемент не словарь")
        return None
    iid = item.get("id")
    if iid is None:
        # `id` — обязательный ключ каждого элемента. Его пропажа
        # это переименование поля, самый вероятный дрейф, и
        # последствие у него то же: скрытое вернётся в панель.
        drift.add("элемент без id")
        return None
    if isinstance(iid, bool) or not isinstance(iid, (int, str)) or iid == "":
        drift.add("элемент с некорректным id")
        return None
    return str(iid)


def _collect_screen_hidden_items(
    screen: Any,
    screen_type: str,
    drift: set[str],
    result: set[str],
) -> None:
    """Validate one section record and collect hidden item IDs for `screen_type`."""
    if not isinstance(screen, dict):
        drift.add("запись раздела не словарь")
        return
    stype = screen.get("type")
    if not isinstance(stype, str) or not stype:
        drift.add("раздел без type")
        return
    if stype != screen_type:
        return
    if "hidden" in screen and not isinstance(screen["hidden"], list):
        drift.add("hidden не список")
        return
    for item in screen.get("hidden") or []:
        if (item_id := _extract_screen_item_id(item, drift)) is not None:
            result.add(item_id)
