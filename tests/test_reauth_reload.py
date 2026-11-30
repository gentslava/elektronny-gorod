"""Повторный вход перезагружает запись ровно один раз и без жалобы ядра.

У записи есть update listener (`async_update_options`): он сам перезагружает
загруженную запись, когда меняются её данные. `async_update_reload_and_abort`
поверх него ставил в очередь вторую перезагрузку, а ядро писало в журнал
`Detected that custom integration ... has an update listener and should use
it for scheduling a reload`. Обратная ошибка не лучше: слушатель с включённым
go2rtc применяет политику публикации без перезагрузки, и если бы повторный
вход положился на него целиком, координатор остался бы со старым токеном.

Перезагрузка считается по числу созданных клиентов оператора: каждый setup
записи создаёт координатор, а тот — свой клиент.
"""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import Generator
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from aiohttp import ClientError, ClientResponse
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.elektronny_gorod import _FCM_DATA
from custom_components.elektronny_gorod.const import (
    CONF_ACCESS_TOKEN,
    CONF_ACCOUNT_ID,
    CONF_ADVANCED,
    CONF_FCM_CREDENTIALS,
    CONF_GO2RTC_KEEP_WARM,
    CONF_OPERATOR_ID,
    CONF_REFRESH_TOKEN,
    CONF_SUBSCRIBER_ID,
    CONF_USER_AGENT,
    DOMAIN,
    STREAM_MANAGER_DATA,
)
from custom_components.elektronny_gorod.user_agent import UserAgent

_PROFILE = {"subscriber": {"name": "Test", "accountId": "A1", "id": "S1"}}


def _unauthorized() -> ClientError:
    response = MagicMock(spec=ClientResponse)
    response.status = 401
    return ClientError(response)


@pytest.fixture
def operator() -> Generator[MagicMock, None, None]:
    """Клиент оператора для координатора; `call_count` — число setup записи."""
    from custom_components.elektronny_gorod.api import HistoryPage

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as api_cls:
        api = api_cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = MagicMock()
        api.query_places = AsyncMock(
            return_value=[{
                "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
                "place": {"id": "P1", "address": "addr"},
            }]
        )
        api.query_balance = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_screens_settings = AsyncMock(return_value={"screens": []})
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_events = AsyncMock(
            return_value=HistoryPage(events=(), number=0, last=True)
        )
        yield api_cls


@pytest.fixture
def login() -> Generator[MagicMock, None, None]:
    """Клиент оператора для config flow: профиль того же аккаунта."""
    with patch(
        "custom_components.elektronny_gorod.config_flow.ElektronnyGorodAPI"
    ) as api_cls:
        api_cls.return_value.query_profile = AsyncMock(return_value=_PROFILE)
        yield api_cls


def _entry(
    *, use_go2rtc: bool, access_token: str = "STALE", refresh_token: str | None = "R1"
) -> MockConfigEntry:
    user_agent = UserAgent()
    user_agent.operator_id = "1"
    user_agent.account_id = "A1"
    return MockConfigEntry(
        domain=DOMAIN,
        version=3,
        title="Test (A1)",
        data={
            CONF_NAME: "Test (A1)",
            CONF_ACCOUNT_ID: "A1",
            CONF_SUBSCRIBER_ID: "S1",
            CONF_ACCESS_TOKEN: access_token,
            CONF_REFRESH_TOKEN: refresh_token,
            CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(user_agent.json()),
            "visibility_migration_v2": True,
            "use_go2rtc": use_go2rtc,
            "go2rtc_base_url": "http://127.0.0.1:1984",
            "go2rtc_rtsp_host": "127.0.0.1",
        },
    )


async def _loaded_entry(
    hass: HomeAssistant, *, use_go2rtc: bool, **data: str | None
) -> MockConfigEntry:
    entry = _entry(use_go2rtc=use_go2rtc, **data)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.LOADED
    assert entry.update_listeners, "без слушателя проверка не о том"
    return entry


async def _reauth(hass: HomeAssistant, entry: MockConfigEntry, token: str):
    result = await entry.start_reauth_flow(hass)
    assert result["step_id"] == "reauth_confirm"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: token}}
    )
    await hass.async_block_till_done()
    return result


def _listener_reports(caplog: pytest.LogCaptureFixture) -> list[str]:
    return [
        record.getMessage()
        for record in caplog.records
        if record.name == "homeassistant.helpers.frame"
        and "update listener" in record.getMessage()
    ]


@pytest.mark.parametrize("use_go2rtc", [False, True], ids=["direct", "go2rtc"])
async def test_reauth_of_loaded_entry_reloads_once(
    hass: HomeAssistant,
    operator: MagicMock,
    login: MagicMock,
    caplog: pytest.LogCaptureFixture,
    use_go2rtc: bool,
) -> None:
    """Загруженная запись после входа поднимается один раз и с новым токеном.

    С go2rtc слушатель обычно обходится без перезагрузки; с новым токеном
    так нельзя — иначе координатор продолжит ходить со старым.
    """
    caplog.set_level(logging.WARNING)
    entry = await _loaded_entry(hass, use_go2rtc=use_go2rtc)
    if use_go2rtc:
        assert hass.data[STREAM_MANAGER_DATA][entry.entry_id]._started
    setups = operator.call_count

    result = await _reauth(hass, entry, "FRESH")

    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_ACCESS_TOKEN] == "FRESH"
    assert operator.call_count - setups == 1, "перезагрузок не одна"
    assert entry.state is ConfigEntryState.LOADED
    assert not _listener_reports(caplog)


async def test_reauth_with_unchanged_data_still_reloads(
    hass: HomeAssistant,
    operator: MagicMock,
    login: MagicMock,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Вход с теми же данными тоже перезагружает запись.

    Ядро не зовёт слушатель, если запись не изменилась, а координатор после
    отказа в токене больше не опрашивает оператора — запись без перезагрузки
    так и осталась бы неработающей.
    """
    caplog.set_level(logging.WARNING)
    entry = await _loaded_entry(hass, use_go2rtc=False)
    await _reauth(hass, entry, "FRESH")
    setups = operator.call_count

    result = await _reauth(hass, entry, "FRESH")

    assert result["reason"] == "reauth_successful"
    assert operator.call_count - setups == 1
    assert not _listener_reports(caplog)


async def test_reauth_of_entry_that_failed_setup_loads_it(
    hass: HomeAssistant,
    operator: MagicMock,
    login: MagicMock,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Запись, упавшая на отказе в токене, после входа загружается.

    Слушателя у неё нет: setup не дошёл до его регистрации. Перезагружать
    некому, кроме самого flow.
    """
    caplog.set_level(logging.WARNING)
    entry = _entry(use_go2rtc=False)
    entry.add_to_hass(hass)
    places = operator.return_value.query_places.return_value
    operator.return_value.query_places = AsyncMock(side_effect=_unauthorized())
    assert not await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.SETUP_ERROR
    assert not entry.update_listeners
    operator.return_value.query_places = AsyncMock(return_value=places)
    setups = operator.call_count

    result = await _reauth(hass, entry, "FRESH")

    assert result["reason"] == "reauth_successful"
    assert operator.call_count - setups == 1
    assert entry.state is ConfigEntryState.LOADED
    assert not _listener_reports(caplog)


async def test_adding_the_same_account_again_leaves_the_entry_alone(
    hass: HomeAssistant,
    operator: MagicMock,
    login: MagicMock,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Повторное добавление того же аккаунта не трогает загруженную запись.

    Прежний путь в обход reauth дописывал в запись новый токен и
    перезагружал её. Теперь это abort `already_configured`: ни данных, ни
    перезагрузки — починка только через нативный reauth.
    """
    caplog.set_level(logging.WARNING)
    entry = await _loaded_entry(hass, use_go2rtc=False)
    stored = dict(entry.data)
    setups = operator.call_count

    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "FRESH"}}
    )
    await hass.async_block_till_done()

    assert result["type"] == FlowResultType.ABORT
    assert result["reason"] == "already_configured"
    assert dict(entry.data) == stored
    assert len(hass.config_entries.async_entries(DOMAIN)) == 1
    assert operator.call_count == setups, "запись перезагружена"
    assert entry.state is ConfigEntryState.LOADED
    assert not _listener_reports(caplog)


async def test_reauth_with_same_token_after_auth_failure_reloads_once(
    hass: HomeAssistant,
    operator: MagicMock,
    login: MagicMock,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Тот же токен после отказа поднимает запись, даже если сменилось лишь имя.

    Запись настроена токеном, без refresh-токена, с go2rtc. Координатор
    остановился на отказе в токене: после `ConfigEntryAuthFailed` ядро не
    планирует следующий опрос. Пользователь вводит тот же токен, профиль его
    принимает, а оператор успел переименовать абонента. Данные изменились
    одним именем — flow оставляет перезагрузку слушателю, а учётные данные
    у слушателя прежние. Без перезагрузки запись так и не опрашивала бы
    оператора, хотя повторный вход объявлен успешным.
    """
    caplog.set_level(logging.WARNING)
    entry = await _loaded_entry(
        hass, use_go2rtc=True, access_token="TOKEN", refresh_token=None
    )
    assert hass.data[STREAM_MANAGER_DATA][entry.entry_id]._started
    api = operator.return_value
    places = api.query_places.return_value
    api.query_places = AsyncMock(side_effect=_unauthorized())
    await entry.runtime_data.async_refresh()
    await hass.async_block_till_done()
    assert not entry.runtime_data.last_update_success
    api.query_places = AsyncMock(return_value=places)
    login.return_value.query_profile = AsyncMock(
        return_value={"subscriber": {"name": "Renamed", "accountId": "A1", "id": "S1"}}
    )
    setups = operator.call_count

    result = await _reauth(hass, entry, "TOKEN")

    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_NAME] == "Renamed (A1)"
    assert operator.call_count - setups == 1, "перезагрузок не одна"
    assert entry.state is ConfigEntryState.LOADED
    assert entry.runtime_data.last_update_success
    assert not _listener_reports(caplog)


async def test_go2rtc_policy_during_outage_is_applied_without_reload(
    hass: HomeAssistant, operator: MagicMock
) -> None:
    """Сбой связи с оператором не отнимает у go2rtc применение на лету.

    Перезагрузку слушатель ставит координатору, остановленному отказом в
    токене. Обычный сбой опроса не таков: следующий опрос ядро запланирует
    само, и смена политики публикации по-прежнему обходится без перезагрузки.
    """
    entry = await _loaded_entry(hass, use_go2rtc=True)
    operator.return_value.query_places = AsyncMock(side_effect=ClientError())
    await entry.runtime_data.async_refresh()
    assert not entry.runtime_data.last_update_success
    setups = operator.call_count

    hass.config_entries.async_update_entry(
        entry, options={**entry.options, CONF_GO2RTC_KEEP_WARM: True}
    )
    await hass.async_block_till_done()

    assert operator.call_count == setups
    assert entry.state is ConfigEntryState.LOADED


@pytest.mark.parametrize("use_go2rtc", [False, True], ids=["direct", "go2rtc"])
async def test_fcm_keys_written_during_reload_do_not_reload_again(
    hass: HomeAssistant,
    operator: MagicMock,
    login: MagicMock,
    caplog: pytest.LogCaptureFixture,
    use_go2rtc: bool,
) -> None:
    """Ключи FCM, записанные посреди перезагрузки, не ставят вторую.

    Выгрузка ждёт остановки потоков архива, а FCM-клиент останавливает
    только потом, и в это время он ещё может прислать новые ключи. Запись в
    `entry.data` снова будит слушатель; старый координатор держит токен до
    входа, и слушатель ставил вторую перезагрузку — ядро не отбрасывает её,
    а выполняет за первой. Ключи при этом должны сохраниться: следующий
    setup возьмёт их, а не зарегистрирует новое устройство у Google.
    """
    caplog.set_level(logging.WARNING)
    entry = await _loaded_entry(hass, use_go2rtc=use_go2rtc)
    fcm_listener = hass.data[_FCM_DATA][entry.entry_id]
    setups = operator.call_count
    archive_stop_entered = asyncio.Event()
    release_archive_stop = asyncio.Event()

    async def slow_archive_stop(_hass: HomeAssistant, _entry_id: str) -> None:
        archive_stop_entered.set()
        await release_archive_stop.wait()

    with patch(
        "custom_components.elektronny_gorod.media_source.async_stop_archive_streams",
        side_effect=slow_archive_stop,
    ):
        result = await entry.start_reauth_flow(hass)
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADVANCED: {CONF_ACCESS_TOKEN: "FRESH"}}
        )
        await asyncio.wait_for(archive_stop_entered.wait(), timeout=5)
        fcm_listener._on_credentials_updated({"fcm": "NEW_KEYS"})
        release_archive_stop.set()
        await hass.async_block_till_done()

    assert result["reason"] == "reauth_successful"
    assert entry.data[CONF_FCM_CREDENTIALS] == {"fcm": "NEW_KEYS"}
    assert operator.call_count - setups == 1, "перезагрузок не одна"
    assert entry.state is ConfigEntryState.LOADED
    assert not _listener_reports(caplog)


async def test_go2rtc_policy_after_recovered_auth_failure_is_applied_without_reload(
    hass: HomeAssistant, operator: MagicMock
) -> None:
    """Отказ в токене, после которого опрос снова успешен, перезагрузку не держит.

    Признак `auth_failed` описывает только последний опрос: ядро не
    сбрасывает `last_exception` при успехе, поэтому одна проверка типа
    исключения навсегда помнила бы старый отказ, и любая смена политики
    go2rtc перезагружала бы запись. Здесь опрос поднял ручной refresh после
    отказа (как сделал бы ремонт или «Обновить»), и политика публикации
    применяется на лету.
    """
    entry = await _loaded_entry(hass, use_go2rtc=True)
    api = operator.return_value
    places = api.query_places.return_value
    api.query_places = AsyncMock(side_effect=_unauthorized())
    await entry.runtime_data.async_refresh()
    await hass.async_block_till_done()
    assert entry.runtime_data.auth_failed
    api.query_places = AsyncMock(return_value=places)
    await entry.runtime_data.async_refresh()
    await hass.async_block_till_done()
    assert entry.runtime_data.last_update_success
    setups = operator.call_count

    hass.config_entries.async_update_entry(
        entry, options={**entry.options, CONF_GO2RTC_KEEP_WARM: True}
    )
    await hass.async_block_till_done()

    assert operator.call_count == setups, "запись перезагружена"
    assert entry.state is ConfigEntryState.LOADED
