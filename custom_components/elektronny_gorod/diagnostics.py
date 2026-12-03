"""Diagnostics для Elektronny Gorod (S-08 / S-16 / S-23 / A-23, ADR-0004).

HA по умолчанию при экспорте diagnostics дампит `entry.data`/`entry.options`
целиком — там access_token / refresh_token / go2rtc creds / user_agent
(с account_id), а production title дублирует name + account_id. Этот модуль
маскирует их через `async_redact_data`, чтобы
пользователь мог безопасно поделиться диагностикой.
"""
from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from ._logging import SENSITIVE_KEYS
from .coordinator import async_get_coordinator
from .const import (
    CONF_ACCOUNT_ID,
    CONF_CONTRACT,
    CONF_GO2RTC_BASE_URL,
    CONF_OPERATOR_ID,
    CONF_PHONE,
    CONF_SUBSCRIBER_ID,
    DOMAIN,
)
from .http import redact_request_id

# Источник правды по секретам — SENSITIVE_KEYS из _logging.py (ADR-0004).
# Дополняем PII-идентификаторами и CONF_GO2RTC_BASE_URL (URL может содержать
# userinfo, токен в path reverse proxy или query-параметрах и не требуется в
# публичном контракте diagnostics — A-126 / S-30).
TO_REDACT: frozenset[str] = SENSITIVE_KEYS | {
    CONF_PHONE,
    CONF_CONTRACT,
    CONF_OPERATOR_ID,
    CONF_ACCOUNT_ID,
    CONF_SUBSCRIBER_ID,
    CONF_GO2RTC_BASE_URL,
    "title",
    "name",
    "address",
}


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: ConfigEntry
) -> dict[str, Any]:
    """Вернуть redact-нутую диагностику config entry."""
    diagnostics: dict[str, Any] = {
        "entry": async_redact_data(entry.as_dict(), TO_REDACT),
    }

    # Снимок coordinator — только счётчики (без значений/PII) и безопасная WAF-сводка.
    coordinator = async_get_coordinator(hass, entry.entry_id)
    data = getattr(coordinator, "data", None)
    last_waf_block = getattr(coordinator, "last_waf_block", None)
    coord_diag: dict[str, Any] = {}
    if isinstance(data, dict):
        coord_diag.update({
            "places": len(data.get("places") or []),
            "cameras": len(data.get("cameras") or {}),
            "locks": len(data.get("locks") or {}),
            "balances": len(data.get("balances") or {}),
            "dnd": bool(data.get("dnd")),
        })
    screen_sections = getattr(coordinator, "screen_sections", None)
    if isinstance(screen_sections, dict):
        # Форма `screen-sections` без значений (#117): счётчики по типам
        # секций и ключи элемента соседа — для сверки живого ответа с APK.
        coord_diag["screen_sections"] = screen_sections
    if isinstance(last_waf_block, dict):
        coord_diag["last_waf_block"] = {
            "at": last_waf_block.get("at"),
            "request_id": redact_request_id(last_waf_block.get("request_id")),
        }
    if coord_diag:
        diagnostics["coordinator"] = coord_diag

    return diagnostics
