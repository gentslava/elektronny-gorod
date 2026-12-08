"""Выбор приложения записи: «Мой Дом» или «Умный Дом.ру» (A-156)."""
from __future__ import annotations

import pytest

from custom_components.elektronny_gorod.brand import (
    BRANDS,
    MY_HOME,
    SMART_DOMRU,
    brand_for_operator,
    brand_for_places,
)


@pytest.mark.parametrize(
    ("operator_id", "expected"),
    [
        ("1", MY_HOME),
        (1, MY_HOME),
        ("2", SMART_DOMRU),
        (74, SMART_DOMRU),
        # Вход готовым токеном оператора не знает: бренд не угадываем.
        ("null", None),
        (None, None),
    ],
)
def test_brand_follows_operator(operator_id, expected) -> None:
    assert brand_for_operator(operator_id) is expected


def _place(operator_id) -> dict:
    return {"place": {"id": 1, "operatorId": operator_id}}


@pytest.mark.parametrize(
    ("places", "expected"),
    [
        ([_place(1), _place(1)], MY_HOME),
        ([_place(3)], SMART_DOMRU),
        # Адреса разных операторов: одного приложения на них нет.
        ([_place(1), _place(3)], None),
        ([], None),
        (None, None),
        ([{"place": {"id": 1}}], None),
        ([{"subscriberId": 1}], None),
    ],
)
def test_brand_follows_places_of_one_operator(places, expected) -> None:
    assert brand_for_places(places) is expected


@pytest.mark.parametrize("brand", list(BRANDS.values()))
def test_firebase_set_belongs_to_one_project(brand) -> None:
    """App id Firebase несёт номер своего sender: набор не перемешан."""
    assert brand.fcm_app_id.split(":")[1] == brand.fcm_sender_id


def test_brands_differ_in_every_brand_field() -> None:
    for field in (
        "code",
        "app_id",
        "sip_push_app_id",
        "fcm_project_id",
        "fcm_app_id",
        "fcm_api_key",
        "fcm_sender_id",
        "fcm_bundle_id",
    ):
        assert getattr(MY_HOME, field) != getattr(SMART_DOMRU, field), field
