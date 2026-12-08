"""Focused tests for the stock-app SIP registration profile."""
from __future__ import annotations

import pytest

from custom_components.elektronny_gorod.brand import MY_HOME, SMART_DOMRU
from custom_components.elektronny_gorod.sip.protocol import SipProtocol


class RecordingTransport:
    def __init__(self) -> None:
        self.sent: list[tuple[bytes, tuple | None]] = []

    def get_extra_info(self, name: str):
        return ("10.0.0.2", 5066) if name == "sockname" else None

    def sendto(self, data: bytes, addr: tuple | None = None) -> None:
        self.sent.append((data, addr))


async def test_protocol_builds_official_registration_profile() -> None:
    protocol = SipProtocol(
        {"login": "000", "password": "secret", "realm": "r.example"},
        "10.0.0.2",
        "FCM",
        "Myhome/Myhome-android",
        push_app_id="erth",
        fcm_call_id="FCM-CALL-42",
        accept_sdp=True,
        include_contact_transport=False,
    )
    transport = RecordingTransport()
    protocol.connection_made(transport)  # type: ignore[arg-type]

    register = transport.sent[0][0].decode()
    assert "Call-Id:%20FCM-CALL-42" in register
    assert "Accept: application/sdp" in register
    assert ";transport=udp" not in register


def _contact(register: str) -> str:
    """Строка Contact из REGISTER, как она ушла в сеть."""
    return next(line for line in register.split("\r\n") if line.startswith("Contact:"))


@pytest.mark.parametrize("brand", [MY_HOME, SMART_DOMRU], ids=["ntk", "erth"])
async def test_register_contact_carries_the_app_of_the_entry(brand) -> None:
    """REGISTER на проводе несёт `app-id` бренда записи (A-156).

    Пара `app-id` + `pn-tok` должна быть одного приложения: токен из
    Firebase-проекта «Умного Дом.ру» с `app-id` «Мой Дом» приложение не
    строит.
    """
    protocol = SipProtocol(
        {"login": "000", "password": "secret", "realm": "r.example"},
        "10.0.0.2",
        "FCM",
        "Myhome/Myhome-android",
        push_app_id=brand.sip_push_app_id,
        fcm_call_id="FCM-CALL-42",
        accept_sdp=True,
        include_contact_transport=False,
    )
    transport = RecordingTransport()
    protocol.connection_made(transport)  # type: ignore[arg-type]

    contact = _contact(transport.sent[0][0].decode())
    assert f";app-id={brand.sip_push_app_id};pn-type=google;" in contact
    other = SMART_DOMRU if brand is MY_HOME else MY_HOME
    assert other.sip_push_app_id not in contact
