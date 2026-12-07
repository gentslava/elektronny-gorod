"""Бренд приложения записи при загрузке: решение и его сохранение (A-156).

Запись абонента Дом.ру представляется «Умным Дом.ру», Электронного
города — «Моим Домом». Оператор берётся из ответа входа, а у записи,
добавленной готовым токеном (`operator_id="null"`), — из `operatorId`
адресов. Устройство (uuid, модель, аккаунт) при этом не меняется.
"""
from __future__ import annotations

import json
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.elektronny_gorod.const import (
    CONF_ACCESS_TOKEN,
    CONF_OPERATOR_ID,
    CONF_REFRESH_TOKEN,
    CONF_USER_AGENT,
    DOMAIN,
)
from custom_components.elektronny_gorod.user_agent import UserAgent

_UUID = "00000000-0000-4000-8000-000000000001"


def _stored_agent(operator_id: str, brand: str | None = None) -> dict[str, Any]:
    agent = UserAgent()
    agent.uuid = _UUID
    agent.operator_id = operator_id
    stored = agent.json()
    # Записи до A-156 поля `brand` не хранят вовсе.
    if brand is None:
        stored.pop("brand")
    else:
        stored["brand"] = brand
    return stored


async def _setup(
    hass, operator_id: str, place_operators: list[int], brand: str | None = None
) -> tuple[MagicMock, MockConfigEntry]:
    entry = MockConfigEntry(
        domain=DOMAIN,
        version=3,
        unique_id="test_unique_subscriber_S1",
        data={
            CONF_ACCESS_TOKEN: "AT",
            CONF_REFRESH_TOKEN: "RT",
            CONF_OPERATOR_ID: operator_id,
            CONF_USER_AGENT: json.dumps(_stored_agent(operator_id, brand)),
            "account_id": "AS1",
            "subscriber_id": "S1",
            "use_go2rtc": False,
            "go2rtc_base_url": "http://127.0.0.1:1984",
            "go2rtc_rtsp_host": "127.0.0.1",
            # Разовая миграция видимости уже прошла: иначе её запись в
            # `entry.data` перезагрузила бы запись и спрятала нашу.
            "visibility_migration_v2": True,
        },
    )
    entry.add_to_hass(hass)
    places = [
        {
            "subscriber": {"id": "S1", "accountId": "AS1", "name": "Test"},
            "place": {"id": str(1000 + i), "address": "addr", "operatorId": op},
        }
        for i, op in enumerate(place_operators)
    ]
    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.query_places = AsyncMock(return_value=places)
        api.query_balance = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_dnd_settings = AsyncMock(return_value=[])
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return cls, entry


@pytest.mark.parametrize(
    ("operator_id", "place_operators", "expected"),
    [
        ("1", [1], "ntk"),
        ("2", [2], "erth"),
        ("74", [74], "erth"),
        # Готовый токен: оператор из адресов.
        ("null", [3], "erth"),
        ("null", [1, 1], "ntk"),
    ],
)
async def test_brand_is_settled_and_stored_without_reload(
    hass, operator_id: str, place_operators: list[int], expected: str
) -> None:
    cls, entry = await _setup(hass, operator_id, place_operators)

    stored = json.loads(entry.data[CONF_USER_AGENT])
    assert stored["brand"] == expected
    assert entry.runtime_data.user_agent.brand.code == expected
    # Устройство осталось прежним: меняется только приложение.
    assert stored["uuid"] == _UUID
    assert stored["operator_id"] == operator_id
    # Сохранение бренда не перезагружает запись.
    assert cls.call_count == 1


async def test_unknown_operator_with_mixed_places_keeps_my_home(hass) -> None:
    """Адреса разных операторов не решают за запись: она остаётся «Мой Дом»."""
    _, entry = await _setup(hass, "null", [1, 3])

    assert "brand" not in json.loads(entry.data[CONF_USER_AGENT])
    assert str(entry.runtime_data.user_agent).split(" | ")[2] == "ntk"


async def test_operator_of_the_contract_overrides_stored_brand(hass) -> None:
    """Перевход на договор другого оператора переводит запись на его приложение."""
    _, entry = await _setup(hass, "1", [1], brand="erth")

    assert json.loads(entry.data[CONF_USER_AGENT])["brand"] == "ntk"


async def test_stored_brand_is_used_when_operator_is_unknown(hass) -> None:
    """Готовый токен и адресов нет: остаётся решённое раньше."""
    _, entry = await _setup(hass, "null", [], brand="erth")

    assert entry.runtime_data.user_agent.brand.code == "erth"
