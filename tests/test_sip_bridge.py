"""Unit-тесты чистой логики аудио-моста (sip/bridge.py).

Механизм (audio-bridge-design.md §6.1): мост поднимает ffmpeg-субпроцесс (G.711
stdin → mpegts/aac в stdout), наш персистентный HTTP-сервер раздаёт поток, go2rtc
тянет его как `http://` и разбирает mpegts сам. Тестируем чистое: ffmpeg-аргументы
(mulaw/alaw), go2rtc-src и рассылку целыми TS-пакетами. Сервер/субпроцесс/feed —
сетевой слой, проверяется живым звонком.
"""
from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, MagicMock

from custom_components.elektronny_gorod.sip.bridge import AudioBridge


def test_ffmpeg_args_pcmu_mulaw() -> None:
    b = AudioBridge("192.168.1.100", payload_type=0)
    args = b._ffmpeg_args()
    # PCMU(0) → вход mulaw из stdin, выход mpegts/aac в stdout (раздаёт наш сервер).
    assert "mulaw" in args
    assert "pipe:0" in args
    assert "mpegts" in args
    assert "pipe:1" in args
    assert args[0] == "ffmpeg"


def test_ffmpeg_args_pcma_alaw() -> None:
    b = AudioBridge("h", payload_type=8)
    args = b._ffmpeg_args()
    assert "alaw" in args
    assert "mulaw" not in args


def test_go2rtc_src_is_native_http_mpegts() -> None:
    """go2rtc читает mpegts моста сам, без ffmpeg-источника (A-157).

    `ffmpeg:http://…` анализирует вход ~6 с до первого вывода, а go2rtc держит
    DESCRIBE до готовности источника: HA-воркер падает по своему таймауту 5 с с
    `Invalid data`. Нативный mpegts готов за доли секунды; Opus для WebRTC даёт
    источник `ffmpeg:<камера>#audio=opus`, который добавляет go2rtc ядра.
    """
    b = AudioBridge("192.168.1.100", payload_type=0)
    b._port = 41234  # порт, который start() получил от ОС
    assert b.go2rtc_src == "http://192.168.1.100:41234"


def _ts_packets(n: int) -> bytes:
    # Пакеты mpegts по 188 байт: sync-байт 0x47 и номер пакета в теле.
    return b"".join(b"\x47" + bytes([i]) * 187 for i in range(n))


class _Client:
    def __init__(self) -> None:
        self.writes: list[bytes] = []
        self.drain = AsyncMock()

    def write(self, data: bytes) -> None:
        self.writes.append(bytes(data))

    def is_closing(self) -> bool:
        return False


async def test_broadcast_sends_only_whole_ts_packets() -> None:
    """Каждый клиент получает поток с границы TS-пакета и только целыми пакетами.

    Демуксер mpegts go2rtc не ищет синхронизацию: первый байт не 0x47 — ошибка
    `mpegts: wrong sync byte`, и источник падает. Чтение stdout порциями по 4096
    байт режет пакеты (4096 не кратно 188), поэтому остаток ждёт следующей порции.
    Клиент, подключившийся посреди потока, начинает со следующей рассылки.
    """
    b = AudioBridge("h", payload_type=0)
    stdout = asyncio.StreamReader()
    b._proc = MagicMock(returncode=None, stdout=stdout)
    first, late = _Client(), _Client()
    b._clients = {first}
    data = _ts_packets(30)  # 5640 байт

    loop_task = asyncio.create_task(b._broadcast_loop())
    stdout.feed_data(data[:100])  # меньше пакета: рассылать нечего
    for _ in range(5):
        await asyncio.sleep(0)
    assert not first.writes
    stdout.feed_data(data[100:4196])  # режет 23-й пакет
    for _ in range(5):
        await asyncio.sleep(0)
    b._clients.add(late)
    stdout.feed_data(data[4196:])
    stdout.feed_eof()
    await asyncio.wait_for(loop_task, 1)

    for client in (first, late):
        assert client.writes
        for chunk in client.writes:
            assert len(chunk) % 188 == 0
            assert chunk[0] == 0x47
    assert b"".join(first.writes) == data
    assert data.endswith(b"".join(late.writes))


def test_feed_downlink_noop_when_not_started() -> None:
    # До start() (нет процесса) feed не падает — просто игнор.
    b = AudioBridge("h", payload_type=0)
    b.feed_downlink(b"\xff" * 160)  # не должно бросить
