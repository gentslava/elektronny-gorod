"""Юнит-тесты TestCallPeer (sip/test_call_peer.py) — учебный собеседник."""
from __future__ import annotations

import asyncio
import math
import struct
import types
from unittest.mock import MagicMock

import pytest

from custom_components.elektronny_gorod.sip import test_call_peer as peer_module
from custom_components.elektronny_gorod.sip.rtp import PTIME_SEC
from custom_components.elektronny_gorod.sip.test_call_peer import _SILENCE, TestCallPeer


def _tone(samples: int, rate: int) -> bytes:
    return b"".join(
        struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / rate)))
        for i in range(samples)
    )


def _peer(provider=None, on_ended=None, on_cancelled=None) -> TestCallPeer:
    return TestCallPeer(
        uplink_provider=provider or (lambda: None),
        on_ended=on_ended,
        on_cancelled=on_cancelled,
    )


def _patch_sleep(monkeypatch, fake_sleep) -> None:
    """Подменяет sleep только внутри модуля собеседника, глобальный asyncio не трогает."""
    shim = types.SimpleNamespace(**{k: getattr(asyncio, k) for k in dir(asyncio)})
    shim.sleep = fake_sleep
    monkeypatch.setattr(peer_module, "asyncio", shim)


@pytest.fixture
def no_pacer(monkeypatch):
    """Не даёт ритму крутиться сам: тесты зовут _tick() вручную."""
    async def _forever(_delay):
        await asyncio.Event().wait()

    _patch_sleep(monkeypatch, _forever)


async def test_guest_voice_dropped_before_accept(no_pacer):
    peer = _peer()
    frames: list[bytes] = []
    peer.feed_guest(_tone(160, 8000), 8000)
    await peer.accept(frames.append)
    peer._tick()
    assert frames[-1] == _SILENCE
    assert all(f == _SILENCE for f in frames)
    await peer.async_end()


async def test_guest_voice_reaches_on_downlink_after_accept(no_pacer):
    peer = _peer()
    frames: list[bytes] = []
    await peer.accept(frames.append)
    peer.feed_guest(_tone(160, 8000), 8000)
    frames.clear()
    peer._tick()
    assert len(frames) == 1
    assert len(frames[0]) == 160
    assert frames[0] != _SILENCE
    await peer.async_end()


async def test_guest_voice_at_44100_is_encoded_to_160_byte_frames(no_pacer):
    peer = _peer()
    frames: list[bytes] = []
    await peer.accept(frames.append)
    peer.feed_guest(_tone(882, 44100), 44100)  # 20 мс @ 44.1 кГц
    frames.clear()
    for _ in range(3):
        peer._tick()
    assert all(len(f) == 160 for f in frames)
    assert any(f != _SILENCE for f in frames)
    await peer.async_end()


async def test_resident_voice_goes_to_guest_listeners_and_silence_when_empty(no_pacer):
    queue = [b"\x01" * 160, None]
    peer = _peer(provider=lambda: queue.pop(0))
    got: list[bytes] = []
    peer.add_guest_listener(got.append)
    await peer.accept(None)
    peer._tick()
    peer._tick()
    assert got == [b"\x01" * 160, _SILENCE]
    await peer.async_end()


async def test_pacer_ticks_once_per_sleep_at_ptime(monkeypatch):
    peer = _peer()
    events: list[tuple[str, float | None]] = []
    peer._tick = lambda: events.append(("tick", None))  # type: ignore[method-assign]
    third_sleep = asyncio.Event()
    real_sleep = asyncio.sleep

    async def fake_sleep(delay):
        events.append(("sleep", delay))
        if sum(1 for kind, _ in events if kind == "sleep") >= 3:
            third_sleep.set()
            await asyncio.Event().wait()
        await real_sleep(delay)  # время идёт по-настоящему, сетка 20 мс не убегает вперёд

    _patch_sleep(monkeypatch, fake_sleep)
    await peer.accept(None)
    await asyncio.wait_for(third_sleep.wait(), 1)
    peer.detach()
    kinds = [kind for kind, _ in events]
    assert kinds == ["tick", "sleep", "tick", "sleep", "tick", "sleep"]
    assert all(0 <= delay <= PTIME_SEC + 1e-6 for kind, delay in events if kind == "sleep")


def test_guest_hangup_before_accept_is_cancel():
    on_ended, on_cancelled, on_end = MagicMock(), MagicMock(), MagicMock()
    peer = _peer(on_ended=on_ended, on_cancelled=on_cancelled)
    peer.add_guest_listener(None, on_end)
    peer.guest_hangup()
    on_cancelled.assert_called_once_with()
    on_ended.assert_not_called()
    on_end.assert_called_once_with()
    assert peer.finished


async def test_guest_hangup_in_call_is_bye(no_pacer):
    on_ended, on_cancelled = MagicMock(), MagicMock()
    peer = _peer(on_ended=on_ended, on_cancelled=on_cancelled)
    await peer.accept(None)
    task = peer._task
    peer.guest_hangup()
    on_ended.assert_called_once_with()
    on_cancelled.assert_not_called()
    await asyncio.sleep(0)
    assert task is not None and task.cancelled()


async def test_detach_is_quiet_and_blocks_accept(no_pacer):
    on_ended, on_cancelled, on_downlink = MagicMock(), MagicMock(), MagicMock()
    peer = _peer(on_ended=on_ended, on_cancelled=on_cancelled)
    peer.detach()
    on_ended.assert_not_called()
    on_cancelled.assert_not_called()
    assert await peer.accept(on_downlink) is False
    peer._tick()
    on_downlink.assert_not_called()


@pytest.mark.parametrize("method", ["async_end", "async_hangup"])
async def test_async_end_and_hangup_end_listeners_without_callbacks(no_pacer, method):
    on_ended, on_cancelled, on_end = MagicMock(), MagicMock(), MagicMock()
    peer = _peer(on_ended=on_ended, on_cancelled=on_cancelled)
    peer.add_guest_listener(None, on_end)
    await peer.accept(None)
    await getattr(peer, method)()
    on_end.assert_called_once_with()
    on_ended.assert_not_called()
    on_cancelled.assert_not_called()


def test_listener_added_after_finish_gets_on_end_immediately():
    peer = _peer()
    peer.detach()
    on_end = MagicMock()
    remove = peer.add_guest_listener(None, on_end)
    on_end.assert_called_once_with()
    remove()


async def test_failing_listener_does_not_starve_others(no_pacer):
    peer = _peer(provider=lambda: b"\x02" * 160)
    got: list[bytes] = []

    def boom(_frame):
        raise RuntimeError("listener failed")

    peer.add_guest_listener(boom)
    peer.add_guest_listener(got.append)
    await peer.accept(None)
    peer._tick()
    assert got == [b"\x02" * 160]
    await peer.async_end()


async def test_end_only_listener_gets_no_frames(no_pacer):
    peer = _peer(provider=lambda: b"\x03" * 160)
    on_end = MagicMock()
    remove = peer.add_guest_listener(None, on_end)
    await peer.accept(None)
    peer._tick()
    on_end.assert_not_called()
    remove()
    remove()  # идемпотентно
    await peer.async_end()
    on_end.assert_not_called()  # снятый слушатель конца не получает
