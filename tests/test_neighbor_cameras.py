"""Камеры соседних подъездов из `screen-sections` (#117).

Приложение берёт их из `GET /rest/v1/places/{place_id}/screen-sections`,
секция `type: ACCESS_CONTROL_CAMERA` («Соседние подъезды»). Живой непустой
ответ не снят: форма элемента известна только из DTO APK 9.12.0
(`NeighborCameraRaw`), поэтому все ответы здесь синтетические, а
идентификаторы и имена — выдуманные.

Видео соседа строится по `externalCameraId`, как у остальных камер, а
`accessControlId` — чужой домофон, у которого нет ни замка, ни вызова. Отсюда
главный риск: перепутать его с `access_control_id` своего домофона и прилепить
камеру соседа к своему подъезду.
"""
from __future__ import annotations

import contextlib
import json
import logging
import re
from collections.abc import Iterator
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from aiohttp import ClientError, ClientResponse

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import UpdateFailed

from test_coordinator_assembly import _api, _coordinator
from test_operator_failures import _make_config_entry

_PLACE = "1000000"
_NEIGHBOR_CAM = "CAM-N1"
_NEIGHBOR_AC = 4001
_NEIGHBOR_NAME = "Соседний подъезд Тест"
_FRONT = "Соседние подъезды"
# Ключа в элементе нет вовсе: DTO его требует, но оператор не обязан.
_MISSING = object()


def _neighbor(**overrides: Any) -> dict[str, Any]:
    """Элемент секции в форме `NeighborCameraRaw` (APK 9.12.0, static)."""
    row: dict[str, Any] = {
        "accessControlId": _NEIGHBOR_AC,
        "name": _NEIGHBOR_NAME,
        "previewAvailable": True,
        "videoDownloadAvailable": True,
        "allowSlideshow": True,
        "allowVideo": True,
        "quota": 604800,
        "timeZone": 25200,
        "externalCameraId": _NEIGHBOR_CAM,
        "serviceActivated": True,
        "recordType": "CONTINUOUS",
    }
    row.update(overrides)
    return row


def _sections(*rows: Any, section_type: str = "ACCESS_CONTROL_CAMERA") -> dict:
    """Ответ `screen-sections` целиком: конверт `sections` вокруг одной секции."""
    return {"sections": [{
        "order": 1,
        "title": "Соседние подъезды",
        "type": section_type,
        "entities": list(rows),
    }]}


def _by_id(data: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {str(c["id"]): c for c in data["cameras"]}


# ─── Сборка ──────────────────────────────────────────────────────────────────


async def test_neighbor_section_gives_a_neighbor_camera(hass: HomeAssistant) -> None:
    """Элемент секции становится камерой соседа, а не домофонной камерой.

    `accessControlId` соседа лежит под своим ключом: под `access_control_id`
    камера стала бы камерой нашего домофона — устройство подъезда и видео
    вызова ищут камеру именно по этому ключу.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(query_sections=_sections(_neighbor()))

    data = await _coordinator(hass, entry, api)._async_update_data()

    api.query_sections.assert_awaited_once_with(_PLACE)
    assert data["cameras"] == [{
        "id": _NEIGHBOR_CAM,
        "name": _NEIGHBOR_NAME,
        "place_id": _PLACE,
        "neighbor_access_control_id": _NEIGHBOR_AC,
        "source": "neighbor",
        "archive": True,
        "hidden": False,
    }]


@pytest.mark.parametrize(
    ("flag", "archive"),
    [
        pytest.param(True, True, id="allowed"),
        pytest.param(False, False, id="not-allowed"),
        pytest.param("true", False, id="not-bool"),
        pytest.param(_MISSING, False, id="missing"),
    ],
)
async def test_neighbor_archive_follows_video_download_flag(
    hass: HomeAssistant, flag: Any, archive: bool
) -> None:
    """Архив соседа — только при `videoDownloadAvailable is True`.

    Флаг решает, попадёт ли камера в медиабраузер: без него приложение
    архив соседа не предлагает, и строка `"true"` разрешением не считается.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    row = {
        key: value
        for key, value in _neighbor(videoDownloadAvailable=flag).items()
        if value is not _MISSING
    }
    api = _api(query_sections=_sections(row))

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert data["cameras"][0]["archive"] is archive


async def test_numeric_external_id_becomes_a_string(hass: HomeAssistant) -> None:
    """В DTO `externalCameraId` — строка, но число не должно давать дубль.

    Тот же id из домофонного ответа приходит числом; в устранении дублей
    сравнение идёт по строке, и `unique_id` у камеры один.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(query_sections=_sections(_neighbor(externalCameraId=9001)))

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert [c["id"] for c in data["cameras"]] == ["9001"]


@pytest.mark.parametrize(
    "overrides",
    [
        pytest.param({"externalCameraId": None}, id="no-camera-id"),
        pytest.param({"externalCameraId": ""}, id="empty-camera-id"),
        pytest.param({"externalCameraId": True}, id="bool-camera-id"),
        pytest.param({"allowVideo": False}, id="video-not-allowed"),
        pytest.param({"allowVideo": _MISSING}, id="video-unknown"),
        pytest.param({"serviceActivated": False}, id="tariff-paywall"),
        pytest.param({"serviceActivated": "true"}, id="tariff-not-bool"),
    ],
)
async def test_neighbor_without_video_is_not_created(
    hass: HomeAssistant, overrides: dict[str, Any]
) -> None:
    """Без камеры, без права на видео или за тарифом — сущности нет.

    Приложение показывает такой элемент заглушкой: `externalCameraId == null`
    — «камера недоступна», `!serviceActivated` — экран «нужен тариф». В Home
    Assistant это была бы сущность, которая никогда не покажет видео.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    row = {
        key: value
        for key, value in _neighbor(**overrides).items()
        if value is not _MISSING
    }
    api = _api(query_sections=_sections(row))

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert data["cameras"] == []


@pytest.mark.parametrize(
    "sections",
    [
        pytest.param(_sections(_neighbor(), section_type="PUBLIC_CAMERAS"), id="other-type"),
        pytest.param([{"type": None, "entities": [_neighbor()]}], id="no-type"),
        pytest.param([{"type": "ACCESS_CONTROL_CAMERA", "entities": None}], id="entities-null"),
        pytest.param([{"type": "ACCESS_CONTROL_CAMERA", "entities": {"a": 1}}], id="entities-dict"),
        pytest.param([None, "x", 5], id="rows-not-dicts"),
        pytest.param(_sections(None, "x", [_neighbor()]), id="entities-not-dicts"),
    ],
)
async def test_odd_sections_do_not_break_the_place(
    hass: HomeAssistant, caplog, sections: list
) -> None:
    """Непонятная форма секции не уносит остальные камеры адреса и не жалуется.

    Другие типы секций приложение рисует по-своему, и камер соседей в них нет.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_sections=sections if isinstance(sections, dict) else {"sections": sections},
        query_public_cameras=[{"id": "p", "externalCameraId": "CAM-PUB"}],
    )

    with caplog.at_level(logging.INFO):
        data = await _coordinator(hass, entry, api)._async_update_data()

    assert [c["id"] for c in data["cameras"]] == ["CAM-PUB"]
    assert not [r for r in caplog.records if r.getMessage().startswith(_FRONT)]


@pytest.mark.parametrize(
    "failure",
    [
        pytest.param({"side_effect": ClientError("нет ответа")}, id="refusal"),
        pytest.param({"return_value": {"sections": {"a": 1}}}, id="not-a-list"),
        pytest.param({"return_value": {"sections": None}}, id="null"),
        pytest.param({"return_value": [{"type": "ACCESS_CONTROL_CAMERA"}]}, id="no-envelope"),
    ],
)
async def test_failing_sections_keep_the_other_cameras_and_say_it_once(
    hass: HomeAssistant, caplog, failure: dict[str, Any]
) -> None:
    """Отказ `screen-sections` — свой фронт: одна жалоба и одна строка о возврате.

    Камеры домофона и общедомовые от этого запроса не зависят.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_access_controls=[{
            "id": "2000",
            "name": "Калитка",
            "externalCameraId": "CAM-GATE",
            "allowOpen": True,
        }],
        query_public_cameras=[{"id": "p", "externalCameraId": "CAM-PUB"}],
    )
    api.query_sections = AsyncMock(**failure)
    coordinator = _coordinator(hass, entry, api)

    with caplog.at_level(logging.INFO):
        first = await coordinator._async_update_data()
        await coordinator._async_update_data()
        api.query_sections = AsyncMock(return_value=_sections(_neighbor()))
        recovered = await coordinator._async_update_data()

    assert [c["id"] for c in first["cameras"]] == ["CAM-GATE", "CAM-PUB"]
    assert _NEIGHBOR_CAM in _by_id(recovered)
    ours = [r.getMessage() for r in caplog.records if r.getMessage().startswith(_FRONT)]
    assert ours == [
        f"{_FRONT}: нет данных для place_id={_PLACE} ("
        f"{'ClientError' if 'side_effect' in failure else 'TypeError'})",
        f"{_FRONT}: данные снова приходят для place_id={_PLACE}",
    ], ours


# ─── Дубли ───────────────────────────────────────────────────────────────────


async def test_own_entrance_stays_an_intercom_camera(hass: HomeAssistant) -> None:
    """Свой подъезд в секции соседей остаётся камерой своего домофона.

    Иначе пропали бы связь с замком и видео вызова.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_access_controls=[{
            "id": "2000",
            "name": "Домофон",
            "entrances": [{
                "id": "3000",
                "name": "Подъезд",
                "externalCameraId": 9001,
                "allowOpen": True,
            }],
        }],
        query_sections=_sections(_neighbor(externalCameraId="9001")),
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert len(data["cameras"]) == 1
    camera = data["cameras"][0]
    assert camera["source"] == "intercom"
    assert camera["access_control_id"] == "2000"
    assert "neighbor_access_control_id" not in camera


@pytest.mark.parametrize("source_method", ["query_cameras", "query_public_cameras"])
@pytest.mark.parametrize("neighbor_first", [True, False])
async def test_place_and_public_win_over_neighbor_in_any_place_order(
    hass: HomeAssistant, source_method: str, neighbor_first: bool
) -> None:
    """Секция соседей только добавляет камеры, которых нет в других источниках.

    Общедомовой список содержит и камеры подъездов аккаунта (HAR). Победи
    сосед — у уже существующей камеры пропали бы история движения, архив
    стал бы зависеть от `videoDownloadAvailable`, а скрытие перешло бы на
    другой элемент `settings/screens`. Исход не зависит от порядка адресов.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    first, second = ("2000001", "2000002")
    neighbor_place = first if neighbor_first else second
    other_place = second if neighbor_first else first
    api = _api()
    api.query_places = AsyncMock(return_value=[
        {"place": {"id": first, "address": "a"}},
        {"place": {"id": second, "address": "b"}},
    ])
    api.query_sections = AsyncMock(
        side_effect=lambda place_id: (
            _sections(_neighbor()) if place_id == neighbor_place else []
        )
    )
    setattr(api, source_method, AsyncMock(
        side_effect=lambda place_id: (
            [] if place_id == neighbor_place
            else [{"id": "x", "externalCameraId": _NEIGHBOR_CAM, "name": "Двор"}]
        )
    ))

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert len(data["cameras"]) == 1
    camera = data["cameras"][0]
    assert camera["source"] == ("place" if source_method == "query_cameras" else "public")
    assert camera["place_id"] == other_place
    assert "neighbor_access_control_id" not in camera


async def test_public_camera_listed_as_neighbor_keeps_public_visibility(
    hass: HomeAssistant,
) -> None:
    """Скрытие общедомовой камеры читается из `PUBLIC_CAMERAS`, а не из соседей.

    Иначе скрытая в приложении камера раскрылась бы, как только оператор
    перечислит её и в секции соседних подъездов.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_public_cameras=[{"id": "x", "externalCameraId": _NEIGHBOR_CAM, "name": "Двор"}],
        query_sections=_sections(_neighbor(videoDownloadAvailable=False)),
        query_screens_settings={"screens": [
            {"type": "PUBLIC_CAMERAS", "entities": [],
             "hidden": [{"id": _NEIGHBOR_CAM, "type": "PUBLIC_CAMERA"}]},
        ]},
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert data["cameras"] == [{
        "id": _NEIGHBOR_CAM,
        "name": "Двор",
        "place_id": _PLACE,
        "source": "public",
        "hidden": True,
    }]


async def test_intercom_wins_over_public_duplicate_of_another_place(
    hass: HomeAssistant,
) -> None:
    """Камера домофона одного адреса перебивает общедомовой дубль другого.

    До ранга побеждал первый по списку адрес, и камера подъезда могла
    оказаться общедомовой камерой чужого адреса — без устройства подъезда
    и с коротким архивом.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api()
    api.query_places = AsyncMock(return_value=[
        {"place": {"id": "2000001", "address": "a"}},
        {"place": {"id": "2000002", "address": "b"}},
    ])
    api.query_public_cameras = AsyncMock(
        side_effect=lambda place_id: (
            [{"id": "p", "externalCameraId": 9001}] if place_id == "2000001" else []
        )
    )
    api.query_access_controls = AsyncMock(
        side_effect=lambda place_id: (
            [{"id": "2000", "externalCameraId": 9001}] if place_id == "2000002" else []
        )
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert [(c["source"], c["place_id"]) for c in data["cameras"]] == [
        ("intercom", "2000002"),
    ]


# ─── Видимость ───────────────────────────────────────────────────────────────


@pytest.mark.parametrize("section_type", ["NEIGHBOR_CAMERAS", "SOMETHING_NEW"])
async def test_neighbor_hidden_in_app_is_hidden(
    hass: HomeAssistant, section_type: str
) -> None:
    """Скрытый в приложении сосед скрывается тем же флагом, что и остальные.

    В APK элемент видимости соседа — `{id: accessControlId, type:
    NEIGHBORING_ENTRANCE}`; раздел `settings/screens` с ним в HAR не видели,
    поэтому элемент ищется по своему типу в любом разделе.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_sections=_sections(_neighbor()),
        query_screens_settings={"screens": [{
            "type": section_type,
            "entities": [],
            "hidden": [{"id": _NEIGHBOR_AC, "type": "NEIGHBORING_ENTRANCE"}],
        }]},
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert _by_id(data)[_NEIGHBOR_CAM]["hidden"] is True
    assert "screens_failed_places" not in data


@pytest.mark.parametrize(
    "hidden_item",
    [
        pytest.param({"id": _NEIGHBOR_AC, "type": "PUBLIC_CAMERA"}, id="other-item-type"),
        pytest.param({"id": _NEIGHBOR_AC}, id="untyped-item"),
        pytest.param({"id": 1, "type": "NEIGHBORING_ENTRANCE"}, id="other-neighbor"),
    ],
)
async def test_neighbor_is_visible_unless_its_own_item_says_otherwise(
    hass: HomeAssistant, hidden_item: dict[str, Any]
) -> None:
    """Совпадение номера с элементом другого типа соседа не скрывает.

    Номера домофонов, подъездов и камер — разные пространства: общедомовая
    камера с тем же числом, что `accessControlId` соседа, — другой объект.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_sections=_sections(_neighbor()),
        query_screens_settings={"screens": [
            {"type": "PUBLIC_CAMERAS", "entities": [], "hidden": [hidden_item]},
        ]},
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert _by_id(data)[_NEIGHBOR_CAM]["hidden"] is False


@pytest.mark.parametrize(
    ("section", "failed"),
    [
        pytest.param({"type": "NEIGHBOR_CAMERAS", "hidden": None}, True, id="null"),
        pytest.param({"type": "NEIGHBOR_CAMERAS", "hidden": "x"}, True, id="string"),
        pytest.param({"type": "NEIGHBOR_CAMERAS", "entities": []}, False, id="no-hidden"),
        pytest.param({"type": "SOMETHING_NEW", "hidden": None}, False, id="other-section"),
    ],
)
async def test_neighbor_section_hidden_not_a_list_is_drift(
    hass: HomeAssistant, section: dict[str, Any], failed: bool
) -> None:
    """Не-список в `hidden` раздела соседей — дрейф; отсутствие `hidden` — нет.

    Раздел соседей — `NEIGHBOR_CAMERAS` (APK 9.12.0); `NEIGHBORING_ENTRANCE`
    — тип элемента, а не раздела. Чужой раздел с тем же вводом, как и
    раньше, видимость не ломает: он не про соседей.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_sections=_sections(_neighbor()),
        query_screens_settings={"screens": [section]},
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert data.get("screens_failed_places") == ([_PLACE] if failed else None)


@pytest.mark.parametrize("section_type", ["PUBLIC_CAMERAS", "ACCESS_CONTROLS"])
async def test_neighbor_item_does_not_hide_a_same_numbered_camera_or_entrance(
    hass: HomeAssistant, section_type: str
) -> None:
    """Элемент соседа в чужом разделе скрывает соседа, но не тёзку по номеру.

    Номера домофонов, подъездов и камер — разные пространства: скрытый сосед
    с `accessControlId` 42 не должен скрыть общедомовую камеру 42 или
    подъезд 42.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_sections=_sections(_neighbor(accessControlId=42)),
        query_public_cameras=[{"id": "p", "externalCameraId": 42, "name": "Двор"}],
        query_access_controls=[{
            "id": "2000",
            "name": "Домофон",
            "entrances": [{
                "id": 42, "name": "Подъезд", "externalCameraId": 9001, "allowOpen": True,
            }],
        }],
        query_screens_settings={"screens": [{
            "type": section_type,
            "entities": [],
            "hidden": [{"id": 42, "type": "NEIGHBORING_ENTRANCE"}],
        }]},
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    hidden = {str(c["id"]): c["hidden"] for c in data["cameras"]}
    assert hidden == {"9001": False, _NEIGHBOR_CAM: True, "42": False}, hidden
    assert [lock["hidden"] for lock in data["locks"]] == [False]
    assert "screens_failed_places" not in data


async def test_broken_neighbor_hidden_item_marks_the_screens_failed(
    hass: HomeAssistant,
) -> None:
    """Скрытый элемент соседа без `id` — дрейф: видимость места не трогаем (A-116).

    Иначе `_sync_visibility` принял бы «ничего не скрыто» и снял бы скрытие,
    которое пользователь выставил в приложении.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(
        query_sections=_sections(_neighbor()),
        query_screens_settings={"screens": [{
            "type": "SOMETHING_NEW",
            "entities": [],
            "hidden": [{"type": "NEIGHBORING_ENTRANCE"}],
        }]},
    )

    data = await _coordinator(hass, entry, api)._async_update_data()

    assert data["screens_failed_places"] == [_PLACE]
    assert _by_id(data)[_NEIGHBOR_CAM]["hidden"] is False


# ─── Диагностика ─────────────────────────────────────────────────────────────
#
# Автор #117 выкладывает выгрузку диагностики в issue: по ней восстанавливается
# схема ответа, но ни одно значение из него. Все числа здесь длиной от четырёх
# цифр, а строки уникальны — так сторож ловит любое попавшее значение, а не
# совпадение с длиной или счётчиком маски.

_OWN_AC = 2000
_OWN_ENTRANCE = 3000
_OWN_CAMERA = 9001

# Перечисления оператора: им выгрузку покидать можно, остальным — нет.
_ENUMS = {
    "ACCESS_CONTROL_CAMERA", "SOMETHING_NEW", "Соседние подъезды",
    "NEIGHBOR_CAMERAS", "NEIGHBORING_ENTRANCE", "PUBLIC_CAMERAS", "PUBLIC_CAMERA",
    "CONTINUOUS",
}

# Ключи-данные: номер, UUID, телефон, отрицательное и дробное число, адрес.
# Имени поля они не похожи и открытыми выйти не должны — ни в схеме, ни в
# наборе ключей сводки. `title`/`type` элемента — не перечисление секции:
# с открытыми на всех уровнях ключами (мутант `deep=True`) они бы вышли.
_DATA_KEYS = {
    "8765432": True,
    "3f2b6c1e-0a4d-4e8b-9c1d-2f3e4a5b6c7d": True,
    "+79991234567": True,
    "-5": True,
    "12.5": True,
    "ул. Ключевая 7": True,
    "title": "Заголовок-Элемента-Секрет",
    "type": "SECRET_ENTITY_ENUM",
}
_ODD_TYPE = "Тип-Секрет-Кириллица"
_LONG_TYPE = "LONG_" + "X" * 70
_FIELD_NAME = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")


def _own_access_controls() -> list:
    return [{
        "id": _OWN_AC,
        "name": "Домофон-Секрет-Имя",
        "entrances": [{
            "id": _OWN_ENTRANCE,
            "name": "Подъезд-Секрет-Имя",
            "externalCameraId": _OWN_CAMERA,
            "allowOpen": True,
        }],
    }]


def _diagnostic_sections() -> list:
    return [
        {
            "order": 7351,
            "title": "Соседние подъезды",
            "type": "ACCESS_CONTROL_CAMERA",
            "entities": [
                _neighbor(quota=604813, timeZone=25217),
                _neighbor(
                    externalCameraId=None,
                    accessControlId=4002,
                    name="Подъезд-Б-Секрет",
                    quota=604814,
                    timeZone=25218,
                    **_DATA_KEYS,
                ),
                _neighbor(
                    externalCameraId=str(_OWN_CAMERA),
                    accessControlId=_OWN_AC,
                    name="Свой-Подъезд-Секрет",
                    quota=604815,
                    timeZone=25219,
                    serviceActivated=False,
                    allowVideo=False,
                ),
            ],
        },
        {"order": 7352, "title": "Прочее-Секретная-Подпись", "type": "SOMETHING_NEW", "entities": []},
        {"type": _ODD_TYPE, "entities": []},
        {"type": _LONG_TYPE, "entities": []},
        [{"title": "Вложенный-Заголовок-Секрет", "type": "ACCESS_CONTROL_CAMERA"}],
    ]


def _diagnostic_answer() -> dict:
    """Весь ответ `screen-sections`: конверт, секции и посторонние ключи верхнего уровня.

    По выгрузке автор #117 подтверждает и сам конверт: ключ `sections` и что
    рядом с ним. Ключ, похожий на имя поля, виден, ключ-данные — маской.
    """
    return {
        "sections": _diagnostic_sections(),
        "meta": {"revision": 735412},
        "ул. Конверт-Секрет 3": True,
    }


def _diagnostic_screens() -> dict:
    return {"screens": [
        {
            "type": "NEIGHBOR_CAMERAS",
            "entities": [{"id": 4002, "type": "NEIGHBORING_ENTRANCE", "order": 7353}],
            "hidden": [{"id": _NEIGHBOR_AC, "type": "NEIGHBORING_ENTRANCE"}],
        },
        {
            "type": "PUBLIC_CAMERAS",
            "entities": [],
            "hidden": [
                {"id": 5551234, "type": "PUBLIC_CAMERA"},
                {"id": 5551235, "type": "тип-скрытия-секрет",
                 "9a8b7c6d-1e2f-4a3b-8c9d-0e1f2a3b4c5d": True},
            ],
        },
    ]}


def _diagnostic_api() -> MagicMock:
    api = _api(
        query_access_controls=_own_access_controls(),
        query_sections=_diagnostic_answer(),
        query_screens_settings=_diagnostic_screens(),
        query_public_cameras=[{"id": 6661, "externalCameraId": "CAM-PUB-SECRET", "name": "Двор-Секрет"}],
    )
    api.query_places = AsyncMock(return_value=[{
        "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
        "place": {"id": _PLACE, "address": "ул. Секретная 1"},
    }])
    return api


def _leaves(value: Any) -> Iterator[Any]:
    """Every scalar of an answer, and every key that is not a field name."""
    if isinstance(value, dict):
        for key, item in value.items():
            if not _FIELD_NAME.fullmatch(key):
                yield key
            yield from _leaves(item)
    elif isinstance(value, list):
        for item in value:
            yield from _leaves(item)
    else:
        yield value


def _secret_values() -> set[str]:
    """Every string, number and data key of the synthetic answers except enums."""
    sources = [
        _diagnostic_answer(), _diagnostic_screens(), _own_access_controls(),
        _PLACE, "ул. Секретная 1", "CAM-PUB-SECRET", "Двор-Секрет", 6661,
    ]
    return {
        str(leaf)
        for leaf in _leaves(sources)
        if leaf is not None and not isinstance(leaf, bool) and str(leaf) not in _ENUMS
    }


def _assert_no_secret(blob: str) -> None:
    leaked = sorted(v for v in _secret_values() if v in blob)
    assert leaked == [], leaked


_EXPECTED_SUMMARY = {
    "places": 1,
    "sections_by_type": {
        "ACCESS_CONTROL_CAMERA": 1,
        "SOMETHING_NEW": 1,
        f"<str len={len(_ODD_TYPE)}>": 1,
        f"<str len={len(_LONG_TYPE)}>": 1,
    },
    "neighbor_entities": 3,
    "without_external_camera_id": 1,
    "service_not_activated": 1,
    "video_not_allowed": 1,
    "skipped_by_tariff": 1,
    "neighbor_cameras": 1,
    "entity_keys": sorted(
        {*_neighbor(), "title", "type"}
        | {f"<key: str len={len(k)}>" for k in _DATA_KEYS if k not in ("title", "type")}
    ),
}


async def _diagnostic_tick(hass: HomeAssistant, caplog):
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    coordinator = _coordinator(hass, entry, _diagnostic_api())
    with caplog.at_level(logging.DEBUG, logger="custom_components.elektronny_gorod"):
        coordinator.data = await coordinator._async_update_data()
    return entry, coordinator


async def test_sections_summary_counts_the_neighbor_rows(hass: HomeAssistant, caplog) -> None:
    """Счётчики: сколько соседей, сколько без камеры и сколько за тарифом."""
    _, coordinator = await _diagnostic_tick(hass, caplog)

    assert coordinator.screen_sections["summary"] == _EXPECTED_SUMMARY


async def test_sections_schema_rebuilds_the_answer_without_values(
    hass: HomeAssistant, caplog
) -> None:
    """Схема повторяет дерево ответа: ключи, типы, маски и совпадения со своими id.

    `type` и `title` секции и `type` элементов `settings/screens` — как есть:
    это перечисления оператора, и без них схему не прочесть.
    """
    _, coordinator = await _diagnostic_tick(hass, caplog)

    [place] = coordinator.screen_sections["places"]
    assert place["place"] == 1
    envelope = place["screen_sections"]
    assert envelope["type"] == "object"
    assert list(envelope["keys"]) == [
        "sections", "meta", f"<key 2: str len={len('ул. Конверт-Секрет 3')}>",
    ]
    assert envelope["keys"]["meta"] == {
        "type": "object", "keys": {"revision": {"type": "int", "digits": 6}},
    }
    sections = envelope["keys"]["sections"]
    assert sections["type"] == "list" and sections["len"] == 5
    section = sections["items"][0]["keys"]
    assert list(section) == ["order", "title", "type", "entities"]
    assert section["type"] == {"type": "str", "value": "ACCESS_CONTROL_CAMERA"}
    assert section["title"] == {"type": "str", "value": "Соседние подъезды"}
    assert section["order"] == {"type": "int", "digits": 4}
    rows = section["entities"]["items"]
    assert list(rows[0]["keys"]) == list(_neighbor())
    assert rows[0]["keys"]["accessControlId"] == {"type": "int", "digits": 4}
    assert rows[0]["keys"]["externalCameraId"] == {"type": "str", "len": len(_NEIGHBOR_CAM)}
    assert rows[0]["keys"]["name"] == {"type": "str", "len": len(_NEIGHBOR_NAME)}
    assert rows[0]["keys"]["allowVideo"] == {"type": "bool", "value": True}
    assert rows[0]["keys"]["recordType"] == {"type": "str", "len": len("CONTINUOUS")}
    assert rows[1]["keys"]["externalCameraId"] == {"type": "null", "value": None}
    assert rows[1]["keys"]["title"] == {"type": "str", "len": len(_DATA_KEYS["title"])}
    assert rows[1]["keys"]["<key 11: str len=7>"] == {"type": "bool", "value": True}
    assert rows[2]["keys"]["accessControlId"] == {
        "type": "int", "digits": 4, "matches": "own_access_control",
    }
    assert rows[2]["keys"]["externalCameraId"] == {
        "type": "str", "len": 4, "digits": 4, "matches": "own_camera",
    }
    assert rows[2]["keys"]["serviceActivated"] == {"type": "bool", "value": False}

    screens = place["settings_screens"]["keys"]["screens"]["items"]
    neighbor_screen = screens[0]["keys"]
    assert neighbor_screen["type"] == {"type": "str", "value": "NEIGHBOR_CAMERAS"}
    assert neighbor_screen["hidden"]["items"][0]["keys"] == {
        "id": {"type": "int", "digits": 4},
        "type": {"type": "str", "value": "NEIGHBORING_ENTRANCE"},
    }


async def test_sections_diagnostics_and_log_leak_no_value(
    hass: HomeAssistant, caplog
) -> None:
    """Сторож: ни строки, ни числа из ответа — ни в выгрузке, ни в debug-строке."""
    from custom_components.elektronny_gorod.diagnostics import (
        async_get_config_entry_diagnostics,
    )

    entry, coordinator = await _diagnostic_tick(hass, caplog)
    entry.runtime_data = coordinator
    entry.mock_state(hass, ConfigEntryState.LOADED)

    diag = await async_get_config_entry_diagnostics(hass, entry)

    assert diag["coordinator"]["screen_sections"] == coordinator.screen_sections
    _assert_no_secret(json.dumps(diag["coordinator"], ensure_ascii=False))
    lines = [r.getMessage() for r in caplog.records if "Секции экрана" in r.getMessage()]
    assert len(lines) == 1, lines
    logged = json.loads(lines[0].split(": ", 1)[1])
    assert logged == coordinator.screen_sections
    _assert_no_secret(lines[0])


async def test_sections_summary_is_per_tick(hass: HomeAssistant, caplog) -> None:
    """Сводка — за один опрос: второй цикл её не удваивает."""
    _, coordinator = await _diagnostic_tick(hass, caplog)
    await coordinator._async_update_data()

    assert coordinator.screen_sections["summary"] == _EXPECTED_SUMMARY


@pytest.mark.parametrize(
    "second_tick",
    [
        pytest.param({"return_value": []}, id="no-places"),
        pytest.param({"side_effect": ClientError("нет ответа")}, id="places-failed"),
    ],
)
async def test_sections_diagnostics_do_not_outlive_their_tick(
    hass: HomeAssistant, caplog, second_tick: dict[str, Any]
) -> None:
    """Опрос без мест или прерванный не оставляет в выгрузке прошлую схему."""
    _, coordinator = await _diagnostic_tick(hass, caplog)
    coordinator._api.query_places = AsyncMock(**second_tick)

    with contextlib.suppress(UpdateFailed):
        await coordinator._async_update_data()

    assert coordinator.screen_sections is None


@pytest.mark.parametrize("camera_id", [None, ""], ids=["null", "empty"])
async def test_neighbor_without_camera_id_is_counted(
    hass: HomeAssistant, camera_id: Any
) -> None:
    """Пустая строка вместо `externalCameraId` — тоже «камера недоступна»."""
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(query_sections=_sections(_neighbor(externalCameraId=camera_id)))
    coordinator = _coordinator(hass, entry, api)

    await coordinator._async_update_data()

    summary = coordinator.screen_sections["summary"]
    assert summary["without_external_camera_id"] == 1
    assert summary["neighbor_cameras"] == 0


async def test_sections_schema_is_not_serialized_without_debug(
    hass: HomeAssistant, caplog
) -> None:
    """Без debug схема в JSON не собирается: строка не нужна, а цикл её платил бы."""
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    coordinator = _coordinator(hass, entry, _diagnostic_api())

    with (
        caplog.at_level(logging.INFO, logger="custom_components.elektronny_gorod"),
        patch("custom_components.elektronny_gorod.coordinator.json.dumps") as dumps,
    ):
        await coordinator._async_update_data()

    dumps.assert_not_called()
    assert coordinator.screen_sections["summary"]["places"] == 1


async def test_failed_sections_are_not_counted_as_answered(hass: HomeAssistant) -> None:
    """Адрес без ответа не считается ответившим: иначе пустота выглядела бы формой."""
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api()
    api.query_sections = AsyncMock(side_effect=ClientError("нет ответа"))
    coordinator = _coordinator(hass, entry, api)

    await coordinator._async_update_data()

    assert coordinator.screen_sections["summary"]["places"] == 0
    assert coordinator.screen_sections["places"] == [
        {"place": 1, "screen_sections": None, "settings_screens": {"type": "object", "keys": {}}},
    ]


async def test_unexpected_sections_shape_is_still_described(hass: HomeAssistant) -> None:
    """Не-список вместо секций — отказ шага, но схема ответа всё равно видна.

    Именно такой ответ и нужно разглядеть, чтобы поправить разбор.
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)
    api = _api(query_sections={"entities": []})
    coordinator = _coordinator(hass, entry, api)

    await coordinator._async_update_data()

    assert coordinator.screen_sections["places"][0]["screen_sections"] == {
        "type": "object",
        "keys": {"entities": {"type": "list", "len": 0, "items": []}},
    }


# ─── API ─────────────────────────────────────────────────────────────────────


def _api_client(hass: HomeAssistant):
    from custom_components.elektronny_gorod.api import ElektronnyGorodAPI
    from custom_components.elektronny_gorod.user_agent import UserAgent

    return ElektronnyGorodAPI(hass, UserAgent())


async def test_sections_refusal_reaches_the_coordinator(hass: HomeAssistant) -> None:
    """Отказ оператора не превращается в «секций нет».

    Проглоченный отказ координатор считал бы успехом, и камеры соседей
    исчезали бы без строки в журнале.
    """
    api = _api_client(hass)
    response = MagicMock(spec=ClientResponse)
    response.status = 500
    api.http.get = AsyncMock(side_effect=ClientError(response))

    with pytest.raises(ClientError):
        await api.query_sections(_PLACE)


# ─── История ─────────────────────────────────────────────────────────────────


async def test_neighbor_is_not_polled_for_motion_history() -> None:
    """Фоновый опрос истории соседей не трогает (ADR-0006).

    Приложение не опрашивает в фоне события чужих подъездов, а каждый сосед
    добавил бы по запросу в цикл истории.
    """
    from custom_components.elektronny_gorod.api import HistoryPage
    from custom_components.elektronny_gorod.history import (
        HistoryPoller,
        HistoryWatermark,
    )

    api = SimpleNamespace(
        query_events=AsyncMock(return_value=HistoryPage(events=(), number=0, last=True)),
        query_camera_events=AsyncMock(return_value=()),
    )
    coordinator = SimpleNamespace(
        api=api,
        data={
            "places": [{"place": {"id": _PLACE}}],
            "cameras": [{"id": _NEIGHBOR_CAM, "source": "neighbor", "archive": True}],
        },
    )
    poller = HistoryPoller(
        coordinator, HistoryWatermark(), MagicMock(), camera_enabled=lambda _cid: True
    )

    await poller.async_poll()

    api.query_camera_events.assert_not_awaited()
