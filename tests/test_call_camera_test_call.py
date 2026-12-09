"""Общий стрим вызова go2rtc и учебный вызов: барьер в `camera.intercom_call`.

Стрим `eg_intercom_call` один на все записи. Его удаляют уборка учебного вызова
(контроллер и камера), уборка камеры любого вызова и поздний DELETE сборки,
чей PUT вернулся после конца звонка. Настоящий вызов публикует свой стрим
только после уборки учебного (`wait_test`), а голос, `ACTIVE` и WS этого не
ждут. Остальной учёт (`busy`) нужен только допуску старта учебного.

Записи поднимаются целиком, звонки идут публичным путём контроллера; замоканы
SIP-сеть настоящего, аудио-мост (свой на каждый ответ) и go2rtc — общий, с
журналом применённых PUT/DELETE и гейтами.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Generator, Iterator
from contextlib import contextmanager
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from homeassistant.components.camera import async_request_stream
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
)

from custom_components.elektronny_gorod.call_stream_barrier import (
    get_call_stream_cleanup,
)
from custom_components.elektronny_gorod.camera import ElektronnyGorodCamera
from custom_components.elektronny_gorod.const import (
    CALL_STATE_ACTIVE,
    DOMAIN,
    SIP_DATA,
)
from custom_components.elektronny_gorod.go2rtc import Go2RtcClient
from custom_components.elektronny_gorod.sip.call_controller import (
    CALL_STREAM_NAME,
    EVENT_SIP_CALL,
    DoorbellCallController,
)

from test_call_camera_lifecycle import (
    _CC,
    _CTRL,
    _Call,
    _Worker,
    _camera,
    _call_entity_id,
    _doorbell_rtsp,
    _entry,
    _ring,
    _setup,
)
from test_call_camera_lifecycle import mock_api, worker  # noqa: F401 — фикстуры


class _Net(_Call):
    """Сеть звонков: SIP настоящего, свой мост на ответ, общий go2rtc с журналом.

    `ops` — применённые запросы go2rtc по порядку: `put`, `delete:controller`
    (уборка моста контроллером), `delete:camera` (уборка камеры вызова).
    Гейт DELETE источника задерживает только запросы, начатые при нём."""

    def __init__(self) -> None:
        super().__init__()
        self.bridges: list[MagicMock] = []
        self.ops: list[str] = []
        self.streams: set[str] = set()
        self.put_gate: asyncio.Event | None = None
        self.put_issued = asyncio.Event()
        self.delete_gates: dict[str, asyncio.Event] = {}
        self.held: list[str] = []

    def new_bridge(self, *_args, **_kwargs) -> MagicMock:
        bridge = MagicMock()
        bridge.start = AsyncMock()
        bridge.stop = AsyncMock()
        bridge.go2rtc_src = f"http://192.0.2.10:{40020 + len(self.bridges)}"
        self.bridges.append(bridge)
        return bridge

    async def put(self, *_args, **_kwargs) -> None:
        self.put_issued.set()
        gate = self.put_gate
        if gate is not None:
            await gate.wait()
        self.ops.append("put")
        self.streams.add(CALL_STREAM_NAME)

    def delete(self, source: str) -> AsyncMock:
        async def _delete(*_args, **_kwargs) -> None:
            gate = self.delete_gates.get(source)
            if gate is not None:
                self.held.append(source)
                await gate.wait()
            self.ops.append(f"delete:{source}")
            self.streams.discard(CALL_STREAM_NAME)

        return AsyncMock(side_effect=_delete)

    def puts(self) -> int:
        return self.ops.count("put")


@pytest.fixture
def net() -> Generator[_Net]:
    fake = _Net()
    with (
        patch(f"{_CTRL}.SipManager", side_effect=fake.manager_factory),
        patch(f"{_CTRL}.AudioBridge", side_effect=fake.new_bridge),
        patch(f"{_CTRL}.detect_lan_ip", return_value="192.0.2.10"),
        patch(f"{_CTRL}.remove_audio_stream", new=fake.delete("controller")),
        patch(f"{_CC}.remove_audio_stream", new=fake.delete("camera")),
        patch(f"{_CC}.put_call_stream", new=AsyncMock(side_effect=fake.put)),
        patch(f"{_CC}.async_get_clientsession", return_value=MagicMock()),
        patch.object(
            ElektronnyGorodCamera, "async_go2rtc_video_rtsp", new=_doorbell_rtsp,
        ),
        patch.object(Go2RtcClient, "async_list_streams", new=AsyncMock(return_value={})),
        patch.object(Go2RtcClient, "async_list_preloads", new=AsyncMock(return_value=set())),
        patch.object(Go2RtcClient, "async_patch_stream", new=AsyncMock()),
        patch.object(Go2RtcClient, "async_enable_preload", new=AsyncMock(return_value=True)),
        patch.object(Go2RtcClient, "async_disable_preload", new=AsyncMock(return_value=True)),
    ):
        yield fake


async def _until(predicate: Callable[[], bool], timeout: float = 2.0) -> None:
    """Ждать условия; `block_till_done` повис бы на задаче за закрытым гейтом."""
    async with asyncio.timeout(timeout):
        while not predicate():
            await asyncio.sleep(0.001)


@contextmanager
def _watch_wait_test(hass: HomeAssistant) -> Iterator[asyncio.Event]:
    """Отметить вход сборки в ожидание учебной уборки, не меняя самого ожидания."""
    cleanup = get_call_stream_cleanup(hass)
    entered = asyncio.Event()
    original = cleanup.wait_test

    async def wait_test() -> None:
        entered.set()
        await original()

    with patch.object(cleanup, "wait_test", new=wait_test):
        yield entered


async def _build_reached_fork(net: _Net, entered: asyncio.Event) -> None:
    """Сборка настоящего дошла до PUT: либо ждёт уборку учебного, либо уже шлёт."""
    await _until(lambda: entered.is_set() or net.put_issued.is_set())


def _controller(hass: HomeAssistant, entry: MockConfigEntry) -> DoorbellCallController:
    return hass.data[SIP_DATA][entry.entry_id]


async def _test_call_in_conversation(
    hass: HomeAssistant, entry: MockConfigEntry, place: str = "P1", ac: str = "AC1",
) -> DoorbellCallController:
    """Учебный вызов отвечен, камера собрала его стрим."""
    controller = _controller(hass, entry)
    controller.start_test_call(place, ac)
    await controller.async_answer()
    await hass.async_block_till_done()
    return controller


async def _real_answer(
    hass: HomeAssistant, entry: MockConfigEntry, ring: dict,
) -> DoorbellCallController:
    """Настоящий ring и ответ; без `block_till_done`: уборка может стоять на гейте."""
    hass.data[f"{DOMAIN}_fcm_listeners"][entry.entry_id].fcm_token = "FCMTOK"
    controller = _controller(hass, entry)
    controller.handle_signal(ring)
    await controller.async_answer()
    return controller


async def _finish(hass: HomeAssistant, *entries: MockConfigEntry) -> None:
    for entry in entries:
        await _controller(hass, entry).async_hangup()
    await hass.async_block_till_done()
    for entry in entries:
        assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_real_call_stream_waits_for_test_cleanup(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Настоящий `ring` вытеснил учебный: его стрим публикуется после DELETE учебного.

    Уборка моста учебного идёт фоном (шаг 4 вытеснения), и её DELETE общего
    стрима, вернувшись поздно, удалил бы стрим настоящего вызова."""
    entry = await _setup(hass)
    await _test_call_in_conversation(hass, entry)
    assert net.ops == ["put"], "предпосылка: стрим учебного собран"
    cleanup = get_call_stream_cleanup(hass)

    gate = asyncio.Event()
    net.delete_gates["controller"] = gate
    with _watch_wait_test(hass) as entered:
        net.put_issued.clear()
        controller = await _real_answer(hass, entry, _ring("c1"))
        assert controller._call_state == CALL_STATE_ACTIVE
        await _until(lambda: net.held == ["controller"])
        del net.delete_gates["controller"]
        await _build_reached_fork(net, entered)
        assert cleanup.test_pending
        assert net.puts() == 1, f"PUT настоящего до уборки учебного: {net.ops}"

        gate.set()
        await hass.async_block_till_done()

    assert net.puts() == 2, f"стрим настоящего не собран: {net.ops}"
    real_put = len(net.ops) - 1 - net.ops[::-1].index("put")
    assert net.ops.index("delete:controller") < real_put, net.ops
    assert CALL_STREAM_NAME in net.streams, f"стрим настоящего удалён: {net.ops}"
    await _finish(hass, entry)


async def test_real_call_stream_not_delayed_without_test_cleanup(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Учебной уборки нет — настоящий идёт через барьер и собирает стрим сразу."""
    entry = await _setup(hass)
    with _watch_wait_test(hass) as entered:
        await _real_answer(hass, entry, _ring("c1"))
        await hass.async_block_till_done()

    assert entered.is_set(), "настоящий вызов обошёл барьер"
    assert net.ops == ["put"]
    assert CALL_STREAM_NAME in net.streams
    await _finish(hass, entry)


@pytest.mark.parametrize("kind", ["test", "real"])
async def test_test_call_end_tracks_camera_teardown(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker, kind: str,
) -> None:
    """Уборка камеры по `ended` учебного — часть учебной уборки, настоящего — нет.

    Настоящий вызов ждёт только учебную часть: уборку камеры после настоящего
    он ждать не должен."""
    entry = await _setup(hass)
    if kind == "test":
        controller = await _test_call_in_conversation(hass, entry)
    else:
        controller = await _real_answer(hass, entry, _ring("c1"))
        await hass.async_block_till_done()
    cleanup = get_call_stream_cleanup(hass)

    gate = asyncio.Event()
    net.delete_gates["camera"] = gate
    await controller.async_hangup()
    await _until(lambda: net.held == ["camera"] and "delete:controller" in net.ops)

    assert cleanup.test_pending is (kind == "test")
    gate.set()
    await hass.async_block_till_done()
    assert not cleanup.test_pending
    await _finish(hass, entry)


async def test_camera_teardown_of_any_call_keeps_cleanup_busy(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Уборка камеры после настоящего вызова держит `busy` с `ended` до своего конца.

    Её DELETE удалил бы стрим учебного вызова, стартовавшего раньше. Учёт
    начинается синхронно на `ended`, ещё до первого шага задачи уборки."""
    entry = await _setup(hass)
    await _real_answer(hass, entry, _ring("c1"))
    await hass.async_block_till_done()
    cleanup = get_call_stream_cleanup(hass)
    assert not cleanup.busy

    gate = asyncio.Event()
    net.delete_gates["camera"] = gate
    net.on_ended()  # BYE с панели
    assert cleanup.busy
    assert not cleanup.test_pending
    await _until(lambda: net.held == ["camera"] and "delete:controller" in net.ops)
    assert cleanup.busy
    assert not cleanup.test_pending

    gate.set()
    await hass.async_block_till_done()
    assert not cleanup.busy
    await _finish(hass, entry)


async def test_real_build_keeps_cleanup_busy_without_delaying_the_call(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Сборка стрима настоящего держит `busy`, но звонок её не ждёт.

    Её поздний DELETE ещё может удалить общий стрим, поэтому учебный не
    стартует. Ответ, `ACTIVE`, `EVENT_SIP_CALL` и голос WS-подписчика идут при
    незавершённом PUT, а учебной части в ней нет."""
    entry = await _setup(hass)
    sip_events = async_capture_events(hass, EVENT_SIP_CALL)
    cleanup = get_call_stream_cleanup(hass)
    gate = asyncio.Event()
    net.put_gate = gate

    controller = await _real_answer(hass, entry, _ring("c1"))
    await _until(net.put_issued.is_set)

    assert cleanup.busy
    assert not cleanup.test_pending
    await asyncio.wait_for(cleanup.wait_test(), 0.1)
    net.manager.async_answer.assert_awaited_once()
    assert controller._call_state == CALL_STATE_ACTIVE
    assert [e.data for e in sip_events] == [{"active": True}]
    frames: list[bytes] = []
    controller.add_downlink_sink(frames.append)
    on_downlink = net.manager.async_answer.await_args.kwargs["on_downlink"]
    on_downlink(b"\xff" * 160)
    assert frames == [b"\xff" * 160]
    assert net.ops == []

    gate.set()
    await hass.async_block_till_done()
    assert not cleanup.busy
    assert net.ops == ["put"]
    await _finish(hass, entry)


async def test_real_build_skips_put_when_call_ended_during_wait(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Настоящий кончился, пока его сборка ждала учебную уборку: PUT не уходит.

    Иначе стрим вызова воскрес бы после teardown, а URL достался бы ядру —
    тот же инвариант, что у поздней сборки без учебного вызова."""
    entry = await _setup(hass)
    entity_id = _call_entity_id(hass, entry)
    camera = _camera(hass, entity_id)
    await _test_call_in_conversation(hass, entry)
    built: list[str | None] = []
    build = camera._build_call_stream

    async def recorded_build(*args, **kwargs) -> str | None:
        result = await build(*args, **kwargs)
        built.append(result)
        return result

    gate = asyncio.Event()
    net.delete_gates["controller"] = gate
    with (
        _watch_wait_test(hass) as entered,
        patch.object(camera, "_build_call_stream", new=recorded_build),
    ):
        net.put_issued.clear()
        await _real_answer(hass, entry, _ring("c1"))
        await _until(lambda: net.held == ["controller"])
        del net.delete_gates["controller"]
        await _build_reached_fork(net, entered)
        assert entered.is_set() and not net.put_issued.is_set()
        opening = asyncio.create_task(async_request_stream(hass, entity_id, "hls"))
        await asyncio.sleep(0)

        net.on_ended()  # BYE настоящего, его уборка без гейтов
        await _until(lambda: net.ops.count("delete:controller") == 1)
        gate.set()
        with pytest.raises(HomeAssistantError):
            await asyncio.wait_for(opening, 2)
        await hass.async_block_till_done()

    assert built == [None], "сборка закончившегося вызова отдала URL"
    assert net.puts() == 1, f"PUT после конца настоящего вызова: {net.ops}"
    # Только уборки камеры по двум `ended`: сборка сама ничего не удаляла.
    assert net.ops.count("delete:camera") == 2, net.ops
    assert CALL_STREAM_NAME not in net.streams
    assert camera.stream is None, "Stream создан после конца звонка"
    assert worker.started == 0
    assert await camera.stream_source() is None
    await _finish(hass, entry)


async def test_test_call_build_is_tracked_and_does_not_wait(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Сборка учебного — часть его уборки (её поздний DELETE), но барьер не ждёт.

    Ждать учебную часть она не может: в ней её собственная future."""
    entry = await _setup(hass)
    cleanup = get_call_stream_cleanup(hass)
    gate = asyncio.Event()
    net.put_gate = gate

    with _watch_wait_test(hass) as entered:
        controller = _controller(hass, entry)
        controller.start_test_call("P1", "AC1")
        await controller.async_answer()
        await _until(net.put_issued.is_set)
        assert not entered.is_set(), "сборка учебного ждёт барьер"

    assert cleanup.test_pending
    assert cleanup.busy
    gate.set()
    await hass.async_block_till_done()
    assert not cleanup.test_pending
    assert net.ops == ["put"]
    await _finish(hass, entry)


def _second_entry(mock_api: MagicMock) -> MockConfigEntry:
    """Вторая запись (своя подписка, место и панель) на том же go2rtc."""
    first = _entry()
    mock_api.query_places.return_value = [{
        "subscriber": {"id": "S2", "accountId": "A2", "name": "Second"},
        "place": {"id": "P2", "address": "Address 2"},
    }]
    mock_api.query_access_controls.return_value = [{
        "id": "AC2",
        "name": "Intercom 2",
        "entrances": [{
            "id": "E2", "name": "Entrance 2", "allowOpen": True,
            "externalCameraId": 200,
        }],
    }]
    return MockConfigEntry(
        domain=DOMAIN,
        version=first.version,
        unique_id="test_subscriber_S2",
        title="Second",
        data={**first.data, "account_id": "A2", "subscriber_id": "S2"},
    )


async def test_late_test_delete_keeps_real_stream_across_entries(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Учебный в одной записи, настоящий в другой — стрим у go2rtc один.

    Поздний DELETE уборки учебного записи A не удаляет стрим настоящего
    вызова записи B: B публикует его после."""
    entry_a = await _setup(hass)
    entry_b = _second_entry(mock_api)
    entry_b.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry_b.entry_id)
    await hass.async_block_till_done()
    assert _call_entity_id(hass, entry_b) != _call_entity_id(hass, entry_a)

    controller_a = await _test_call_in_conversation(hass, entry_a)
    assert net.ops == ["put"], "предпосылка: стрим учебного собран"
    gate = asyncio.Event()
    net.delete_gates["controller"] = gate
    await controller_a.async_hangup()
    await _until(lambda: net.held == ["controller"])
    del net.delete_gates["controller"]

    ring_b = {**_ring("c2"), "place_id": "P2", "access_control_id": "AC2"}
    with _watch_wait_test(hass) as entered:
        net.put_issued.clear()
        controller_b = await _real_answer(hass, entry_b, ring_b)
        assert controller_b._call_state == CALL_STATE_ACTIVE
        await _build_reached_fork(net, entered)
        assert net.puts() == 1, f"PUT записи B до уборки учебного A: {net.ops}"

        gate.set()
        await hass.async_block_till_done()

    assert net.puts() == 2, f"стрим записи B не собран: {net.ops}"
    assert net.ops.index("delete:controller") < len(net.ops) - 1 - net.ops[::-1].index("put")
    assert CALL_STREAM_NAME in net.streams, f"стрим записи B удалён: {net.ops}"
    await _finish(hass, entry_a, entry_b)



async def test_timed_out_stream_open_keeps_test_build_tracked(
    hass: HomeAssistant, mock_api, net: _Net, worker: _Worker,
) -> None:
    """Второе открытие сдалось по таймауту — сборка учебного всё ещё в учёте.

    Ядро ждёт `stream_source()` под `asyncio.timeout` (`async_create_stream`):
    открытие, пришедшее к идущей сборке, отменяется по таймауту, а сборка
    живёт дальше и делает поздний DELETE. Пока она не кончилась, учебный не
    стартует, а настоящий другой записи не публикует свой стрим."""
    entry_a = await _setup(hass)
    entry_b = _second_entry(mock_api)
    entry_b.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry_b.entry_id)
    await hass.async_block_till_done()
    camera_a = _camera(hass, _call_entity_id(hass, entry_a))
    cleanup = get_call_stream_cleanup(hass)

    put_gate = asyncio.Event()
    net.put_gate = put_gate
    controller_a = _controller(hass, entry_a)
    controller_a.start_test_call("P1", "AC1")
    await controller_a.async_answer()
    await _until(net.put_issued.is_set)  # сборка учебного (прогрев) на PUT
    with pytest.raises(TimeoutError):
        await asyncio.wait_for(camera_a.stream_source(), 0.05)
    assert cleanup.busy, "сборка ещё идёт, а учёт её отпустил"
    assert cleanup.test_pending

    await controller_a.async_hangup()
    # Уборки учебного (контроллер A, камеры обеих записей) прошли.
    await _until(lambda: sorted(net.ops) == ["delete:camera", "delete:camera", "delete:controller"])
    assert cleanup.test_pending, "PUT сборки учебного ещё не вернулся"
    net.put_gate = None

    ring_b = {**_ring("c2"), "place_id": "P2", "access_control_id": "AC2"}
    with _watch_wait_test(hass) as entered:
        net.put_issued.clear()
        await _real_answer(hass, entry_b, ring_b)
        await _build_reached_fork(net, entered)
        assert net.puts() == 0, f"PUT записи B до конца сборки учебного: {net.ops}"

        put_gate.set()
        await hass.async_block_till_done()

    assert net.ops[3:] == ["put", "delete:camera", "put"], net.ops
    assert CALL_STREAM_NAME in net.streams, f"стрим записи B удалён: {net.ops}"
    assert not cleanup.busy
    assert not cleanup.test_pending
    await _finish(hass, entry_a, entry_b)
