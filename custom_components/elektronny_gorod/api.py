"""The Elektronny Gorod API."""

from __future__ import annotations

import json
import uuid
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, NoReturn
from urllib.parse import quote, urlencode

from aiohttp import ClientError, ClientResponse, ClientResponseError

from homeassistant.core import HomeAssistant

from ._logging import redact_path
from .const import LOGGER
from .http import error_status, HTTP, is_service_pipe_block, ServicePipeBlockError
from .user_agent import UserAgent

# Эндпоинты привязки push-токена (зеркало приложения, см. FINDINGS §FCM).
_DEVICE_INSTALLATIONS = (
    "/api/mh-customer-device/mobile/public/v1/customers/device-installations"
)
_SUBSCRIBER_NOTIFICATIONS = "/rest/v1/subscriberNotifications"
_SUBSCRIBER_PLACES = "/rest/v3/subscriber-places"


@dataclass(frozen=True, slots=True)
class HistoryEvent:
    """Sanitized event DTO used by the durable-history pipeline."""

    id: str
    place_id: str
    event_type: str
    timestamp: int
    source_type: str
    source_id: str


@dataclass(frozen=True, slots=True)
class HistoryPage:
    """One backend history page without localized message/PII fields."""

    events: tuple[HistoryEvent, ...]
    number: int
    last: bool


@dataclass(frozen=True, slots=True)
class CameraHistoryEvent:
    """Sanitized forpost camera event bound to the requested camera ID."""

    id: str
    camera_id: str
    backend_camera_id: str
    timestamp: int
    duration: int
    event_subject_id: int
    available: bool
    goto_enabled: bool


def _is_safe_error_code(code: str | None) -> bool:
    """True если код состоит только из цифр/букв/дефиса/точки (ASCII).

    Код приходит из backend-ответа и попадает в message исключения
    (chain/log surface) — всё прочее подменяется на "unknown".
    """
    return bool(code) and all(
        char.isascii() and (char.isalnum() or char in "-.") for char in code
    )


class ForpostDownloadError(Exception):
    """Forpost event-download failure with a parsed backend error code."""

    def __init__(self, error_code: str | None) -> None:
        safe_code = error_code if _is_safe_error_code(error_code) else None
        super().__init__(f"forpost_download_failed_{safe_code or 'unknown'}")
        self.error_code = error_code


def _login_segment(login: str) -> str:
    """Логин как один сегмент пути: `/`, `?` и `#` экранируются.

    Retrofit приложения кодирует параметр пути так же. Без этого логин с
    такими символами менял путь, а `redact_path` маскирует только первый
    сегмент — остаток попадал в журнал.
    """
    return quote(login, safe="")


def _is_contract(contract: object) -> bool:
    """Договор ответа `auth/v2/login`, который приложение принимает.

    `ContractAddressRawJsonAdapter` (static 9.12.0) требует только
    `operatorId` (число) и `address` (строка); `accountId`, `profileId`,
    `subscriberId` и `placeId` допускают null. Без обязательного поля
    приложение весь ответ считает неизвестной ошибкой — так и здесь.
    """
    return (
        isinstance(contract, dict)
        and isinstance(contract.get("operatorId"), int)
        and not isinstance(contract.get("operatorId"), bool)
        and isinstance(contract.get("address"), str)
    )


def _contract_shape(contract: object) -> str:
    """Форма одного договора без значений: оператор, ключи, null, `profileId`.

    `operatorId` — номер оператора (1 — Новотелеком, 2–74 — филиалы Дом.ру),
    не PII. У `profileId` — только тип и длина. Номера счёта, абонента,
    места и адрес не выводятся.
    """
    if not isinstance(contract, dict):
        return f"[{type(contract).__name__}]"
    operator_id = contract.get("operatorId")
    op = operator_id if isinstance(operator_id, int) else type(operator_id).__name__
    profile_id = contract.get("profileId")
    if profile_id is None:
        profile = "null"
    elif isinstance(profile_id, str):
        profile = f"str({len(profile_id)})"
    else:
        profile = type(profile_id).__name__
    keys = ",".join(sorted(str(key) for key in contract))
    nulls = ",".join(sorted(str(key) for key, value in contract.items() if value is None))
    return f"[op={op} keys={keys} nulls={nulls or '-'} profileId={profile}]"


def _log_contracts_shape(contracts: object) -> None:
    """Одна строка о форме списка договоров — видна без debug.

    По ней разбираются отказы входа у абонентов других операторов (#116),
    не раскрывая ни номеров, ни адресов. Уровень — как у `_log_refusal`.
    """
    items = contracts if isinstance(contracts, list) else [contracts]
    LOGGER.warning(
        "Login contracts n=%d: %s",
        len(items),
        " ".join(_contract_shape(contract) for contract in items),
    )


def _as_text(value: object) -> str | None:
    """Номер строкой, как в теле приложения; отсутствующий остаётся `None`."""
    return None if value is None else str(value)


def _app_body(*fields: tuple[str, object]) -> str:
    """Тело запроса входа как у приложения: поля его модели по порядку.

    Приложение сериализует модель Moshi, а он поля со значением null не
    пишет (static «Мой Дом» и «Умный Дом.ру» 9.12.0: `ContractAddressRaw`,
    `LoginPhoneRaw`). Так и здесь: `None` в тело не попадает, в том числе
    `profileId`, которого во всех HAR входа нет (`null`).
    """
    return json.dumps({name: value for name, value in fields if value is not None})


def _device_id(installation_id: str) -> str:
    """Стабильный 16-hex deviceId, производный от installationId (UA.uuid)."""
    return uuid.uuid5(uuid.NAMESPACE_DNS, f"eg-fcm-{installation_id}").hex[:16]


def _require_client_response(response: Any) -> ClientResponse:
    """Validate that `HTTP` returned a real aiohttp `ClientResponse`."""
    if not isinstance(response, ClientResponse):
        raise TypeError(f"Unexpected response type: {type(response)!r}")
    return response


# Отказ оператора на шагах входа разбирается так же, как в приложении 9.12.0
# (static: обработчики ответа `confirmation`, `password` и запроса SMS; таблица
# в docs/architecture/api-reference.md, «Ошибки подтверждения кода»). Общие
# для всех шагов статусы — здесь, а то, что у шагов различается (400, 406,
# `errorCode`), каждый метод передаёт сам.
_PLANNED_WORK_STATUSES = range(502, 505)
_COMMON_REFUSALS: dict[int, str] = {
    401: "unauthorized",
    403: "operator_refused",
    409: "contract_problem",
    429: "limit_exceeded",
}
# Причину этих отказов знает только оператор, поэтому приложение показывает
# его текст. Без текста форма говорит общую фразу своего ключа.
_OPERATOR_TEXT_KEYS = frozenset({"operator_refused", "contract_problem"})
_OPERATOR_TEXT_LIMIT = 200
_ERROR_CODE_LOG_LIMIT = 32


class OperatorMessageError(ValueError):
    """Отказ, который объясняет текст оператора (`errorMessage`).

    Как и прочие отказы входа, это `ValueError` с ключом формы: config flow
    показывает текст через `description_placeholders`.
    """

    def __init__(self, message: str) -> None:
        super().__init__("operator_message")
        self.message = message


@dataclass(frozen=True, slots=True)
class _Refusal:
    """Разобранный отказ: тело `{errorCode, errorTitle?, errorMessage?}`."""

    status: int
    error_code: str
    message: str | None


def _operator_text(raw: object) -> str | None:
    """Текст оператора для формы: одна строка, без управляющих символов."""
    if not isinstance(raw, str):
        return None
    printable = "".join(ch if ch.isprintable() else " " for ch in raw)
    return " ".join(printable.split())[:_OPERATOR_TEXT_LIMIT] or None


async def _read_refusal(err: BaseException, status: int) -> _Refusal:
    """Прочитать тело отказа. Не JSON — `errorCode` "unknown", как в приложении."""
    response = err.args[0] if err.args else None
    body: object = None
    if isinstance(response, ClientResponse):
        try:
            body = await response.json(content_type=None)
        except Exception:  # noqa: BLE001 - тело ошибки необязательно
            body = None
        finally:
            response.release()
    if not isinstance(body, dict):
        return _Refusal(status, "unknown", None)
    code = body.get("errorCode")
    return _Refusal(
        status,
        str(code) if code is not None else "unknown",
        _operator_text(body.get("errorMessage")),
    )


def _refusal_key(
    refusal: _Refusal,
    statuses: Mapping[int, str],
    error_codes: Mapping[str, str],
) -> str:
    """Ключ формы в порядке проверок приложения: работы, `errorCode`, статус."""
    if refusal.status in _PLANNED_WORK_STATUSES:
        return "planned_work"
    if refusal.error_code in error_codes:
        return error_codes[refusal.error_code]
    return statuses.get(refusal.status) or _COMMON_REFUSALS.get(
        refusal.status, "unknown_status"
    )


def _log_refusal(step: str, path: str, status: int | None, error_code: str) -> None:
    """Одна строка в журнал без debug: по ней видно, что ответил оператор.

    Без тела, токенов, кода и номера: путь маскируется, `errorCode` проходит
    ту же проверку символов, что и в сообщениях исключений.
    """
    safe_code = error_code if _is_safe_error_code(error_code) else "unknown"
    LOGGER.warning(
        "Login step %s refused by operator: %s [%s] errorCode=%s",
        step,
        redact_path(path),
        status,
        safe_code[:_ERROR_CODE_LOG_LIMIT],
    )


async def _raise_auth_error(
    err: Exception,
    *,
    step: str,
    path: str,
    statuses: Mapping[int, str] | None = None,
    error_codes: Mapping[str, str] | None = None,
    preserve_value_error: bool = False,
) -> NoReturn:
    """Превратить сбой шага входа в ключ ошибки формы и записать его в журнал."""
    if preserve_value_error and isinstance(err, ValueError):
        raise err
    status = error_status(err)
    if is_service_pipe_block(err):
        _log_refusal(step, path, status, "servicepipe")
        raise ValueError("waf_blocked") from err
    if status is None:
        # Ответа нет: таймаут или сеть. `ClientResponseError` — это ответ,
        # который не удалось разобрать, а не сетевой сбой.
        if isinstance(err, (TimeoutError, OSError, ClientError)) and not isinstance(
            err, ClientResponseError
        ):
            LOGGER.warning(
                "Login step %s failed: %s (%s)",
                step,
                redact_path(path),
                type(err).__name__,
            )
            raise ValueError("cannot_connect") from err
        raise ValueError("unknown_status") from err
    refusal = await _read_refusal(err, status)
    _log_refusal(step, path, status, refusal.error_code)
    key = _refusal_key(refusal, statuses or {}, error_codes or {})
    if key in _OPERATOR_TEXT_KEYS and refusal.message:
        raise OperatorMessageError(refusal.message) from err
    raise ValueError(key) from err


async def _parse_forpost_error_code(err: ClientError) -> str | None:
    """Extract a backend `errorCode`/`ErrorCode` string from an error response."""
    if not (err.args and isinstance(err.args[0], ClientResponse)):
        return None
    try:
        error_body = await err.args[0].json()
    except Exception:  # noqa: BLE001 - non-JSON bodies degrade
        return None
    if not isinstance(error_body, dict):
        return None
    # Две runtime-формы: camelCase errorCode ("11005", retention) и
    # PascalCase int ErrorCode (102, файл готовится к загрузке).
    raw_code = error_body.get("errorCode")
    if raw_code is None:
        raw_code = error_body.get("ErrorCode")
    if raw_code is not None and str(raw_code):
        return str(raw_code)
    return None


class ElektronnyGorodAPI:
    """Elektronny Gorod HTTP API wrapper."""

    def __init__(
        self,
        hass: HomeAssistant,
        user_agent: UserAgent,
        access_token: str | None = None,
        refresh_token: str | None = None,
        operator: str | None = None,
    ) -> None:
        self.http: HTTP = HTTP(
            hass,
            user_agent,
            access_token,
            refresh_token,
            operator,
        )
        self._phone: str | None = None

    def _ensure_phone(self) -> str:
        """Return phone if it is known, otherwise raise a setup error."""
        if not self._phone:
            raise ValueError("missing_phone")
        return self._phone

    async def query_contracts(self, phone: str) -> dict[str, Any]:
        """Query the list of contracts for the given phone number."""
        self._phone = phone
        api_url = f"/auth/v2/login/{_login_segment(phone)}"

        try:
            response = _require_client_response(await self.http.get(api_url))

            if response.status == 300:
                contracts = await response.json()
                _log_contracts_shape(contracts)
                if not isinstance(contracts, list) or not all(
                    _is_contract(contract) for contract in contracts
                ):
                    raise ValueError("unknown_status")
                return {"password": False, "contracts": contracts}

            # Один договор: приложение 9.12.0 (static, разбор ответа
            # `auth/v2/login`) берёт из тела один `ContractAddressRaw` и сразу
            # запрашивает SMS по нему, без экрана выбора. Как редирект 307 не
            # следуется ни там, ни здесь: OkHttp и aiohttp идут по 307 только
            # при заголовке `Location`, а без него отдают ответ как есть.
            if response.status == 307:
                contract = await response.json()
                _log_contracts_shape([contract])
                if not _is_contract(contract):
                    raise ValueError("unknown_status")
                return {"password": False, "contracts": [contract], "single": True}

            if response.status == 200:
                return {"password": True, "contracts": []}

            if response.status == 204:
                raise ValueError("unregistered")

            raise ValueError("unknown_status")

        except Exception as e:
            await _raise_auth_error(
                e,
                step="login",
                path=api_url,
                statuses={400: "invalid_login"},
                preserve_value_error=True,
            )

    async def verify_password(self, timestamp: str, hash1: str, hash2: str) -> dict[str, Any]:
        """Authenticate using password."""
        phone = self._ensure_phone()
        api_url = f"/auth/v2/auth/{_login_segment(phone)}/password"

        payload = {
            "login": phone,
            "timestamp": timestamp,
            "hash1": hash1,
            "hash2": hash2,
        }

        try:
            response = _require_client_response(
                await self.http.post(api_url, json.dumps(payload))
            )
            return await response.json()

        except Exception as e:
            # 400 у приложения — «ошибка входа», 406 — «неверно введено»: для
            # шага пароля оба значат, что пароль не подошёл.
            await _raise_auth_error(
                e,
                step="password",
                path=api_url,
                statuses={400: "invalid_password", 406: "invalid_password"},
            )

    async def request_sms_code(self, contract: dict[str, Any]) -> None:
        """Request SMS code for the selected contract."""
        phone = self._ensure_phone()
        api_url = f"/auth/v2/confirmation/{_login_segment(phone)}"

        # Модель приложения `ContractAddressRaw` (static 9.12.0) в её порядке.
        payload = _app_body(
            ("operatorId", contract.get("operatorId")),
            ("accountId", contract.get("accountId")),
            ("address", contract.get("address")),
            ("profileId", contract.get("profileId")),
            ("subscriberId", _as_text(contract.get("subscriberId"))),
            ("placeId", contract.get("placeId")),
        )

        try:
            response = _require_client_response(
                await self.http.post(api_url, payload)
            )
        except Exception as e:
            await _raise_auth_error(e, step="sms_request", path=api_url)

        # A-55: тело ответа не нужно, но без освобождения соединение общей
        # сессии HA остаётся занятым до сборки мусора. `release()`, а не
        # чтение тела: SMS уже отправлена, и сбой чтения не должен
        # превращаться для пользователя в ошибку запроса кода.
        response.release()

    async def verify_sms_code(self, contract: dict[str, Any], code: str) -> dict[str, Any]:
        """Verify the SMS code."""
        phone = self._ensure_phone()
        api_url = f"/auth/v3/auth/{_login_segment(phone)}/confirmation"

        # Модель приложения `LoginPhoneRaw` (static 9.12.0) в её порядке.
        payload = _app_body(
            ("operatorId", contract.get("operatorId")),
            ("login", phone),
            ("accountId", contract.get("accountId")),
            ("profileId", contract.get("profileId")),
            ("confirm1", code),
            ("confirm2", code),
            ("subscriberId", _as_text(contract.get("subscriberId"))),
        )

        try:
            response = _require_client_response(
                await self.http.post(api_url, payload)
            )
            return await response.json()

        except Exception as e:
            # HAR 2026-12-01: неверный код — 406 с `errorCode` "3001"; приложение
            # узнаёт его по статусу, а `errorCode` "3002" проверяет до статуса.
            await _raise_auth_error(
                e,
                step="sms_confirm",
                path=api_url,
                statuses={400: "invalid_login", 406: "invalid_code"},
                error_codes={"3002": "invalid_code"},
            )

    async def query_login_subscriber(self) -> dict[str, Any]:
        """Абонент токена из `subscriber-places` без фильтра.

        Приложение профиль после входа не запрашивает: оно вызывает
        `subscriber-places`, где у места есть `subscriber{id, name,
        accountId}` (HAR 2026-07-15); тот же запрос делает координатор.
        Токен выдаётся на одного абонента: SMS-подтверждение несёт
        `subscriberId` выбранного договора (static 9.12.0, `LoginPhoneRaw`),
        вход паролем — по одному договору. Ответ без фильтра в HAR — всегда
        места одного абонента (25 ответов из 25); несколько абонентов
        приходят только на `?placeId=` — участники одного места. Поэтому
        больше одного абонента здесь — дрейф формы ответа, а не сценарий:
        одна строка в журнал и безопасный отказ.
        """
        try:
            places = await self.query_places()
        except Exception as e:
            await _raise_auth_error(e, step="subscriber", path=_SUBSCRIBER_PLACES)

        subscribers: dict[str, dict[str, Any]] = {}
        for place in places if isinstance(places, list) else []:
            subscriber = place.get("subscriber") if isinstance(place, dict) else None
            if isinstance(subscriber, dict):
                subscribers.setdefault(str(subscriber.get("id")), subscriber)
        if not subscribers:
            raise ValueError("no_contracts")
        if len(subscribers) > 1:
            LOGGER.warning(
                "Login step subscriber: %s returned %d subscribers, expected one",
                _SUBSCRIBER_PLACES,
                len(subscribers),
            )
            raise ValueError("unknown_account")
        return next(iter(subscribers.values()))

    async def query_balance(self, place_id: str) -> dict[str, Any]:
        """Query the balance/finance info for a place."""
        api_url = f"/api/mh-payment/mobile/v1/finance?placeId={place_id}"

        response = _require_client_response(await self.http.get(api_url))

        finance = await response.json()
        return finance.get("data") if finance else {}

    async def query_places(self, place_id: str = "") -> list[dict[str, Any]]:
        """Query the list of places for the subscriber."""
        suffix = f"?placeId={place_id}" if place_id else ""
        api_url = f"{_SUBSCRIBER_PLACES}{suffix}"

        response = _require_client_response(await self.http.get(api_url))

        places = await response.json()
        data = places.get("data") if places else []
        return data

    async def query_events(
        self,
        place_ids: list[int],
        *,
        page: int = 0,
    ) -> HistoryPage:
        """Query one page of sanitized durable events for the given places."""
        api_url = f"/rest/v1/events/search?page={page}&sort=occurredAt%2CDESC"
        response = _require_client_response(
            await self.http.post(
                api_url,
                json.dumps({"placeIds": place_ids}),
            )
        )

        payload = await response.json()
        events = tuple(
            HistoryEvent(
                id=str(item["id"]),
                place_id=str(item["placeId"]),
                event_type=str(item["eventTypeName"]),
                timestamp=int(item["timestamp"]),
                source_type=str((item.get("source") or {})["type"]),
                source_id=str((item.get("source") or {})["id"]),
            )
            for item in (payload or {}).get("content") or []
        )
        return HistoryPage(
            events=events,
            number=int((payload or {}).get("number") or 0),
            last=bool((payload or {}).get("last")),
        )

    async def query_camera_events(
        self,
        camera_id: str,
        *,
        lower_date: str,
        upper_date: str,
    ) -> tuple[CameraHistoryEvent, ...]:
        """Query sanitized forpost events for one camera and time window."""
        query = urlencode(
            {
                "UpperDate": upper_date,
                "LowerDate": lower_date,
                "Count": 100,
                "orderByTime": "DESC",
            }
        )
        response = _require_client_response(
            await self.http.get(
                f"/rest/v2/forpost/cameras/{camera_id}/events?{query}"
            )
        )

        payload = await response.json()
        return tuple(
            CameraHistoryEvent(
                id=str(item["ID"]),
                camera_id=str(camera_id),
                backend_camera_id=str(item.get("CameraID") or ""),
                timestamp=int(item["Time"]),
                duration=int(item.get("Duration") or 0),
                event_subject_id=int(item.get("EventSubjectID") or 0),
                available=bool(item.get("isAvailable")),
                goto_enabled=int(item.get("IsGotoEnabled") or 0) == 1,
            )
            for item in (payload or {}).get("data") or []
        )

    async def query_event_download(self, event_id: str) -> str:
        """Query the signed mp4 download URL for one forpost event."""
        api_url = f"/rest/v1/forpost/events/{event_id}/downloads?container=mp4"
        try:
            response = _require_client_response(await self.http.get(api_url))
        except ClientError as ex:
            if is_service_pipe_block(ex):
                raise
            # Typed ForpostDownloadError — только для распознанного бизнес-кода
            # из JSON-тела. Транспортные сбои (timeout, 5xx-HTML) — это
            # транзиентные ошибки: пробрасываем исходный ClientError, чтобы
            # media source честно показал "temporarily unavailable".
            if (code := await _parse_forpost_error_code(ex)) is not None:
                raise ForpostDownloadError(code) from ex
            raise
        payload = await response.json()
        url = payload.get("data") if isinstance(payload, dict) else None
        if not isinstance(url, str) or not url:
            raise ForpostDownloadError(None)
        return url

    async def query_access_controls(self, place_id: str) -> list[dict[str, Any]]:
        """Query the list of access controls for a place."""
        api_url = f"/rest/v1/places/{place_id}/accesscontrols"

        response = _require_client_response(await self.http.get(api_url))

        access_controls = await response.json()
        data = access_controls.get("data") if access_controls else []
        return data

    async def query_old_cameras(self) -> list[dict[str, Any]]:
        """Query the list of cameras for the current access token."""
        api_url = "/rest/v1/forpost/cameras"

        try:
            response = _require_client_response(await self.http.get(api_url))

            cameras = await response.json()
            data = cameras.get("data") if cameras else []
            return data
        except ServicePipeBlockError:
            raise
        except Exception:
            return []

    async def query_cameras(self, place_id: str) -> list[dict[str, Any]]:
        """Query the list of cameras for the current access token."""
        # Отказ наружу, а не пустой список: пустота от оператора и его
        # молчание — разные вещи, и различить их может только вызывающий.
        # Проглоченный здесь отказ доходил до координатора как «камер нет»,
        # тот считал это успехом, и камеры исчезали из интерфейса без единой
        # строки в журнале.
        api_url = f"/rest/v1/places/{place_id}/cameras"

        response = _require_client_response(await self.http.get(api_url))

        cameras = await response.json()
        data = cameras.get("data") if cameras else []
        return data

    async def query_public_cameras(self, place_id: str) -> list[dict[str, Any]]:
        """Query the list of public cameras for a place."""
        # Отказ наружу, а не пустой список: пустота от оператора и его
        # молчание — разные вещи, и различить их может только вызывающий.
        # Проглоченный здесь отказ доходил до координатора как «камер нет»,
        # тот считал это успехом, и камеры исчезали из интерфейса без единой
        # строки в журнале.
        api_url = f"/rest/v2/places/{place_id}/public/cameras"

        response = _require_client_response(await self.http.get(api_url))

        cameras = await response.json()
        data = cameras.get("data") if cameras else []
        return data

    async def query_sections(self, place_id: str) -> Any:
        """Query the screen sections of a place (neighbor entrance cameras, #117).

        Ответ отдаётся целиком, с конвертом `{"sections": [...]}`: конверт
        снимает координатор, записав ответ для диагностики.
        """
        # Отказ наружу, как у остальных списков места: секция соседей кормит
        # камеры, и проглоченный здесь отказ координатор считал бы успехом —
        # камеры соседей исчезали бы без строки в журнале.
        api_url = f"/rest/v1/places/{place_id}/screen-sections"

        response = _require_client_response(await self.http.get(api_url))
        return await response.json()

    async def query_screens_settings(self, place_id: str) -> Any:
        """Пользовательские настройки видимости из приложения оператора.

        Оператор присылает:
            {"screens": [
                {"type": "ACCESS_CONTROLS",
                 "entities": [{"id", "type", "order"}, ...],  # видимые
                 "hidden":   [...]},                          # скрытые юзером
                {"type": "PUBLIC_CAMERAS",
                 "entities": [...],
                 "hidden":   [...]},
            ]}

        `hidden` — НЕ категория («городские» или «лифт»), а user preference
        (юзер нажал «скрыть» в приложении). Интеграция уважает это: entity
        для hidden скрывается через `hidden_by=INTEGRATION` в реестре
        (`_sync_visibility`); скрытие, выставленное человеком вручную, не
        трогаем — снимаем только своё.

        Если ответ `{}` — пользователь ничего не настраивал, всё видимо.

        Возврат намеренно `Any`: это разобранный JSON от оператора, форму его
        мы не проверяем и обещать в аннотации не должны — разбор на стороне
        вызывающего сам решает, что делать с неожиданной формой.
        """
        # Отказ наружу, а не пустой результат: пустота от оператора и его
        # молчание — разные вещи, и различить их может только вызывающий,
        # который один и умеет сказать о пропаже один раз.
        api_url = (
            f"/api/mh-customer/mobile/v1/customers/places/{place_id}/settings/screens"
        )
        response = _require_client_response(await self.http.get(api_url))
        data = await response.json()
        return data

    async def query_dnd_settings(self, place_id: str) -> list[dict[str, Any]]:
        """Get Do Not Disturb settings for a place.

        Response shape (см. api-reference §settings/do_not_disturb):
            {"do_not_disturb": [
                {"type": "DO_NOT_DISTURB_ROOT",       "name": ..., "status": bool, "hint": ..., "editable": bool},
                {"type": "INTERCOM_CALLS",            "name": ..., "status": bool, ...},
                {"type": "MANAGEMENT_COMPANY_CALLS",  "name": ..., "status": bool, ...}
            ]}

        Returns plain list (внутренности `do_not_disturb`). Отказ оператора
        пробрасывается: пустой список означает пустой список.
        """
        # Отказ наружу, а не пустой результат: пустота от оператора и его
        # молчание — разные вещи, и различить их может только вызывающий,
        # который один и умеет сказать о пропаже один раз.
        api_url = (
            f"/api/mh-customer/mobile/v1/customers/places/{place_id}/settings/do_not_disturb"
        )
        response = _require_client_response(await self.http.get(api_url))
        data = await response.json()
        return (data or {}).get("do_not_disturb") or []

    async def post_dnd_settings(
        self,
        place_id: str,
        items: list[dict[str, Any]],
    ) -> bool:
        """Update Do Not Disturb settings for a place.

        Body — массив объектов того же shape что GET-response (без обёртки
        `{do_not_disturb: ...}`), с обновлёнными `status`. Response: пустое
        тело (200).

        Returns True если backend принял (HTTP 2xx), False иначе.
        """
        api_url = (
            f"/api/mh-customer/mobile/v1/customers/places/{place_id}/settings/do_not_disturb"
        )
        try:
            response = await self.http.post(api_url, json.dumps(items))
            return isinstance(response, ClientResponse) and response.ok
        except Exception:
            return False

    async def create_home_invite(self, place_id: str) -> dict[str, Any]:
        """Создать приглашение в дом (`guests/link`) — члена семьи или гостя.

        Тело пустое — приложение шлёт этот POST без тела, всё определяет
        query. `app` — код бренда приложения, которым представляется запись
        (`brand.py`): приложение берёт его из своей сборки, а не из договора.

        Возвращает `data` ответа как есть. Отказ транспорта пробрасывается
        (`ClientError`); проверку «200, но ссылки нет» делает вызывающий —
        здесь нет языка, чтобы отличить отказ от пустоты.

        🔴 Возвращённое — действующее приглашение в дом: принявший станет
        абонентом адреса у оператора, и принять его может любой, кто увидел
        ссылку. Не логировать, не сохранять, не класть в состояние
        сущностей: отдать вызывающему и забыть.
        """
        query = urlencode({"placeId": place_id, "app": self.http.user_agent.app.app_id})
        api_url = f"/api/mh-auth/mobile/v1/guests/link?{query}"

        response = _require_client_response(await self.http.post(api_url, None))

        payload = await response.json()
        # Ответ-массив или скаляр на 200 иначе дал бы `AttributeError` —
        # то есть «неизвестную ошибку» вместо внятного отказа. Тот же приём
        # уже стоит на разборе ссылки записи выше.
        data = payload.get("data") if isinstance(payload, dict) else None
        return data if isinstance(data, dict) else {}

    async def query_temp_access_controls(
        self, place_id: str
    ) -> list[dict[str, Any]]:
        """Объекты адреса, которым можно выдать временный доступ (A-118).

        static-only (ADR-0006): контракт из APK «Мой Дом», чтение
        подтверждено живой пробой — поля `{id, name, roleName, externalId}`.
        Эндпоинт отдаёт голый JSON-массив, без обёртки `data`.
        """
        api_url = (
            "/api/mh-temp-pass/mobile/v1/rest/v1/temp-passes"
            f"/access-controls?placeId={place_id}"
        )
        data = await self._temp_pass_list(api_url)
        return [item for item in data if isinstance(item, dict)]

    async def query_temp_access_ttls(self, place_id: str) -> list[int]:
        """Допустимые сроки жизни ссылки в секундах (A-118).

        Значения задаёт сервер (не константы клиента). Живой пробой
        подтверждено `[3600, 14400, 43200, 86400]` — 1/4/12/24 ч.
        """
        api_url = (
            "/api/mh-temp-pass/mobile/v1/rest/v1/temp-passes"
            f"/time-to-life?placeId={place_id}"
        )
        data = await self._temp_pass_list(api_url)
        return [int(x) for x in data if isinstance(x, (int, float)) and not isinstance(x, bool)]

    async def query_temp_passes(self, place_id: str) -> list[dict[str, Any]]:
        """Выданные пропуски адреса (A-118).

        🔴 Элемент несёт `sharedLinkMessage` — действующую ссылку. Вызывающий
        обязан не класть её в состояние/логи; наружу отдаётся только состав
        без ссылки.
        """
        api_url = (
            "/api/mh-temp-pass/mobile/v1/rest/v1/temp-passes"
            f"?placeId={place_id}"
        )
        data = await self._temp_pass_list(api_url)
        return [item for item in data if isinstance(item, dict)]

    async def create_temp_pass(
        self, place_id: str, ttl: int, access_control_ids: list[int]
    ) -> dict[str, Any]:
        """Создать ссылку временного доступа к выбранным объектам (A-118).

        static-only (ADR-0006): форма запроса из APK «Мой Дом»; `POST`
        вживую не подтверждён — услуга `TEMP_PASS` подключается оператором
        на адрес, без неё сервер отвечает 404 (отказ разбирает вызывающий).

        🔴 Возвращённое несёт `sharedLinkMessage` — действующую ссылку:
        войти по ней может любой, кто её увидел. Не логировать, не
        сохранять — отдать вызывающему и забыть.
        """
        body = {
            "placeId": int(place_id),
            "ttl": ttl,
            "accessControlIds": access_control_ids,
        }
        api_url = "/api/mh-temp-pass/mobile/v1/rest/v1/temp-passes"
        response = _require_client_response(
            await self.http.post(api_url, json.dumps(body))
        )

        payload = await response.json()
        data = payload.get("data") if isinstance(payload, dict) and "data" in payload else payload
        return data if isinstance(data, dict) else {}

    async def delete_temp_pass(self, place_id: str, pass_id: int) -> None:
        """Отозвать выданную ссылку (A-118).

        DELETE с телом — мирроринг приложения. Маршрут подтверждён живой
        пробой. Отзыв вызывающий подтверждает повторным чтением списка, а
        не кодом ответа.
        """
        api_url = f"/api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/{pass_id}"
        await self.http.delete(api_url, json.dumps({"placeId": int(place_id)}))

    async def _temp_pass_list(self, api_url: str) -> list[Any]:
        """GET эндпоинта `mh-temp-pass`, возвращающего массив.

        Эндпоинты отдают голый JSON-массив; на всякий случай принимается и
        обёртка `{"data": [...]}`. Не-массив (отказ-объект, скаляр) даёт
        пустой список — разбор отказа по коду статуса делает транспорт.
        """
        response = _require_client_response(await self.http.get(api_url))
        payload = await response.json()
        if isinstance(payload, dict):
            payload = payload.get("data")
        return payload if isinstance(payload, list) else []

    async def query_camera_stream(self, camera_id: str) -> str | None:
        """Query the stream URL for the given camera."""
        api_url = (
            f"/rest/v1/forpost/cameras/{camera_id}/video"
            "?LightStream=0&Format=H264"
        )

        try:
            response = _require_client_response(await self.http.get(api_url))

            camera_stream = await response.json()
            return camera_stream["data"]["URL"] if camera_stream else None

        except Exception:
            return None

    async def query_camera_archive_stream(
        self, camera_id: str, start_ts: int, tz_offset: int
    ) -> str | None:
        """Поток архива камеры с момента `start_ts` (A-124).

        Зеркало приложения (HAR 9.11.0, 2026-10-26): событие из списка, в том
        числе идущее, играется потоком архива с начала события; параметры — в
        том же порядке. `tz_offset` — смещение часового пояса в секундах.

        Ответ — подписанная ссылка на HTTPS-поток FLV: ни её, ни тело ответа
        не логируем. Отказ оператора (в том числе HTTP 500 / `11005` — вне
        срока хранения) и бизнес-ошибка при HTTP 200 (`Error`/`ErrorCode`)
        дают `None`: вызывающий откатывается на эфир, а не падает.
        """
        api_url = (
            f"/rest/v1/forpost/cameras/{camera_id}/video"
            f"?TS={int(start_ts)}&TZ={int(tz_offset)}"
            "&LightStream=0&Format=H264&Speed=-1.0"
        )
        try:
            response = await self.http.get(api_url)
            if not isinstance(response, ClientResponse):
                return None
            payload = await response.json()
        except (ClientError, TimeoutError, ValueError):
            # Транспорт уже записал метод, путь и статус на debug; тело ответа
            # (в нём может быть ссылка) сюда не попадает.
            return None
        data = payload.get("data") if isinstance(payload, dict) else None
        if not isinstance(data, dict):
            return None
        if data.get("Error") or data.get("ErrorCode") is not None:
            return None
        url = data.get("URL")
        return url if isinstance(url, str) and url else None

    async def query_camera_snapshot(
        self,
        camera_id: str,
        width: int | None,
        height: int | None,
    ) -> bytes:
        """Query the camera snapshot bytes for the given camera."""
        api_url = f"/rest/v1/forpost/cameras/{camera_id}/snapshots?width={width}&height={height}"

        result = await self.http.get(api_url, binary=True)

        if isinstance(result, (bytes, bytearray)):
            return bytes(result)

        # Ответом бинарная ветка `http` не отдаёт никогда: она либо возвращает
        # байты, либо бросает. Поэтому «прочитать ответ» здесь было мёртвым
        # кодом — оставляем отказ на всё, что кадром не является.
        raise TypeError(f"Unexpected response type: {type(result)!r}")

    async def open_lock(self, place_id: str, access_control_id: str, entrance_id: str | None) -> None:
        """Send a request to open a lock."""
        if entrance_id is None:
            api_url = f"/rest/v1/places/{place_id}/accesscontrols/{access_control_id}/actions"
        else:
            api_url = f"/rest/v1/places/{place_id}/accesscontrols/{access_control_id}/entrances/{entrance_id}/actions"

        payload = {"name": "accessControlOpen"}
        await self.http.post(api_url, json.dumps(payload))

    async def mint_sip_device(
        self, place_id: str, access_control_id: str
    ) -> dict[str, Any]:
        """Mint SIP-устройство (login/password/realm) для приёма вызова домофона.

        Зеркало приложения (call-answer-model.md §4): POST sipdevices с
        `installationId` аккаунта (UA.uuid — та же identity, что у FCM-привязки)
        → `{login, password, realm}`. Креды — секреты (no-secret-logs): caller
        не логирует их; redaction покрыта SENSITIVE_KEYS. На не-2xx http.post
        бросает ClientError — caller (call_controller) решает деградацию.
        """
        api_url = (
            f"/rest/v1/places/{place_id}/accesscontrols/{access_control_id}/sipdevices"
        )
        body = json.dumps({"installationId": self.http.user_agent.uuid})
        response = _require_client_response(await self.http.post(api_url, body))
        payload = await response.json()
        # `or {}` (не `if payload`): защищает и от `{"data": null}` — иначе
        # None просочится в SipManager и упадёт TypeError на creds["realm"].
        return (payload.get("data") if payload else {}) or {}

    def _push_body(
        self,
        fcm_token: str | None = None,
        *,
        include_device_type: bool = True,
    ) -> dict[str, Any]:
        """Тело device-регистрации — зеркало приложения (FINDINGS §FCM).

        С `fcm_token` (POST register) включает `pushToken`; без него
        (DELETE unregister) — то же тело без `pushToken`. HAR 9.9.0:
        `deviceType` есть у subscriberNotifications, но отсутствует у public
        device-installations.
        """
        ua = self.http.user_agent
        body: dict[str, Any] = {
            "appVersionCode": int(ua.app_version["code"]),
            "installationId": ua.uuid,
            # Бренд приложения (`brand.py`): 2 — «Мой Дом», 4 — «Умный Дом.ру».
            "appId": ua.app.app_id,
            "appVersion": ua.app_version["name"],
            "platform": "google",
            "isDevelop": False,
            "deviceManufacturer": ua.phone_manufacturer,
            "deviceModelName": ua.phone_model,
            "osVersion": ua.android_ver,
            "deviceId": _device_id(ua.uuid),
        }
        if include_device_type:
            body["deviceType"] = "MOBILE_APPLICATION"
        if fcm_token is not None:
            body["pushToken"] = fcm_token
        return body

    async def register_push_device(self, fcm_token: str) -> bool:
        """Привязать FCM push-токен у оператора.

        Шлёт тело-зеркало на device-installations + subscriberNotifications.
        `http.post` бросает на не-2xx, поэтому успех = оба без исключения.
        Возвращает True/False. `pushToken` в логи не пишется (http.py логирует
        только размер тела, см. no-secret-logs).
        """
        try:
            device_body = json.dumps(
                self._push_body(fcm_token, include_device_type=False)
            )
            subscriber_body = json.dumps(self._push_body(fcm_token))
            await self.http.post(_DEVICE_INSTALLATIONS, device_body)
            await self.http.post(_SUBSCRIBER_NOTIFICATIONS, subscriber_body)
            return True
        except Exception:
            return False

    async def unregister_push_device(self) -> bool:
        """Отписать устройство от push (DELETE subscriberNotifications).

        Тело — зеркало приложения: то же device-тело, что у POST, но без
        `pushToken` (наблюдалось в HAR: приложение шлёт DELETE с телом).
        """
        try:
            await self.http.delete(_SUBSCRIBER_NOTIFICATIONS, json.dumps(self._push_body()))
            return True
        except Exception:
            return False
