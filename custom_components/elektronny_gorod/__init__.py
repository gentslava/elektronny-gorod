"""The Elektronny Gorod integration."""

from __future__ import annotations
from collections.abc import Awaitable
import json
from typing import Any, Final, TypeVar, cast

import probatio as vol
from aiohttp import ClientError

from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.helpers import (
    config_validation as cv,
    device_registry as dr,
    entity_registry as er,
)
from homeassistant.helpers.device_registry import DeviceEntry
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType
from homeassistant.const import ATTR_DEVICE_ID, Platform
from homeassistant.exceptions import (
    ConfigEntryError,
    HomeAssistantError,
    ServiceValidationError,
)
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse

from .api import ElektronnyGorodAPI
from .http import error_status
from .clip_proxy import async_release_clip_cache
from .const import (
    DOMAIN,
    LOGGER,
    CONF_ACCESS_TOKEN,
    CONF_OPERATOR_ID,
    HOME_INVITE_APP_BY_OPERATOR,
    CONF_REFRESH_TOKEN,
    CONF_USER_AGENT,
    CONF_USE_GO2RTC,
    CONF_GO2RTC_BASE_URL,
    CONF_GO2RTC_RTSP_HOST,
    DEFAULT_GO2RTC_BASE_URL,
    DEFAULT_GO2RTC_RTSP_HOST,
    STREAM_MANAGER_DATA,
    SIGNAL_DOOR_OPENED,
    SIGNAL_DOORBELL,
    SIP_DATA as _SIP_DATA,
)
from .coordinator import (
    ElektronnyGorodConfigEntry,
    ElektronnyGorodUpdateCoordinator,
    operator_credentials,
)
from .entity_migration import async_migrate_entity_unique_ids, lock_unique_id
from .fcm import (
    DoorbellFcmListener,
    async_create_fcm_repair_issue,
    async_delete_fcm_repair_issue,
)
from .go2rtc import (
    Go2RtcClient,
    go2rtc_auth_headers,
    read_go2rtc_call_settings,
    read_go2rtc_entry_settings,
)
from .device import async_register_place_devices, device_place_id
from .downlink_ws import async_register_downlink_ws_command
from .history import HistoryManager
from .history_ws import async_register_history_ws_command
from .sip.call_controller import DoorbellCallController, Go2RtcConfig
from .stream_manager import CameraStreamManager
from .test_call_ws import async_register_test_call_ws_commands
from .uplink_ws import async_register_uplink_card, async_register_uplink_ws_command
from .user_agent import UserAgent

_T = TypeVar("_T")

# Per-entry FCM ownership is private to this lifecycle module.
_FCM_DATA: Final = f"{DOMAIN}_fcm_listeners"

# Реестр SIP-контроллеров per-entry (`SIP_DATA` из const.py) — отдельный top-level
# key: координатор с тех пор переехал в `entry.runtime_data`, а под этим ключом
# остаются только вспомогательные реестры.
SERVICE_ANSWER = "answer"
SERVICE_CREATE_HOME_INVITE = "create_home_invite"
SERVICE_CREATE_TEMPORARY_ACCESS = "create_temporary_access"
SERVICE_HANGUP = "hangup"
SERVICE_LIST_TEMPORARY_ACCESS = "list_temporary_access"
SERVICE_REVOKE_TEMPORARY_ACCESS = "revoke_temporary_access"

ATTR_CALL_ID = "call_id"
ATTR_TTL = "ttl"
ATTR_ACCESS_CONTROL_IDS = "access_control_ids"
ATTR_PASS_ID = "pass_id"

# `ALLOW_EXTRA`: до схемы сервисы принимали любые поля, и вызовы из
# автоматизаций с лишними полями не должны начать отвергаться.
_CALL_ACTION_SCHEMA = vol.Schema(
    {vol.Optional(ATTR_CALL_ID): cv.string}, extra=vol.ALLOW_EXTRA
)

PLATFORMS: list[Platform] = [
    Platform.BINARY_SENSOR,
    Platform.CAMERA,
    Platform.EVENT,
    Platform.LOCK,
    Platform.SENSOR,
    Platform.SWITCH,
]


async def _async_stop_fcm_listener(
    listener: DoorbellFcmListener,
    context: str,
) -> bool:
    """Stop an FCM listener without leaking dependency exception strings."""
    try:
        return bool(await listener.async_stop())
    except Exception as err:  # noqa: BLE001
        LOGGER.warning("FCM: %s (%s)", context, type(err).__name__)
        return False


async def _async_register_fcm_listener(
    hass: HomeAssistant,
    entry: ConfigEntry,
    listener: DoorbellFcmListener,
) -> bool:
    """Claim per-entry FCM ownership without replacing a surviving receiver."""
    registry = hass.data.setdefault(_FCM_DATA, {})
    previous = registry.get(entry.entry_id)
    if previous is not None and previous is not listener:
        if not await _async_stop_fcm_listener(previous, "прежний listener не завершён"):
            async_create_fcm_repair_issue(hass, entry)
            return False
        if registry.get(entry.entry_id) is previous:
            registry.pop(entry.entry_id)

    registry[entry.entry_id] = listener

    async def stop_and_release() -> None:
        if await listener.async_stop() and registry.get(entry.entry_id) is listener:
            registry.pop(entry.entry_id)

    entry.async_on_unload(stop_and_release)
    return True


# Интеграция настраивается только через UI. Без этой схемы блок
# `elektronny_gorod:` в `configuration.yaml` молча игнорировался бы: теперь
# HA скажет человеку, что YAML тут не читается.
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Зарегистрировать действия интеграции один раз, до загрузки записей.

    Правило Bronze `action-setup`: действие должно существовать даже когда
    запись не загружена — иначе автоматизация, ссылающаяся на него, падает
    при проверке с «сервис не найден», и человек не понимает, что дело в
    недоступной интеграции, а не в его сценарии. Проверка живого вызова
    живёт в самом хендлере и отвечает понятной ошибкой.
    """
    _async_register_services(hass)
    return True


async def async_setup_entry(
    hass: HomeAssistant, entry: ElektronnyGorodConfigEntry
) -> None:
    """Set up Elektronny Gorod from a config entry."""
    coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator

    stream_manager: CameraStreamManager | None = None
    go2rtc_cfg = read_go2rtc_entry_settings(entry)
    if go2rtc_cfg.use_go2rtc and go2rtc_cfg.base_url and go2rtc_cfg.rtsp_host:
        client = Go2RtcClient(
            base_url=go2rtc_cfg.base_url,
            rtsp_host=go2rtc_cfg.rtsp_host,
            session=async_get_clientsession(hass),
            username=go2rtc_cfg.username,
            password=go2rtc_cfg.password,
        )
        stream_manager = CameraStreamManager(
            hass=hass,
            entry=entry,
            coordinator=coordinator,
            client=client,
        )
        hass.data.setdefault(STREAM_MANAGER_DATA, {})[
            entry.entry_id
        ] = stream_manager
        entry.async_on_unload(stream_manager.async_stop)

    # Slice 3c (A-12): legacy unique_id содержали динамический `name`.
    # Мигрируем ДО forward_entry_setups, чтобы entity повторно регистрировались
    # с новыми UID без появления дублей.
    await async_migrate_entity_unique_ids(hass, entry, coordinator.data or {})

    # HA-core гарантированно вызовет эти cleanup-функции на unload entry,
    # независимо от успешности platform unload. См. audit A-16.
    entry.async_on_unload(coordinator.async_unsubscribe)
    entry.async_on_unload(entry.add_update_listener(async_update_options))

    # Адреса регистрируются до платформ: сущности ссылаются на них через
    # `via_device_id`, которому нужен готовый device_id.
    async_register_place_devices(hass, entry, coordinator.data)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    # Durable REST history is intentionally separate from the five-minute main
    # coordinator. Event entities are already attached before the first silent
    # baseline/poll, and the config-entry lifecycle owns both task and timer.
    history_manager = HistoryManager(hass, entry.entry_id, coordinator)
    entry.async_on_unload(history_manager.async_stop)
    entry.async_create_background_task(
        hass,
        history_manager.async_start(),
        name=f"{DOMAIN}_history_manager",
    )

    # Build the optional realtime listener now so SIP can read its token later,
    # but do not claim/start FCM until all fallible setup awaits have completed.
    fcm_listener = DoorbellFcmListener(hass, entry, coordinator.api)

    # Two-way audio: контроллер приёма вызова (REGISTER-on-ring). Трекает
    # активный FCM-вызов (SIGNAL_DOORBELL) и драйвит SipManager по сервису
    # `answer`/`hangup`. FCM-токен берёт у listener (push-params REGISTER).
    sip_controller = DoorbellCallController(
        hass,
        coordinator.api,
        # `fcm_token` присваивается только внутри `_async_connect`, а тот
        # достижим лишь после успешной регистрации ниже — до неё токен и так
        # `None`, отдельный флаг ничего не добавлял.
        lambda: fcm_listener.fcm_token,
        go2rtc=_build_go2rtc_config(entry),
        camera_resolver=lambda ac: _resolve_call_camera_id(coordinator, ac),
    )
    entry.async_on_unload(
        async_dispatcher_connect(hass, SIGNAL_DOORBELL, sip_controller.handle_signal)
    )
    entry.async_on_unload(
        async_dispatcher_connect(
            hass, SIGNAL_DOOR_OPENED, sip_controller.handle_door_opened
        )
    )
    hass.data.setdefault(_SIP_DATA, {})[entry.entry_id] = sip_controller
    async_register_history_ws_command(hass)
    # Phase C (ADR-0013): WS-команда uplink-микрофона (браузер → HA-WS → SIP)
    # + раздача Lovelace-карты микрофона статикой.
    async_register_uplink_ws_command(hass)
    # ADR-0018: голос гостя карточке по HA-WS, независимо от видеоплеера.
    async_register_downlink_ws_command(hass)
    # Учебный вызов: пять admin-only команд гостя.
    async_register_test_call_ws_commands(hass)
    await async_register_uplink_card(hass)

    # One-time migration: legacy state (disabled_by на entities/devices от
    # старых версий integration) → None. Применяется один раз per entry.
    migration_changed = _migrate_legacy_disabled_state(hass, entry)

    # Visibility sync: hidden в /settings/screens → entity.hidden_by=INTEGRATION.
    # `hidden_by` (НЕ disabled_by) — state machine продолжает работать
    # (automations доступны), entity не показывается в default UI views.
    # Пользователь может easily Show через Settings → Entities → filter Hidden.
    # Sync не требует reload — registry update подхватывается HA core напрямую.
    _sync_visibility(hass, entry, coordinator.data or {})

    if stream_manager is not None:
        # Reconcile с go2rtc не нужен для готовности entry: камеры получают
        # источник через stream_source, а публикация догоняет фоном. Ожидание
        # здесь удлиняло setup ровно на время похода к go2rtc.
        entry.async_create_background_task(
            hass,
            stream_manager.async_start(),
            name=f"{DOMAIN}_stream_manager_start",
        )

    # A surviving dependency client degrades only realtime FCM. Do not raise
    # ConfigEntryNotReady: HA would retry setup forever and recreate log churn.
    # Claim/start only after every fallible setup await, so a later setup unwind
    # cannot strand a newly registered dependency-owned receiver.
    if await _async_register_fcm_listener(hass, entry, fcm_listener):
        entry.async_create_background_task(
            hass, fcm_listener.async_start(), name=f"{DOMAIN}_fcm_listener"
        )

    # Reload только если migration реально сбросила disabled_by markers — entity
    # требуют re-init платформ для применения. Sync visibility update в registry
    # — это live operation, не нужен reload (см. A-64).
    if migration_changed:
        hass.async_create_task(
            hass.config_entries.async_reload(entry.entry_id),
            name=f"{DOMAIN}_migration_reload",
        )


def _build_go2rtc_config(entry: ConfigEntry) -> Go2RtcConfig | None:
    """go2rtc-конфиг для аудио-моста (downlink) из entry. None если go2rtc выключен."""
    cfg = read_go2rtc_call_settings(entry)
    if not cfg.use_go2rtc or not cfg.base_url:
        return None
    return Go2RtcConfig(
        base_url=cfg.base_url,
        headers=go2rtc_auth_headers(cfg.username, cfg.password),
        rtsp_host=cfg.rtsp_host or DEFAULT_GO2RTC_RTSP_HOST,
    )


def _resolve_call_camera_id(coordinator: Any, access_control_id: str) -> str | None:
    """access_control_id → camera_id домофона (intercom-камера) из coordinator.data.

    Для видео-источника стрима вызова (B): берём go2rtc-стрим `eg_<camera_id>` той же
    точки доступа. Первая intercom-камера с совпавшим access_control_id."""
    ac = str(access_control_id or "")
    for cam in (getattr(coordinator, "data", None) or {}).get("cameras", []):
        if str(cam.get("access_control_id") or "") == ac and cam.get("source") == "intercom":
            return str(cam.get("id") or "") or None
    return None


def _loaded_controllers(hass: HomeAssistant) -> list[DoorbellCallController]:
    """Контроллеры загруженных записей — либо внятный отказ.

    Действие существует всегда (правило Bronze `action-setup`), поэтому
    «интеграция не загружена» надо отличать от «сейчас никто не звонит»:
    иначе человек ищет пропущенный вызов вместо выгруженной записи.
    """
    controllers = list(hass.data.get(_SIP_DATA, {}).values())
    if not controllers:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="integration_not_loaded"
        )
    return controllers


def _call_not_current() -> ServiceValidationError:
    return ServiceValidationError(
        translation_domain=DOMAIN, translation_key="call_not_current"
    )


async def _service_answer(hass: HomeAssistant, call: ServiceCall) -> None:
    controllers = _loaded_controllers(hass)
    call_id: str | None = call.data.get(ATTR_CALL_ID)
    if call_id is not None:
        # Адресный ответ учебному вызову: чужой вызов (и даже настоящий, что
        # пришёл на его место) принять нельзя. Повторная сверка под локом —
        # в самом контроллере.
        for controller in controllers:
            if controller.call_by_id(call_id) is not None:
                await controller.async_answer(call_id=call_id)
                return
        raise _call_not_current()
    for controller in controllers:
        if controller.current_call() is not None:
            # Отказ (связь не поднялась, уже идёт разговор, гость повесил
            # трубку) контроллер поднимает сам: причину знает только он.
            await controller.async_answer()
            return
    # Окно ответа истекло, а разговор идёт: `current_call()` уже пуст, но
    # «нет вызова» отправило бы человека искать пропущенный звонок.
    if any(controller.in_conversation for controller in controllers):
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="call_already_active"
        )
    # Успешно завершиться, ничего не сделав, — значит соврать вызывающему.
    # Автоматизация не отличит ответ на звонок от промаха по времени, а
    # человек в интерфейсе не поймёт, почему кнопка молчит. Тот же случай,
    # что кнопка «Закрыть» у замка (правило Silver `action-exceptions`).
    raise ServiceValidationError(
        translation_domain=DOMAIN, translation_key="no_active_call"
    )


async def _service_hangup(hass: HomeAssistant, call: ServiceCall) -> None:
    call_id: str | None = call.data.get(ATTR_CALL_ID)
    if call_id is not None:
        # Адресный отбой: только контроллер этого вызова, к глобальной
        # семантике («снять всё») не переходим.
        for controller in _loaded_controllers(hass):
            expected = controller.call_by_id(call_id)
            if expected is None:
                continue
            if await controller.async_hangup(expected=expected):
                return
            break
        raise _call_not_current()
    # Спрашиваем контроллер, было ли что снимать, а не «идёт ли вызов»:
    # `current_call()` гаснет по истечении окна ответа, а разговор живёт
    # дальше. Отбой по этому признаку отказывался завершать живой
    # разговор с открытым микрофоном — он держался до страховки.
    torn_down = False
    for controller in _loaded_controllers(hass):
        if await controller.async_hangup():
            torn_down = True
    if not torn_down:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="no_active_call"
        )


def _place_entry(
    hass: HomeAssistant, device_id: str
) -> tuple[ElektronnyGorodConfigEntry, str]:
    """Найти загруженную запись и адрес по выбранному устройству.

    Маршрутизация структурная, а не поисковая: устройство адреса создано
    в реестре под конкретной записью, поэтому у двух аккаунтов их нельзя
    перепутать. Искать адрес перебором записей было бы можно, но тогда
    совпадение id в чужом аккаунте увело бы запрос под чужой токен.
    """
    registry = dr.async_get(hass)
    device = registry.async_get(device_id)
    place_id = device_place_id(device)
    if device is None or place_id is None:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="invite_not_a_place"
        )

    # С HA 2026.8 устройство принадлежит одной записи (`config_entry_id`);
    # `config_entries` с 2026.10 предупреждает и уйдёт в 2027.10. Исключение —
    # id устройства до этого разделения (адрес двух аккаунтов, id сохранён в
    # скрипте): реестр собирает его из частей, а `config_entry_id` у сборки —
    # только бывшая основная запись. Перебираем части, чтобы выгруженная
    # основная запись не закрыла живую вторую.
    owners = registry.async_get_devices_for_composite_device_id(device_id) or [device]
    for owner in owners:
        entry = hass.config_entries.async_get_entry(owner.config_entry_id)
        if (
            entry is not None
            and entry.domain == DOMAIN
            and entry.state is ConfigEntryState.LOADED
        ):
            return cast("ElektronnyGorodConfigEntry", entry), place_id

    # Устройство в реестре переживает выгрузку записи. Без этой ветки
    # человек получил бы «нет такого адреса» и пошёл искать адрес,
    # а не выключенную интеграцию.
    raise ServiceValidationError(
        translation_domain=DOMAIN, translation_key="integration_not_loaded"
    )


async def _require_admin(
    hass: HomeAssistant, call: ServiceCall, translation_key: str
) -> None:
    """Пропустить только администратора HA с живым контекстом вызова.

    Одной «авторизации» в HA мало: действие выдаёт доступ к дому или к
    дверям у оператора, и раздавать его автоматизации нельзя. Ядерный
    `async_register_admin_service` тут не подходит намеренно: он
    пропускает вызов без пользователя, а автоматизация стирает `user_id`
    (`automation/__init__.py`, `Context(parent_id=...)`) — и любой
    домочадец, дёрнув `automation.trigger`, чеканил бы ключ от подъезда.
    Цена решения: из автоматизации действие недоступно, из скрипта от
    администратора — работает (скрипт контекст вызывающего хранит).
    """
    user = (
        await hass.auth.async_get_user(call.context.user_id)
        if call.context.user_id
        else None
    )
    if user is None or not user.is_admin:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key=translation_key
        )


async def _require_admin_place_entry(
    hass: HomeAssistant,
    call: ServiceCall,
    admin_translation_key: str,
) -> tuple[ElektronnyGorodConfigEntry, str]:
    """Verify an admin call context and resolve the target loaded entry + place_id."""
    await _require_admin(hass, call, admin_translation_key)
    return _place_entry(hass, str(call.data[ATTR_DEVICE_ID]))


def _temp_access_error(err: Exception) -> Exception:
    """Перевести отказ `mh-temp-pass` во внятную ошибку.

    404 — услуга `TEMP_PASS` на адресе не подключена оператором (A-118):
    это не поломка, а ожидаемое состояние, пока услуги нет. Остальное —
    сетевой отказ или битое тело на 200; сырой текст наружу нельзя, он
    несёт URL с id адреса.
    """
    if error_status(err) == 404:
        return ServiceValidationError(
            translation_domain=DOMAIN, translation_key="temp_access_not_connected"
        )
    return HomeAssistantError(
        translation_domain=DOMAIN, translation_key="temp_access_request_failed"
    )


async def _run_temp_access(coro: Awaitable[_T]) -> _T:
    """Await a `mh-temp-pass` request and normalize transport/body errors."""
    try:
        return await coro
    except (ClientError, TimeoutError, ValueError) as err:
        raise _temp_access_error(err) from err


def _resolve_temp_access_ids(
    controls: list[dict[str, Any]],
    requested: Any,
) -> list[int]:
    """Validate requested access control IDs or fall back to all eligible controls."""
    available_ids = [c["id"] for c in controls if isinstance(c.get("id"), int)]
    if requested:
        ids = [int(x) for x in requested]
        if any(i not in available_ids for i in ids):
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="temp_access_bad_control",
            )
    else:
        # Без явного списка — все объекты адреса, которым доступ можно
        # выдать: самый частый сценарий «пусти гостя во все двери».
        ids = available_ids
    if not ids:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="temp_access_no_controls"
        )
    return ids


def _summarize_access_control(obj: dict[str, Any]) -> dict[str, Any]:
    """Project an access-control payload to its public service response fields."""
    return {"id": obj.get("id"), "name": obj.get("name")}


async def _service_create_home_invite(
    hass: HomeAssistant, call: ServiceCall
) -> ServiceResponse:
    """Выдать вызывающему ссылку-приглашение в дом.

    Ответ — действующее приглашение: принять его может кто угодно, кто
    увидел ссылку. Поэтому `SupportsResponse.ONLY` — оно уходит
    вызывающему и не оседает ни в сущности, ни в состоянии, ни в наших
    логах. Инвариантом это назвать нельзя: ядро пишет исходящий кадр
    целиком при `websocket_api: debug`, а `response_variable` кладёт
    ответ в трассировку скрипта. Расширяя состав ответа, помни про эти
    два стока — они вне нашего контроля (S-26). Про срок: отдельного
    поля с TTL в ответе нет, а про 30 минут говорит сам текст, который
    оператор кладёт в `message`. Что приглашённый получает после принятия и
    насколько — решает оператор, интеграция об этом не знает.

    Это приглашение **в дом**, а не временный доступ к дверям:
    принявший становится абонентом адреса у оператора
    (`PUT /rest/v1/subscriberinvites`) — член семьи или гость с правами
    пользователя. Временный доступ по ссылке к выбранным дверям —
    отдельная функция приложения и отдельный контракт (A-118), действие
    `create_temporary_access`.

    Поэтому и поле — устройство адреса (`model: Place`), родитель
    домофонов и камер: запрос несёт только `placeId`, списка объектов
    в нём нет. Выбирать адрес устройством, а не числовым id,
    приходится потому, что id адреса в интерфейсе взять негде. Поле
    одиночное, не `target`: ответ здесь один, а `target` разрешает
    несколько устройств и целую область.
    """
    entry, place_id = await _require_admin_place_entry(
        hass, call, "invite_requires_admin"
    )

    operator_id = str(entry.data.get(CONF_OPERATOR_ID) or "")
    app_id = HOME_INVITE_APP_BY_OPERATOR.get(operator_id)
    if app_id is None:
        # Код бренда для этого оператора живым запросом не подтверждён.
        # Подставить его наугад значило бы сходить к оператору от имени
        # человека с непроверенным запросом.
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="invite_operator_unsupported",
        )

    try:
        invite = await entry.runtime_data.api.create_home_invite(place_id, app_id)
    except (ClientError, TimeoutError, ValueError) as err:
        # Сетевой отказ наружу нельзя отдавать сырым: HA показал бы
        # «Unknown error», а текст aiohttp содержит URL с id адреса.
        #
        # `TimeoutError` здесь не для полноты: общий бюджет запроса
        # (`_REST_TIMEOUT.total`) aiohttp выражает именно им, а не
        # `ClientError`, — из подклассов `ClientError` растут только
        # connect- и sock-таймауты. Эту пару ловит и `lock.py`, и ровно
        # на ней уже спотыкались отпирание замка и вход.
        # `ValueError` — это битое тело на 200: и `JSONDecodeError`, и
        # `UnicodeDecodeError`, если тело не декодируется объявленной
        # кодировкой. Оба — `ValueError` и оба не `ClientError`.
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="invite_request_failed"
        ) from err

    link = invite.get("link")
    if not link:
        # 200 без ссылки — отказ, замаскированный под успех: человек
        # отправил бы гостю пустоту, а узнал бы об этом у двери.
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="invite_empty"
        )
    return {"link": link, "message": invite.get("message")}


async def _service_create_temporary_access(
    hass: HomeAssistant, call: ServiceCall
) -> ServiceResponse:
    """Выдать ссылку временного доступа к выбранным дверям (A-118).

    В отличие от приглашения в дом (`create_home_invite`, членство
    абонента), это разовый доступ к конкретным объектам со сроком:
    принявший открывает выбранные двери, пока ссылка жива. Поэтому в
    действии есть `ttl` и список объектов, а ответ — `SupportsResponse.ONLY`
    с той же гигиеной, что у приглашения: ссылка уходит вызывающему и не
    оседает в сущностях/логах (поле `sharedLinkMessage` под редакцией).

    static-only (ADR-0006): форма запроса из кода «Мой Дом»; создание
    вживую не подтверждено, пока оператор не подключит услугу на адрес —
    до этого сервер отвечает 404, и действие даёт внятный отказ
    «услуга не подключена», а не «неизвестную ошибку».
    """
    entry, place_id = await _require_admin_place_entry(
        hass, call, "temp_access_requires_admin"
    )
    api = entry.runtime_data.api
    ttl = int(call.data[ATTR_TTL])

    allowed_ttls = await _run_temp_access(api.query_temp_access_ttls(place_id))
    controls = await _run_temp_access(api.query_temp_access_controls(place_id))

    if ttl not in allowed_ttls:
        # Срок задаёт сервер (`time-to-life`), а не клиент: чужое значение
        # оператор отверг бы, а человек не понял бы, какие сроки можно.
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="temp_access_bad_ttl",
            translation_placeholders={
                "allowed": ", ".join(str(t) for t in allowed_ttls)
            },
        )

    ids = _resolve_temp_access_ids(controls, call.data.get(ATTR_ACCESS_CONTROL_IDS))
    created = await _run_temp_access(api.create_temp_pass(place_id, ttl, ids))

    message = created.get("sharedLinkMessage")
    if not message:
        # 200 без ссылки — отказ под видом успеха: человек отправил бы
        # гостю пустоту, а узнал бы об этом у двери.
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="temp_access_empty"
        )
    return {
        "message": message,
        "expires_at": created.get("expiredAt"),
        "status": created.get("status"),
    }


async def _service_list_temporary_access(
    hass: HomeAssistant, call: ServiceCall
) -> ServiceResponse:
    """Показать выданные ссылки адреса и объекты, доступные для выдачи (A-118).

    🔴 Ссылку (`sharedLinkMessage`) наружу НЕ отдаём: список нужен, чтобы
    отозвать доступ по `id`, а не чтобы переслать ссылку заново. Отдаём
    только состав: id, статус, срок и объекты. Отдельно — объекты адреса
    с их id: только отсюда человек узнаёт значения `access_control_ids`
    для выдачи. Admin-only — список раскрывает, кому открыт дом.
    """
    entry, place_id = await _require_admin_place_entry(
        hass, call, "temp_access_requires_admin"
    )
    api = entry.runtime_data.api
    passes = await _run_temp_access(api.query_temp_passes(place_id))
    controls = await _run_temp_access(api.query_temp_access_controls(place_id))
    return {
        "available_access_controls": [
            _summarize_access_control(obj) for obj in controls
        ],
        "passes": [
            {
                "id": item.get("id"),
                "status": item.get("status"),
                "expires_at": item.get("expiredAt"),
                "access_controls": [
                    _summarize_access_control(obj)
                    for obj in (item.get("availableAccessControl") or [])
                    if isinstance(obj, dict)
                ],
            }
            for item in passes
        ],
    }


async def _service_revoke_temporary_access(
    hass: HomeAssistant, call: ServiceCall
) -> None:
    """Отозвать выданную ссылку по `pass_id` (A-118).

    Отзыв подтверждается повторным чтением списка, а не кодом ответа:
    один HTTP 200 не доказывает, что доступ закрыт. Если пропуск остался
    в списке — это ошибка, а не тихий успех. Admin-only.
    """
    entry, place_id = await _require_admin_place_entry(
        hass, call, "temp_access_requires_admin"
    )
    pass_id = int(call.data[ATTR_PASS_ID])
    api = entry.runtime_data.api
    issued = await _run_temp_access(api.query_temp_passes(place_id))
    if not any(item.get("id") == pass_id for item in issued):
        # Неизвестный id сервер отвергает 500 «технической ошибкой» (живая
        # проба), и человек пошёл бы проверять связь вместо своего ввода.
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="temp_access_unknown_pass"
        )
    await _run_temp_access(api.delete_temp_pass(place_id, pass_id))
    remaining = await _run_temp_access(api.query_temp_passes(place_id))
    if any(item.get("id") == pass_id for item in remaining):
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="temp_access_revoke_failed"
        )


def _async_register_services(hass: HomeAssistant) -> None:
    """Зарегистрировать действия интеграции (один раз на интеграцию).

    Сервисы без target: действуют на текущий звонящий домофон — резолвят
    контроллер с активным вызовом (`current_call`). Это mirror UX приложения
    («Ответить» на входящий), без необходимости указывать устройство.
    """
    if hass.services.has_service(DOMAIN, SERVICE_ANSWER):
        return

    async def _answer(call: ServiceCall) -> None:
        await _service_answer(hass, call)

    async def _hangup(call: ServiceCall) -> None:
        await _service_hangup(hass, call)

    async def _create_home_invite(call: ServiceCall) -> ServiceResponse:
        return await _service_create_home_invite(hass, call)

    async def _create_temporary_access(call: ServiceCall) -> ServiceResponse:
        return await _service_create_temporary_access(hass, call)

    async def _list_temporary_access(call: ServiceCall) -> ServiceResponse:
        return await _service_list_temporary_access(hass, call)

    async def _revoke_temporary_access(call: ServiceCall) -> None:
        await _service_revoke_temporary_access(hass, call)

    hass.services.async_register(
        DOMAIN, SERVICE_ANSWER, _answer, schema=_CALL_ACTION_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_HANGUP, _hangup, schema=_CALL_ACTION_SCHEMA
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_CREATE_HOME_INVITE,
        _create_home_invite,
        schema=vol.Schema({vol.Required(ATTR_DEVICE_ID): cv.string}),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_CREATE_TEMPORARY_ACCESS,
        _create_temporary_access,
        schema=vol.Schema(
            {
                vol.Required(ATTR_DEVICE_ID): cv.string,
                vol.Required(ATTR_TTL): vol.Coerce(int),
                # Форма действия шлёт `null` для пустого поля и скаляр для
                # одного объекта: ensure_list сводит оба к списку.
                vol.Optional(ATTR_ACCESS_CONTROL_IDS): vol.All(
                    cv.ensure_list, [vol.Coerce(int)]
                ),
            }
        ),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_LIST_TEMPORARY_ACCESS,
        _list_temporary_access,
        schema=vol.Schema({vol.Required(ATTR_DEVICE_ID): cv.string}),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_REVOKE_TEMPORARY_ACCESS,
        _revoke_temporary_access,
        schema=vol.Schema(
            {
                vol.Required(ATTR_DEVICE_ID): cv.string,
                vol.Required(ATTR_PASS_ID): vol.Coerce(int),
            }
        ),
    )


_MIGRATION_FLAG_KEY = "visibility_migration_v2"
_CAMERA_HISTORY_UNIQUE_ID_PREFIX = f"{DOMAIN}_event_history_camera_"


def _migrate_legacy_disabled_state(
    hass: HomeAssistant,
    entry: ConfigEntry,
) -> bool:
    """One-time cleanup legacy disabled_by markers (entity + device).

    Применяется один раз per entry, флаг в `entry.data` (НЕ options) — чтобы
    запись flag-а не триггерила `async_update_options` listener → reload cascade
    (см. A-64). Backward-compat: если flag уже в options от старой версии,
    считаем migration выполненной и переносим в data.

    Background: до перехода на hidden_by-based visibility sync интеграция
    использовала disabled_by:
    - entity.disabled_by=INTEGRATION/DEVICE (от cascade)
    - device.disabled_by=INTEGRATION (от device-level sync)
    - entity.disabled_by=USER (от bulk-disable пользователем в HA UI до bi-dir sync)

    Все эти markers надо сбросить — новая модель использует только hidden_by,
    который потом устанавливается _sync_visibility согласно current API state.

    Returns True если что-то реально изменилось в registry (caller schedule
    reload — entity нужны re-init платформ для применения disabled_by сброса).
    """
    if entry.data.get(_MIGRATION_FLAG_KEY) or entry.options.get(_MIGRATION_FLAG_KEY):
        # Backward-compat: если flag в options от прошлой версии, перенесём в data
        # без re-running миграции (registry уже cleaned).
        if entry.options.get(_MIGRATION_FLAG_KEY) and not entry.data.get(_MIGRATION_FLAG_KEY):
            new_options = {k: v for k, v in entry.options.items() if k != _MIGRATION_FLAG_KEY}
            hass.config_entries.async_update_entry(
                entry,
                data={**entry.data, _MIGRATION_FLAG_KEY: True},
                options=new_options,
            )
        return False

    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    changed = False
    reset_count = 0

    # 1. Entities: disabled_by INTEGRATION/DEVICE/USER → None.
    for entity in er.async_entries_for_config_entry(ent_reg, entry.entry_id):
        # Motion history is intentionally opt-in. Its disabled marker is not
        # legacy visibility state and must survive this one-time migration.
        if entity.unique_id.startswith(_CAMERA_HISTORY_UNIQUE_ID_PREFIX):
            continue
        if entity.disabled_by in (
            er.RegistryEntryDisabler.INTEGRATION,
            er.RegistryEntryDisabler.DEVICE,
            er.RegistryEntryDisabler.USER,
        ):
            ent_reg.async_update_entity(entity.entity_id, disabled_by=None)
            reset_count += 1
            changed = True

    # 2. Devices: disabled_by INTEGRATION/USER → None (CONFIG_ENTRY HA сам).
    for device in dr.async_entries_for_config_entry(dev_reg, entry.entry_id):
        if device.disabled_by in (
            dr.DeviceEntryDisabler.INTEGRATION,
            dr.DeviceEntryDisabler.USER,
        ):
            dev_reg.async_update_device(device.id, disabled_by=None)
            reset_count += 1
            changed = True

    hass.config_entries.async_update_entry(
        entry,
        data={**entry.data, _MIGRATION_FLAG_KEY: True},
    )

    if reset_count:
        LOGGER.info(
            "One-time visibility migration: reset %d disabled_by markers "
            "(entity + device). Sync будет использовать hidden_by вместо disabled_by.",
            reset_count,
        )

    return changed


def _collect_visibility_targets(
    data: dict[str, Any],
) -> tuple[set[str], dict[str, str], set[str]]:
    """Extract hidden entity unique_ids, uid->place mapping, and failed screens places."""
    hidden_uids: set[str] = set()
    uid_to_place: dict[str, str] = {}
    failed_places: set[str] = {
        str(place_id) for place_id in (data.get("screens_failed_places") or [])
    }

    for cam in data.get("cameras") or []:
        cid = cam.get("id")
        if not cid:
            continue
        uid = f"{DOMAIN}_camera_{cid}"
        if cam.get("place_id") is not None:
            uid_to_place[uid] = str(cam["place_id"])
        if cam.get("hidden"):
            hidden_uids.add(uid)

    for lk in data.get("locks") or []:
        uid = lock_unique_id(
            lk.get("place_id"),
            lk.get("access_control_id"),
            lk.get("entrance_id"),
        )
        if lk.get("place_id") is not None:
            uid_to_place[uid] = str(lk["place_id"])
        if lk.get("hidden"):
            hidden_uids.add(uid)

    return hidden_uids, uid_to_place, failed_places


def _next_visibility_opts(
    entity: er.RegistryEntry,
    api_hidden: bool,
) -> tuple[dict[str, Any], dict[str, Any], bool]:
    """Compute updated override-tracking options without writing registry entries."""
    opts = dict(entity.options.get(DOMAIN) or {})
    we_set_integration = bool(opts.get("we_set_integration"))
    user_shown = bool(opts.get("user_shown"))
    new_opts = dict(opts)

    # Detect user-shown override: мы ранее set INTEGRATION, но registry уже None.
    # Юзер кликнул «Показывать на панели» — сохраняем флаг.
    if we_set_integration and entity.hidden_by is None and not user_shown:
        new_opts["user_shown"] = True
        user_shown = True
        LOGGER.info(
            "User override saved: %s (unique_id=%s) — пользователь включил "
            "«Показывать на панели», не восстанавливаем INTEGRATION",
            entity.entity_id,
            entity.unique_id,
        )

    # Auto-clear user override если приложение тоже разрешило показ.
    if not api_hidden and user_shown:
        new_opts.pop("user_shown", None)
        user_shown = False

    return opts, new_opts, user_shown


def _reconcile_entity_visibility(
    ent_reg: er.EntityRegistry,
    entity: er.RegistryEntry,
    api_hidden: bool,
) -> tuple[bool, int, int]:
    """Apply visibility transition and option markers for one camera/lock entity."""
    opts, new_opts, user_shown = _next_visibility_opts(entity, api_hidden)
    current = entity.hidden_by
    uid = entity.unique_id
    registry_changed = False
    hid = 0
    shown = 0

    if api_hidden and not user_shown:
        # Должна быть скрыта по API и юзер не override.
        if current is None:
            LOGGER.debug(
                "Hiding entity %s (unique_id=%s) — hidden in user app",
                entity.entity_id,
                uid,
            )
            ent_reg.async_update_entity(
                entity.entity_id, hidden_by=er.RegistryEntryHider.INTEGRATION
            )
            hid = 1
            registry_changed = True
            new_opts["we_set_integration"] = True
        elif current == er.RegistryEntryHider.INTEGRATION:
            # Уже скрыто нами — поддерживаем флаг (важно для restart).
            new_opts["we_set_integration"] = True
    elif not api_hidden:
        if current == er.RegistryEntryHider.INTEGRATION:
            # API разрешил показ — снимаем INTEGRATION.
            LOGGER.debug(
                "Showing entity %s (unique_id=%s) — visible in user app",
                entity.entity_id,
                uid,
            )
            ent_reg.async_update_entity(entity.entity_id, hidden_by=None)
            shown = 1
            registry_changed = True
        # API visible (или сняли INTEGRATION) — наш marker неактуален.
        new_opts.pop("we_set_integration", None)

    # Persist options только если изменились (не триггерит config_entry listener).
    if new_opts != opts:
        ent_reg.async_update_entity_options(entity.entity_id, DOMAIN, new_opts)

    return registry_changed, hid, shown


def _sync_visibility(
    hass: HomeAssistant,
    entry: ConfigEntry,
    data: dict[str, Any],
) -> bool:
    """Two-way visibility sync `hidden_by` ↔ /settings/screens с user-override tracking.

    Базовая логика:
    - hidden в API + hidden_by=None + НЕТ user override → set INTEGRATION.
    - visible в API + hidden_by=INTEGRATION → set None.
    - hidden_by=USER → НЕ trogaem (явный user Hide через HA UI).

    User-override tracking (A-64): хранится в `entity.options[DOMAIN]`
    (entity_registry, persistent, НЕ триггерит config_entry listener):
    - `we_set_integration: True` — мы пометили эту entity hidden_by=INTEGRATION.
      Сбрасывается когда API возвращает visible.
    - `user_shown: True` — юзер включил «Показывать на панели» (мы видим
      `we_set_integration=True` но `hidden_by=None`). С этого момента не
      восстанавливаем INTEGRATION даже если API hidden. Сбрасывается когда
      приложение тоже разрешит показ.

    Когда вызывается: только в `async_setup_entry` (cold start, reload,
    reauth, любой options change). НЕ на каждом coordinator-tick — это
    осознанно, чтобы избежать постоянного registry write activity. Изменения
    `/settings/screens` в приложении подхватятся при следующем reload entry
    или рестарте HA.

    Почему `hidden_by`, а не `disabled_by`:
    - disabled_by INTEGRATION блокирует UI override («устройство деактивировано»).
    - hidden_by — entity скрыта из default UI views, state machine работает,
      юзер easily Show через toggle «Показывать на панели».

    Returns True если что-то реально изменилось в hidden_by. Caller использует
    для logging — reload НЕ требуется (registry update live).
    """
    hidden_uids, uid_to_place, failed_places = _collect_visibility_targets(data)
    ent_reg = er.async_get(hass)
    registry_changed = False
    hid = 0
    shown = 0

    for entity in er.async_entries_for_config_entry(ent_reg, entry.entry_id):
        if entity.domain not in ("camera", "lock"):
            continue

        uid = entity.unique_id
        place_id = uid_to_place.get(uid)
        if place_id in failed_places or (place_id is None and failed_places):
            # Без валидного /settings/screens по этому месту (или если место
            # не сопоставлено при сбое экрана) не трогаем hidden_by и override-маркеры (A-116).
            continue
        changed, hid_delta, shown_delta = _reconcile_entity_visibility(
            ent_reg, entity, uid in hidden_uids
        )
        registry_changed = registry_changed or changed
        hid += hid_delta
        shown += shown_delta

    if hid or shown:
        LOGGER.info(
            "Visibility sync: hidden_uids=%d, hid=%d, shown=%d (entry %s)",
            len(hidden_uids), hid, shown, entry.entry_id,
        )
    return registry_changed


async def async_migrate_entry(hass: HomeAssistant, config_entry: ConfigEntry) -> None:
    """Migrate old entry."""
    version = config_entry.version
    new_data: ConfigType = {**config_entry.data}
    options: ConfigType = {**config_entry.options}

    LOGGER.debug("Migrating from version %s", version)

    # Migration to version 2: add user_agent field
    if version == 1:
        user_agent = UserAgent()
        user_agent.operator_id = new_data[CONF_OPERATOR_ID]
        new_data[CONF_USER_AGENT] = json.dumps(user_agent.json())

        version = 2
        hass.config_entries.async_update_entry(
            config_entry, data=new_data, options=options, version=version
        )
        LOGGER.debug("Migration to version %s successful", version)

    # Migration to version 3: add go2rtc configuration
    if version == 2:
        new_data[CONF_USE_GO2RTC] = False
        new_data[CONF_GO2RTC_BASE_URL] = DEFAULT_GO2RTC_BASE_URL
        new_data[CONF_GO2RTC_RTSP_HOST] = DEFAULT_GO2RTC_RTSP_HOST

        version = 3
        hass.config_entries.async_update_entry(
            config_entry, data=new_data, options=options, version=version
        )
        LOGGER.debug("Migration to version %s successful", version)

    LOGGER.debug("Migration to config version %s successful", config_entry.version)


async def async_update_options(
    hass: HomeAssistant, entry: ElektronnyGorodConfigEntry
) -> None:
    """Применить изменение загруженной записи; перезагрузить, если иначе нельзя.

    Единственный владелец перезагрузки загруженной записи: config flow после
    повторного входа только обновляет данные (ядро жалуется на интеграцию,
    которая при слушателе перезагружает запись сама). Политику публикации
    go2rtc менеджер применяет на лету, но новые учётные данные оператора —
    только перезагрузкой: клиент координатора читает их при создании. Так же
    и координатор, остановленный отказом в токене: после входа с тем же
    токеном меняется разве что имя абонента, но опрос сам не возобновится.

    Решение о перезагрузке принимается в двух местах, и менять их нужно
    согласованно: здесь и в `ConfigFlow._async_update_and_reload`, который
    перезагружает запись сам, когда этот слушатель не сработает.

    Пока запись выгружается, слушатель ещё зарегистрирован, и ядро зовёт его
    на каждую запись в неё — например, ключи FCM, пришедшие до остановки
    клиента. Ядро не отбрасывает перезагрузку, поставленную поверх идущей, а
    выполняет её следом. Данные уже в записи: их прочтёт следующий setup, а
    после простой выгрузки перезагрузка и вовсе не нужна.
    """
    if entry.state is ConfigEntryState.UNLOAD_IN_PROGRESS:
        return
    stream_manager = hass.data.get(STREAM_MANAGER_DATA, {}).get(entry.entry_id)
    coordinator = entry.runtime_data
    if (
        stream_manager is not None
        and not coordinator.auth_failed
        and coordinator.credentials == operator_credentials(entry.data)
        and await stream_manager.async_apply_entry_options()
    ):
        return
    await hass.config_entries.async_reload(entry.entry_id)


async def async_remove_config_entry_device(
    hass: HomeAssistant,
    config_entry: ConfigEntry,
    device_entry: DeviceEntry,
) -> bool:
    """Разрешить пользователю удалить device через UI / WS-API.

    Возвращаем True безусловно — orphan devices (после переименований в
    приложении оператора или смены device-identifier между релизами)
    должны удаляться. На следующем тике coordinator пересоздаст актуальные
    devices, а удалённые останутся удалёнными.
    """
    return True


async def async_unload_entry(
    hass: HomeAssistant, entry: ElektronnyGorodConfigEntry
) -> None:
    """Unload a config entry; отказ — исключение с переведённой причиной.

    Cleanup-функции coordinator-а (dispatcher listener, options listener)
    зарегистрированы через `entry.async_on_unload` в `async_setup_entry` —
    HA-core вызовет их автоматически независимо от исхода platform unload
    (см. audit A-16).

    Неподтверждённая остановка FCM-приёмника блокирует выгрузку: второй
    приёмник наложился бы на первый. Ядро показывает причину отказа в
    карточке записи, поэтому она своя (`fcm_listener_not_stopped`), а не
    общее «не удалось выгрузить», в которое ядро превращает `False`.
    """
    # Клипы этого entry больше не нужны — не ждём истечения TTL.
    async_release_clip_cache(hass, entry.entry_id)
    # Потоки архива идущих событий этого entry (A-124) — не ждём idle HLS.
    # Импорт ленивый: `media_source` тянет camera, stream и media_player, а
    # нужен здесь только при выгрузке.
    from .media_source import async_stop_archive_streams  # noqa: PLC0415

    await async_stop_archive_streams(hass, entry.entry_id)
    fcm_listener = hass.data.get(_FCM_DATA, {}).get(entry.entry_id)
    if fcm_listener is not None and not await _async_stop_fcm_listener(
        fcm_listener, "listener не завершён при выгрузке"
    ):
        raise ConfigEntryError(
            translation_domain=DOMAIN, translation_key="fcm_listener_not_stopped"
        )

    stream_manager = hass.data.get(STREAM_MANAGER_DATA, {}).get(entry.entry_id)
    if stream_manager is not None:
        await stream_manager.async_stop()

    # Two-way audio: завершить активный разговор (BYE) и снять контроллер.
    # Сами действия НЕ снимаем: они живут в `async_setup`, который HA зовёт
    # один раз за запуск — домен остаётся в `hass.config.components`, и при
    # повторной загрузке записи регистрация не повторится. Снятие здесь
    # означало бы, что после смены опций, переавторизации или «Перезагрузить»
    # действий нет до перезапуска HA (правило Bronze `action-setup`).
    sip_controller = hass.data.get(_SIP_DATA, {}).pop(entry.entry_id, None)
    if sip_controller is not None:
        # Выгрузка — не решение пользователя: панель не трогаем, отпускаем молча.
        try:
            await sip_controller.async_hangup(end_ringing=False)
        finally:
            sip_controller.shutdown()

    await hass.config_entries.async_unload_platforms_or_raise(entry, PLATFORMS)
    hass.data.get(_FCM_DATA, {}).pop(entry.entry_id, None)
    hass.data.get(STREAM_MANAGER_DATA, {}).pop(entry.entry_id, None)


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """На удалении интеграции — отвязать FCM push-токен у оператора (best-effort).

    Вызывается HA только при удалении entry (НЕ при reload/unload), поэтому
    отвязка не происходит на каждый reload. После failed unload повторяем stop
    retained FCM owner; если dependency снова не остановилась, сохраняем owner,
    а HA уже вернёт пользователю `require_restart`.
    Для remote cleanup строим временный API из entry.data; ошибки глушим, чтобы
    cleanup не мешал удалению.
    """
    registry = hass.data.get(_FCM_DATA, {})
    listener = registry.get(entry.entry_id)
    if (
        listener is not None
        and await _async_stop_fcm_listener(
            listener, "не удалось завершить listener при удалении entry"
        )
        and registry.get(entry.entry_id) is listener
    ):
        # A failed ordinary unload makes HA report that restart is required.
        # Keep ownership on another failed stop instead of orphaning a
        # dependency receiver whose shutdown was not confirmed.
        registry.pop(entry.entry_id)

    # Уборка данных 4.x: там persistent FCM-issue создавался без
    # `config_entry_id`, и ядро, снимающее при удалении только issue своей
    # записи, такой не тронет. Он уходит сам лишь на здоровом тике приёмника
    # или при пересоздании, а запись могут удалить раньше — например, после
    # обновления в `ConfigEntryNotReady` или с отказом в токене. Вызов
    # идемпотентен: привязанный issue к этому моменту уже может быть снят.
    async_delete_fcm_repair_issue(hass, entry.entry_id)

    try:
        user_agent = UserAgent()
        user_agent.from_json(json.loads(entry.data[CONF_USER_AGENT]))
        api = ElektronnyGorodAPI(
            hass,
            user_agent,
            access_token=entry.data.get(CONF_ACCESS_TOKEN),
            refresh_token=entry.data.get(CONF_REFRESH_TOKEN),
            operator=str(entry.data.get(CONF_OPERATOR_ID)),
        )
        if not await api.unregister_push_device():
            # Единственный сигнал: сам метод отказ глотает и возвращает
            # False, а транспорт об отказах говорит только на `debug`.
            # Оставшийся у оператора токен — это push-и на устройство,
            # которое интеграцию уже удалило.
            LOGGER.warning("Оператор не принял отвязку push-токена при удалении записи")
    except Exception:  # noqa: BLE001
        LOGGER.warning("Push-токен не отвязан при удалении записи (best-effort)")
