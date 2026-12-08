"""Аудио-мост two-way: downlink G.711 из SipManager → go2rtc (audio-bridge-design.md).

Slice 1 (downlink): мост поднимает ffmpeg-субпроцесс — читает G.711-кадры гостя из
stdin, выдаёт mpegts/aac в **stdout**, а наш персистентный asyncio-HTTP-сервер на
`:port` раздаёт этот поток клиентам. go2rtc тянет `http://<host>:<port>` (REST-
источник, см. go2rtc.put_call_stream) и разбирает mpegts сам, без ffmpeg; AAC идёт
в HLS и MSE как есть, Opus для WebRTC делает источник `ffmpeg:<камера>#audio=opus`,
который go2rtc ядра добавляет к стриму камеры вызова (A-157).

🔴 Порт выбирает ОС (A-160): фиксированный порт лежал в диапазоне эфемерных портов
Linux, чужое исходящее соединение занимало его, bind падал `Address in use`, и
вызов принимался без видео и голоса гостя. go2rtc узнаёт порт из `go2rtc_src`,
больше от номера ничего не зависит.

🔴 Почему свой сервер, а не `ffmpeg -listen 1`: live-доказано (2026-06-23), что
`ffmpeg -listen 1 -multiple_requests 1` **выходит на первом же отключении**
потребителя (`Connection reset by peer` → ffmpeg die). go2rtc при MSE/WebRTC-
negotiation подключается-отключается-переподключается → первое отключение убивало
мост → reconnect ловил `Connection refused`. Наш сервер переживает любые
подключения/пробы/реконнекты: ffmpeg и listener живут весь разговор.

🔴 Тишина-keepalive: ffmpeg должен иметь непрерывный вход, иначе stdout пустеет и
клиент не получает PAT/PMT для декодирования. Мост шлёт тишину с старта и в паузах
downlink. mpegts-аудио self-keyframing: клиент, подключившийся в середине, ловит
PAT/PMT (~раз в 0.1с) и декодирует AAC сразу.

🔴 Только целые TS-пакеты: демуксер mpegts go2rtc не ищет синхронизацию, и первый
байт не 0x47 роняет источник (`mpegts: wrong sync byte`). Рассылка идёт кратно
188 байтам от начала вывода ffmpeg, остаток ждёт следующего чтения; клиент,
подключившийся посреди потока, начинает со следующей рассылки.

Муксинг отдан ffmpeg (не хендроллим протокол). Чистое (ffmpeg-args, go2rtc-src) —
юнит-тестируемо; сервер/субпроцесс/feed — сетевой слой, живой звонок.
"""
from __future__ import annotations

import asyncio
import socket

from ..const import LOGGER

_FRAME_BYTES = 160  # G.711 8кГц, 20мс
_KEEPALIVE_GAP_SEC = 0.04  # нет реального кадра дольше → подкладываем тишину
_CHUNK = 4096  # размер чтения mpegts из stdout ffmpeg
_TS_PACKET = 188  # пакет mpegts; клиентам уходят только целые пакеты
_DRAIN_TIMEOUT = 2.0  # медленный/мёртвый клиент дольше → выкидываем


def detect_lan_ip() -> str:
    """Primary LAN IP хоста HA — адрес, по которому go2rtc (в контейнере) дотянется
    до моста. Как `_outbound_ip`, но к публичному IP → отдаёт LAN-интерфейс."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


class AudioBridge:
    """ffmpeg-мост downlink: G.711-кадры → mpegts/aac stdout → персистентный HTTP."""

    def __init__(self, host_ip: str, payload_type: int) -> None:
        self._host_ip = host_ip
        self._port: int | None = None  # выбирает ОС на start()
        self._pt = payload_type
        self._proc: asyncio.subprocess.Process | None = None
        # G.711 «тишина»: µ-law=0xFF, A-law=0xD5.
        self._silence = bytes([0xFF if payload_type == 0 else 0xD5] * _FRAME_BYTES)
        self._loop: asyncio.AbstractEventLoop | None = None
        self._keepalive: asyncio.Task | None = None
        self._broadcast: asyncio.Task | None = None
        self._server: asyncio.AbstractServer | None = None
        self._clients: set[asyncio.StreamWriter] = set()
        self._last_write = 0.0

    @property
    def go2rtc_src(self) -> str:
        """go2rtc REST-источник: наш HTTP-мост, mpegts go2rtc разбирает сам.

        🔴 Не `ffmpeg:http://…` (A-157): ffmpeg-источник анализирует вход ~6 с до
        первого вывода, а go2rtc держит RTSP DESCRIBE до готовности источника, и
        HA stream worker падает по своему таймауту 5 с (`Invalid data found`).
        Нативный mpegts готов за доли секунды. Дорожка одна — AAC 8 кГц: её берут
        HLS и MSE; Opus для WebRTC даёт второй источник стрима камеры в go2rtc
        ядра, `ffmpeg:<камера>#audio=opus`.

        Порт известен только после `start()`: контроллер отдаёт мост наружу
        лишь поднятым."""
        return f"http://{self._host_ip}:{self._port}"

    def _ffmpeg_args(self) -> list[str]:
        """ffmpeg: G.711 (mulaw/alaw) из stdin → mpegts/aac в stdout (pipe:1)."""
        fmt = "mulaw" if self._pt == 0 else "alaw"
        return [
            "ffmpeg", "-hide_banner", "-loglevel", "error",
            "-f", fmt, "-ar", "8000", "-ac", "1", "-i", "pipe:0",
            "-c:a", "aac", "-f", "mpegts", "pipe:1",
        ]

    async def start(self) -> None:
        """ffmpeg (stdout-mpegts) + HTTP-сервер на порту от ОС + keepalive-тишина."""
        self._proc = await asyncio.create_subprocess_exec(
            *self._ffmpeg_args(),
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        self._loop = asyncio.get_running_loop()
        self._last_write = 0.0  # → keepalive сразу прайм-тишиной даст ffmpeg вход
        self._server = await asyncio.start_server(self._handle_client, "0.0.0.0", 0)
        self._port = self._server.sockets[0].getsockname()[1]
        self._broadcast = self._loop.create_task(self._broadcast_loop())
        self._keepalive = self._loop.create_task(self._keepalive_loop())
        LOGGER.info("AudioBridge: HTTP-сервер на :%s (src=%s)", self._port, self.go2rtc_src)

    # ---- HTTP-сервер: раздача mpegts go2rtc ----
    async def _handle_client(
        self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter
    ) -> None:
        """Один потребитель (go2rtc-ffmpeg): проглотить HTTP-запрос → 200 + mpegts.

        Отключение/повторное подключение клиента НЕ трогает ffmpeg — переживаем
        любой negotiation-цикл go2rtc. Данные пушит `_broadcast_loop`.
        """
        try:
            await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=5.0)
        except (asyncio.TimeoutError, asyncio.IncompleteReadError, OSError):
            pass  # пробы без полного запроса всё равно обслуживаем
        try:
            writer.write(
                b"HTTP/1.0 200 OK\r\n"
                b"Content-Type: video/mp2t\r\n"
                b"Connection: close\r\n\r\n"
            )
            await writer.drain()
        except (ConnectionError, OSError):
            self._safe_close(writer)
            return
        self._clients.add(writer)
        try:
            while (
                not writer.is_closing()
                and self._proc is not None
                and self._proc.returncode is None
            ):
                await asyncio.sleep(0.5)
        except asyncio.CancelledError:
            pass
        finally:
            self._clients.discard(writer)
            self._safe_close(writer)

    async def _broadcast_loop(self) -> None:
        """Читать mpegts из stdout ffmpeg → веером во всех клиентов; мёртвых выкинуть.

        Рассылаются только целые TS-пакеты: вывод ffmpeg начинается с границы
        пакета, а чтение по `_CHUNK` её режет — остаток ждёт следующего чтения."""
        proc = self._proc
        if proc is None or proc.stdout is None:
            return
        pending = b""
        try:
            while proc.returncode is None:
                read = await proc.stdout.read(_CHUNK)
                if not read:
                    break
                pending += read
                whole = len(pending) - len(pending) % _TS_PACKET
                if not whole:
                    continue
                chunk, pending = pending[:whole], pending[whole:]
                for w in list(self._clients):
                    try:
                        w.write(chunk)
                        await asyncio.wait_for(w.drain(), timeout=_DRAIN_TIMEOUT)
                    except (ConnectionError, OSError, RuntimeError, asyncio.TimeoutError):
                        self._clients.discard(w)
                        self._safe_close(w)
        except asyncio.CancelledError:
            pass

    @staticmethod
    def _safe_close(writer: asyncio.StreamWriter) -> None:
        try:
            if not writer.is_closing():
                writer.close()
        except (ConnectionError, OSError, RuntimeError):
            pass

    # ---- кормление downlink + keepalive ----
    def _write(self, frame: bytes) -> None:
        proc = self._proc
        if (
            proc is None or proc.stdin is None
            or proc.returncode is not None or proc.stdin.is_closing()
        ):
            return
        try:
            proc.stdin.write(frame)
            if self._loop is not None:
                self._last_write = self._loop.time()
        except (BrokenPipeError, ConnectionResetError, RuntimeError):
            pass

    def feed_downlink(self, frame: bytes) -> None:
        """G.711-кадр гостя → stdin ffmpeg (немедленно, без буферизации)."""
        self._write(frame)

    async def _keepalive_loop(self) -> None:
        """Тишина в паузах downlink (старт/до latching/между кадрами) — держит вход
        ffmpeg непрерывным, чтобы stdout-поток (PAT/PMT+AAC) не прерывался."""
        try:
            while self._proc is not None and self._proc.returncode is None:
                if (
                    self._loop is not None
                    and self._loop.time() - self._last_write > _KEEPALIVE_GAP_SEC
                ):
                    self._write(self._silence)
                await asyncio.sleep(0.02)
        except asyncio.CancelledError:
            pass

    async def stop(self) -> None:
        """Остановить keepalive/broadcast/сервер/клиентов + ffmpeg (graceful → kill)."""
        for task in (self._keepalive, self._broadcast):
            if task is not None:
                task.cancel()
        self._keepalive = self._broadcast = None
        server, self._server = self._server, None
        if server is not None:
            server.close()
        for w in list(self._clients):
            self._safe_close(w)
        self._clients.clear()
        proc, self._proc = self._proc, None
        if proc is None:
            return
        try:
            if proc.stdin is not None and not proc.stdin.is_closing():
                proc.stdin.close()
        except (BrokenPipeError, ConnectionResetError, RuntimeError):
            pass
        try:
            proc.terminate()
            await asyncio.wait_for(proc.wait(), timeout=2.0)
        except (ProcessLookupError, asyncio.TimeoutError):
            try:
                proc.kill()
            except ProcessLookupError:
                pass
        LOGGER.info("AudioBridge: ffmpeg остановлен")
