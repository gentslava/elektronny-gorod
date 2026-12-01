"""Каждая причина ошибки формы входа переведена (F-13, #116).

Ключ ошибки без строки в `config.error` HA показывает как сырой ключ. Ключи
собираются из исходников, а не перечисляются в тесте: новый отказ в `api.py`
или новая ветка формы без перевода должны ронять этот тест сами.

Граница покрытия: только ключи формы входа, записанные литералом, — те, что
поднимает `api.py` и пишут шаги `ElektronnyGorodConfigFlow`. Ключи, которые
приходят переменной, сканер не видит: `errors["base"] = result.error` шага
go2rtc (значения из `go2rtc.py`) и весь `OptionsFlow` (`options.error`).
"""
from __future__ import annotations

import ast
import json
from pathlib import Path

import pytest

import custom_components.elektronny_gorod  # noqa: F401  # load patch targets

_PACKAGE = Path(__file__).parents[1] / "custom_components" / "elektronny_gorod"
_TRANSLATIONS = ("strings.json", "translations/en.json", "translations/ru.json")

# `_ensure_phone` поднимает его только при вызове API без номера, а flow до
# такого вызова доходит лишь с номером: без него шаги заканчиваются abort
# `missing_phone`, у которого перевод в `config.abort`.
_UNREACHABLE_AS_FORM_ERROR = frozenset({"missing_phone"})


def _text(node: ast.AST | None) -> str | None:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    return None


def _dict_values(node: ast.AST | None) -> set[str]:
    if not isinstance(node, ast.Dict):
        return set()
    return {text for value in node.values if (text := _text(value))}


def _value_error_keys(tree: ast.AST) -> set[str]:
    return {
        text
        for node in ast.walk(tree)
        if isinstance(node, ast.Call)
        and isinstance(node.func, ast.Name)
        and node.func.id == "ValueError"
        and node.args
        and (text := _text(node.args[0]))
    }


def _api_keys() -> set[str]:
    """Ключи, которые `api.py` отдаёт шагам входа."""
    tree = ast.parse((_PACKAGE / "api.py").read_text(encoding="utf-8"))
    keys = _value_error_keys(tree)
    for node in ast.walk(tree):
        if isinstance(node, ast.AnnAssign | ast.Assign):
            targets = node.targets if isinstance(node, ast.Assign) else [node.target]
            if any(isinstance(t, ast.Name) and t.id == "_COMMON_REFUSALS" for t in targets):
                keys |= _dict_values(node.value)
        elif isinstance(node, ast.keyword) and node.arg in ("statuses", "error_codes"):
            keys |= _dict_values(node.value)
        elif isinstance(node, ast.FunctionDef) and node.name == "_refusal_key":
            keys |= {
                text
                for inner in ast.walk(node)
                if isinstance(inner, ast.Return) and (text := _text(inner.value))
            }
        elif isinstance(node, ast.ClassDef) and node.name == "OperatorMessageError":
            keys |= {
                text
                for inner in ast.walk(node)
                if isinstance(inner, ast.Call) and inner.args and (text := _text(inner.args[0]))
            }
    return keys


def _config_flow_keys() -> set[str]:
    """Ключи, которые шаги config flow пишут в `errors` или поднимают сами."""
    tree = ast.parse((_PACKAGE / "config_flow.py").read_text(encoding="utf-8"))
    flow = next(
        node
        for node in ast.walk(tree)
        if isinstance(node, ast.ClassDef) and node.name == "ElektronnyGorodConfigFlow"
    )
    keys = _value_error_keys(flow)
    for node in ast.walk(flow):
        if (
            isinstance(node, ast.Assign)
            and len(node.targets) == 1
            and isinstance(node.targets[0], ast.Subscript)
            and isinstance(node.targets[0].value, ast.Name)
            and node.targets[0].value.id == "errors"
            and (text := _text(node.value))
        ):
            keys.add(text)
    return keys


def _form_error_keys() -> set[str]:
    return (_api_keys() | _config_flow_keys()) - _UNREACHABLE_AS_FORM_ERROR


def test_scan_sees_the_login_refusals() -> None:
    """Сторож самого сканера: пустой набор прошёл бы проверку молча."""
    assert {
        "invalid_code",
        "planned_work",
        "operator_refused",
        "contract_problem",
        "operator_message",
        "cannot_connect",
        "unknown_account",
        "ambiguous_subscriber",
        "unknown_status",
        "waf_blocked",
        "invalid_phone",
    } <= _form_error_keys()


@pytest.mark.parametrize("translation", _TRANSLATIONS)
def test_every_form_error_is_translated(translation: str) -> None:
    errors = json.loads((_PACKAGE / translation).read_text(encoding="utf-8"))["config"][
        "error"
    ]

    assert sorted(_form_error_keys() - set(errors)) == []
