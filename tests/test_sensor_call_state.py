"""Тесты `sensor.*_call_state` (sensor.py).

Сущность push-driven: слушает bus-событие `EVENT_CALL_STATE` (его шлёт
DoorbellCallController). Проверяем без SIP — ручным `hass.bus.async_fire`:
- одна сущность на домофон (P1/AC1), дефолт `idle`;
- состояние и атрибуты отражаются при совпадении place/AC;
- payload для чужого AC игнорируется;
- `started_at` ставится на `active` и снимается на `ended`.
"""
from __future__ import annotations

import json
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from custom_components.elektronny_gorod.const import (
    CONF_ACCESS_TOKEN,
    CONF_OPERATOR_ID,
    CONF_REFRESH_TOKEN,
    CONF_USER_AGENT,
    DOMAIN,
    EVENT_CALL_STATE,
)
from custom_components.elektronny_gorod.sensor import call_state_unique_id
from custom_components.elektronny_gorod.sip.call_controller import _IDLE_RESET_SEC
from custom_components.elektronny_gorod.user_agent import UserAgent

_UID = "elektronny_gorod_call_state_P1_AC1"


@pytest.fixture
def mock_api():
    """Mock API: 1 place, 1 AC с 1 entrance → coordinator.data['locks'] = 1 lock."""
    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as mock_cls:
        inst = mock_cls.return_value
        inst.http = AsyncMock()
        inst.http.user_agent = AsyncMock()
        inst.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": "P1", "address": {"apartment": "57", "house": "20"}},
        }])
        inst.query_balance = AsyncMock(return_value={})
        inst.query_access_controls = AsyncMock(return_value=[{
            "id": "AC1",
            "name": "Door",
            "entrances": [{
                "id": "E1", "externalCameraId": 100, "name": "Подъезд 1", "allowOpen": True,
            }],
        }])
        inst.query_cameras = AsyncMock(return_value=[])
        inst.query_sections = AsyncMock(return_value=[])
        inst.query_public_cameras = AsyncMock(return_value=[])
        inst.query_screens_settings = AsyncMock(return_value={"screens": []})
        inst.query_dnd_settings = AsyncMock(return_value=[])
        yield mock_cls


def _entry() -> MockConfigEntry:
    ua = UserAgent()
    ua.operator_id = "1"
    return MockConfigEntry(
        domain=DOMAIN, version=3, unique_id="test_S1", title="Test",
        data={
            CONF_ACCESS_TOKEN: "T1", CONF_REFRESH_TOKEN: "R1", CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(ua.json()),
            "account_id": "A1", "subscriber_id": "S1", "use_go2rtc": False,
            "go2rtc_base_url": "http://127.0.0.1:1984", "go2rtc_rtsp_host": "127.0.0.1",
        },
    )


async def _setup(hass: HomeAssistant) -> str:
    entry = _entry()
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    entity_id = er.async_get(hass).async_get_entity_id("sensor", DOMAIN, _UID)
    assert entity_id is not None, "call_state sensor не создан"
    return entity_id


async def test_call_state_entity_created(hass: HomeAssistant, mock_api):
    """Одна call_state-сущность на домофон создаётся из coordinator.data['locks']."""
    entity_id = await _setup(hass)
    assert hass.states.get(entity_id) is not None


async def test_default_idle(hass: HomeAssistant, mock_api):
    """До любого вызова состояние = idle (не unknown/unavailable)."""
    entity_id = await _setup(hass)
    assert hass.states.get(entity_id).state == "idle"


async def test_ringing_then_active_reflected(hass: HomeAssistant, mock_api):
    """EVENT_CALL_STATE для нашего домофона → state отражается."""
    entity_id = await _setup(hass)
    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "AC1", "state": "ringing",
        "call_id": "C1", "started_at": None,
    })
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).state == "ringing"

    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "AC1", "state": "active",
        "call_id": "C1", "started_at": "2026-06-25T10:00:00+00:00",
    })
    await hass.async_block_till_done()
    state = hass.states.get(entity_id)
    assert state.state == "active"
    assert state.attributes["call_id"] == "C1"
    assert state.attributes["started_at"] == "2026-06-25T10:00:00+00:00"
    assert state.attributes["intercom_name"]  # имя домофона присутствует


async def test_ended_clears_started_at(hass: HomeAssistant, mock_api):
    """На ended state=ended и started_at снимается."""
    entity_id = await _setup(hass)
    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "AC1", "state": "active",
        "call_id": "C1", "started_at": "2026-06-25T10:00:00+00:00",
    })
    await hass.async_block_till_done()
    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "AC1", "state": "ended",
        "call_id": "C1", "started_at": None,
    })
    await hass.async_block_till_done()
    state = hass.states.get(entity_id)
    assert state.state == "ended"
    assert state.attributes["started_at"] is None


async def test_other_ac_ignored(hass: HomeAssistant, mock_api):
    """Вызов другого домофона (AC) не меняет наше состояние."""
    entity_id = await _setup(hass)
    before = hass.states.get(entity_id).state
    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "OTHER", "state": "ringing",
        "call_id": "C9", "started_at": None,
    })
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).state == before


async def test_displaced_ringing_sensor_transitions_idle_then_can_ring_again(
    hass: HomeAssistant, mock_api
):
    """A-121: смена звонящего A→B снимает ringing с A (в idle), а следующий звонок A снова ringing."""
    from datetime import timedelta
    from homeassistant.util import dt as dt_util
    from custom_components.elektronny_gorod.sip.call_controller import DoorbellCallController

    mock_api.return_value.query_access_controls = AsyncMock(return_value=[
        {
            "id": "AC1",
            "name": "Door 1",
            "entrances": [{"id": "E1", "externalCameraId": 100, "name": "Вход 1", "allowOpen": True}],
        },
        {
            "id": "AC2",
            "name": "Door 2",
            "entrances": [{"id": "E2", "externalCameraId": 200, "name": "Вход 2", "allowOpen": True}],
        },
    ])
    eid_a = await _setup(hass)
    ent_reg = er.async_get(hass)
    eid_b = ent_reg.async_get_entity_id("sensor", DOMAIN, "elektronny_gorod_call_state_P1_AC2")
    assert eid_a is not None and eid_b is not None

    controller = DoorbellCallController(hass, mock_api.return_value, lambda: "FCMTOK")

    def _sig(ac: str, call_id: str) -> dict:
        deadline = (dt_util.utcnow() + timedelta(seconds=30)).isoformat()
        return {
            "event_type": "ring",
            "place_id": "P1",
            "access_control_id": ac,
            "attributes": {"call_id": call_id, "call_invalidated": deadline},
        }

    with patch(
        "custom_components.elektronny_gorod.sip.manager.SipManager.register_and_hold",
        AsyncMock(return_value=False),
    ):
        controller.handle_signal(_sig("AC1", "c1"))
        await hass.async_block_till_done()
        assert hass.states.get(eid_a).state == "ringing"

        controller.handle_signal(_sig("AC2", "c2"))
        await hass.async_block_till_done()
        assert hass.states.get(eid_a).state == "idle"
        assert hass.states.get(eid_b).state == "ringing"

        controller.handle_signal(_sig("AC1", "c3"))
        await hass.async_block_till_done()
        assert hass.states.get(eid_a).state == "ringing"
        assert hass.states.get(eid_b).state == "idle"
        controller._cancel_ring_timeout()


async def test_test_call_sets_test_attribute(hass: HomeAssistant, mock_api):
    """Учебный вызов помечен атрибутом `test`."""
    entity_id = await _setup(hass)
    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "AC1", "state": "ringing",
        "call_id": "T1", "started_at": None, "test": True,
    })
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).attributes["test"] is True


async def test_real_call_has_no_test_attribute(hass: HomeAssistant, mock_api):
    """Следом настоящий вызов: ключа `test` нет, а не `False`."""
    entity_id = await _setup(hass)
    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "AC1", "state": "ringing",
        "call_id": "T1", "started_at": None, "test": True,
    })
    await hass.async_block_till_done()
    hass.bus.async_fire(EVENT_CALL_STATE, {
        "place_id": "P1", "access_control_id": "AC1", "state": "ringing",
        "call_id": "C1", "started_at": None,
    })
    await hass.async_block_till_done()
    assert "test" not in hass.states.get(entity_id).attributes


async def test_test_attribute_cleared_on_idle_reset(hass: HomeAssistant, mock_api):
    """Настоящий контроллер: после учебного вызова возврат в `idle` снимает `test`."""
    entity_id = await _setup(hass)
    controller = next(iter(hass.data[f"{DOMAIN}_sip"].values()))

    controller.start_test_call("P1", "AC1")
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).state == "ringing"
    assert hass.states.get(entity_id).attributes["test"] is True

    await controller.async_hangup()
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).state == "ended"
    assert hass.states.get(entity_id).attributes["test"] is True

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=_IDLE_RESET_SEC + 1))
    await hass.async_block_till_done()
    state = hass.states.get(entity_id)
    assert state.state == "idle"
    assert "test" not in state.attributes


def test_call_state_unique_id_matches_entity():
    assert call_state_unique_id("P1", "AC1") == _UID
