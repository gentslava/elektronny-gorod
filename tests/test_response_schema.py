"""Обезличенная схема ответа оператора (#117): краевые формы маски.

Полный путь через координатор и выгрузку — в `test_neighbor_cameras.py`; здесь
значения, которых в синтетическом ответе нет: дробные числа, ключи-номера,
длинные «перечисления», длинные списки и совпадение сразу с двумя видами id.
"""
from __future__ import annotations

import json

from custom_components.elektronny_gorod.response_schema import (
    MAX_ITEMS,
    OwnIds,
    masked_schema,
    response_schemas,
)

_NONE = OwnIds()


def test_float_and_foreign_values_keep_only_their_type() -> None:
    assert masked_schema(12.75, _NONE) == {"type": "float"}
    assert masked_schema(object(), _NONE) == {"type": "object"}


def test_key_that_looks_like_an_id_is_masked() -> None:
    """Ключ-номер — это данные, а не имя поля: в схему он не попадает."""
    schema = masked_schema({"7654321": True, "name": "Секрет-Ключа"}, _NONE)

    assert list(schema["keys"]) == ["<key 0: str len=7>", "name"]
    assert "7654321" not in json.dumps(schema)


def test_raw_key_keeps_only_short_strings() -> None:
    """Как есть — только короткая строка: длинное или не-строка маскируется."""
    raw = frozenset({"type"})

    assert masked_schema({"type": "ENUM_VALUE"}, _NONE, raw)["keys"]["type"] == {
        "type": "str", "value": "ENUM_VALUE",
    }
    assert masked_schema({"type": "Ж" * 65}, _NONE, raw)["keys"]["type"] == {
        "type": "str", "len": 65,
    }
    assert masked_schema({"type": 98765}, _NONE, raw)["keys"]["type"] == {
        "type": "int", "digits": 5,
    }


def test_raw_keys_stop_at_the_top_unless_deep() -> None:
    """У секции `type` — перечисление, но во вложенном объекте — уже нет."""
    raw = frozenset({"type"})
    answer = [{"type": "TOP", "inner": {"type": "Вложенный-Секрет"}}]

    shallow = masked_schema(answer, _NONE, raw)["items"][0]["keys"]
    deep = masked_schema(answer, _NONE, raw, deep=True)["items"][0]["keys"]

    assert shallow["type"] == {"type": "str", "value": "TOP"}
    assert shallow["inner"]["keys"]["type"] == {"type": "str", "len": 16}
    assert deep["inner"]["keys"]["type"] == {"type": "str", "value": "Вложенный-Секрет"}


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
