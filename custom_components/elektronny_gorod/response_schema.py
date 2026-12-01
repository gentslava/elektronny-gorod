"""Обезличенная схема ответа оператора для диагностики (#117).

Непустую секцию «Соседние подъезды» живьём никто не снимал: её форма известна
только из DTO APK. Автор #117 выкладывает выгрузку диагностики в issue, поэтому
по ней должна восстанавливаться схема ответа — дерево ключей и типы, — но ни
одного значения абонента: ни адреса, ни имени, ни идентификатора, ни числа.

Строки и числа заменяются маской: длина или число цифр и признак совпадения с
идентификатором нашей камеры, домофона или подъезда — по нему видно, на что
ссылается поле, не раскрывая само значение. `bool` и `null` остаются как есть.
Как есть остаются только перечисления оператора по ключам из `raw_keys`
(`type`, `title` секций): это не данные абонента, а без них схему не прочесть.
"""
from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

# Элементов на список: порядок и форма видны и на первых, а выгрузка и
# debug-строка не растут с размером дома.
MAX_ITEMS = 20

# Перечисление длиннее — уже не перечисление: такое значение маскируется.
_MAX_RAW_LEN = 64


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


def masked_schema(
    value: Any,
    own: OwnIds,
    raw_keys: frozenset[str] = frozenset(),
    *,
    deep: bool = False,
) -> Any:
    """Return the masked schema of an operator answer.

    `raw_keys` действуют в объектах верхнего уровня (элементы корневого
    списка или сам корневой объект), с `deep` — на любой глубине.
    """
    if isinstance(value, dict):
        nested = raw_keys if deep else frozenset()
        return {
            "type": "object",
            "keys": {
                _masked_key(key, index): (
                    _raw(item, own) if key in raw_keys else
                    masked_schema(item, own, nested, deep=deep)
                )
                for index, (key, item) in enumerate(value.items())
            },
        }
    if isinstance(value, list):
        return {
            "type": "list",
            "len": len(value),
            "items": [
                masked_schema(item, own, raw_keys, deep=deep)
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


def _raw(value: Any, own: OwnIds) -> dict[str, Any]:
    """Keep an operator enum as is; anything else is masked."""
    if isinstance(value, str) and len(value) <= _MAX_RAW_LEN:
        return {"type": "str", "value": value}
    return masked_schema(value, own)


def _masked_key(key: Any, index: int) -> str:
    """Field names stay; a key that looks like data (an id) is masked."""
    if isinstance(key, str) and key and not key.isdigit() and len(key) <= _MAX_RAW_LEN:
        return key
    return f"<key {index}: {type(key).__name__} len={len(str(key))}>"


def _with_match(mask: dict[str, Any], value: Any, own: OwnIds) -> dict[str, Any]:
    if (kinds := own.match(str(value))) is not None:
        mask["matches"] = kinds
    return mask


def _id_set(values: Iterable[Any]) -> frozenset[str]:
    return frozenset(str(value) for value in values if value not in (None, ""))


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
                masked_schema(answers["screen_sections"], own, _SECTION_RAW_KEYS)
                if "screen_sections" in answers
                else None
            ),
            "settings_screens": (
                masked_schema(answers["settings_screens"], own, _SCREENS_RAW_KEYS, deep=True)
                if "settings_screens" in answers
                else None
            ),
        }
        for number, answers in enumerate(responses.values(), 1)
    ]


# `type`/`title` секции «Соседние подъезды» — перечисление и подпись экрана
# приложения; `type` в `settings/screens` — тип раздела и элемента на любой
# глубине: по нему видно, как хранится скрытие соседа.
_SECTION_RAW_KEYS = frozenset({"type", "title"})
_SCREENS_RAW_KEYS = frozenset({"type"})
