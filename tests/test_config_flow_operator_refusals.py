"""Вход через штатный config flow с подменой HTTP на границе aiohttp (#116).

Остальные тесты config flow подменяют `ElektronnyGorodAPI` целиком и поэтому
не видят, во что превращается настоящий ответ оператора. Здесь подменена
только сессия HA: запросы проходят `api.py` и `http.py` так же, как у
пользователя, а тест видит адреса, тела запросов, ошибку в форме и журнал.

Форма ответов — HAR «Мой Дом» 2026-07-15 (`login-sms-flow`,
`login-password-flow`) и 2026-12-01 (`sms-wrong-code`); разбор ошибок —
статика приложения 9.12.0 (`docs/architecture/api-reference.md`, «Ошибки
подтверждения кода»). Номера и имена синтетические.
"""
from __future__ import annotations

import json
import logging
from collections.abc import Generator
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from aiohttp import ClientResponse, ClientResponseError

from homeassistant.config_entries import SOURCE_USER
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.elektronny_gorod.const import (
    CONF_ACCESS_TOKEN,
    CONF_ACCOUNT_ID,
    CONF_ADVANCED,
    CONF_CONTRACT,
    CONF_OPERATOR_ID,
    CONF_PASSWORD,
    CONF_PHONE,
    CONF_REFRESH_TOKEN,
    CONF_SMS,
    CONF_SUBSCRIBER_ID,
    CONF_USER_AGENT,
    DOMAIN,
)

_PHONE_DIGITS = "9990000001"
_CODE = "4321"
_CONTRACT = {
    "operatorId": 1,
    "subscriberId": 2000002,
    "accountId": "1000001",
    "placeId": 3000003,
    "address": "Test St 1",
    "profileId": None,
}
_PLACES = {
    "data": [
        {
            "id": 1,
            "place": {"id": 3000003},
            "subscriber": {
                "id": 2000002,
                "name": "Ivan",
                "accountId": "1000001",
                "nickName": None,
            },
        }
    ]
}
_TOKENS = {"operatorId": 1, "accessToken": "MHAT-test", "refreshToken": "MHAT-test"}

_LOGIN = f"/auth/v2/login/{_PHONE_DIGITS}"
_SMS_REQUEST = f"/auth/v2/confirmation/{_PHONE_DIGITS}"
_SMS_CONFIRM = f"/auth/v3/auth/{_PHONE_DIGITS}/confirmation"
_PASSWORD = f"/auth/v2/auth/{_PHONE_DIGITS}/password"
_PLACES_PATH = "/rest/v3/subscriber-places"
_PROFILE_PATH = "/rest/v1/subscribers/profiles"


# Тело, которое `json()` разобрать не может: обрыв или HTML вместо JSON.
_BROKEN_BODY = object()


def _response(method: str, url: str, status: int, payload: Any) -> MagicMock:
    response = MagicMock(spec=ClientResponse)
    response.status = status
    response.ok = 200 <= status < 400
    response.reason = "R"
    response.method = method
    response.url = url
    response.headers = {"Content-Type": "application/json"}
    if payload is _BROKEN_BODY:
        response.json = AsyncMock(side_effect=ValueError("not json"))
    else:
        response.json = AsyncMock(return_value=payload)
    return response


class _Operator:
    """Сессия-двойник: ответ по методу и пути, журнал запросов."""

    def __init__(self) -> None:
        self.routes: dict[tuple[str, str], list[Any]] = {}
        self.requests: list[tuple[str, str, Any]] = []
        self.responses: list[MagicMock] = []

    def reply(self, method: str, path: str, status: int, payload: Any = None) -> None:
        self.routes.setdefault((method, path), []).append((status, payload))

    def fail(self, method: str, path: str, error: BaseException) -> None:
        self.routes.setdefault((method, path), []).append(error)

    async def _call(self, method: str, url: str, data: Any = None, **_: Any) -> Any:
        path = url.split("myhome.proptech.ru", 1)[-1]
        self.requests.append((method, path, data))
        queue = self.routes.get((method, path))
        assert queue, f"неожиданный запрос {method} {path}"
        answer = queue.pop(0) if len(queue) > 1 else queue[0]
        if isinstance(answer, BaseException):
            raise answer
        status, payload = answer
        response = _response(method, url, status, payload)
        self.responses.append(response)
        return response

    async def get(self, url: str, **kwargs: Any) -> Any:
        return await self._call("GET", url, **kwargs)

    async def post(self, url: str, **kwargs: Any) -> Any:
        return await self._call("POST", url, **kwargs)

    def paths(self) -> list[str]:
        return [path for _method, path, _data in self.requests]

    def body(self, path: str) -> dict[str, Any]:
        return next(json.loads(data) for _m, p, data in self.requests if p == path)


@pytest.fixture
def operator() -> Generator[_Operator, None, None]:
    fake = _Operator()
    with patch(
        "custom_components.elektronny_gorod.http.async_get_clientsession",
        return_value=fake,
    ):
        yield fake


async def _submit_phone(hass: HomeAssistant, phone: str) -> dict[str, Any]:
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    return await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: phone}
    )


async def _to_sms_step(hass: HomeAssistant, operator: _Operator) -> dict[str, Any]:
    operator.reply("GET", _LOGIN, 300, [_CONTRACT])
    operator.reply("POST", _SMS_REQUEST, 200)
    result = await _submit_phone(hass, _PHONE_DIGITS)
    assert result["step_id"] == "contract"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: str(_CONTRACT["subscriberId"])}
    )
    assert result["step_id"] == "sms"
    return result


def _our_log(caplog: pytest.LogCaptureFixture) -> str:
    """Журнал только логгеров интеграции, на всех уровнях.

    `caplog.text` содержит и чужие строки — время, длительности, порты, — и
    короткий маркер вроде кода из SMS иногда совпадал с ними случайно (F-08).
    """
    return "\n".join(
        record.getMessage()
        for record in caplog.records
        if record.name.startswith("custom_components.elektronny_gorod")
    )


def _assert_refusal_logged(
    caplog: pytest.LogCaptureFixture, status: int, error_code: str
) -> None:
    """Отказ виден в журнале без debug: статус и код, но не номер и не код из SMS."""
    warnings = [
        r.getMessage() for r in caplog.records if r.levelno == logging.WARNING
    ]
    assert any(
        str(status) in line and error_code in line for line in warnings
    ), warnings
    assert _PHONE_DIGITS not in _our_log(caplog)
    assert _CODE not in _our_log(caplog)


# ─── Подтверждение кода из SMS ─────────────────────────────────────────────


async def test_wrong_sms_code_is_reported_as_wrong_code(
    hass: HomeAssistant, operator: _Operator, caplog: pytest.LogCaptureFixture
) -> None:
    """HAR 2026-12-01: неверный код — 406 и `errorCode` 3001.

    Раньше форма говорила «Некорректный формат данных», хотя приложение на
    тот же ответ пишет «Неправильный код».
    """
    result = await _to_sms_step(hass, operator)
    operator.reply(
        "POST", _SMS_CONFIRM, 406, {"errorCode": "3001", "errorMessage": None}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "sms"
    assert result["errors"] == {CONF_SMS: "invalid_code"}
    _assert_refusal_logged(caplog, 406, "3001")


async def test_error_code_3002_is_a_wrong_code_whatever_the_status(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Приложение проверяет `3002` до статуса (static 9.12.0)."""
    result = await _to_sms_step(hass, operator)
    operator.reply("POST", _SMS_CONFIRM, 400, {"errorCode": "3002"})

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["errors"] == {CONF_SMS: "invalid_code"}


@pytest.mark.parametrize(
    ("status", "payload", "expected"),
    [
        (400, {"errorCode": "1"}, "invalid_login"),
        (401, {"errorCode": "2"}, "unauthorized"),
        (403, {"errorCode": "3"}, "operator_refused"),
        (409, {"errorCode": "4"}, "contract_problem"),
        (429, {"errorCode": "5"}, "limit_exceeded"),
        (502, None, "planned_work"),
        (503, None, "planned_work"),
        (504, None, "planned_work"),
        (500, {"errorCode": "6"}, "unknown_status"),
        (418, "не JSON", "unknown_status"),
        # Плановые работы проверяются раньше `errorCode` (static `zf0`).
        (503, {"errorCode": "3002"}, "planned_work"),
    ],
)
async def test_sms_confirmation_refusal_has_its_own_reason(
    hass: HomeAssistant,
    operator: _Operator,
    caplog: pytest.LogCaptureFixture,
    status: int,
    payload: Any,
    expected: str,
) -> None:
    """Каждый класс отказа — своя причина, как в приложении."""
    result = await _to_sms_step(hass, operator)
    operator.reply("POST", _SMS_CONFIRM, status, payload)

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["errors"] == {CONF_SMS: expected}
    code = payload["errorCode"] if isinstance(payload, dict) else "unknown"
    _assert_refusal_logged(caplog, status, code)


async def test_operator_text_is_shown_when_present(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Отказ, причину которого знает только оператор, показывает его текст.

    Приложение показывает `errorMessage` для 403 и 409; без текста — общая
    фраза. Текст очищается от управляющих символов и ограничен по длине.
    """
    result = await _to_sms_step(hass, operator)
    operator.reply(
        "POST",
        _SMS_CONFIRM,
        403,
        {"errorCode": "3", "errorMessage": "  Вход\nзапрещён\x00 " + "я" * 500},
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["errors"] == {CONF_SMS: "operator_message"}
    message = result["description_placeholders"]["message"]
    assert message.startswith("Вход запрещён я")
    assert "\x00" not in message and "\n" not in message
    assert len(message) <= 200


async def test_sms_confirmation_network_failure(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Сетевой сбой — своя причина, а не «неизвестный ответ»."""
    result = await _to_sms_step(hass, operator)
    operator.fail("POST", _SMS_CONFIRM, TimeoutError())

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["errors"] == {CONF_SMS: "cannot_connect"}


async def test_unparsed_operator_answer_is_not_a_network_failure(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """`ClientResponseError` без статуса — ответ был, связь есть (F-12)."""
    result = await _to_sms_step(hass, operator)
    operator.fail(
        "POST", _SMS_CONFIRM, ClientResponseError(MagicMock(), (), message="bad")
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["errors"] == {CONF_SMS: "unknown_status"}


async def test_refusal_body_is_released_even_if_unreadable(
    hass: HomeAssistant, operator: _Operator, caplog: pytest.LogCaptureFixture
) -> None:
    """Тело отказа читается и освобождается; нечитаемое — код `unknown` (F-11)."""
    result = await _to_sms_step(hass, operator)
    operator.reply("POST", _SMS_CONFIRM, 406, _BROKEN_BODY)

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["errors"] == {CONF_SMS: "invalid_code"}
    refusal = operator.responses[-1]
    refusal.json.assert_awaited_once()
    refusal.release.assert_called_once_with()
    _assert_refusal_logged(caplog, 406, "errorCode=unknown")


async def test_unsafe_error_code_is_not_logged(
    hass: HomeAssistant, operator: _Operator, caplog: pytest.LogCaptureFixture
) -> None:
    """`errorCode` с переводом строки и номером в журнал не попадает (F-10)."""
    result = await _to_sms_step(hass, operator)
    operator.reply(
        "POST", _SMS_CONFIRM, 406, {"errorCode": f"x\n{_PHONE_DIGITS}"}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["errors"] == {CONF_SMS: "invalid_code"}
    _assert_refusal_logged(caplog, 406, "errorCode=unknown")


# ─── Запрос SMS и пароль ───────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("status", "expected"),
    [
        (429, "limit_exceeded"),
        (403, "operator_refused"),
        (409, "contract_problem"),
        (503, "planned_work"),
        (500, "unknown_status"),
    ],
)
async def test_sms_request_refusal_has_its_own_reason(
    hass: HomeAssistant,
    operator: _Operator,
    caplog: pytest.LogCaptureFixture,
    status: int,
    expected: str,
) -> None:
    operator.reply("GET", _LOGIN, 300, [_CONTRACT])
    operator.reply("POST", _SMS_REQUEST, status, {"errorCode": "77"})
    result = await _submit_phone(hass, _PHONE_DIGITS)

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: str(_CONTRACT["subscriberId"])}
    )

    assert result["step_id"] == "contract"
    assert result["errors"] == {CONF_CONTRACT: expected}
    _assert_refusal_logged(caplog, status, "77")


@pytest.mark.parametrize(
    ("status", "expected"),
    [
        (400, "invalid_password"),
        (406, "invalid_password"),
        (429, "limit_exceeded"),
        (503, "planned_work"),
    ],
)
async def test_password_refusal_has_its_own_reason(
    hass: HomeAssistant,
    operator: _Operator,
    caplog: pytest.LogCaptureFixture,
    status: int,
    expected: str,
) -> None:
    operator.reply("GET", _LOGIN, 200)
    operator.reply("POST", _PASSWORD, status, {"errorCode": "88"})
    result = await _submit_phone(hass, _PHONE_DIGITS)
    assert result["step_id"] == "password"

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "hunter2"}
    )

    assert result["errors"] == {CONF_PASSWORD: expected}
    _assert_refusal_logged(caplog, status, "88")
    assert "hunter2" not in _our_log(caplog)


# ─── Номер в любом формате ─────────────────────────────────────────────────


@pytest.mark.parametrize(
    "typed",
    [
        "+7 (999) 000-00-01",
        "+79990000001",
        "79990000001",
        "8 999 000 00 01",
        "89990000001",
        "9990000001",
        " 999-000-00-01 ",
    ],
)
async def test_phone_is_sent_as_ten_digits(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry, typed: str
) -> None:
    """Номер уходит десятью цифрами и в путь, и в тело — как у приложения.

    HAR: `/auth/v2/login/{10 цифр}`, `login` в теле подтверждения совпадает с
    путём. Приложение вырезает всё, кроме цифр, и отбрасывает ведущие 7/8.
    """
    result = await _to_sms_step_typed(hass, operator, typed)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _PLACES)

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["type"] == FlowResultType.MENU
    assert operator.paths()[:3] == [_LOGIN, _SMS_REQUEST, _SMS_CONFIRM]
    assert operator.body(_SMS_CONFIRM)["login"] == _PHONE_DIGITS


async def _to_sms_step_typed(
    hass: HomeAssistant, operator: _Operator, typed: str
) -> dict[str, Any]:
    operator.reply("GET", _LOGIN, 300, [_CONTRACT])
    operator.reply("POST", _SMS_REQUEST, 200)
    result = await _submit_phone(hass, typed)
    assert result["step_id"] == "contract", result.get("errors")
    return await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: str(_CONTRACT["subscriberId"])}
    )


# ─── Один договор: ответ 307 ───────────────────────────────────────────────
#
# Приложение 9.12.0 (static: обработчик ответа `GET auth/v2/login/{login}`)
# на 307 разбирает тело как один `ContractAddressRaw` и сразу открывает ввод
# кода по нему, без экрана выбора адреса; SMS запрашивается тем же
# `POST auth/v2/confirmation/{login}`, что и после выбора договора.


async def test_single_contract_goes_straight_to_sms(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    operator.reply("GET", _LOGIN, 307, _CONTRACT)
    operator.reply("POST", _SMS_REQUEST, 200)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN))

    result = await _submit_phone(hass, _PHONE_DIGITS)

    assert result["step_id"] == "sms", result.get("errors")
    assert operator.body(_SMS_REQUEST) == {
        "accountId": _CONTRACT["accountId"],
        "address": _CONTRACT["address"],
        "operatorId": _CONTRACT["operatorId"],
        "subscriberId": str(_CONTRACT["subscriberId"]),
        "placeId": _CONTRACT["placeId"],
    }

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )
    result = await _finish(hass, result)

    assert result["title"] == "Ivan (1000001)"
    assert result["data"][CONF_SUBSCRIBER_ID] == 2000002
    assert operator.paths() == [_LOGIN, _SMS_REQUEST, _SMS_CONFIRM, _PLACES_PATH]


async def test_single_contract_sms_refusal_is_shown_on_phone_form(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Экрана выбора нет, поэтому отказ запроса SMS — в форме телефона."""
    operator.reply("GET", _LOGIN, 307, _CONTRACT)
    operator.reply("POST", _SMS_REQUEST, 429, {"errorCode": "5"})

    result = await _submit_phone(hass, _PHONE_DIGITS)

    assert result["step_id"] == "user"
    assert result["errors"] == {CONF_PHONE: "limit_exceeded"}


async def test_single_contract_body_not_an_object_is_unknown(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Тело 307 не объект договора — как у приложения, неизвестный ответ."""
    operator.reply("GET", _LOGIN, 307, [_CONTRACT])

    result = await _submit_phone(hass, _PHONE_DIGITS)

    assert result["errors"] == {CONF_PHONE: "unknown_status"}
    assert operator.paths() == [_LOGIN]


# ─── Тела запроса SMS и подтверждения — как у приложения ───────────────────
#
# «Мой Дом» и «Умный Дом.ру» 9.12.0 (static) шлют запрос SMS моделью
# `ContractAddressRaw{operatorId, accountId, address, profileId,
# subscriberId, placeId}` и подтверждение моделью `LoginPhoneRaw{operatorId,
# login, accountId, profileId, confirm1, confirm2, subscriberId}`; Moshi
# поля со значением null не пишет. Порядок ключей — как в HAR.

_SMS_BODY_KEYS = ["operatorId", "accountId", "address", "subscriberId", "placeId"]
_CONFIRM_BODY_KEYS = [
    "operatorId",
    "login",
    "accountId",
    "confirm1",
    "confirm2",
    "subscriberId",
]


async def _sms_login_with(
    hass: HomeAssistant, operator: _Operator, contract: dict[str, Any]
) -> None:
    operator.reply("GET", _LOGIN, 300, [contract])
    operator.reply("POST", _SMS_REQUEST, 200)
    operator.reply("POST", _SMS_CONFIRM, 406, {"errorCode": "3001"})
    result = await _submit_phone(hass, _PHONE_DIGITS)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: str(contract["subscriberId"])}
    )
    await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )


async def test_null_profile_id_is_not_sent(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """`profileId: null` в договоре (так во всех HAR) — ключа в телах нет."""
    await _sms_login_with(hass, operator, _CONTRACT)

    assert list(operator.body(_SMS_REQUEST)) == _SMS_BODY_KEYS
    assert list(operator.body(_SMS_CONFIRM)) == _CONFIRM_BODY_KEYS
    assert operator.body(_SMS_REQUEST)["subscriberId"] == "2000002"
    assert operator.body(_SMS_CONFIRM)["subscriberId"] == "2000002"


async def test_profile_id_is_sent_in_both_bodies(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Непустой `profileId` договора уходит и в запрос SMS, и в подтверждение."""
    await _sms_login_with(hass, operator, {**_CONTRACT, "profileId": "P-0001"})

    sms = operator.body(_SMS_REQUEST)
    confirm = operator.body(_SMS_CONFIRM)
    assert list(sms) == [
        "operatorId", "accountId", "address", "profileId", "subscriberId", "placeId"
    ]
    assert list(confirm) == [
        "operatorId", "login", "accountId", "profileId", "confirm1", "confirm2",
        "subscriberId",
    ]
    assert sms["profileId"] == confirm["profileId"] == "P-0001"


async def test_null_contract_fields_are_not_sent(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Поле договора со значением null в тело не попадает — как у Moshi."""
    await _sms_login_with(hass, operator, {**_CONTRACT, "placeId": None})

    assert "placeId" not in operator.body(_SMS_REQUEST)
    assert None not in operator.body(_SMS_REQUEST).values()
    assert None not in operator.body(_SMS_CONFIRM).values()


async def test_contracts_shape_is_logged_without_values(
    hass: HomeAssistant, operator: _Operator, caplog: pytest.LogCaptureFixture
) -> None:
    """Ответ со списком договоров оставляет в журнале форму, без значений.

    Видно без debug: `operatorId` (номер оператора, не PII), набор ключей,
    какие из них null, тип и длина `profileId`. Номера счёта, абонента,
    места, адрес, телефон и сам `profileId` в строку не попадают.
    """
    contracts = [
        _CONTRACT,
        {**_CONTRACT, "operatorId": 5, "subscriberId": 2000009, "profileId": "P-0001"},
    ]
    operator.reply("GET", _LOGIN, 300, contracts)

    await _submit_phone(hass, _PHONE_DIGITS)

    lines = [
        r.getMessage()
        for r in caplog.records
        if r.levelno >= logging.INFO and r.getMessage().startswith("Login contracts")
    ]
    assert len(lines) == 1, lines
    line = lines[0]
    assert "n=2" in line and "op=1" in line and "op=5" in line
    assert "profileId=null" in line and "profileId=str(6)" in line
    assert "accountId" in line and "nulls=profileId" in line
    for value in ("1000001", "2000002", "2000009", "3000003", "Test St", "P-0001", _PHONE_DIGITS):
        assert value not in _our_log(caplog), value


# ─── Обязательные поля договора — как у приложения ─────────────────────────
#
# `ContractAddressRawJsonAdapter` приложения 9.12.0 требует только
# `operatorId` и `address`; `accountId`, `profileId`, `subscriberId` и
# `placeId` допускают null. Без обязательного поля парсер бросает, и разбор
# ответа уходит в «неизвестную ошибку» — на 300 весь список.


@pytest.mark.parametrize(
    ("status", "body"),
    [
        pytest.param(307, {}, id="307-empty"),
        pytest.param(307, {**_CONTRACT, "address": None}, id="307-null-address"),
        pytest.param(300, [_CONTRACT, {**_CONTRACT, "operatorId": None}], id="300-null-operator"),
        pytest.param(300, [_CONTRACT, {k: v for k, v in _CONTRACT.items() if k != "address"}], id="300-no-address"),
        pytest.param(300, _CONTRACT, id="300-not-a-list"),
        pytest.param(300, [_CONTRACT, "x"], id="300-not-objects"),
    ],
)
async def test_contract_without_required_fields_is_unknown(
    hass: HomeAssistant, operator: _Operator, status: int, body: Any
) -> None:
    operator.reply("GET", _LOGIN, status, body)

    result = await _submit_phone(hass, _PHONE_DIGITS)

    assert result["step_id"] == "user"
    assert result["errors"] == {CONF_PHONE: "unknown_status"}
    assert operator.paths() == [_LOGIN]


async def test_contract_with_null_ids_logs_in_by_the_token(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """`subscriberId` и `accountId` договора могут быть null (модель приложения).

    В тела запросов они не уходят (ни `null`, ни строка `"None"`); сверять
    абонента не с чем — в записи абонент токена, счёт — из ответа.
    """
    contract = {**_CONTRACT, "subscriberId": None, "accountId": None}
    operator.reply("GET", _LOGIN, 307, contract)
    operator.reply("POST", _SMS_REQUEST, 200)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN))

    result = await _submit_phone(hass, _PHONE_DIGITS)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )
    result = await _finish(hass, result)

    assert list(operator.body(_SMS_REQUEST)) == ["operatorId", "address", "placeId"]
    assert list(operator.body(_SMS_CONFIRM)) == ["operatorId", "login", "confirm1", "confirm2"]
    assert result["title"] == "Ivan (1000001)"
    assert result["data"][CONF_SUBSCRIBER_ID] == 2000002


async def test_contract_login_is_sent_as_typed(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Номер договора — не телефон: уходит как введён (HAR password-flow)."""
    operator.reply("GET", "/auth/v2/login/1000001", 200)

    result = await _submit_phone(hass, " 1000001 ")

    assert result["step_id"] == "password"
    assert operator.paths() == ["/auth/v2/login/1000001"]


async def test_login_with_path_characters_stays_one_segment(
    hass: HomeAssistant, operator: _Operator, caplog: pytest.LogCaptureFixture
) -> None:
    """`/`, `?` и `#` в логине не меняют путь и не утекают мимо маски.

    Без экранирования такой логин становился несколькими сегментами пути, а
    `redact_path` маскирует только первый — остаток попадал в журнал.
    Retrofit приложения кодирует параметр пути так же.
    """
    typed = f"user/{_PHONE_DIGITS}?q#f"
    quoted = f"user%2F{_PHONE_DIGITS}%3Fq%23f"
    operator.reply("GET", f"/auth/v2/login/{quoted}", 200)
    operator.reply("POST", f"/auth/v2/auth/{quoted}/password", 400, {"errorCode": "1"})

    result = await _submit_phone(hass, typed)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "hunter2"}
    )

    assert result["errors"] == {CONF_PASSWORD: "invalid_password"}
    assert operator.paths() == [
        f"/auth/v2/login/{quoted}",
        f"/auth/v2/auth/{quoted}/password",
    ]
    assert operator.body(f"/auth/v2/auth/{quoted}/password")["login"] == typed
    assert _PHONE_DIGITS not in _our_log(caplog)


# ─── Данные абонента без запроса профиля ───────────────────────────────────


async def test_sms_login_takes_subscriber_from_places(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """После входа приложение запрашивает `subscriber-places`, не профиль."""
    result = await _to_sms_step(hass, operator)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _PLACES)

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "skip_go2rtc"}
    )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["title"] == "Ivan (1000001)"
    assert result["data"][CONF_ACCOUNT_ID] == "1000001"
    assert result["data"][CONF_SUBSCRIBER_ID] == 2000002
    assert _PROFILE_PATH not in operator.paths()
    assert operator.paths()[-1] == _PLACES_PATH


async def test_token_login_takes_subscriber_from_places(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    operator.reply("GET", _PLACES_PATH, 200, _PLACES)
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
    )

    assert result["type"] == FlowResultType.MENU
    assert operator.paths() == [_PLACES_PATH]


async def test_subscriber_refusal_is_a_form_error(
    hass: HomeAssistant, operator: _Operator, caplog: pytest.LogCaptureFixture
) -> None:
    operator.reply("GET", _PLACES_PATH, 401, {"errorCode": "401"})
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
    )

    assert result["errors"] == {CONF_PHONE: "unauthorized"}
    _assert_refusal_logged(caplog, 401, "401")
    assert "MHAT-pasted" not in _our_log(caplog)


async def test_no_places_is_a_form_error(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Токен принят, но мест нет — объяснение, а не трассировка."""
    operator.reply("GET", _PLACES_PATH, 200, {"data": []})
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
    )

    assert result["errors"] == {CONF_PHONE: "no_contracts"}
    assert operator.paths() == [_PLACES_PATH]


# ─── Какой абонент попадает в запись ───────────────────────────────────────
#
# Токен выдан на одного абонента (A-151): `subscriber-places` без фильтра
# отдаёт его места. Абонента, известного входу (договор SMS, запись при
# повторном входе), только сверяют с ним; два абонента в таком ответе —
# дрейф формы. У гостя `accountId` — `null` (HAR гостевой сессии).

_OWN = {"id": 2000002, "name": "Ivan", "accountId": "1000001", "nickName": None}
_GUEST = {**_OWN, "accountId": None}
_FOREIGN = {"id": 5000005, "name": "Petr", "accountId": "4000004", "nickName": None}
_FOREIGN_CONTRACT = {
    **_CONTRACT,
    "subscriberId": 5000005,
    "accountId": "4000004",
    "placeId": 6000006,
}
_STORED_UA = {
    "phone_manufacturer": "Google",
    "phone_model": "Pixel Test",
    "android_ver": "14",
    "app_version": {"name": "0.0.0", "code": "0"},
    "account_id": "1000001",
    "operator_id": "1",
    "uuid": "00000000-0000-4000-8000-000000000001",
    "place_id": "null",
}


def _places(*subscribers: dict[str, Any]) -> dict[str, Any]:
    """Ответ `subscriber-places` без фильтра в форме HAR: место и абонент.

    У гостя `subscriberType: "guest"` и `accountId: null` (HAR гостевой
    сессии); `visibleAddress` уже содержит квартиру.
    """
    return {
        "data": [
            {
                "id": n,
                "place": {
                    "id": 3000000 + n,
                    "address": {"visibleAddress": f"Test St {n}, apt {n}"},
                },
                "subscriberType": "guest" if sub.get("accountId") is None else "owner",
                "subscriber": sub,
            }
            for n, sub in enumerate(subscribers, 1)
        ]
    }


def _stored_entry(
    hass: HomeAssistant, name: str = "Ivan (1000001)", **overrides: Any
) -> MockConfigEntry:
    entry = MockConfigEntry(
        domain=DOMAIN,
        version=3,
        title=name,
        data={
            CONF_NAME: name,
            CONF_ACCOUNT_ID: "1000001",
            CONF_SUBSCRIBER_ID: 2000002,
            CONF_ACCESS_TOKEN: "MHAT-old",
            CONF_REFRESH_TOKEN: None,
            CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(_STORED_UA),
            **overrides,
        },
    )
    entry.add_to_hass(hass)
    return entry


async def _finish(hass: HomeAssistant, result: dict[str, Any]) -> dict[str, Any]:
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "skip_go2rtc"}
    )
    await hass.async_block_till_done()
    return result


def _assert_no_none(data: dict[str, Any]) -> None:
    assert "None" not in data[CONF_NAME]
    assert data[CONF_ACCOUNT_ID] is not None
    assert json.loads(data[CONF_USER_AGENT])["account_id"] not in (None, "None")


async def test_guest_sms_login_takes_account_from_contract(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Гость: номер счёта — из договора, а не `null` из списка мест."""
    result = await _to_sms_step(hass, operator)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _places(_GUEST))

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )
    result = await _finish(hass, result)

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["title"] == "Ivan (1000001)"
    assert result["data"][CONF_ACCOUNT_ID] == "1000001"
    _assert_no_none(result["data"])


async def test_sms_login_with_second_contract_stores_its_subscriber(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Вход по второму договору: токен выдан на его абонента, он и в записи."""
    operator.reply("GET", _LOGIN, 300, [_CONTRACT, _FOREIGN_CONTRACT])
    operator.reply("POST", _SMS_REQUEST, 200)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _places(_FOREIGN))
    result = await _submit_phone(hass, _PHONE_DIGITS)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: "5000005"}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )
    result = await _finish(hass, result)

    assert result["title"] == "Petr (4000004)"
    assert result["data"][CONF_SUBSCRIBER_ID] == 5000005
    assert result["data"][CONF_ACCOUNT_ID] == "4000004"
    assert operator.body(_SMS_CONFIRM)["subscriberId"] == "5000005"


async def _reauth_with_token(
    hass: HomeAssistant, entry: MockConfigEntry
) -> dict[str, Any]:
    result = await entry.start_reauth_flow(hass)
    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-fresh"}}
        )
        await hass.async_block_till_done()
    return result


async def test_reauth_of_guest_keeps_stored_account(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Гость без номера счёта в списке мест — номер остаётся из записи."""
    entry = _stored_entry(hass)
    operator.reply("GET", _PLACES_PATH, 200, _places(_GUEST))

    result = await _reauth_with_token(hass, entry)

    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_ACCOUNT_ID] == "1000001"
    _assert_no_none(dict(entry.data))


async def test_reauth_of_guest_with_account_only_keeps_stored_account(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Запись хранит только счёт, токен гостевой — счёт берётся из записи.

    Так же, как у записи с обоими номерами: пустой `accountId` ответа при
    повторном входе заменяется сохранённым (CodeRabbit 4752915862).
    """
    entry = _stored_entry(hass)
    _strip_ids(hass, entry, CONF_SUBSCRIBER_ID)
    operator.reply("GET", _PLACES_PATH, 200, _places(_GUEST))

    result = await _reauth_with_token(hass, entry)

    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_ACCOUNT_ID] == "1000001"
    _assert_no_none(dict(entry.data))


async def test_reauth_with_token_of_another_subscriber_is_wrong_account(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    entry = _stored_entry(hass)
    before = dict(entry.data)
    operator.reply("GET", _PLACES_PATH, 200, _places(_FOREIGN))

    result = await _reauth_with_token(hass, entry)

    assert result["reason"] == "wrong_account"
    assert dict(entry.data) == before


async def test_several_subscribers_without_filter_is_drift(
    hass: HomeAssistant, operator: _Operator, caplog: pytest.LogCaptureFixture
) -> None:
    """Несколько абонентов в `subscriber-places` без фильтра — дрейф формы.

    Токен выдан на одного абонента (static 9.12.0: SMS-подтверждение несёт
    `subscriberId` выбранного договора, `LoginPhoneRaw`; пароль — по одному
    договору), и ответ без фильтра в HAR — всегда места одного абонента (25
    из 25). Два абонента — безопасный отказ и одна строка WARNING без имён,
    номеров и счетов.
    """
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN, _FOREIGN))
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_PHONE: "unknown_account"}
    assert operator.paths() == [_PLACES_PATH]
    assert not hass.config_entries.async_entries(DOMAIN)
    warnings = [r.getMessage() for r in caplog.records if r.levelno == logging.WARNING]
    assert any("2 subscribers" in line for line in warnings), warnings
    log = _our_log(caplog)
    for value in ("Ivan", "Petr", "1000001", "4000004", "2000002", "5000005"):
        assert value not in log


async def test_password_login_takes_the_token_subscriber(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Вход паролем: абонент токена — единственный в `subscriber-places`."""
    operator.reply("GET", _LOGIN, 200)
    operator.reply("POST", _PASSWORD, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN))
    result = await _submit_phone(hass, _PHONE_DIGITS)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "hunter2"}
    )
    result = await _finish(hass, result)

    assert result["title"] == "Ivan (1000001)"
    assert result["data"][CONF_SUBSCRIBER_ID] == 2000002
    assert _PROFILE_PATH not in operator.paths()


def _strip_ids(hass: HomeAssistant, entry: MockConfigEntry, *keys: str) -> None:
    """Запись первых версий: номера счёта и абонента не сохранялись."""
    data = {k: v for k, v in entry.data.items() if k not in keys}
    hass.config_entries.async_update_entry(entry, data=data)


async def test_reauth_of_entry_with_account_only_matches_by_account(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Сохранён только номер счёта — `_is_same_account` сверяет по нему."""
    entry = _stored_entry(hass)
    _strip_ids(hass, entry, CONF_SUBSCRIBER_ID)
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN))

    result = await _reauth_with_token(hass, entry)

    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_SUBSCRIBER_ID] == 2000002


async def test_new_token_for_guest_without_account_is_a_form_error(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Номер счёта неизвестен — понятная ошибка, а не запись с `None`."""
    operator.reply("GET", _PLACES_PATH, 200, _places(_GUEST))
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_PHONE: "unknown_account"}
    assert not hass.config_entries.async_entries(DOMAIN)


_NO_ID = {"name": "Ivan", "accountId": "1000001", "nickName": None}


async def test_subscriber_without_id_is_a_form_error(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Единственный абонент без `id` — `unknown_account`, а не `KeyError`."""
    operator.reply("GET", _PLACES_PATH, 200, _places(_NO_ID))
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_PHONE: "unknown_account"}
    assert not hass.config_entries.async_entries(DOMAIN)


async def test_adding_the_same_account_again_updates_it_despite_new_name(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Имя теперь из списка мест и может отличаться — дубль не заводится."""
    entry = _stored_entry(hass, name="Иван Петров (1000001)")
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN))
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
        )
        await hass.async_block_till_done()

    assert result["type"] == FlowResultType.ABORT
    assert len(hass.config_entries.async_entries(DOMAIN)) == 1
    assert entry.data[CONF_ACCESS_TOKEN] == "MHAT-pasted"


async def test_adding_again_matches_ids_stored_as_other_types(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Запись узнаётся, даже если номера сохранены другим типом (F-17).

    Первые версии могли сохранить `accountId` числом, а `id` строкой. Запись
    другого аккаунта рядом не узнаётся и не меняется.
    """
    other = _stored_entry(
        hass,
        name="Petr (4000004)",
        **{CONF_ACCOUNT_ID: "4000004", CONF_SUBSCRIBER_ID: 5000005},
    )
    entry = _stored_entry(
        hass, **{CONF_ACCOUNT_ID: 1000001, CONF_SUBSCRIBER_ID: "2000002"}
    )
    other_before = dict(other.data)
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN))
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
        )
        await hass.async_block_till_done()

    assert result["type"] == FlowResultType.ABORT
    assert len(hass.config_entries.async_entries(DOMAIN)) == 2
    assert entry.data[CONF_ACCESS_TOKEN] == "MHAT-pasted"
    assert dict(other.data) == other_before


async def test_sms_contract_missing_from_places_is_a_form_error(
    hass: HomeAssistant, operator: _Operator
) -> None:
    """Абонент токена не совпал с абонентом договора — ошибка, а не чужая запись (F-15)."""
    result = await _to_sms_step(hass, operator)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _places(_FOREIGN))

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_SMS: "no_contracts"}
    assert not hass.config_entries.async_entries(DOMAIN)


async def test_sms_login_keeps_contract_account_over_places(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """При SMS номер счёта — из договора, даже если места отдают другой (F-16)."""
    result = await _to_sms_step(hass, operator)
    operator.reply("POST", _SMS_CONFIRM, 200, _TOKENS)
    operator.reply("GET", _PLACES_PATH, 200, _places({**_OWN, "accountId": "7777777"}))

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: _CODE}
    )
    result = await _finish(hass, result)

    assert result["title"] == "Ivan (1000001)"
    assert result["data"][CONF_ACCOUNT_ID] == "1000001"


async def test_one_subscriber_on_several_places_needs_no_profile(
    hass: HomeAssistant, operator: _Operator, mock_setup_entry
) -> None:
    """Места одного абонента — не дрейф: абонент один, запись без отказа (M10)."""
    operator.reply("GET", _PLACES_PATH, 200, _places(_OWN, _OWN))
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "MHAT-pasted"}}
    )
    result = await _finish(hass, result)

    assert result["title"] == "Ivan (1000001)"
    assert operator.paths() == [_PLACES_PATH]
