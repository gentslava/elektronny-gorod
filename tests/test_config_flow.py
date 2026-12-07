"""Config-flow tests (A-73 — Bronze IQS gate).

Покрывают три ветки аутентификации + go2rtc-меню + abort/reauth-кейсы.
API мокается на уровне namespace `config_flow.ElektronnyGorodAPI` (ленивый
`@property api` создаёт инстанс при первом обращении в step), поэтому сетевых
запросов к оператору нет.
"""
from __future__ import annotations

import json
from collections.abc import Generator
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from homeassistant.config_entries import SOURCE_USER
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.elektronny_gorod.const import (
    DOMAIN,
    CONF_ACCESS_TOKEN,
    CONF_ADVANCED,
    CONF_ACCOUNT_ID,
    CONF_CONTRACT,
    CONF_OPERATOR_ID,
    CONF_PHONE,
    CONF_PASSWORD,
    CONF_REFRESH_TOKEN,
    CONF_SMS,
    CONF_SUBSCRIBER_ID,
    CONF_USER_AGENT,
    CONF_USE_GO2RTC,
    CONF_GO2RTC_BASE_URL,
    CONF_GO2RTC_RTSP_HOST,
    CONF_GO2RTC_USERNAME,
    CONF_GO2RTC_PASSWORD,
)
from custom_components.elektronny_gorod.config_flow import ElektronnyGorodConfigFlow
from custom_components.elektronny_gorod.go2rtc import Go2RtcValidationResult


_SUBSCRIBER = {"name": "Ivan", "accountId": "1000001", "id": 2000002}
_AUTH = {"accessToken": "AT", "refreshToken": "RT", "operatorId": 1}
_CONTRACT = {"subscriberId": 2000002, "address": "Some St 1", "accountId": "1000001"}

# Сохранённое «устройство» записи. Значения заведомо отличаются от тех, что
# сгенерировал бы `UserAgent()`, чтобы подмена устройства была видна в тесте.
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


@pytest.fixture
def mock_api() -> Generator[MagicMock, None, None]:
    """Мок ElektronnyGorodAPI в namespace config_flow (ленивый инстанс из @property)."""
    with patch(
        "custom_components.elektronny_gorod.config_flow.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.query_contracts = AsyncMock()
        api.verify_password = AsyncMock(return_value=_AUTH)
        api.verify_sms_code = AsyncMock(return_value=_AUTH)
        api.request_sms_code = AsyncMock(return_value=None)
        api.query_login_subscriber = AsyncMock(return_value=_SUBSCRIBER)
        yield api


@pytest.fixture
def _mock_clientsession() -> Generator[None, None, None]:
    """Не создавать реальную aiohttp-сессию в go2rtc-step (см. test_options_flow)."""
    with patch(
        "custom_components.elektronny_gorod.config_flow.async_get_clientsession",
        return_value=MagicMock(),
    ):
        yield


def _existing_entry(hass: HomeAssistant, **overrides) -> MockConfigEntry:
    data = {
        CONF_NAME: "Ivan (1000001)",
        CONF_ACCOUNT_ID: "1000001",
        CONF_SUBSCRIBER_ID: 2000002,
        CONF_ACCESS_TOKEN: "OLD_AT",
        CONF_REFRESH_TOKEN: "OLD_RT",
        CONF_OPERATOR_ID: "1",
        CONF_USER_AGENT: json.dumps(_STORED_UA),
    }
    data.update(overrides)
    entry = MockConfigEntry(domain=DOMAIN, version=3, title=data[CONF_NAME], data=data)
    entry.add_to_hass(hass)
    return entry


async def test_user_phone_sms_happy(
    hass: HomeAssistant, mock_api: MagicMock, mock_setup_entry
) -> None:
    """phone → contract → sms → go2rtc-menu → skip → CREATE_ENTRY."""
    mock_api.query_contracts.return_value = {"password": False, "contracts": [_CONTRACT]}

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "user"

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "contract"

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: "2000002"}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "sms"

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: "1234"}
    )
    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "go2rtc_menu"

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "skip_go2rtc"}
    )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["title"] == "Ivan (1000001)"
    assert result["data"][CONF_ACCESS_TOKEN] == "AT"
    assert result["data"][CONF_USE_GO2RTC] is False
    mock_api.request_sms_code.assert_awaited_once()
    mock_api.verify_sms_code.assert_awaited_once()


async def test_user_phone_password_happy(
    hass: HomeAssistant, mock_api: MagicMock, mock_setup_entry
) -> None:
    """phone (password=True) → password → go2rtc-menu → skip → CREATE_ENTRY."""
    mock_api.query_contracts.return_value = {"password": True}

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "password"

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "hunter2"}
    )
    assert result["type"] == FlowResultType.MENU

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "skip_go2rtc"}
    )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["data"][CONF_ACCESS_TOKEN] == "AT"
    mock_api.verify_password.assert_awaited_once()


async def test_user_access_token_advanced(
    hass: HomeAssistant, mock_api: MagicMock, mock_setup_entry
) -> None:
    """advanced mode: paste access_token → go2rtc-menu → skip → CREATE_ENTRY."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER, "show_advanced_options": True}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "PASTED_TOKEN"}}
    )
    assert result["type"] == FlowResultType.MENU

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "skip_go2rtc"}
    )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["data"][CONF_ACCESS_TOKEN] == "PASTED_TOKEN"


async def test_go2rtc_setup_valid(
    hass: HomeAssistant, mock_api: MagicMock, mock_setup_entry, _mock_clientsession
) -> None:
    """advanced token → go2rtc → validate ok → CREATE_ENTRY с go2rtc-данными."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER, "show_advanced_options": True}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "PASTED_TOKEN"}}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "go2rtc"}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "go2rtc"

    with patch(
        "custom_components.elektronny_gorod.config_flow.validate_go2rtc",
        new=AsyncMock(
            return_value=Go2RtcValidationResult(ok=True, error="", rtsp_host="127.0.0.1")
        ),
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"],
            {
                CONF_GO2RTC_BASE_URL: "http://127.0.0.1:1984",
                CONF_GO2RTC_USERNAME: "admin",
                CONF_GO2RTC_PASSWORD: "secret",
            },
        )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["data"][CONF_USE_GO2RTC] is True
    assert result["data"][CONF_GO2RTC_RTSP_HOST] == "127.0.0.1"
    assert result["data"][CONF_GO2RTC_USERNAME] == "admin"


async def test_invalid_phone_shows_error(hass: HomeAssistant, mock_api: MagicMock) -> None:
    """Пустой phone → форма с error invalid_phone, без обращения к API."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "   "}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "user"
    assert result["errors"] == {CONF_PHONE: "invalid_phone"}
    mock_api.query_contracts.assert_not_awaited()


async def test_abort_already_configured(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Повтор по совпадающему access_token → abort already_configured."""
    _existing_entry(hass, access_token="PASTED_TOKEN")

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER, "show_advanced_options": True}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "PASTED_TOKEN"}}
    )
    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "already_configured"


@pytest.mark.parametrize(
    "name",
    ["Ivan (1000001)", "Иван Петров (1000001)"],
    ids=["same_name", "renamed_by_operator"],
)
async def test_adding_the_same_account_again_aborts(
    hass: HomeAssistant, mock_api: MagicMock, name: str
) -> None:
    """Тот же счёт и абонент с другим токеном → abort `already_configured`.

    Раньше этот путь тихо переписывал существующую запись в обход
    reauth — с новым User-Agent, то есть для оператора как вход с нового
    телефона (остаток S-14). Чинят запись только нативным reauth, а
    повторное добавление ничего в ней не меняет. Имя абонента не сверяется:
    оператор вправе его сменить, а счёт и абонент — тот же аккаунт.
    """
    entry = _existing_entry(hass, **{CONF_NAME: name})
    stored = dict(entry.data)

    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ) as reload:
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": SOURCE_USER}
        )
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "NEW_AT"}}
        )

    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "already_configured"
    assert dict(entry.data) == stored
    reload.assert_not_awaited()


async def test_another_subscriber_of_the_account_is_added(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Другой абонент того же счёта — другая запись, а не дубль."""
    _existing_entry(hass, **{CONF_SUBSCRIBER_ID: 2000003})

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "NEW_AT"}}
    )

    assert result["type"] == FlowResultType.MENU
    assert result["step_id"] == "go2rtc_menu"


# ─── Ветки ошибок: правило Silver `config-flow-test-coverage` ───────────────
#
# Пользователь ошибается чаще, чем делает всё правильно, и именно эти ветки
# решают, увидит он объяснение или пустую форму. Проверка их покрытия сразу
# нашла abort `no_contracts` без перевода — вместо текста показался бы ключ.


async def test_empty_submit_asks_for_phone(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Ни телефона, ни токена — просим телефон, а не падаем.

    Пробелы в поле токена считаются незаполненным полем: человек его открыл,
    но ничего не вставил.
    """
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "   "}}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_PHONE: "invalid_phone"}


async def test_profile_failure_after_token_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Токен принят, но профиль не отдался — сообщение вместо трассировки."""
    mock_api.query_login_subscriber = AsyncMock(side_effect=ValueError("unauthorized"))

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER, "show_advanced_options": True}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "PASTED_TOKEN"}}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_PHONE: "unauthorized"}


async def test_phone_without_contracts_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Номер известен оператору, но договоров нет."""
    mock_api.query_contracts.return_value = {"password": False, "contracts": []}

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_PHONE: "no_contracts"}


async def test_contracts_request_failure_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Оператор отказал на запросе договоров."""
    mock_api.query_contracts = AsyncMock(side_effect=ValueError("limit_exceeded"))

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_PHONE: "limit_exceeded"}


async def _to_password_step(hass: HomeAssistant, mock_api: MagicMock):
    mock_api.query_contracts.return_value = {"password": True}
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    return await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )


async def test_empty_password_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Пустой пароль — снова форма пароля с ошибкой."""
    result = await _to_password_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: ""}
    )

    assert result["step_id"] == "password"
    assert result["errors"] == {CONF_PASSWORD: "invalid_password"}


async def test_password_rejected_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Оператор ответил без токена — пароль не подошёл."""
    mock_api.verify_password = AsyncMock(return_value={"operatorId": 1})

    result = await _to_password_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "wrong"}
    )

    assert result["step_id"] == "password"
    assert result["errors"] == {CONF_PASSWORD: "invalid_password"}


async def test_password_request_failure_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Оператор отказал при проверке пароля."""
    mock_api.verify_password = AsyncMock(side_effect=ValueError("invalid_login"))

    result = await _to_password_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "secret"}
    )

    assert result["errors"] == {CONF_PASSWORD: "invalid_login"}


async def _to_contract_step(hass: HomeAssistant, mock_api: MagicMock):
    mock_api.query_contracts.return_value = {"password": False, "contracts": [_CONTRACT]}
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    return await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )


async def test_sms_request_failure_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Договор выбран, но SMS не ушла."""
    mock_api.request_sms_code = AsyncMock(side_effect=ValueError("limit_exceeded"))

    result = await _to_contract_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: "2000002"}
    )

    assert result["step_id"] == "contract"
    assert result["errors"] == {CONF_CONTRACT: "limit_exceeded"}


async def _to_sms_step(hass: HomeAssistant, mock_api: MagicMock):
    result = await _to_contract_step(hass, mock_api)
    return await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: "2000002"}
    )


async def test_empty_sms_code_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Пустой код — форма кода с ошибкой."""
    result = await _to_sms_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: ""}
    )

    assert result["step_id"] == "sms"
    assert result["errors"] == {CONF_SMS: "invalid_code"}


async def test_sms_code_rejected_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Оператор ответил без токена — код не подошёл."""
    mock_api.verify_sms_code = AsyncMock(return_value={"operatorId": 1})

    result = await _to_sms_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: "0000"}
    )

    assert result["errors"] == {CONF_SMS: "invalid_code"}


async def test_sms_verification_failure_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Оператор отказал при проверке кода."""
    mock_api.verify_sms_code = AsyncMock(side_effect=ValueError("invalid_code"))

    result = await _to_sms_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: "0000"}
    )

    assert result["errors"] == {CONF_SMS: "invalid_code"}


async def test_go2rtc_without_url_shows_error(
    hass: HomeAssistant, mock_api: MagicMock, _mock_clientsession
) -> None:
    """Настройка go2rtc без адреса — форма с ошибкой, оператор не дёргается."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER, "show_advanced_options": True}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "PASTED_TOKEN"}}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "go2rtc"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_GO2RTC_BASE_URL: ""}
    )

    assert result["step_id"] == "go2rtc"
    assert result["errors"] == {"base": "go2rtc_required_fields"}


async def test_go2rtc_validation_failure_shows_reason(
    hass: HomeAssistant, mock_api: MagicMock, _mock_clientsession
) -> None:
    """Причина отказа go2rtc доходит до пользователя как есть."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER, "show_advanced_options": True}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "PASTED_TOKEN"}}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "go2rtc"}
    )

    with patch(
        "custom_components.elektronny_gorod.config_flow.validate_go2rtc",
        new=AsyncMock(
            return_value=Go2RtcValidationResult(
                ok=False, error="go2rtc_auth_failed", rtsp_host=None
            )
        ),
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_GO2RTC_BASE_URL: "http://127.0.0.1:1984"}
        )

    assert result["errors"] == {"base": "go2rtc_auth_failed"}


async def test_unknown_contract_shows_error(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Выбран договор, которого нет в списке."""
    result = await _to_contract_step(hass, mock_api)
    flow = hass.config_entries.flow._progress[result["flow_id"]]

    # Через форму такой ответ не пройдёт — `vol.In` отсечёт его раньше, — но
    # шаг обязан пережить и его: список договоров приходит от оператора и
    # между показом формы и ответом мог смениться.
    outcome = await flow.async_step_contract({CONF_CONTRACT: "999999"})
    assert outcome["errors"] == {CONF_CONTRACT: "invalid_contract"}

    outcome = await flow.async_step_contract({CONF_CONTRACT: ""})
    assert outcome["errors"] == {CONF_CONTRACT: "invalid_contract"}


async def test_first_step_offers_phone_and_token(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Телефон на виду, токен — в свёрнутой секции.

    Раньше набор полей выбирался по `show_advanced_options` — переключателю
    «Расширенный режим» в профиле пользователя. Ядро объявило свойство
    устаревшим, на время депрекации возвращает `True` (то есть поле токена
    видели уже все) и удаляет его в HA 2027.6. Секция возвращает исходный
    замысел и от настроек аккаунта не зависит.
    """
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )

    assert result["step_id"] == "user"
    schema = result["data_schema"].schema
    assert {str(k) for k in schema} == {CONF_PHONE, CONF_ADVANCED}

    # Токен спрятан в свёрнутую секцию: обычный человек его не видит.
    advanced = schema[next(k for k in schema if str(k) == CONF_ADVANCED)]
    assert advanced.options["collapsed"] is True
    assert {str(k) for k in advanced.schema.schema} == {CONF_ACCESS_TOKEN}


async def test_config_flow_avoids_deprecated_core_api() -> None:
    """`show_advanced_options` в коде не осталось.

    Ядро удаляет свойство в HA 2027.6. Это тот же класс поломки, что убрал
    `via_device` в 2026.9 и оставил установки без камер и замков.
    """
    import pathlib

    source = (
        pathlib.Path(__file__).resolve().parent.parent
        / "custom_components/elektronny_gorod/config_flow.py"
    ).read_text(encoding="utf-8")
    # Ищем обращение, а не упоминание: объясняющий комментарий остаётся.
    assert "self.show_advanced_options" not in source


# ─── Защитные проверки внутреннего состояния ────────────────────────────────
#
# Через форму сюда не прийти: шаги вызываются по порядку и заполняют состояние
# сами. Но шаг обязан пережить и рассинхрон — например, если поток возобновили
# после перезапуска. Проверяем прямым вызовом, иначе эти ветки нельзя ни
# покрыть, ни доказать, что причина отказа переводится.


def _bare_flow(hass: HomeAssistant):
    flow = ElektronnyGorodConfigFlow()
    flow.hass = hass
    return flow


async def test_password_step_without_phone_aborts(hass: HomeAssistant) -> None:
    flow = _bare_flow(hass)
    result = await flow.async_step_password({CONF_PASSWORD: "secret"})
    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "missing_phone"


async def test_contract_step_without_contracts_aborts(hass: HomeAssistant) -> None:
    flow = _bare_flow(hass)
    result = await flow.async_step_contract()
    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "no_contracts"


async def test_sms_step_without_contract_aborts(hass: HomeAssistant) -> None:
    flow = _bare_flow(hass)
    result = await flow.async_step_sms({CONF_SMS: "1234"})
    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "missing_contract"


async def test_account_step_without_token_aborts(hass: HomeAssistant) -> None:
    flow = _bare_flow(hass)
    result = await flow.get_account()
    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "missing_access_token"


async def test_go2rtc_steps_without_entry_data_abort(hass: HomeAssistant) -> None:
    """Оба go2rtc-шага отказывают, если данные записи не собраны."""
    flow = _bare_flow(hass)
    skipped = await flow.async_step_skip_go2rtc()
    configured = await flow.async_step_go2rtc()

    assert skipped["reason"] == "missing_entry_data"
    assert configured["reason"] == "missing_entry_data"


async def test_flow_messages_are_translated() -> None:
    """У каждой причины отказа и каждого ключа ошибки есть текст.

    Без перевода Home Assistant показывает пользователю сырой ключ. Так было
    сразу с двумя — `no_contracts` и `invalid_contract`, — пока покрытие этих
    веток не довели до конца. Ключи, которые приходят текстом ошибки от
    оператора (`str(e)`), сюда не попадают: их набор задаёт не наш код.
    """
    import json
    import pathlib
    import re

    base = pathlib.Path(__file__).resolve().parent.parent / "custom_components/elektronny_gorod"
    source = (base / "config_flow.py").read_text(encoding="utf-8")

    aborts = set(re.findall(r'async_abort\(reason="([a-z_]+)"', source))
    errors = set(re.findall(r'errors\[[^\]]+\]\s*=\s*"([a-z_]+)"', source))
    assert aborts and errors, "проверка выродилась: ничего не нашли в исходнике"
    # Отказ, который поднимает не наш `async_abort`, а помощник ядра
    # `_async_abort_entries_match`. Ядро централизованно переводит только
    # общие причины вроде `reauth_successful`; `already_configured` — наш.
    assert "_async_abort_entries_match" in source
    aborts.add("already_configured")

    for name in ("strings.json", "translations/ru.json", "translations/en.json"):
        data = json.loads((base / name).read_text(encoding="utf-8"))
        config = data["config"]
        missing_aborts = sorted(aborts - set(config.get("abort", {})))
        missing_errors = sorted(errors - set(config.get("error", {})))
        assert not missing_aborts, f"{name}: нет перевода отказа {missing_aborts}"
        assert not missing_errors, f"{name}: нет перевода ошибки {missing_errors}"


async def test_options_flow_requires_url_when_enabled(
    hass: HomeAssistant, _mock_clientsession
) -> None:
    """Включили go2rtc в настройках, но не указали адрес."""
    entry = _existing_entry(hass)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["step_id"] == "init"

    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {CONF_USE_GO2RTC: True, CONF_GO2RTC_BASE_URL: ""}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {"base": "go2rtc_required_fields"}


# ─── Переавторизация: правило Silver `reauthentication-flow` ────────────────


async def test_reauth_updates_existing_entry(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Повторный вход чинит запись, а не создаёт вторую.

    Раньше нативного пути не было вовсе: пользователю оставалось добавлять
    интеграцию заново и надеяться, что она узнает старую запись по совпадению
    имени, номера счёта и абонента.
    """
    entry = _existing_entry(hass, access_token="OLD_AT")

    result = await entry.start_reauth_flow(hass)
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "reauth_confirm"

    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "FRESH_AT"}}
        )
        await hass.async_block_till_done()

    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_ACCESS_TOKEN] == "FRESH_AT"
    assert len(hass.config_entries.async_entries(DOMAIN)) == 1


async def test_reauth_keeps_go2rtc_settings(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Настройки go2rtc переживают повторный вход.

    Их в форме не спрашивают, и потерять их — значит молча выключить видео.
    """
    entry = _existing_entry(
        hass,
        access_token="OLD_AT",
        use_go2rtc=True,
        go2rtc_base_url="http://10.0.0.5:1984",
        go2rtc_rtsp_host="10.0.0.5",
    )

    result = await entry.start_reauth_flow(hass)
    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "FRESH_AT"}}
        )
        await hass.async_block_till_done()

    assert entry.data[CONF_USE_GO2RTC] is True
    assert entry.data[CONF_GO2RTC_BASE_URL] == "http://10.0.0.5:1984"
    assert entry.data[CONF_GO2RTC_RTSP_HOST] == "10.0.0.5"


async def test_reauth_step_is_translated() -> None:
    """У шага повторного входа есть текст во всех трёх файлах переводов."""
    import json
    import pathlib

    base = pathlib.Path(__file__).resolve().parent.parent / "custom_components/elektronny_gorod"
    for name in ("strings.json", "translations/ru.json", "translations/en.json"):
        data = json.loads((base / name).read_text(encoding="utf-8"))
        step = data["config"]["step"].get("reauth_confirm")
        assert step, f"{name}: нет шага reauth_confirm"
        assert step.get("title") and step.get("description")
        assert "{account}" in step["description"], "не подставляется имя записи"
        assert step.get("sections", {}).get("advanced"), f"{name}: секция без перевода"


async def test_reauth_fixes_entry_even_if_operator_renamed_account(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Повторный вход чинит ту запись, которую чинят, а не похожую.

    До нативного шага запись искали сравнением имени, номера счёта и
    абонента. Стоило оператору сменить отображаемое имя — совпадения не было,
    и вместо починки заводилась вторая запись, а первая оставалась сломанной.
    Home Assistant же знает, какую именно запись он послал чинить.
    """
    entry = _existing_entry(hass, access_token="OLD_AT")
    mock_api.query_login_subscriber = AsyncMock(
        return_value={"name": "Иван Петров", "accountId": "1000001", "id": 2000002}
    )

    result = await entry.start_reauth_flow(hass)
    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "FRESH_AT"}}
        )
        await hass.async_block_till_done()

    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "reauth_successful"
    assert len(hass.config_entries.async_entries(DOMAIN)) == 1, "завелась вторая запись"
    assert entry.data[CONF_ACCESS_TOKEN] == "FRESH_AT"
    assert entry.data[CONF_NAME] == "Иван Петров (1000001)"


async def _reauth_with_token(hass: HomeAssistant, entry: MockConfigEntry):
    """Пройти повторный вход вставкой токена; reload записи подменён."""
    result = await entry.start_reauth_flow(hass)
    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "FRESH_AT"}}
        )
        await hass.async_block_till_done()
    return result


@pytest.mark.parametrize(
    "subscriber",
    [
        pytest.param({"name": "Ivan", "accountId": "999", "id": 2000002}, id="account"),
        pytest.param({"name": "Ivan", "accountId": "1000001", "id": 777}, id="subscriber"),
    ],
)
async def test_reauth_into_another_account_leaves_entry_untouched(
    hass: HomeAssistant, mock_api: MagicMock, subscriber: dict
) -> None:
    """Вход в чужой аккаунт не переписывает запись (S-31).

    Иначе запись под прежним именем молча начинает показывать камеры и
    замки другого счёта, а её собственный аккаунт пропадает из HA.
    """
    entry = _existing_entry(hass, access_token="OLD_AT")
    before = dict(entry.data)
    mock_api.query_login_subscriber = AsyncMock(return_value=subscriber)

    result = await _reauth_with_token(hass, entry)

    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "wrong_account"
    assert result["description_placeholders"] == {"account": entry.title}
    assert dict(entry.data) == before


async def test_reauth_of_entry_without_account_ids_still_works(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Запись без номеров счёта и абонента чинится, как и раньше.

    Самые первые версии их не сохраняли, а миграции не дописывают: сверять
    не с чем, и отказ оставил бы такую запись без способа починки.
    """
    entry = MockConfigEntry(
        domain=DOMAIN,
        version=3,
        title="Ivan",
        data={
            CONF_NAME: "Ivan",
            CONF_ACCESS_TOKEN: "OLD_AT",
            CONF_REFRESH_TOKEN: "OLD_RT",
            CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(_STORED_UA),
        },
    )
    entry.add_to_hass(hass)

    result = await _reauth_with_token(hass, entry)

    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_ACCESS_TOKEN] == "FRESH_AT"


async def test_reauth_keeps_the_stored_device(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Повторный вход не меняет «телефон» записи (S-14).

    От `uuid` зависит идентификатор устройства для push: новый `uuid` —
    для оператора новый телефон, а подписка на звонки остаётся на старом.
    """
    entry = _existing_entry(hass, access_token="OLD_AT")

    result = await _reauth_with_token(hass, entry)

    assert result["reason"] == "reauth_successful"
    stored = json.loads(entry.data[CONF_USER_AGENT])
    assert stored["uuid"] == _STORED_UA["uuid"]
    assert stored["phone_manufacturer"] == _STORED_UA["phone_manufacturer"]
    assert stored["phone_model"] == _STORED_UA["phone_model"]
    assert stored["android_ver"] == _STORED_UA["android_ver"]
    # Вход токеном оператора не сообщает: остаётся тот, что был у записи.
    assert stored["operator_id"] == "1"
    assert entry.data[CONF_OPERATOR_ID] == "1"


async def test_reauth_by_sms_keeps_device_and_takes_new_operator(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Вход по SMS обновляет оператора из ответа, но не устройство."""
    entry = _existing_entry(hass, access_token="OLD_AT")
    mock_api.query_contracts = AsyncMock(return_value={"contracts": [_CONTRACT]})
    mock_api.verify_sms_code = AsyncMock(
        return_value={"accessToken": "AT", "refreshToken": "RT", "operatorId": 5}
    )

    result = await entry.start_reauth_flow(hass)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: str(_CONTRACT["subscriberId"])}
    )
    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_SMS: "1234"}
        )
        await hass.async_block_till_done()

    assert result["reason"] == "reauth_successful"
    stored = json.loads(entry.data[CONF_USER_AGENT])
    assert stored["uuid"] == _STORED_UA["uuid"]
    assert stored["phone_model"] == _STORED_UA["phone_model"]
    assert stored["operator_id"] == "5"
    assert entry.data[CONF_OPERATOR_ID] == "5"


# ─── ServicePipe / WAF (A-92) ───────────────────────────────────────────────


async def test_waf_blocked_shown_on_login_phone(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """WAF на вводе телефона показывает ошибку waf_blocked."""
    mock_api.query_contracts = AsyncMock(side_effect=ValueError("waf_blocked"))

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "user"
    assert result["errors"] == {CONF_PHONE: "waf_blocked"}


async def test_waf_blocked_shown_on_access_token(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """WAF на вводе токена (query_login_subscriber) показывает ошибку waf_blocked."""
    mock_api.query_login_subscriber = AsyncMock(side_effect=ValueError("waf_blocked"))

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER, "show_advanced_options": True}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "PASTED_TOKEN"}}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "user"
    assert result["errors"] == {CONF_PHONE: "waf_blocked"}


async def test_waf_blocked_shown_on_password_step(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """WAF на шаге пароля показывает ошибку waf_blocked."""
    mock_api.verify_password = AsyncMock(side_effect=ValueError("waf_blocked"))

    result = await _to_password_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "secret"}
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "password"
    assert result["errors"] == {CONF_PASSWORD: "waf_blocked"}


async def test_waf_blocked_shown_on_contract_and_sms_steps(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """WAF при запросе SMS и при проверке SMS-кода показывает waf_blocked."""
    mock_api.request_sms_code = AsyncMock(side_effect=ValueError("waf_blocked"))
    result = await _to_contract_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: "2000002"}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "contract"
    assert result["errors"] == {CONF_CONTRACT: "waf_blocked"}

    mock_api.request_sms_code = AsyncMock(return_value=None)
    mock_api.verify_sms_code = AsyncMock(side_effect=ValueError("waf_blocked"))
    result = await _to_sms_step(hass, mock_api)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: "1234"}
    )
    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "sms"
    assert result["errors"] == {CONF_SMS: "waf_blocked"}


def test_waf_blocked_key_is_translated() -> None:
    """Ключ waf_blocked переведён во всех трёх файлах переводов."""
    import json
    import pathlib

    base = (
        pathlib.Path(__file__).resolve().parent.parent
        / "custom_components/elektronny_gorod"
    )
    for name in ("strings.json", "translations/ru.json", "translations/en.json"):
        data = json.loads((base / name).read_text(encoding="utf-8"))
        assert data["config"]["error"].get("waf_blocked"), (
            f"{name}: отсутствует перевод waf_blocked"
        )



# ─── Бренд приложения по оператору договора (A-156) ─────────────────────────


def _ua_brand(agent) -> str:
    """Поле бренда в User-Agent клиента."""
    return str(agent).split(" | ")[2]


@pytest.mark.parametrize(("operator_id", "brand"), [(1, "ntk"), (3, "erth")])
async def test_sms_login_presents_the_app_of_the_contract_operator(
    hass: HomeAssistant, mock_api: MagicMock, mock_setup_entry, operator_id, brand
) -> None:
    """SMS по договору Дом.ру уже просит «Умный Дом.ру», и запись им остаётся."""
    contract = {**_CONTRACT, "operatorId": operator_id}
    mock_api.query_contracts.return_value = {"password": False, "contracts": [contract]}
    mock_api.verify_sms_code.return_value = {**_AUTH, "operatorId": operator_id}
    brands_at_sms_request: list[str] = []

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    flow = hass.config_entries.flow._progress[result["flow_id"]]
    mock_api.request_sms_code.side_effect = lambda *_: brands_at_sms_request.append(
        _ua_brand(flow.user_agent)
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: "2000002"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_SMS: "1234"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "skip_go2rtc"}
    )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert brands_at_sms_request == [brand]
    assert json.loads(result["data"][CONF_USER_AGENT])["brand"] == brand


@pytest.mark.parametrize(("operator_id", "brand"), [(1, "ntk"), (5, "erth")])
async def test_password_login_stores_the_app_of_the_operator(
    hass: HomeAssistant, mock_api: MagicMock, mock_setup_entry, operator_id, brand
) -> None:
    mock_api.query_contracts.return_value = {"password": True}
    mock_api.verify_password.return_value = {**_AUTH, "operatorId": operator_id}

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PASSWORD: "hunter2"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"next_step_id": "skip_go2rtc"}
    )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert json.loads(result["data"][CONF_USER_AGENT])["brand"] == brand


async def test_reauth_on_domru_contract_switches_app_but_keeps_device(
    hass: HomeAssistant, mock_api: MagicMock
) -> None:
    """Повторный вход оператором Дом.ру меняет приложение, не устройство."""
    entry = _existing_entry(hass, access_token="OLD_AT")
    mock_api.query_contracts = AsyncMock(return_value={"contracts": [_CONTRACT]})
    mock_api.verify_sms_code = AsyncMock(return_value={**_AUTH, "operatorId": 5})

    result = await entry.start_reauth_flow(hass)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_PHONE: "+79990000000"}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_CONTRACT: str(_CONTRACT["subscriberId"])}
    )
    with patch.object(
        hass.config_entries, "async_reload", new=AsyncMock(return_value=True)
    ):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_SMS: "1234"}
        )
        await hass.async_block_till_done()

    assert result["reason"] == "reauth_successful"
    stored = json.loads(entry.data[CONF_USER_AGENT])
    assert stored["brand"] == "erth"
    assert stored["uuid"] == _STORED_UA["uuid"]
    assert stored["phone_model"] == _STORED_UA["phone_model"]
