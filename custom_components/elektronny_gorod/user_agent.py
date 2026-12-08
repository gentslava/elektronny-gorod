import uuid
from random import choice
from .brand import BRANDS, MY_HOME, AppBrand
from .const import (
    APP_VERSION,
    ANDROID_DEVICES,
    ANDROID_OS_VER,
)

class UserAgent:
    def __init__(self) -> None:
        rand_phone = choice(ANDROID_DEVICES)
        self.phone_manufacturer: str = rand_phone["manufacturer"]
        self.phone_model: str = rand_phone["model"]
        self.android_ver: str = ANDROID_OS_VER
        self.app_version: dict = APP_VERSION
        self.account_id: str = ""
        self.operator_id: str = "null"
        self.uuid: str = str(uuid.uuid4())
        self.place_id: str = "null"
        # Приложение, которым представляемся (`brand.py`). `None` — ещё не
        # определено: запись добавлена готовым токеном, а адреса не
        # прочитаны. До этого запись остаётся «Мой Дом», как было всегда.
        self.brand: AppBrand | None = None

    @property
    def app(self) -> AppBrand:
        """Бренд приложения в запросах: определённый либо «Мой Дом»."""
        return self.brand or MY_HOME

    def json(self) -> dict:
        return {
            "phone_manufacturer": self.phone_manufacturer,
            "phone_model": self.phone_model,
            "android_ver": self.android_ver,
            "app_version": self.app_version,
            "account_id": self.account_id,
            "operator_id": self.operator_id,
            "uuid": self.uuid,
            "place_id": self.place_id,
            "brand": self.brand.code if self.brand else None,
        }

    def from_json(self, value: dict) -> None:
        self.phone_manufacturer: str = value["phone_manufacturer"]
        self.phone_model: str = value["phone_model"]
        self.android_ver: str = value["android_ver"]
        # Версия приложения берётся из константы, а не из сохранённого
        # значения: настоящее приложение обновляется, а телефон под ним
        # остаётся прежним. Раньше здесь стояло `value["app_version"]`, и
        # поднятая версия доезжала только до новых записей — у остальных
        # интеграция навсегда представлялась той версией, при которой её
        # настроили, вопреки ADR-0006. Всё, что определяет само устройство
        # — модель, `uuid`, `account_id`, — сохраняется как было, иначе у
        # оператора аккаунт выглядел бы переехавшим на новый телефон.
        self.app_version: dict = APP_VERSION
        self.account_id: str = value["account_id"]
        self.operator_id: str = value["operator_id"]
        self.uuid: str = value["uuid"]
        self.place_id: str = value["place_id"]
        # Записи, настроенные до A-156, бренда не хранят.
        self.brand = BRANDS.get(value.get("brand") or "")

    def __str__(self):
        _phone_manufacturer = self.phone_manufacturer
        _phone_model = self.phone_model
        _android_ver = self.android_ver
        _app_version = self.app_version
        _account_id = self.account_id
        _operator_id = self.operator_id
        _uuid = self.uuid
        _place_id = self.place_id
        return f"{_phone_manufacturer} {_phone_model} | Android {_android_ver} | {self.app.code} | {_app_version["name"]} ({_app_version["code"]}) | {_account_id} | {_operator_id} | {_uuid} | {_place_id}"
