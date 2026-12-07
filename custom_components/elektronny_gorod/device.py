"""Иерархия устройств: адрес (place) — родитель домофонов и камер подъезда.

HA 2026.8 объявил `via_device` устаревшим, а 2026.9 убрал его из `DeviceInfo`
(в `async_get_or_create` поле пока принимается — до 2027.8). Прежнее поле
адресовало родителя по `identifiers` и допускало ссылку на ещё не созданное
устройство, резолвя её позже. Пришедший на замену `via_device_id` принимает
**готовый** `device_id`, поэтому адрес обязан существовать раньше, чем на него
сошлётся первая платформа, — иначе связь теряется, а устройства выстраиваются
плоским списком (A-100).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Any, TypedDict

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.device_registry import DeviceInfo

from .const import AREA_INTERCOM, DOMAIN

# Производитель устройства — оператор адреса, которому оно принадлежит.
# `operatorId` 1 — Новотелеком, остальные — филиалы Дом.ру (справочник
# `GET /public/v1/operators`, api-reference).
MANUFACTURER_ELEKTRONNY_GOROD = "Электронный город"
MANUFACTURER_DOMRU = "Дом.ру"
_OPERATOR_ID_ELEKTRONNY_GOROD = 1


_PLACE_PREFIX = "place_"


def entrance_identifier(
    place_id: Any,
    access_control_id: Any,
    entrance_id: Any,
) -> tuple[str, str]:
    """Стабильный identifier устройства точки входа / домофона."""
    return (DOMAIN, f"entrance_{place_id}_{access_control_id}_{entrance_id or 'main'}")


def intercom_device_info(
    place_id: Any,
    access_control_id: Any,
    entrance_id: Any,
    name: str,
    manufacturer: str,
    via_device_id: str | None,
) -> DeviceInfo:
    """Собрать `DeviceInfo` домофона, привязанного к устройству адреса."""
    return DeviceInfo(
        identifiers={entrance_identifier(place_id, access_control_id, entrance_id)},
        name=name,
        manufacturer=manufacturer,
        model="Intercom",
        suggested_area=AREA_INTERCOM,
        **_place_link(via_device_id),
    )


def neighbor_camera_device_info(
    camera_id: str,
    name: str,
    manufacturer: str,
    via_device_id: str | None,
) -> DeviceInfo:
    """Собрать `DeviceInfo` камеры соседнего подъезда под устройством адреса.

    Своё устройство, а не устройство домофона: у чужого подъезда нет ни
    замка, ни вызова (#117). Identifier — тот же `camera_<id>`, что у
    общедомовых, поэтому камера, сменившая источник при устранении дублей,
    остаётся тем же устройством.
    """
    return DeviceInfo(
        identifiers={(DOMAIN, f"camera_{camera_id}")},
        name=name,
        manufacturer=manufacturer,
        model="Neighbor Entrance Camera",
        suggested_area=AREA_INTERCOM,
        **_place_link(via_device_id),
    )


def dedupe_access_controls(
    locks: Iterable[dict[str, Any]],
) -> dict[tuple[str, str | int], dict[str, Any]]:
    """Выбрать точку входа для каждой пары исходных ID сущностей HA."""
    by_ac: dict[tuple[str, str | int], dict[str, Any]] = {}
    for lock_info in locks:
        place_id = lock_info.get("place_id")
        access_control_id = lock_info.get("access_control_id")
        if place_id is None or access_control_id is None:
            continue
        key = (place_id, access_control_id)
        current = by_ac.get(key)
        if current is None or str(lock_info.get("entrance_id") or "") < str(
            current.get("entrance_id") or ""
        ):
            by_ac[key] = lock_info
    return by_ac


def place_label(place: Mapping[str, Any]) -> str | None:
    """Вернуть читаемый адрес или имя места из ответа оператора."""
    address = place.get("address")
    if isinstance(address, dict):
        address = address.get("visibleAddress")
    if isinstance(address, str) and address:
        return address
    name = place.get("name")
    return name if isinstance(name, str) and name else None


def _find_place(data: Mapping[str, Any] | None, place_id: Any) -> Mapping[str, Any]:
    """Вернуть `place` из `subscriber-places` по ID адреса любого типа.

    ID приходит числом, а сущности хранят его то числом, то строкой.
    """
    for subscriber_place in (data or {}).get("places") or []:
        place = subscriber_place.get("place") or {}
        if str(place.get("id") or "") == str(place_id):
            return place
    return {}


def place_display_name(data: Mapping[str, Any] | None, place_id: str) -> str:
    """Вернуть подпись места по строковому ID адреса."""
    return place_label(_find_place(data, place_id)) or f"Place {place_id}"


def place_manufacturer(data: Mapping[str, Any] | None, place_id: Any) -> str:
    """Оператор адреса — производитель его устройств.

    Берётся из `place.operatorId` ответа `subscriber-places`: он приходит при
    любом способе входа, тогда как `operator_id` записи при входе по токену —
    строка `"null"`. Все сущности одного устройства обязаны звать эту функцию
    с одними данными: побеждает последний переданный `DeviceInfo`.
    """
    operator_id = _find_place(data, place_id).get("operatorId")
    if operator_id == _OPERATOR_ID_ELEKTRONNY_GOROD:
        return MANUFACTURER_ELEKTRONNY_GOROD
    return MANUFACTURER_DOMRU


def place_identifier(place_id: str) -> tuple[str, str]:
    """Стабильный identifier устройства адреса."""
    return (DOMAIN, f"{_PLACE_PREFIX}{place_id}")


def place_id_from_identifiers(
    identifiers: Iterable[tuple[str, str]] | None,
) -> str | None:
    """Обратное к `place_identifier`: адрес, который представляет устройство.

    `None` — устройство не наше или не адрес (камера, домофон, экран вызова).
    Кодировка id живёт в одном модуле с прямой функцией: разъехавшись, они
    молча вернули бы не тот адрес, а не ошибку.

    Аргумент — сами `identifiers`, а не устройство: реестр отдаёт то
    `DeviceEntry`, то `ChildDeviceEntry`, а общий базовый класс появился
    только после минимальной поддерживаемой линии HA. Имя поля есть у обоих
    и во всех версиях, класс — нет.
    """
    for domain, identifier in identifiers or ():
        if domain == DOMAIN and identifier.startswith(_PLACE_PREFIX):
            return identifier.removeprefix(_PLACE_PREFIX) or None
    return None


@callback
def async_register_place_devices(
    hass: HomeAssistant,
    entry: ConfigEntry,
    data: dict[str, Any] | None,
) -> None:
    """Создать устройства адресов до forward-а платформ.

    Порядок платформ тут против нас: `camera` идёт раньше `sensor`, который
    исторически создавал адрес попутно.
    """
    device_registry = dr.async_get(hass)
    for subscriber_place in (data or {}).get("places") or []:
        place = subscriber_place.get("place") or {}
        place_id = str(place.get("id") or "")
        if not place_id:
            continue
        device_registry.async_get_or_create(
            config_entry_id=entry.entry_id,
            identifiers={place_identifier(place_id)},
            name=place_display_name(data, place_id),
            manufacturer=place_manufacturer(data, place_id),
            model="Place",
        )


@callback
def place_device_id(hass: HomeAssistant, entry_id: str, place_id: str) -> str | None:
    """Вернуть `device_id` адреса этого config entry, если он уже создан.

    Читаем реестр напрямую, а не собственную карту в `hass.data`: ядро даёт
    для этого штатную обёртку, а `identifiers` уникальны внутри записи, так
    что связь не может уйти в чужой аккаунт. `None` означает, что адрес ещё
    не зарегистрирован — связь появится на следующем setup.
    """
    try:
        return dr.async_get_device_id_by_identifier(
            hass, place_identifier(place_id), config_entry_id=entry_id
        )
    except ValueError:
        return None


class _PlaceLink(TypedDict, total=False):
    via_device_id: str


def _place_link(via_device_id: str | None) -> _PlaceLink:
    """Аргумент связи с адресом для `DeviceInfo`, если `device_id` уже известен.

    Поле либо задано, либо отсутствует. Разница существенная — явный `None`
    ядро понимает как «отвязать», а пропуск поля оставляет существующую связь
    нетронутой. Благодаря этому установки с прежней плоской версией получают
    иерархию на первом же старте, без отдельной миграции.

    Связь передаётся в конструктор, а не дописывается после: до 2026.11
    `DeviceInfo` — `TypedDict`, с 2026.11 — dataclass, и запись ключом с 2026.12
    ядро помечает устаревшей (перестанет работать в 2027.12), а атрибута у
    словаря нет. Конструктор принимает поле на всех поддерживаемых линиях.
    """
    return {"via_device_id": via_device_id} if via_device_id else {}
