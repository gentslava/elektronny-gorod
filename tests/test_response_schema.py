"""Обезличенная схема ответа оператора (#117): краевые формы маски.

Полный путь через координатор и выгрузку — в `test_neighbor_cameras.py`; здесь
значения, которых в синтетическом ответе нет: дробные числа, ключи-номера,
длинные «перечисления», вложенные списки, длинные списки и совпадение сразу с
двумя видами id.
"""
from __future__ import annotations

import json

import pytest

from custom_components.elektronny_gorod.response_schema import (
    MAX_ITEMS,
    OwnIds,
    enum_or_mask,
    masked_key,
    masked_schema,
    response_schemas,
)

_NONE = OwnIds()


def _sections(answer: object) -> dict:
    [place] = response_schemas({"P": {"screen_sections": answer}}, _NONE)
    return place["screen_sections"]


def _screens(answer: object) -> dict:
    [place] = response_schemas({"P": {"settings_screens": answer}}, _NONE)
    return place["settings_screens"]


def test_float_and_foreign_values_keep_only_their_type() -> None:
    assert masked_schema(12.75, _NONE) == {"type": "float"}
    assert masked_schema(object(), _NONE) == {"type": "object"}


@pytest.mark.parametrize(
    "key",
    [
        "7654321",
        "3f2b6c1e-0a4d-4e8b-9c1d-2f3e4a5b6c7d",
        "+79991234567",
        "-5",
        "12.5",
        "ул. Ключевая 7",
        "",
        "a" * 65,
    ],
)
def test_key_that_is_not_a_field_name_is_masked(key: str) -> None:
    """Открыт только ключ вида имени поля: остальное может быть данными."""
    schema = masked_schema({key: True, "name_2": "Секрет-Ключа"}, _NONE)

    assert list(schema["keys"]) == [f"<key 0: str len={len(key)}>", "name_2"]
    if key:
        assert key not in json.dumps(schema, ensure_ascii=False)
    assert masked_key(key) == f"<key: str len={len(key)}>"
    assert masked_key("accessControlId") == "accessControlId"


def test_enum_or_mask_opens_only_enum_like_values() -> None:
    assert enum_or_mask("ACCESS_CONTROL_CAMERA") == "ACCESS_CONTROL_CAMERA"
    assert enum_or_mask("A" * 65) == "<str len=65>"
    assert enum_or_mask("Тип-Секрет") == "<str len=10>"
    assert enum_or_mask("SECTION1") == "<str len=8>"
    assert enum_or_mask(None) == "<NoneType>"


@pytest.mark.parametrize(
    ("section", "title_open"),
    [
        ({"type": "ACCESS_CONTROL_CAMERA", "title": "Соседние подъезды"}, True),
        ({"type": "ACCESS_CONTROL_CAMERA", "title": "Подъезд 5"}, False),
        ({"type": "ACCESS_CONTROL_CAMERA", "title": "Ж" * 65}, False),
        ({"type": "SOMETHING_NEW", "title": "Прочее"}, False),
        ({"title": "Без типа"}, False),
    ],
)
def test_section_title_is_open_only_for_the_neighbor_section(
    section: dict, title_open: bool
) -> None:
    """Подпись открыта только у секции соседей и без цифр: в ней мог бы быть адрес."""
    keys = _sections([section])["items"][0]["keys"]

    if title_open:
        assert keys["title"] == {"type": "str", "value": section["title"]}
    else:
        assert keys["title"] == {"type": "str", "len": len(section["title"])}


@pytest.mark.parametrize(
    ("value", "is_open"),
    [
        ("ACCESS_CONTROL_CAMERA", True),
        ("Тип-Секрет", False),
        ("SECTION1", False),
        ("A" * 65, False),
        (98765, False),
    ],
)
def test_section_type_is_open_only_when_it_looks_like_an_enum(value, is_open) -> None:
    keys = _sections([{"type": value}])["items"][0]["keys"]

    if is_open:
        assert keys["type"] == {"type": "str", "value": value}
    else:
        assert "value" not in keys["type"]


def test_raw_keys_stop_at_the_section_level() -> None:
    """У секции `type` — перечисление, но у элемента и во вложенных списках — нет.

    Вложенный в корень список секцией не является: `[[{"title": …}]]` не
    должен выйти открытым.
    """
    schema = _sections([
        {"type": "ACCESS_CONTROL_CAMERA", "entities": [{"type": "ENTITY_ENUM"}]},
        [{"type": "ACCESS_CONTROL_CAMERA", "title": "Вложенный"}],
    ])

    entity = schema["items"][0]["keys"]["entities"]["items"][0]["keys"]
    nested = schema["items"][1]["items"][0]["keys"]
    assert entity["type"] == {"type": "str", "len": len("ENTITY_ENUM")}
    assert nested["type"] == {"type": "str", "len": len("ACCESS_CONTROL_CAMERA")}
    assert nested["title"] == {"type": "str", "len": len("Вложенный")}


def test_screens_type_is_open_at_any_depth_when_enum_like() -> None:
    """В `settings/screens` тип элемента — то, как хранится скрытие соседа."""
    schema = _screens({"screens": [{
        "type": "NEIGHBOR_CAMERAS",
        "hidden": [{"type": "NEIGHBORING_ENTRANCE"}, {"type": "тип-секрет"}],
    }]})

    section = schema["keys"]["screens"]["items"][0]["keys"]
    hidden = section["hidden"]["items"]
    assert section["type"] == {"type": "str", "value": "NEIGHBOR_CAMERAS"}
    assert hidden[0]["keys"]["type"] == {"type": "str", "value": "NEIGHBORING_ENTRANCE"}
    assert hidden[1]["keys"]["type"] == {"type": "str", "len": len("тип-секрет")}


def test_long_list_keeps_its_length_and_the_first_items() -> None:
    schema = masked_schema(list(range(1000, 1000 + MAX_ITEMS + 5)), _NONE)

    assert schema["len"] == MAX_ITEMS + 5
    assert len(schema["items"]) == MAX_ITEMS


def test_value_equal_to_two_kinds_of_own_id_names_both() -> None:
    own = OwnIds.of(cameras=["5005", None, ""], access_controls=[], entrances=[5005])

    assert own.cameras == frozenset({"5005"})
    assert masked_schema(5005, own) == {
        "type": "int", "digits": 4, "matches": "own_camera|own_entrance",
    }
    assert masked_schema("5005", own)["matches"] == "own_camera|own_entrance"


def test_places_are_numbered_not_named() -> None:
    """Место — номер по порядку: его id в выгрузку не попадает."""
    schemas = response_schemas(
        {"8765432": {"screen_sections": []}, "8765433": {"settings_screens": {}}},
        _NONE,
    )

    assert schemas == [
        {"place": 1, "screen_sections": {"type": "list", "len": 0, "items": []},
         "settings_screens": None},
        {"place": 2, "screen_sections": None,
         "settings_screens": {"type": "object", "keys": {}}},
    ]
