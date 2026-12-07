"""Устройства интеграции сгруппированы под устройством адреса (place).

Плоский список камер и замков — регрессия относительно 4.0: HA 2026.8 объявил
`via_device` устаревшим, а 2026.9 убрал его из `DeviceInfo`; связь теперь
задаётся готовым `via_device_id`.

Фикстура намеренно шире одного домофона: два адреса ловят привязку к чужому
месту, а вторая точка входа без `externalCameraId` — единственная конфигурация,
где устройство создаёт только `lock.py`. С одним адресом и одной точкой входа
любая частичная регрессия маскируется: все платформы пишут в одно устройство,
а пропуск `via_device_id` ядро трактует как «не менять».

Ключевой параметр — `with_account_history`. Когда в записи есть `account_id` и
`subscriber_id`, `event.py` заводит сущность истории аккаунта, которая попутно
создаёт устройство адреса, и до-фиксовый код выглядит здоровым. Без этих ключей
адрес не создаёт никто: там и виден плоский список из A-100. Прогон на коде до
фикса даёт 5 падений на 2026.8.1 и 6 на 2026.9 именно в этой конфигурации —
и ноль в полной.
"""

from __future__ import annotations

import json
import logging
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
from test_balance_attrs import _finance_response
from test_neighbor_cameras import _neighbor, _sections

from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.typing import Undefined

from custom_components.elektronny_gorod.const import DOMAIN
from custom_components.elektronny_gorod.device import (
    dedupe_access_controls,
    MANUFACTURER_DOMRU,
    MANUFACTURER_ELEKTRONNY_GOROD,
    intercom_device_info,
    neighbor_camera_device_info,
    place_device_id,
    place_display_name,
)

_PLACE_A = "1001"
_PLACE_B = "1002"
_INTERCOM_CAMERA = "111"
_AC_A = 2001
_AC_B = 2002
_ENTRANCE_A = 3001
# Вторая точка входа того же домофона без камеры: устройство для неё создаёт
# только `lock.py` — остальные платформы сюда не доходят.
_ENTRANCE_A2 = 3002
_ENTRANCE_B = 3009
# Адреса разных операторов: A — филиал Дом.ру, B — Новотелеком (`operatorId`
# из `subscriber-places`).
_OPERATOR_DOMRU = 2
_OPERATOR_NOVOTELECOM = 1
# Камеры всех источников у каждого адреса — для проверки производителя.
_INTERCOM_CAMERA_B = 112
_PLACE_CAMERA = {_PLACE_A: 501, _PLACE_B: 502}
_PUBLIC_CAMERA = {_PLACE_A: 601, _PLACE_B: 602}
_NEIGHBOR_CAMERA = {_PLACE_A: "CAM-N1", _PLACE_B: "CAM-N2"}
_NEIGHBOR_AC = {_PLACE_A: 4001, _PLACE_B: 4002}


def _entry(*, with_account_history: bool = True) -> MockConfigEntry:
    from custom_components.elektronny_gorod.const import (
        CONF_ACCESS_TOKEN,
        CONF_OPERATOR_ID,
        CONF_REFRESH_TOKEN,
        CONF_USER_AGENT,
    )
    from custom_components.elektronny_gorod.user_agent import UserAgent

    ua = UserAgent()
    ua.operator_id = "1"
    return MockConfigEntry(
        domain=DOMAIN,
        version=3,
        unique_id="test_unique_subscriber_S1",
        title="Test",
        data={
            CONF_ACCESS_TOKEN: "T1",
            CONF_REFRESH_TOKEN: "R1",
            CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(ua.json()),
            # Без них `event.py` не создаёт сущность истории аккаунта — а вместе
            # с ней исчезает единственный побочный создатель устройства адреса.
            **(
                {"account_id": "A1", "subscriber_id": "S1"}
                if with_account_history
                else {}
            ),
            "use_go2rtc": False,
        },
    )


def _access_controls(place_id: int) -> list[dict]:
    if str(place_id) == _PLACE_A:
        return [
            {
                "id": _AC_A,
                "name": "Домофон",
                "entrances": [
                    {
                        "id": _ENTRANCE_A,
                        "name": "Подъезд",
                        "externalCameraId": int(_INTERCOM_CAMERA),
                        "allowOpen": True,
                    },
                    {"id": _ENTRANCE_A2, "name": "Калитка", "allowOpen": True},
                ],
            }
        ]
    return [
        {
            "id": _AC_B,
            "name": "Домофон",
            "entrances": [
                {"id": _ENTRANCE_B, "name": "Подъезд", "allowOpen": True}
            ],
        }
    ]


@pytest.fixture
def mock_api():
    from custom_components.elektronny_gorod.api import HistoryPage

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as mock_cls:
        instance = mock_cls.return_value
        instance.http = AsyncMock()
        instance.http.user_agent = MagicMock()
        instance.query_places = AsyncMock(
            return_value=[
                {
                    "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
                    "place": {
                        # Число, как в ответе оператора.
                        "id": int(_PLACE_A),
                        "address": "ул. Тестовая 1",
                        "operatorId": _OPERATOR_DOMRU,
                    },
                },
                {
                    "subscriber": {"id": "S2", "accountId": "A1", "name": "Test"},
                    "place": {
                        "id": int(_PLACE_B),
                        "address": "ул. Тестовая 2",
                        "operatorId": _OPERATOR_NOVOTELECOM,
                    },
                },
            ]
        )
        instance.query_balance = AsyncMock(return_value={})
        instance.query_access_controls = AsyncMock(side_effect=_access_controls)
        instance.query_cameras = AsyncMock(return_value=[])
        instance.query_sections = AsyncMock(return_value=[])
        instance.query_public_cameras = AsyncMock(return_value=[])
        instance.query_screens_settings = AsyncMock(return_value={"screens": []})
        instance.query_dnd_settings = AsyncMock(return_value=[])
        instance.query_events = AsyncMock(
            return_value=HistoryPage(events=(), number=0, last=True)
        )
        yield mock_cls


async def _setup(hass, *, with_account_history: bool = True) -> MockConfigEntry:
    entry = _entry(with_account_history=with_account_history)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _device(hass, entry, uid: str):
    return dr.async_get(hass).async_get_device_by_identifier(
        (DOMAIN, uid), entry.entry_id
    )


def _entrance_uid(place_id: str, ac_id: int, entrance_id: int) -> str:
    return f"entrance_{place_id}_{ac_id}_{entrance_id}"


@pytest.mark.parametrize("with_account_history", [True, False])
async def test_place_devices_created(hass, mock_api, with_account_history) -> None:
    """Каждый адрес существует как отдельное устройство — родитель группы."""
    entry = await _setup(hass, with_account_history=with_account_history)

    for place_id in (_PLACE_A, _PLACE_B):
        place = _device(hass, entry, f"place_{place_id}")
        assert place is not None, place_id
        assert place.config_entry_id == entry.entry_id


@pytest.mark.parametrize("with_account_history", [True, False])
async def test_entrances_linked_to_their_own_place(
    hass, mock_api, with_account_history
) -> None:
    """Каждая точка входа висит под своим адресом, а не под первым попавшимся."""
    entry = await _setup(hass, with_account_history=with_account_history)

    expected = {
        _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A): _PLACE_A,
        _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A2): _PLACE_A,
        _entrance_uid(_PLACE_B, _AC_B, _ENTRANCE_B): _PLACE_B,
    }
    for uid, place_id in expected.items():
        entrance = _device(hass, entry, uid)
        place = _device(hass, entry, f"place_{place_id}")
        assert entrance is not None, uid
        assert entrance.via_device_id == place.id, (
            f"{uid} привязан не к своему адресу"
        )


async def test_cameraless_entrance_linked(hass, mock_api) -> None:
    """Точку входа без камеры создаёт только `lock.py` — связь всё равно есть."""
    entry = await _setup(hass, with_account_history=False)

    entrance = _device(hass, entry, _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A2))
    place = _device(hass, entry, f"place_{_PLACE_A}")

    assert place is not None, "устройство адреса не создано"
    assert entrance is not None
    assert entrance.via_device_id == place.id


@pytest.mark.parametrize("with_account_history", [True, False])
async def test_no_orphan_entrance_devices(
    hass, mock_api, with_account_history
) -> None:
    """Ни одна точка входа не остаётся без адреса.

    Только `entrance_*`: личные и городские камеры (`camera_*`) — намеренно
    самостоятельные устройства, у них родителя нет и не было.
    """
    entry = await _setup(hass, with_account_history=with_account_history)

    registry = dr.async_get(hass)
    devices = dr.async_entries_for_config_entry(registry, entry.entry_id)
    orphans = [
        device.name
        for device in devices
        if any(ident[1].startswith("entrance_") for ident in device.identifiers)
        and device.via_device_id is None
    ]

    assert not orphans, f"точки входа без привязки к адресу: {orphans}"


async def test_flat_device_gets_linked_on_restart(hass, mock_api) -> None:
    """Установки, обновляющиеся с плоской версии, получают связь при старте.

    Отдельная миграция не нужна: `async_get_or_create` дописывает
    `via_device_id` существующему устройству по тем же identifiers.
    """
    entry = _entry(with_account_history=False)
    entry.add_to_hass(hass)

    registry = dr.async_get(hass)
    flat = registry.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={(DOMAIN, _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A))},
        name="Домофон",
    )
    assert flat.via_device_id is None

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    place = _device(hass, entry, f"place_{_PLACE_A}")
    relinked = _device(hass, entry, _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A))

    assert relinked.id == flat.id, "устройство пересоздано вместо обновления"
    assert relinked.via_device_id == place.id


def _with_every_device_kind(mock_api) -> None:
    """У каждого адреса — устройства всех видов, что несут производителя.

    Домофон с камерой, личная, общедомовая и соседняя камеры и баланс: каждое
    место, где интеграция задаёт производителя, создаёт устройство у обоих
    операторов.
    """
    api = mock_api.return_value

    def access_controls(place_id: int) -> list[dict]:
        rows = _access_controls(place_id)
        if str(place_id) == _PLACE_B:
            rows[0]["entrances"][0]["externalCameraId"] = _INTERCOM_CAMERA_B
        return rows

    api.query_access_controls = AsyncMock(side_effect=access_controls)
    api.query_cameras = AsyncMock(
        side_effect=lambda place_id: [
            {"id": _PLACE_CAMERA[str(place_id)], "name": "Квартира"}
        ]
    )
    api.query_public_cameras = AsyncMock(
        side_effect=lambda place_id: [
            {"id": _PUBLIC_CAMERA[str(place_id)], "name": "Двор"}
        ]
    )
    api.query_sections = AsyncMock(
        side_effect=lambda place_id: _sections(
            _neighbor(
                externalCameraId=_NEIGHBOR_CAMERA[str(place_id)],
                accessControlId=_NEIGHBOR_AC[str(place_id)],
            )
        )
    )
    api.query_balance = AsyncMock(return_value=_finance_response())
    api.query_camera_events = AsyncMock(return_value=())


def _place_devices(place_id: str) -> list[str]:
    """Identifiers устройств адреса с производителем."""
    if place_id == _PLACE_A:
        entrances = [
            _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A),
            _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A2),
        ]
    else:
        entrances = [_entrance_uid(_PLACE_B, _AC_B, _ENTRANCE_B)]
    return [
        f"place_{place_id}",
        *entrances,
        f"camera_{_PLACE_CAMERA[place_id]}",
        f"camera_{_PUBLIC_CAMERA[place_id]}",
        f"camera_{_NEIGHBOR_CAMERA[place_id]}",
    ]


@pytest.fixture
def manufacturer_writes(monkeypatch) -> list[tuple[str, str]]:
    """Каждый производитель, переданный в реестр устройств, по identifier.

    Итог в реестре показывает только последнего записавшего, а порядок
    платформ на старте не задан: неверное значение одной сущности пряталось
    бы за верным значением другой.
    """
    writes: list[tuple[str, str]] = []

    def record(identifiers, manufacturer) -> None:
        writes.extend(
            (uid, manufacturer) for domain, uid in identifiers if domain == DOMAIN
        )

    # Адрес регистрирует `device.py` напрямую — производитель приходит kwargs.
    original = dr.DeviceRegistry.async_get_or_create

    def recording(self, *args, **kwargs):
        if "manufacturer" in kwargs:
            record(kwargs.get("identifiers") or (), kwargs["manufacturer"])
        return original(self, *args, **kwargs)

    # Устройство сущности платформа с 2026.12 передаёт `DeviceInfo` целиком.
    original_from_info = dr.DeviceRegistry.async_get_or_create_from_info

    def recording_from_info(self, *args, device_info, **kwargs):
        if device_info.manufacturer is not Undefined:
            record(device_info.identifiers or (), device_info.manufacturer)
        return original_from_info(self, *args, device_info=device_info, **kwargs)

    monkeypatch.setattr(dr.DeviceRegistry, "async_get_or_create", recording)
    monkeypatch.setattr(
        dr.DeviceRegistry, "async_get_or_create_from_info", recording_from_info
    )
    return writes


async def test_manufacturer_is_place_operator(
    hass, mock_api, manufacturer_writes
) -> None:
    """Производитель устройств — оператор их адреса, а не одна строка на всех.

    Адрес, его домофоны и камеры дают одно значение из одного источника:
    побеждает последний `DeviceInfo`, и разнобой между платформами отдал бы
    полю случайного победителя. Поэтому проверяется каждая запись, а не итог.
    """
    _with_every_device_kind(mock_api)
    await _setup(hass)

    expected = {
        **dict.fromkeys(_place_devices(_PLACE_A), MANUFACTURER_DOMRU),
        **dict.fromkeys(_place_devices(_PLACE_B), MANUFACTURER_ELEKTRONNY_GOROD),
    }
    wrong = [
        (uid, manufacturer)
        for uid, manufacturer in manufacturer_writes
        if expected.get(uid) != manufacturer
    ]

    assert not wrong, wrong
    assert {uid for uid, _ in manufacturer_writes} == set(expected)


async def test_existing_devices_get_operator_manufacturer(hass, mock_api) -> None:
    """У абонента Дом.ру прежний «Электронный город» исправляется на старте.

    Миграция не нужна: платформа отдаёт `DeviceInfo` в `async_get_or_create`,
    и тот обновляет производителя у устройства с теми же identifiers.
    """
    _with_every_device_kind(mock_api)
    entry = _entry()
    entry.add_to_hass(hass)

    registry = dr.async_get(hass)
    uids = [
        f"place_{_PLACE_A}",
        _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A),
        f"camera_{_PLACE_CAMERA[_PLACE_A]}",
    ]
    before = {
        uid: registry.async_get_or_create(
            config_entry_id=entry.entry_id,
            identifiers={(DOMAIN, uid)},
            name=uid,
            manufacturer=MANUFACTURER_ELEKTRONNY_GOROD,
        ).id
        for uid in uids
    }

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    for uid, device_id in before.items():
        device = _device(hass, entry, uid)
        assert device.id == device_id, f"{uid} пересоздано вместо обновления"
        assert device.manufacturer == MANUFACTURER_DOMRU, uid


async def test_place_device_id_scoped_to_entry(hass, mock_api) -> None:
    """Адрес чужой записи не виден: identifiers уникальны только внутри entry."""
    entry = await _setup(hass)
    other = MockConfigEntry(domain=DOMAIN, version=3, unique_id="other")
    other.add_to_hass(hass)

    assert place_device_id(hass, entry.entry_id, _PLACE_A) is not None
    assert place_device_id(hass, other.entry_id, _PLACE_A) is None


async def test_place_device_id_absent_place(hass, mock_api) -> None:
    """Неизвестный адрес — `None`, а не исключение."""
    entry = await _setup(hass)

    assert place_device_id(hass, entry.entry_id, "9999") is None
    assert place_device_id(hass, entry.entry_id, "") is None


@pytest.mark.parametrize(
    "build",
    [
        pytest.param(
            lambda via: intercom_device_info(
                _PLACE_A, _AC_A, _ENTRANCE_A, "Домофон", MANUFACTURER_DOMRU, via
            ),
            id="intercom",
        ),
        pytest.param(
            lambda via: neighbor_camera_device_info(
                _INTERCOM_CAMERA, "Соседний подъезд", MANUFACTURER_DOMRU, via
            ),
            id="neighbor_camera",
        ),
    ],
)
def test_device_omits_via_device_id_when_unknown(build) -> None:
    """Без известного адреса поле не задано, а не равно None.

    Явный `None` ядро понимает как «отвязать» и стёрло бы существующую связь.
    Оба построителя устройств под адресом обязаны держать это одинаково.
    """
    info = build(None)

    assert info.via_device_id is Undefined
    assert "via_device_id" not in info.as_dict()

    linked = build("abc")

    assert linked.via_device_id == "abc"


async def test_malformed_place_does_not_create_device(hass, mock_api) -> None:
    """Место без id пропускается, а не порождает мусорное устройство."""
    from custom_components.elektronny_gorod.device import async_register_place_devices

    entry = await _setup(hass)
    async_register_place_devices(
        hass, entry, {"places": [{"place": {"address": "без id"}}, {}]}
    )

    assert _device(hass, entry, "place_") is None


async def test_setup_does_not_use_deprecated_via_device(hass, mock_api, caplog) -> None:
    """Ни одна платформа не адресует родителя устаревшим `via_device`.

    Это и есть исходный отказ A-100: ядро сообщает об устаревшем параметре, а
    когда фрейм интеграции не определяется — поднимает сообщение до
    `RuntimeError`, и сущность не создаётся вовсе. В тестовом харнессе фрейм
    определяется, поэтому остаётся только предупреждение — по нему и ловим.

    Дополняет pyright не по версиям, а по способу обнаружения: тот видит
    только литеральный `via_device=` в типизированном коде, а проверка ниже
    не зависит от того, как собран `DeviceInfo`. Зеркально: если `via_device`
    добавить рядом с `via_device_id`, ядро упадёт раньше отчёта, и эта
    проверка промолчит — там сработает pyright.
    """
    caplog.set_level(logging.WARNING)

    await _setup(hass, with_account_history=False)

    deprecated = [
        record.getMessage()
        for record in caplog.records
        if record.name == "homeassistant.helpers.frame"
        and "via_device" in record.getMessage()
        and "deprecated" in record.getMessage().lower()
    ]

    assert not deprecated, deprecated


async def test_setup_reports_no_core_usage_of_integration(
    hass, mock_api, caplog
) -> None:
    """Setup не вызывает у ядра ни одного отчёта о нашем коде.

    Ядро сообщает об устаревшем использовании API строкой `Detected that
    custom integration ...` и через объявленное число релизов превращает её в
    отказ. На 2026.12 так помечено чтение и запись `DeviceInfo` как словаря:
    с 2026.11 это dataclass, а в 2027.12 доступ ключом перестанет работать.
    Проверка не привязана к конкретному API: новое устаревание в ядре
    покажется здесь на первом прогоне нового ядра.
    """
    caplog.set_level(logging.WARNING)

    await _setup(hass)

    reported = [
        record.getMessage()
        for record in caplog.records
        if record.name == "homeassistant.helpers.frame"
        and f"custom integration '{DOMAIN}'" in record.getMessage()
    ]

    assert not reported, reported


def test_balance_sensor_device_name_matches_raw_place_id() -> None:
    """A numeric ID cannot provide the address for a distinct string ID."""
    from custom_components.elektronny_gorod.sensor import ElektronnyGorodBalanceSensor

    coordinator = MagicMock()
    coordinator.data = {
        "places": [
            {"place": {"id": 1001, "address": "Numeric place"}},
            {"place": {"id": "1001", "address": {"visibleAddress": "String place"}}},
        ],
    }

    sensor = ElektronnyGorodBalanceSensor(coordinator, "1001")

    assert sensor.device_info is not None
    assert sensor.device_info.name == "String place"
    assert place_display_name(coordinator.data, "1001") == "Numeric place"


def test_dedupe_access_controls_preserves_raw_keys_and_picks_min_entrance() -> None:
    """HA entity discovery keeps raw IDs and picks a stable entrance per key."""
    result = dedupe_access_controls(
        [
            {"place_id": None, "access_control_id": "2001", "entrance_id": "1"},
            {"place_id": "1001", "access_control_id": None, "entrance_id": "1"},
            {"place_id": "1001", "access_control_id": 2001, "entrance_id": "20"},
            {"place_id": "1001", "access_control_id": "2001", "entrance_id": "30"},
            {"place_id": "1001", "access_control_id": "", "entrance_id": "1"},
            {"place_id": "1001", "access_control_id": 0, "entrance_id": "1"},
            {"place_id": "1001", "access_control_id": 2001, "entrance_id": "10"},
        ]
    )

    assert list(result) == [("1001", 2001), ("1001", "2001"), ("1001", ""), ("1001", 0)]
    assert result[("1001", 2001)]["entrance_id"] == "10"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        pytest.param(7, "7", id="number"),
        pytest.param({"ru": "Подъезд"}, None, id="object"),
    ],
)
async def test_non_text_operator_names_keep_entities(
    hass, mock_api, caplog, raw, expected
) -> None:
    """Имя оператора не строкой не уносит сущности устройства.

    Ядро склеивает `entity_id` из имени устройства и сущности; число или
    объект роняли `TypeError` на каждой сущности, хотя устройство
    создавалось. Число — законное имя, объект заменяется запасной подписью.
    """
    mock_api.return_value.query_access_controls = AsyncMock(
        return_value=[
            {
                "id": _AC_A,
                "name": raw,
                "entrances": [
                    {
                        "id": _ENTRANCE_A,
                        "name": raw,
                        "externalCameraId": int(_INTERCOM_CAMERA),
                        "allowOpen": True,
                    }
                ],
            }
        ]
    )
    mock_api.return_value.query_cameras = AsyncMock(
        return_value=[{"id": 5, "externalCameraId": 5, "name": raw}]
    )
    caplog.set_level(logging.ERROR)

    entry = await _setup(hass, with_account_history=False)

    entrance = _device(hass, entry, _entrance_uid(_PLACE_A, _AC_A, _ENTRANCE_A))
    camera = _device(hass, entry, "camera_5")
    assert entrance is not None and entrance.name == expected
    assert camera is not None and camera.name == (expected or "5")
    failed = [
        record.getMessage()
        for record in caplog.records
        if "Error adding entity" in record.getMessage()
    ]
    assert not failed, failed
    entities = er.async_get(hass)
    for device in (entrance, camera):
        assert er.async_entries_for_device(entities, device.id), device.name
