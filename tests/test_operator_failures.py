"""Реакция на отказы оператора: отзыв токена и устойчивое молчание.

Отзыв токена раньше поднимался как `UpdateFailed` — то есть «повторим позже».
Повтором это не лечится: сколько ни ждать, ответ будет тот же. Запись просто
уходила в «недоступна», а пользователю оставалось догадываться, что делать.

Устойчивое молчание по отдельным видам данных, наоборот, логировалось на
каждом цикле обновления — раз в пять минут, бесконечно.
"""
from __future__ import annotations

import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from aiohttp import (
    ClientConnectionError,
    ClientError,
    ClientResponse,
    ServerDisconnectedError,
)
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant

from custom_components.elektronny_gorod.const import (
    CONF_ACCESS_TOKEN,
    CONF_OPERATOR_ID,
    CONF_REFRESH_TOKEN,
    CONF_USER_AGENT,
    DOMAIN,
)
from custom_components.elektronny_gorod.http import (
    ServicePipeBlockError,
    is_unauthorized,
)
from custom_components.elektronny_gorod.user_agent import UserAgent


def _response(status: int) -> MagicMock:
    response = MagicMock(spec=ClientResponse)
    response.status = status
    return response


def _make_config_entry() -> MockConfigEntry:
    ua = UserAgent()
    ua.operator_id = "1"
    return MockConfigEntry(
        domain=DOMAIN,
        version=3,
        unique_id="test_unique_subscriber_S1",
        title="Test",
        data={
            CONF_ACCESS_TOKEN: "STALE",
            CONF_REFRESH_TOKEN: "R1",
            CONF_OPERATOR_ID: "1",
            CONF_USER_AGENT: json.dumps(ua.json()),
            "account_id": "A1",
            "subscriber_id": "S1",
            "use_go2rtc": False,
        },
    )


@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (ClientError(_response(401)), True),
        (ClientError(_response(500)), False),
        (ClientError(_response(531)), False),
        (ClientError("нет ответа вовсе"), False),
        (TimeoutError(), False),
    ],
)
def test_only_401_counts_as_revoked_token(error, expected) -> None:
    """Отзыв токена отличается от временной ошибки оператора.

    Оператор регулярно отдаёт `531` и `500` — по ним звать пользователя
    заново вводить пароль нельзя.
    """
    assert is_unauthorized(error) is expected


async def test_revoked_token_starts_reauth(hass: HomeAssistant) -> None:
    """401 при загрузке — запись просит повторный вход, а не «недоступна»."""
    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(side_effect=ClientError(_response(401)))

        assert not await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

    assert entry.state is ConfigEntryState.SETUP_ERROR
    flows = hass.config_entries.flow.async_progress_by_handler(DOMAIN)
    assert len(flows) == 1, "Home Assistant не предложил войти заново"
    assert flows[0]["context"]["source"] == "reauth"


async def test_operator_outage_does_not_ask_for_credentials(
    hass: HomeAssistant,
) -> None:
    """Временный отказ оператора повторный вход не запускает.

    Иначе каждое падение на стороне оператора выглядело бы как «ваш пароль
    больше не подходит».
    """
    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(side_effect=ClientError(_response(500)))

        assert not await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

    assert entry.state is ConfigEntryState.SETUP_RETRY
    assert not hass.config_entries.flow.async_progress_by_handler(DOMAIN)


async def test_persistent_failure_logs_once_not_every_cycle(
    hass: HomeAssistant, caplog
) -> None:
    """Устойчивый отказ подзапроса — одна строка, а не одна на каждый цикл.

    Оператор молчит про отдельные виды данных сутками. При обновлении раз в
    пять минут прежний `warning` на каждом цикле давал под три сотни
    одинаковых строк в сутки на каждый отказавший вид.
    """
    import logging

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": "1000000", "address": "addr"},
        }])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(side_effect=ClientError(_response(500)))

        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)

        with caplog.at_level(logging.INFO):
            for _ in range(5):
                await coordinator._async_update_data()

            complaints = [r for r in caplog.records if "нет данных" in r.getMessage()]
            assert len(complaints) == 1, "жалоба повторяется на каждом цикле"

            # Данные вернулись — об этом должно быть сказано ровно один раз.
            api.query_balance = AsyncMock(return_value={"balance": 1.0})
            for _ in range(3):
                await coordinator._async_update_data()

        recovered = [r for r in caplog.records if "данные снова приходят" in r.getMessage()]
        assert len(recovered) == 1


async def test_foreign_entry_id_is_not_resolved(hass: HomeAssistant) -> None:
    """Идентификатор чужой интеграции не доходит до её данных.

    Реестр записей глобальный. Раньше домен проверялся неявно — координатор
    искали в нашем словаре, и чужой идентификатор просто не находился. У media
    source идентификатор приходит из пользовательского `media-source://`-адреса,
    поэтому без явной проверки запрос уходил в `runtime_data` чужой записи.
    """
    from homeassistant.config_entries import ConfigEntryState

    from custom_components.elektronny_gorod.coordinator import async_get_coordinator

    foreign = MockConfigEntry(domain="sun", title="Sun")
    foreign.add_to_hass(hass)
    foreign.runtime_data = object()
    foreign.mock_state(hass, ConfigEntryState.LOADED)

    assert async_get_coordinator(hass, foreign.entry_id) is None
    assert async_get_coordinator(hass, "нет такой записи") is None


async def test_unloaded_entry_is_not_resolved(hass: HomeAssistant) -> None:
    """У выгруженной записи данных нет — ядро их удаляет."""
    from homeassistant.config_entries import ConfigEntryState

    from custom_components.elektronny_gorod.coordinator import async_get_coordinator

    entry = _make_config_entry()
    entry.add_to_hass(hass)
    entry.runtime_data = object()
    entry.mock_state(hass, ConfigEntryState.NOT_LOADED)

    assert async_get_coordinator(hass, entry.entry_id) is None


async def test_no_places_is_not_a_failure(hass: HomeAssistant) -> None:
    """Учётная запись без адресов — пустой набор данных, а не ошибка.

    Так бывает у только что оформленного договора: интеграция должна
    загрузиться и ждать, а не уходить в повторные попытки.
    """
    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[])

        data = await ElektronnyGorodUpdateCoordinator(hass, entry=entry)._async_update_data()

    assert data == {"places": [], "balances": [], "cameras": [], "locks": [], "dnd": {}}


async def test_one_broken_kind_of_data_does_not_sink_the_rest(
    hass: HomeAssistant,
) -> None:
    """Отказ по одному виду данных не уносит остальные.

    Оператор регулярно молчит про что-то одно; терять из-за этого камеры и
    замки было бы несоразмерно.
    """
    from aiohttp import ClientError

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": "1000000", "address": "addr"},
        }])
        api.query_balance = AsyncMock(side_effect=ClientError(_response(500)))
        api.query_screens_settings = AsyncMock(side_effect=ClientError(_response(500)))
        api.query_access_controls = AsyncMock(return_value=[{
            "id": "AC1",
            "name": "Intercom",
            "entrances": [{"id": "E1", "name": "Подъезд 1", "allowOpen": True}],
        }])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_dnd_settings = AsyncMock(side_effect=ClientError(_response(500)))

        data = await ElektronnyGorodUpdateCoordinator(hass, entry=entry)._async_update_data()

    assert data["balances"] == [] and data["dnd"] == {}
    assert len(data["locks"]) == 1, "замки должны пережить отказ по балансу"


async def test_every_kind_of_data_degrades_on_its_own(
    hass: HomeAssistant, caplog
) -> None:
    """Отказ по домофонам, камерам и замкам не уносит соседей, и каждый слышен.

    Оператор отказывает по одному виду данных, а не по всем сразу — терять
    из-за этого весь набор было бы несоразмерно. Все три отказа здесь
    настоящие и каждый должен дать свою строку: пока источники камер не были
    разведены по фронтам, отказы по ним поглощались одним общим, и подмены в
    этом тесте работали вхолостую.
    """
    import logging

    from aiohttp import ClientError

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": "1000000", "address": "addr"},
        }])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(side_effect=ClientError(_response(500)))
        api.query_cameras = AsyncMock(side_effect=ClientError(_response(500)))
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(side_effect=ClientError(_response(500)))
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(return_value={"balance": 1.0})

        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)
        with caplog.at_level(logging.INFO):
            data = await coordinator._async_update_data()

    assert data["cameras"] == [] and data["locks"] == []
    assert len(data["balances"]) == 1, "баланс должен пережить отказ по камерам"
    fronts = {
        r.getMessage().split(":", 1)[0]
        for r in caplog.records
        if "нет данных" in r.getMessage()
    }
    assert fronts == {"Домофоны", "Камеры места", "Общедомовые камеры"}


async def test_place_without_identifier_is_skipped(hass: HomeAssistant) -> None:
    """Место без идентификатора пропускается, а не роняет обновление."""
    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[
            {"subscriber": {"id": "S1"}, "place": {}},
            {"subscriber": {"id": "S1"}},
        ])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(return_value=None)

        data = await ElektronnyGorodUpdateCoordinator(hass, entry=entry)._async_update_data()

    assert data["cameras"] == []


async def test_intercom_camera_is_taken_from_the_entrance(hass: HomeAssistant) -> None:
    """Камера домофона берётся из подъезда — там связь точнее.

    На уровне домофона идентификатор камеры у оператора бывает
    рассогласован, поэтому первично поле подъезда.
    """
    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": "1000000", "address": "addr"},
        }])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[{
            "id": "AC1",
            "name": "Домофон",
            "externalCameraId": "CAM_AC",
            "entrances": [
                {"id": "E1", "name": "Подъезд 1", "allowOpen": True,
                 "externalCameraId": "CAM_ENTRANCE"},
            ],
        }])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(return_value=None)

        data = await ElektronnyGorodUpdateCoordinator(hass, entry=entry)._async_update_data()

    ids = {c["id"] for c in data["cameras"]}
    assert "CAM_ENTRANCE" in ids
    assert len(data["locks"]) == 1


@pytest.mark.parametrize(
    ("source", "malformed_row"),
    [("place", None), ("public", "unexpected row")],
    ids=["place-null", "public-string"],
)
async def test_malformed_camera_row_keeps_other_cameras(
    hass: HomeAssistant, source: str, malformed_row: object
) -> None:
    """Координатор сохраняет валидные камеры, их приоритет и видимость."""
    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)
    place_id = "1000000"
    camera_rows: dict[str, list[object]] = {
        "place": [
            {"id": "intercom-camera", "name": "Duplicate intercom"},
            {"externalCameraId": "place-camera", "name": "Place camera"},
        ],
        "public": [
            {"id": "place-camera", "name": "Duplicate place camera"},
            {"id": "public-camera", "name": "Public camera"},
        ],
    }
    camera_rows[source].insert(1, malformed_row)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.query_places = AsyncMock(return_value=[{"place": {"id": place_id}}])
        api.query_screens_settings = AsyncMock(return_value={
            "screens": [{"type": "PUBLIC_CAMERAS", "hidden": [{"id": "public-camera"}]}],
        })
        api.query_access_controls = AsyncMock(return_value=[{
            "id": "AC1",
            "entrances": [{
                "id": "E1", "externalCameraId": "intercom-camera", "allowOpen": True,
            }],
        }])
        api.query_cameras = AsyncMock(return_value=camera_rows["place"])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=camera_rows["public"])
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(return_value=None)

        data = await ElektronnyGorodUpdateCoordinator(hass, entry=entry)._async_update_data()

    cameras = [
        (camera["id"], camera["source"], camera["hidden"])
        for camera in data["cameras"]
    ]
    assert cameras == [
        ("intercom-camera", "intercom", False),
        ("place-camera", "place", False),
        ("public-camera", "public", True),
    ]
    assert len(data["locks"]) == 1
    api.query_public_cameras.assert_awaited_once_with(place_id)


def _intercom_access_control() -> dict[str, object]:
    return {
        "id": "AC1",
        "name": "Домофон",
        "entrances": [{
            "id": "E1", "name": "Подъезд 1", "externalCameraId": "intercom-camera",
            "allowOpen": True,
        }],
    }


def _entrance_null_row() -> list[dict[str, object]]:
    access_control = _intercom_access_control()
    access_control["entrances"] = [None, *access_control["entrances"]]
    return [access_control]


@pytest.mark.parametrize(
    ("responses", "expected_cameras", "expected_locks"),
    [
        (
            {"access_controls": [None, _intercom_access_control()]},
            ["intercom-camera", "place-camera", "public-camera"],
            [("AC1", "E1")],
        ),
        (
            {"access_controls": _entrance_null_row()},
            ["intercom-camera", "place-camera", "public-camera"],
            [("AC1", "E1")],
        ),
        (
            # Домофон, у которого все подъезды битые, не превращается в
            # дверь без подъезда: иначе появились бы замок и камера, которых
            # у адреса нет, а на следующем исправном ответе они бы исчезли.
            {"access_controls": [{
                "id": "AC1", "externalCameraId": "ac-camera", "entrances": [None],
            }]},
            ["place-camera", "public-camera"],
            [],
        ),
        (
            {"access_controls": None},
            ["place-camera", "public-camera"],
            [],
        ),
        (
            {"place_cameras": None},
            ["intercom-camera", "public-camera"],
            [("AC1", "E1")],
        ),
        (
            {"public_cameras": None},
            ["intercom-camera", "place-camera"],
            [("AC1", "E1")],
        ),
    ],
    ids=[
        "ac-null-row",
        "entrance-null-row",
        "all-entrances-malformed",
        "access-controls-data-null",
        "place-data-null",
        "public-data-null",
    ],
)
async def test_malformed_intercom_rows_keep_other_cameras_and_locks(
    hass: HomeAssistant,
    responses: dict[str, object],
    expected_cameras: list[str],
    expected_locks: list[tuple[str, str]],
) -> None:
    """Битая строка домофона или `data: null` не уносят камеры и замки адреса."""
    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)
    place_id = "1000000"
    payload: dict[str, object] = {
        "access_controls": [_intercom_access_control()],
        "place_cameras": [{"id": "place-camera", "name": "Place camera"}],
        "public_cameras": [{"id": "public-camera", "name": "Public camera"}],
        **responses,
    }

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.query_places = AsyncMock(return_value=[{"place": {"id": place_id}}])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=payload["access_controls"])
        api.query_cameras = AsyncMock(return_value=payload["place_cameras"])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=payload["public_cameras"])
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(return_value=None)

        data = await ElektronnyGorodUpdateCoordinator(hass, entry=entry)._async_update_data()

    assert [camera["id"] for camera in data["cameras"]] == expected_cameras
    assert [
        (lock["access_control_id"], lock["entrance_id"]) for lock in data["locks"]
    ] == expected_locks


@pytest.mark.parametrize("not_a_list", [None, {"rows": []}], ids=["null", "object"])
@pytest.mark.parametrize(
    ("kind", "what", "expected_cameras", "expected_locks"),
    [
        ("access_controls", "Домофоны", ["place-camera", "public-camera"], []),
        (
            "place_cameras",
            "Камеры места",
            ["intercom-camera", "public-camera"],
            [("AC1", "E1")],
        ),
        (
            "public_cameras",
            "Общедомовые камеры",
            ["intercom-camera", "place-camera"],
            [("AC1", "E1")],
        ),
    ],
    ids=["access-controls", "place-cameras", "public-cameras"],
)
async def test_list_answer_that_is_not_a_list_complains_once(
    hass: HomeAssistant,
    caplog,
    kind: str,
    what: str,
    expected_cameras: list[str],
    expected_locks: list[tuple[str, str]],
    not_a_list: object,
) -> None:
    """Не-список вместо списка — отказ вида данных, а не «у адреса ничего нет».

    Пустой разбор такого ответа молча убирал камеры и замки адреса: шаг
    считался успешным, и в журнале не оставалось ни строки. Правило Silver
    `log-when-unavailable` требует одной жалобы на пропажу и одной строки о
    возвращении. Остальные данные адреса при этом остаются.
    """
    import logging

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)
    healthy: dict[str, object] = {
        "access_controls": [_intercom_access_control()],
        "place_cameras": [{"id": "place-camera", "name": "Place camera"}],
        "public_cameras": [{"id": "public-camera", "name": "Public camera"}],
    }
    queries = {
        "access_controls": "query_access_controls",
        "place_cameras": "query_cameras",
        "public_cameras": "query_public_cameras",
    }

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.query_places = AsyncMock(return_value=[{"place": {"id": "1000000"}}])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_sections = AsyncMock(return_value=[])
        for key, query in queries.items():
            setattr(api, query, AsyncMock(return_value=healthy[key]))
        setattr(api, queries[kind], AsyncMock(return_value=not_a_list))
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(return_value=None)

        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)

        with caplog.at_level(logging.INFO):
            for _ in range(3):
                data = await coordinator._async_update_data()

            assert [camera["id"] for camera in data["cameras"]] == expected_cameras
            assert [
                (lock["access_control_id"], lock["entrance_id"])
                for lock in data["locks"]
            ] == expected_locks
            complaints = [r.getMessage() for r in caplog.records if "нет данных" in r.getMessage()]
            assert len(complaints) == 1, complaints
            assert complaints[0].startswith(f"{what}: "), complaints

            setattr(api, queries[kind], AsyncMock(return_value=healthy[kind]))
            for _ in range(2):
                data = await coordinator._async_update_data()

        assert [camera["id"] for camera in data["cameras"]] == [
            "intercom-camera", "place-camera", "public-camera",
        ]
        recovered = [
            r.getMessage() for r in caplog.records
            if "данные снова приходят" in r.getMessage()
        ]
        assert len(recovered) == 1, recovered
        assert recovered[0].startswith(f"{what}: "), recovered
        assert len([r for r in caplog.records if "нет данных" in r.getMessage()]) == 1


async def test_total_outage_is_not_logged_by_us_at_all(
    hass: HomeAssistant, caplog
) -> None:
    """Полное молчание оператора не пишем сами — это делает ядро, и один раз.

    Ядро логирует отказ обновления на переходе и возвращение данных
    (`Error fetching … data` / `Fetching … data recovered`). Свой
    `LOGGER.exception` рядом с ним давал полный трейсбек на КАЖДОМ цикле:
    под три сотни за сутки недоступности, против правила Silver
    `log-when-unavailable`. Заодно проверяем, что наружу уходит тип
    исключения, а не текст оператора: в тексте бывает адрес или id.
    """
    import logging

    from homeassistant.helpers.update_coordinator import UpdateFailed

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(
            side_effect=ClientError("сервер по адресу Ленина 1 недоступен")
        )

        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)

        with caplog.at_level(logging.DEBUG):
            for _ in range(5):
                with pytest.raises(UpdateFailed) as err:
                    await coordinator._async_update_data()

        assert "ClientError" in str(err.value)
        assert "Ленина" not in str(err.value), "текст оператора наружу не выпускаем"
        ours = [
            r for r in caplog.records
            if r.name.startswith("custom_components.elektronny_gorod")
            and (r.exc_info is not None or "недоступ" in r.msg or "places" in r.msg)
        ]
        assert ours == [], "об отказе обновления сообщает ядро, а не мы"


async def test_empty_place_list_complains_once_and_notices_recovery(
    hass: HomeAssistant, caplog
) -> None:
    """Пустой список адресов — одна жалоба, и одна строка о возвращении.

    У заблокированного аккаунта список пуст сутками; жалоба на каждом цикле
    была бы тем же спамом, что и по подзапросам.
    """
    import logging

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[])
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_dnd_settings = AsyncMock(return_value=[])
        api.query_balance = AsyncMock(return_value={})

        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)

        with caplog.at_level(logging.INFO):
            for _ in range(3):
                await coordinator._async_update_data()

            complaints = [r for r in caplog.records if "нет данных" in r.getMessage()]
            assert len(complaints) == 1
            # Причина в подставленном виде, а не шаблон: пустой список — не
            # исключение, и лог не должен утверждать поломку.
            assert "оператор вернул пустой список" in complaints[0].getMessage()

            caplog.clear()
            api.query_places = AsyncMock(return_value=[{
                "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
                "place": {"id": "1000000", "address": "addr"},
            }])
            await coordinator._async_update_data()

            assert [r for r in caplog.records if "данные снова приходят" in r.getMessage()], (
                "возвращение данных должно быть видно"
            )


# ─── ServicePipe / WAF (A-92) ───────────────────────────────────────────────


async def test_servicepipe_403_setup_retries_without_reauth(
    hass: HomeAssistant,
) -> None:
    """403 ServicePipe на query_places не запускает reauth и переводит entry в SETUP_RETRY."""
    entry = _make_config_entry()
    entry.add_to_hass(hass)

    waf_err = ServicePipeBlockError(403, request_id="12345678901:2")

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(side_effect=waf_err)

        assert not await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

    assert entry.state is ConfigEntryState.SETUP_RETRY
    assert not hass.config_entries.flow.async_progress_by_handler(DOMAIN)


async def test_servicepipe_on_places_raises_update_failed_and_records_block(
    hass: HomeAssistant,
) -> None:
    """query_places при ServicePipeBlockError поднимает UpdateFailed и заполняет last_waf_block."""
    from homeassistant.helpers.update_coordinator import UpdateFailed

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    waf_err = ServicePipeBlockError(403, request_id="12345678901:2")

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(side_effect=waf_err)

        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)

        with pytest.raises(UpdateFailed, match="places: ServicePipeBlockError"):
            await coordinator._async_update_data()

    assert coordinator.last_waf_block is not None
    assert coordinator.last_waf_block["request_id"] == "1234...01:2"
    assert isinstance(coordinator.last_waf_block["at"], str)


async def test_servicepipe_on_subcall_records_block_and_clears_on_clean_tick(
    hass: HomeAssistant,
) -> None:
    """WAF в per-place подзапросе обновляет last_waf_block, а чистый тик его сбрасывает."""
    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    waf_err = ServicePipeBlockError(403, request_id="sp-req-1234567890ab")

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(return_value=[{
            "subscriber": {"id": "S1", "accountId": "A1", "name": "Test"},
            "place": {"id": "1000000", "address": "addr"},
        }])
        api.query_balance = AsyncMock(side_effect=waf_err)
        api.query_screens_settings = AsyncMock(return_value={})
        api.query_access_controls = AsyncMock(return_value=[])
        api.query_cameras = AsyncMock(return_value=[])
        api.query_sections = AsyncMock(return_value=[])
        api.query_public_cameras = AsyncMock(return_value=[])
        api.query_dnd_settings = AsyncMock(return_value=[])

        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)
        await coordinator._async_update_data()

        assert coordinator.last_waf_block is not None
        assert coordinator.last_waf_block["request_id"] == "sp-r...90ab"

        # Чистый тик без WAF-блокировок сбрасывает last_waf_block.
        api.query_balance = AsyncMock(return_value={"balance": 100.0})
        await coordinator._async_update_data()

        assert coordinator.last_waf_block is None


@pytest.mark.parametrize(
    "error",
    [
        pytest.param(TimeoutError(), id="timeout"),
        pytest.param(ServerDisconnectedError(), id="disconnected"),
        pytest.param(ClientConnectionError("сеть"), id="connection"),
    ],
)
async def test_unreachable_operator_is_unavailable_not_an_error(
    hass: HomeAssistant, caplog, error: Exception
) -> None:
    """Недоступный оператор — `info` «unavailable», а не `ERROR` в журнале.

    Таймаут и обрыв сети — это недоступность источника, а не сбой данных:
    `UpdateFailedUnreachable` (HA 2026.12) пишет переход на уровне `info`,
    как требует правило Silver `log-when-unavailable`. Сущности при этом
    так же недоступны — меняется только уровень записи.
    """
    import logging

    from homeassistant.helpers.update_coordinator import UpdateFailedUnreachable

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(side_effect=error)
        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)

        with caplog.at_level(logging.INFO):
            await coordinator.async_refresh()

    assert coordinator.last_update_success is False
    assert isinstance(coordinator.last_exception, UpdateFailedUnreachable)
    ours = [r for r in caplog.records if r.name == coordinator.logger.name]
    assert not [r for r in ours if r.levelno >= logging.WARNING], [
        r.getMessage() for r in ours
    ]
    assert any(
        r.levelno == logging.INFO and "is unavailable" in r.getMessage() for r in ours
    )


async def test_operator_http_failure_stays_an_update_error(
    hass: HomeAssistant, caplog
) -> None:
    """Ответ оператора с ошибкой — не недоступность: остаётся `UpdateFailed`.

    Оператор ответил, значит, источник достижим; отказ по статусу ядро
    пишет как ошибку обновления, как и прежде.
    """
    import logging

    from homeassistant.helpers.update_coordinator import (
        UpdateFailed,
        UpdateFailedUnreachable,
    )

    from custom_components.elektronny_gorod.coordinator import (
        ElektronnyGorodUpdateCoordinator,
    )

    entry = _make_config_entry()
    entry.add_to_hass(hass)
    response = MagicMock(spec=ClientResponse)
    response.status = 503

    with patch(
        "custom_components.elektronny_gorod.coordinator.ElektronnyGorodAPI"
    ) as cls:
        api = cls.return_value
        api.http = AsyncMock()
        api.http.user_agent = AsyncMock()
        api.query_places = AsyncMock(side_effect=ClientError(response))
        coordinator = ElektronnyGorodUpdateCoordinator(hass, entry=entry)

        with caplog.at_level(logging.INFO):
            await coordinator.async_refresh()

    assert isinstance(coordinator.last_exception, UpdateFailed)
    assert not isinstance(coordinator.last_exception, UpdateFailedUnreachable)
    assert any(
        r.levelno == logging.ERROR and "Error fetching" in r.getMessage()
        for r in caplog.records
        if r.name == coordinator.logger.name
    )
