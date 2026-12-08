"""Unit-тесты создания и снятия стрима вызова в go2rtc (go2rtc.py).

Стрим вызова `eg_intercom_call` = видео домофона + аудио-мост two-way
(audio-bridge-design.md). Создаётся только PUT-ом со всеми `src`: PATCH
go2rtc берёт один `src` и делает alias на существующий rtsp-стрим (A-157).
"""
from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch
from urllib.parse import parse_qsl, urlsplit

import pytest

from custom_components.elektronny_gorod.go2rtc import (
    go2rtc_auth_headers,
    put_call_stream,
)

# Состав как в call_camera: видео уже поднятого стрима камеры + мост голоса.
_VIDEO_SRC = "rtsp://127.0.0.1:8554/eg_5#media=video"
_BRIDGE_SRC = "ffmpeg:http://192.0.2.10:40020#audio=aac#audio=opus"


class _Ctx:
    def __init__(self, resp):
        self._r = resp

    async def __aenter__(self):
        return self._r

    async def __aexit__(self, *a):
        return False


def _resp(status: int):
    r = AsyncMock()
    r.status = status
    r.text = AsyncMock(return_value="")
    return r


def _session(put_status: int = 200):
    s = MagicMock()
    s.patch = MagicMock(return_value=_Ctx(_resp(200)))
    s.put = MagicMock(return_value=_Ctx(_resp(put_status)))
    return s


async def test_call_stream_is_put_with_every_source() -> None:
    """Стрим вызова ставится одним PUT, и в нём все источники, мост голоса тоже.

    PATCH здесь нельзя: go2rtc берёт из него только первый `src`, а тот
    указывает на стрим камеры, и `eg_intercom_call` становится его alias.
    Голос гостя по SIP тогда не попадает в звонок (A-157, прод 2026-12-08).
    """
    s = _session()

    await put_call_stream(
        "http://go2rtc:1984", "eg_intercom_call", [_VIDEO_SRC, _BRIDGE_SRC], s, {}
    )

    s.patch.assert_not_called()
    s.put.assert_called_once()
    url = urlsplit(s.put.call_args.args[0])
    assert url.path == "/api/streams"
    assert parse_qsl(url.query) == [
        ("name", "eg_intercom_call"),
        ("src", _VIDEO_SRC),
        ("src", _BRIDGE_SRC),
    ]


@pytest.mark.parametrize(
    "put_outcome", [_resp(400), _resp(500), None], ids=["http_400", "http_500", "network"]
)
async def test_call_stream_failure_is_reported_without_sources(put_outcome) -> None:
    """Отказ go2rtc доходит до вызывающего, но без адресов источников.

    Молчаливый отказ означал бы разговор без звука без следа в журнале. Текст
    ошибки уходит в лог, поэтому в нём только метод и статус: ни адреса
    go2rtc, ни `src` с адресом моста.
    """
    from aiohttp import ClientError

    s = _session()
    if put_outcome is None:
        s.put = MagicMock(side_effect=ClientError(f"сеть {_BRIDGE_SRC}"))
    else:
        s.put = MagicMock(return_value=_Ctx(put_outcome))

    with pytest.raises(RuntimeError) as err:
        await put_call_stream(
            "http://go2rtc:1984", "eg_intercom_call", [_VIDEO_SRC, _BRIDGE_SRC], s
        )

    s.patch.assert_not_called()
    message = str(err.value)
    assert "PUT" in message
    for leak in ("go2rtc:1984", "127.0.0.1", "192.0.2.10", "40020", "src=", "eg_5"):
        assert leak not in message
    assert err.value.__cause__ is None
    assert err.value.__suppress_context__


def test_go2rtc_auth_headers():
    assert go2rtc_auth_headers(None, None) == {}
    assert go2rtc_auth_headers("u", "") == {}
    h = go2rtc_auth_headers("user", "pass")
    assert h["Authorization"].startswith("Basic ")


# ─── Проба RTSP-порта ───────────────────────────────────────────────────────


async def test_open_rtsp_port_is_detected() -> None:
    """Открытый порт распознаётся — иначе настройку отвергнут зря."""
    from custom_components.elektronny_gorod.go2rtc import _probe_rtsp_port

    writer = MagicMock()
    writer.wait_closed = AsyncMock()
    with patch(
        "custom_components.elektronny_gorod.go2rtc.asyncio.open_connection",
        new=AsyncMock(return_value=(MagicMock(), writer)),
    ):
        assert await _probe_rtsp_port("127.0.0.1", 8554, 1.0) is True
    writer.close.assert_called_once()


@pytest.mark.parametrize("failure", [OSError("отказано"), TimeoutError()])
async def test_closed_rtsp_port_is_reported(failure) -> None:
    """Закрытый порт находят при настройке, а не когда видео не пошло.

    HTTP-интерфейс go2rtc может отвечать, а RTSP быть закрыт брандмауэром
    или собран без модуля — без этой пробы человек узнаёт об этом только
    когда камера не воспроизводится.
    """
    from custom_components.elektronny_gorod.go2rtc import _probe_rtsp_port

    with patch(
        "custom_components.elektronny_gorod.go2rtc.asyncio.open_connection",
        new=AsyncMock(side_effect=failure),
    ):
        assert await _probe_rtsp_port("127.0.0.1", 8554, 1.0) is False


async def test_reset_while_closing_still_counts_as_open() -> None:
    """Обрыв при закрытии пробы не означает, что порт закрыт."""
    from custom_components.elektronny_gorod.go2rtc import _probe_rtsp_port

    writer = MagicMock()
    writer.wait_closed = AsyncMock(side_effect=OSError("connection reset"))
    with patch(
        "custom_components.elektronny_gorod.go2rtc.asyncio.open_connection",
        new=AsyncMock(return_value=(MagicMock(), writer)),
    ):
        assert await _probe_rtsp_port("127.0.0.1", 8554, 1.0) is True


# ─── Снятие стрима вызова ───────────────────────────────────────────────────


@pytest.mark.parametrize("status", [200, 204, 404])
async def test_cleanup_accepts_gone_and_removed(status: int) -> None:
    """Уже снятый стрим (404) — такой же успех, как только что снятый.

    Иначе повторная уборка выглядела бы как ошибка и уходила в бесконечные
    попытки.
    """
    from custom_components.elektronny_gorod.go2rtc import cleanup_go2rtc_stream

    resp = _resp(status)
    session = MagicMock()
    session.delete = MagicMock(return_value=_Ctx(resp))

    await cleanup_go2rtc_stream("http://go2rtc:1984", "eg_call", session)

    assert "src=eg_call" in session.delete.call_args.args[0]
    # Успех распознан: тело ответа не читалось ради текста ошибки.
    resp.text.assert_not_awaited()


async def test_cleanup_survives_a_refusal() -> None:
    """Уборка best-effort: отказ go2rtc не должен всплывать наверх."""
    from custom_components.elektronny_gorod.go2rtc import cleanup_go2rtc_stream

    session = MagicMock()
    session.delete = MagicMock(return_value=_Ctx(_resp(500)))

    await cleanup_go2rtc_stream("http://go2rtc:1984", "eg_call", session)


async def test_cleanup_survives_a_network_error() -> None:
    from aiohttp import ClientError

    from custom_components.elektronny_gorod.go2rtc import cleanup_go2rtc_stream

    session = MagicMock()
    session.delete = MagicMock(side_effect=ClientError("сеть"))

    await cleanup_go2rtc_stream("http://go2rtc:1984", "eg_call", session)


async def test_remove_audio_stream_delegates_to_cleanup() -> None:
    from custom_components.elektronny_gorod.go2rtc import remove_audio_stream

    session = MagicMock()
    session.delete = MagicMock(return_value=_Ctx(_resp(200)))

    await remove_audio_stream("http://go2rtc:1984", "eg_call", session)

    assert session.delete.called
