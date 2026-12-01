"""Сущности и архив камер соседних подъездов (#117).

Данные координатора — в `test_neighbor_cameras.py`; здесь то, что из них
получается в Home Assistant: устройство, сущность и дерево архива. Ответы
оператора синтетические.
"""
from __future__ import annotations

from dataclasses import replace
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.elektronny_gorod.const import DOMAIN

from test_neighbor_cameras import (
    _NEIGHBOR_AC,
    _NEIGHBOR_CAM,
    _NEIGHBOR_NAME,
    _PLACE,
    _neighbor,
    _sections,
)
from test_operator_failures import _make_config_entry


# ─── Сущности ────────────────────────────────────────────────────────────────


@pytest.fixture
def neighbor_api():
    from custom_components.elektronny_gorod.api import HistoryPage

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as mock_cls:
        api = mock_cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = MagicMock()
        api.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": _PLACE, "address": "ул. Тестовая 1"},
        }])
        api.query_balance = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[{
            "id": 2001,
            "name": "Домофон",
            "entrances": [{
                "id": 3001,
                "name": "Подъезд",
                "externalCameraId": 111,
                "allowOpen": True,
            }],
        }])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=_sections(_neighbor()))
        api.query_screens_settings = AsyncMock(return_value={"screens": []})
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_events = AsyncMock(
            return_value=HistoryPage(events=(), number=0, last=True)
        )
        api.query_camera_events = AsyncMock(return_value=())
        yield api


async def test_neighbor_is_its_own_device_under_the_place(
    hass: HomeAssistant, neighbor_api
) -> None:
    """Камера соседа — своё устройство под адресом, без замка и событий.

    Устройство своего подъезда она не трогает: на нём остаются замок и вызов.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    entity_id = ent_reg.async_get_entity_id(
        "camera", DOMAIN, f"{DOMAIN}_camera_{_NEIGHBOR_CAM}"
    )
    assert entity_id is not None
    device = dev_reg.async_get(ent_reg.async_get(entity_id).device_id)
    place = dev_reg.async_get_device_by_identifier(
        (DOMAIN, f"place_{_PLACE}"), entry.entry_id
    )
    assert device.identifiers == {(DOMAIN, f"camera_{_NEIGHBOR_CAM}")}
    assert device.model == "Neighbor Entrance Camera"
    assert device.name == _NEIGHBOR_NAME
    assert device.via_device_id == place.id

    on_device = [
        e.entity_id
        for e in er.async_entries_for_device(ent_reg, device.id, include_disabled_entities=True)
    ]
    assert on_device == [entity_id], on_device
    # Ни одна сущность не завела устройство с номером домофона соседа.
    assert not [
        d for d in dr.async_entries_for_config_entry(dev_reg, entry.entry_id)
        if any(str(_NEIGHBOR_AC) in ident for _, ident in d.identifiers)
    ]


async def test_neighbor_found_later_gets_an_entity(
    hass: HomeAssistant, neighbor_api
) -> None:
    """Сосед, появившийся после setup, получает сущность без перезагрузки записи."""
    neighbor_api.query_sections.return_value = []
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    ent_reg = er.async_get(hass)
    uid = f"{DOMAIN}_camera_{_NEIGHBOR_CAM}"
    assert ent_reg.async_get_entity_id("camera", DOMAIN, uid) is None

    neighbor_api.query_sections.return_value = _sections(_neighbor())
    await entry.runtime_data.async_refresh()
    await hass.async_block_till_done()

    assert ent_reg.async_get_entity_id("camera", DOMAIN, uid) is not None


async def test_neighbor_hidden_in_app_is_hidden_by_the_integration(
    hass: HomeAssistant, neighbor_api
) -> None:
    """Скрытый в приложении сосед скрыт тем же механизмом, что и остальные камеры."""
    neighbor_api.query_screens_settings.return_value = {"screens": [{
        "type": "NEIGHBOR_CAMERAS",
        "entities": [],
        "hidden": [{"id": _NEIGHBOR_AC, "type": "NEIGHBORING_ENTRANCE"}],
    }]}
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    ent_reg = er.async_get(hass)
    entity_id = ent_reg.async_get_entity_id(
        "camera", DOMAIN, f"{DOMAIN}_camera_{_NEIGHBOR_CAM}"
    )
    assert entity_id is not None
    assert ent_reg.async_get(entity_id).hidden_by is er.RegistryEntryHider.INTEGRATION


@pytest.mark.parametrize("hidden", [None, {"id": 1}, "x"], ids=["null", "object", "string"])
async def test_neighbor_hidden_in_app_stays_hidden_when_its_section_drifts(
    hass: HomeAssistant, neighbor_api, hidden: Any
) -> None:
    """`hidden` раздела соседей не список — дрейф, а не «ничего не скрыто» (A-116).

    Иначе на следующем setup `_sync_visibility` снял бы скрытие, выставленное
    интеграцией по приложению, и стёр бы маркеры пользовательского выбора.
    """
    neighbor_api.query_screens_settings.return_value = {"screens": [{
        "type": "NEIGHBOR_CAMERAS",
        "entities": [],
        "hidden": [{"id": _NEIGHBOR_AC, "type": "NEIGHBORING_ENTRANCE"}],
    }]}
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    ent_reg = er.async_get(hass)
    entity_id = ent_reg.async_get_entity_id(
        "camera", DOMAIN, f"{DOMAIN}_camera_{_NEIGHBOR_CAM}"
    )
    assert ent_reg.async_get(entity_id).hidden_by is er.RegistryEntryHider.INTEGRATION

    neighbor_api.query_screens_settings.return_value = {"screens": [{
        "type": "NEIGHBOR_CAMERAS", "entities": [], "hidden": hidden,
    }]}
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()

    assert ent_reg.async_get(entity_id).hidden_by is er.RegistryEntryHider.INTEGRATION


async def test_public_camera_listed_as_neighbor_keeps_history_and_archive(
    hass: HomeAssistant, neighbor_api
) -> None:
    """Общедомовая камера, попавшая и в секцию соседей, остаётся общедомовой.

    Сущность истории движения и архив — как у общедомовой, даже если
    сосед без `videoDownloadAvailable`.
    """
    from custom_components.elektronny_gorod.history import camera_history_unique_id

    from test_media_source import _item, _source

    neighbor_api.query_public_cameras.return_value = [
        {"id": "x", "externalCameraId": _NEIGHBOR_CAM, "name": "Двор"},
    ]
    neighbor_api.query_sections.return_value = _sections(
        _neighbor(videoDownloadAvailable=False)
    )
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    ent_reg = er.async_get(hass)
    camera_id = ent_reg.async_get_entity_id(
        "camera", DOMAIN, f"{DOMAIN}_camera_{_NEIGHBOR_CAM}"
    )
    device = dr.async_get(hass).async_get(ent_reg.async_get(camera_id).device_id)
    assert device.model == "Public Camera"
    assert ent_reg.async_get_entity_id(
        "event", DOMAIN, camera_history_unique_id(_NEIGHBOR_CAM)
    ) is not None
    place = await _source(hass).async_browse_media(
        _item(hass, f"{entry.entry_id}/{_PLACE}")
    )
    assert "Двор" in [child.title for child in place.children]


# ─── Архив ───────────────────────────────────────────────────────────────────


def _media_entry(hass: HomeAssistant, cameras: list[dict[str, Any]], events=()):
    from test_media_source import _coordinator as media_coordinator, _entry

    return _entry(hass, media_coordinator(cameras=cameras, events=events))


def _neighbor_camera(**overrides: Any) -> dict[str, Any]:
    camera = {
        "id": _NEIGHBOR_CAM,
        "name": _NEIGHBOR_NAME,
        "place_id": "1001",
        "neighbor_access_control_id": _NEIGHBOR_AC,
        "source": "neighbor",
        "archive": True,
        "hidden": False,
    }
    camera.update(overrides)
    return camera


async def test_neighbor_archive_follows_video_download_flag(hass: HomeAssistant) -> None:
    """В архиве — только сосед с `videoDownloadAvailable`, как в приложении."""
    from test_media_source import _item, _source

    entry = _media_entry(hass, [
        _neighbor_camera(),
        _neighbor_camera(id="CAM-N2", name="Без архива", archive=False),
    ])

    result = await _source(hass).async_browse_media(_item(hass, f"{entry.entry_id}/1001"))

    assert [child.title for child in result.children] == [_NEIGHBOR_NAME]
    camera = await _source(hass).async_browse_media(
        _item(hass, f"{entry.entry_id}/1001/{_NEIGHBOR_CAM}")
    )
    assert len(camera.children) == 7
    from homeassistant.components.media_player import BrowseError

    with pytest.raises(BrowseError):
        await _source(hass).async_browse_media(_item(hass, f"{entry.entry_id}/1001/CAM-N2"))


async def test_neighbor_clip_resolves_like_a_public_one(hass: HomeAssistant) -> None:
    """Клип соседа открывается тем же путём, что клип общедомовой камеры."""
    from test_media_source import _day_str, _event, _item, _source

    event = replace(_event(event_id="3001"), camera_id=_NEIGHBOR_CAM)
    entry = _media_entry(hass, [_neighbor_camera()], events=(event,))
    identifier = f"{entry.entry_id}/1001/{_NEIGHBOR_CAM}/{_day_str()}/3001"

    play = await _source(hass).async_resolve_media(_item(hass, identifier))

    assert play.mime_type == "video/mp4"
    assert play.url.startswith(f"/api/elektronny_gorod/clips/{entry.entry_id}/3001?t=")
