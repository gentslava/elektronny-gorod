"""Обезличенная схема ответа оператора для диагностики (#117).

Непустую секцию «Соседние подъезды» живьём никто не снимал: её форма известна
только из DTO APK. Автор #117 выкладывает выгрузку диагностики в issue, поэтому
по ней должна восстанавливаться схема ответа — дерево ключей и типы, — но ни
одного значения абонента: ни адреса, ни имени, ни идентификатора, ни числа.

Строки и числа заменяются маской: длина или число цифр и признак совпадения с
идентификатором нашей камеры, домофона или подъезда — по нему видно, на что
ссылается поле, не раскрывая само значение. `bool` и `null` остаются как есть.
Ключ остаётся, только если он похож на имя поля: ключ-номер, UUID или адрес —
уже данные. Как есть остаются только перечисления оператора по правилам
`_SECTION_RAW` и `_SCREENS_RAW`: это не данные абонента, а без них схему не
прочесть. Сводка координатора (`_SectionsShape`) берёт ключи и типы через те
же `masked_key` и `enum_or_mask`.
"""
from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
import re
from typing import Any

# Элементов на список: порядок и форма видны и на первых, а выгрузка и
# debug-строка не растут с размером дома.
MAX_ITEMS = 20

# Перечисление или имя поля длиннее — уже не они: такое значение маскируется.
_MAX_RAW_LEN = 64
_FIELD_NAME = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_ENUM = re.compile(r"[A-Z_]+")

# Секция «Соседние подъезды» (`coordinator._NEIGHBOR_SECTION_TYPE`): её
# подпись — строка экрана приложения, у остальных секций подпись не открываем.
_NEIGHBOR_SECTION_TYPE = "ACCESS_CONTROL_CAMERA"

# Правило «значение по этому ключу можно оставить как есть»: значение и
# объект, в котором оно лежит.
type RawRule = Callable[[Any, Mapping[str, Any]], bool]


@dataclass(frozen=True)
class OwnIds:
    """Идентификаторы своих камер, домофонов и подъездов — для признака совпадения."""

    cameras: frozenset[str] = frozenset()
    access_controls: frozenset[str] = frozenset()
    entrances: frozenset[str] = frozenset()

    @classmethod
    def of(
        cls,
        cameras: Iterable[Any],
        access_controls: Iterable[Any],
        entrances: Iterable[Any],
    ) -> OwnIds:
        """Build the id sets, dropping empty values."""
        return cls(_id_set(cameras), _id_set(access_controls), _id_set(entrances))

    def match(self, value: str) -> str | None:
        """Name the own id kinds equal to `value`, joined by `|`, or `None`."""
        kinds = [
            kind
            for kind, ids in (
                ("own_camera", self.cameras),
                ("own_access_control", self.access_controls),
                ("own_entrance", self.entrances),
            )
            if value in ids
        ]
        return "|".join(kinds) or None


def is_enum(value: Any, _container: Mapping[str, Any] | None = None) -> bool:
    """Whether a value looks like an operator enum (`ACCESS_CONTROL_CAMERA`)."""
    return (
        isinstance(value, str)
        and len(value) <= _MAX_RAW_LEN
        and _ENUM.fullmatch(value) is not None
    )


def enum_or_mask(value: Any) -> str:
    """The value itself if it is an enum, otherwise its type and length."""
    if is_enum(value):
        return value
    if isinstance(value, str):
        return f"<str len={len(value)}>"
    return f"<{type(value).__name__}>"


def masked_key(key: Any, index: int | None = None) -> str:
    """A field name stays; a key that looks like data (an id, an address) is masked."""
    if isinstance(key, str) and len(key) <= _MAX_RAW_LEN and _FIELD_NAME.fullmatch(key):
        return key
    where = "" if index is None else f" {index}"
    return f"<key{where}: {type(key).__name__} len={len(str(key))}>"


def masked_schema(
    value: Any,
    own: OwnIds,
    raw: Mapping[str, RawRule] | None = None,
    *,
    deep: bool = False,
) -> Any:
    """Return the masked schema of an operator answer.

    Правила `raw` действуют в корневом объекте или в объектах — элементах
    корневого списка, а с `deep` — на любой глубине. Вложенный список
    правила не наследует: `[[{"title": …}]]` — уже не секция.
    """
    rules = raw or {}
    nested = rules if deep else None
    if isinstance(value, dict):
        return {
            "type": "object",
            "keys": {
                masked_key(key, index): (
                    {"type": "str", "value": item}
                    if key in rules and rules[key](item, value)
                    else masked_schema(item, own, nested, deep=deep)
                )
                for index, (key, item) in enumerate(value.items())
            },
        }
    if isinstance(value, list):
        return {
            "type": "list",
            "len": len(value),
            "items": [
                masked_schema(
                    item, own, rules if isinstance(item, dict) else nested, deep=deep
                )
                for item in value[:MAX_ITEMS]
            ],
        }
    return _masked_scalar(value, own)


def _masked_scalar(value: Any, own: OwnIds) -> dict[str, Any]:
    if value is None or isinstance(value, bool):
        return {"type": "null" if value is None else "bool", "value": value}
    if isinstance(value, int):
        return _with_match({"type": "int", "digits": len(str(abs(value)))}, value, own)
    if isinstance(value, float):
        return {"type": "float"}
    if isinstance(value, str):
        mask: dict[str, Any] = {"type": "str", "len": len(value)}
        if value.isdigit():
            mask["digits"] = len(value)
        return _with_match(mask, value, own)
    return {"type": type(value).__name__}


def _is_neighbor_title(value: Any, section: Mapping[str, Any]) -> bool:
    """The title of the neighbor section, without digits (no house or entrance number)."""
    return (
        section.get("type") == _NEIGHBOR_SECTION_TYPE
        and isinstance(value, str)
        and len(value) <= _MAX_RAW_LEN
        and not any(char.isdigit() for char in value)
    )


def _with_match(mask: dict[str, Any], value: Any, own: OwnIds) -> dict[str, Any]:
    if (kinds := own.match(str(value))) is not None:
        mask["matches"] = kinds
    return mask


def _id_set(values: Iterable[Any]) -> frozenset[str]:
    return frozenset(str(value) for value in values if value not in (None, ""))


# `type` секции `screen-sections` — перечисление, `title` — подпись экрана
# приложения, но только у секции соседей; `type` в `settings/screens` — тип
# раздела и элемента на любой глубине: по нему видно, как хранится скрытие.
_SECTION_RAW: Mapping[str, RawRule] = {"type": is_enum, "title": _is_neighbor_title}
_SCREENS_RAW: Mapping[str, RawRule] = {"type": is_enum}


def _sections_schema(answer: Any, own: OwnIds) -> Any:
    """Masked `screen-sections` answer with its envelope.

    Секции лежат в конверте `{"sections": [...]}`: правила секций действуют
    в элементах этого списка, а сам конверт и его соседние ключи — под
    общей маской. Ответ без конверта маскируется как список секций.
    """
    if isinstance(answer, dict) and isinstance(answer.get("sections"), list):
        schema = masked_schema(answer, own)
        schema["keys"]["sections"] = masked_schema(answer["sections"], own, _SECTION_RAW)
        return schema
    return masked_schema(answer, own, _SECTION_RAW)


def response_schemas(
    responses: Mapping[str, Mapping[str, Any]],
    own: OwnIds,
) -> list[dict[str, Any]]:
    """Masked `screen-sections` and `settings/screens` per place, in place order.

    Место обозначено номером по порядку, а не своим id. `None` — ответа не
    было (запрос не дошёл или упал раньше разбора).
    """
    return [
        {
            "place": number,
            "screen_sections": (
                _sections_schema(answers["screen_sections"], own)
                if "screen_sections" in answers
                else None
            ),
            "settings_screens": (
                masked_schema(answers["settings_screens"], own, _SCREENS_RAW, deep=True)
                if "settings_screens" in answers
                else None
            ),
        }
        for number, answers in enumerate(responses.values(), 1)
    ]
