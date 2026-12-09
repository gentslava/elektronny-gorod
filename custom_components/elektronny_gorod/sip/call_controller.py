"""DoorbellCallController — HA-glue приёма вызова домофона (register-on-ring, ADR-0012).

Связывает части:
- FCM `SIGNAL_DOORBELL` (ring/ended) → трекинг активного вызова + окно `CallInvalidated`;
  на `ring` сразу **держим** SIP (`SipManager.register_and_hold`: REGISTER → forked
  INVITE → `100 Trying`) — зеркало приложения, чтобы получать `CANCEL` и быстро отвечать;
- сервис `answer` → `SipManager.accept` (200 OK на держимый INVITE) → RTP-latching;
  если held не поднялся — fallback на `async_answer` (register-on-answer);
- приём `CANCEL` (сброс с панели / ответ на др. устройстве) → `on_cancelled` →
  мгновенный dismiss экрана (через EVENT_SIP_CALL active=false, чистит хелпер);
- сервис `hangup` и сигнал `SIGNAL_DOOR_OPENED` (дверь открыта из HA) →
  `SipManager.async_end`: звонок гасится НА ПАНЕЛИ (активный — BYE; держимый —
  `200 OK` → ACK → BYE). Тихое снятие (`SipManager.async_hangup`, без трогания
  панели) — только при выгрузке записи, FCM `ended`, смене звонящего и hold-таймауте.

🔴 Call-ID binding (call-answer-model.md §6.5): держим/отвечаем только на активный
вызов в окне `CallInvalidated`. Один held/активный вызов за раз (фикс-порты).

Downlink-вывод звука гостя (ADR-0018): каждый G.711-кадр от домофона расходится
по списку независимых приёмников (`add_downlink_sink`). Первый ставит ответ:
`AudioBridge` (AAC-дорожка стрима вызова в go2rtc) или, если go2rtc нет/мост не
поднялся, счётчик кадров. Остальные подключаются на время разговора: подписчики
WS-команды `intercom_downlink` (карточка вызова), в будущем — другие выходы.
go2rtc-стрим вызова собирает camera-сущность (рефреш-на-открытии, ADR-0012 C).
"""
from __future__ import annotations

import asyncio
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any
from uuid import uuid4

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util import dt as dt_util

from ..call_stream_barrier import get_call_stream_cleanup
from ..const import (
    CALL_STATE_ACTIVE,
    CALL_STATE_CONNECTING,
    CALL_STATE_ENDED,
    CALL_STATE_ERROR,
    CALL_STATE_IDLE,
    CALL_STATE_RINGING,
    DOMAIN,
    DOORBELL_CALL_WINDOW_FALLBACK_SEC,
    EVENT_CALL_STATE,
    LOGGER,
)
from ..go2rtc import remove_audio_stream
from .bridge import AudioBridge, detect_lan_ip
from .manager import SipManager
from .test_call_peer import TestCallPeer
from .uplink import UplinkSink

# mint SIP-кредов — на критическом пути hold/ответа. Общий REST-таймаут `http.py`
# (`_REST_TIMEOUT`, 30 с, A-21) сравним со всем окном ответа (~30–35 с): зависший
# POST «съел» бы его целиком. Свой кап короче — REGISTER/INVITE успеют в окно,
# а при отказе экран вызова деградирует, пока звонок ещё идёт.
_MINT_TIMEOUT_SEC = 8.0

# Имя go2rtc-стрима активного вызова; контроллер снимает его на конце вызова,
# camera-сущность создаёт/обновляет на открытии экрана (ADR-0012 C).
CALL_STREAM_NAME = "eg_intercom_call"
# Домофон оператора шлёт PCMU(0) (live-доказано: «PT=0 PCMU»). Мост — под него.
_DOWNLINK_PT = 0
# Кодек downlink-кадров для внешних приёмников (WS-подписчики, ADR-0018): 8 кГц,
# 1 байт = 1 отсчёт. Следует за `_DOWNLINK_PT`.
DOWNLINK_CODEC = "PCMU"

# Событие шины: состояние SIP-разговора (start/end). UI ведёт экран по нему. На end
# (BYE/CANCEL/hangup) — active=false → input_boolean off + чистка хелпера (dismiss).
EVENT_SIP_CALL = "elektronny_gorod_sip_call"

# Страховка: макс. длительность отвеченного разговора (нет BYE/сброса) → авто-hangup.
_MAX_CALL_SEC = 120
# Страховка: макс. время держания неотвеченного вызова (нет CANCEL/ответа) → release,
# чтобы освободить фикс-порт SIP для следующего вызова. Чуть больше окна вызова (~30с).
_HOLD_MAX_SEC = 40
# Грейс после дедлайна окна ответа: страховочный ring-таймаут завершает `ringing`,
# если FCM `ended` не пришёл (degrade held / неотвеченный звонок / протухший реплей
# FCM-очереди после рестарта HA). Небольшой запас — дать шанс живому `ended` (A-72).
_RING_GRACE_SEC = 3.0
# Задержка возврата терминальной фазы (`ended`/`error`) в `idle`: даёт карточке
# показать финальный экран (её hold ~2.5с), затем сенсор чистится, не залипая (A-72).
_IDLE_RESET_SEC = 6.0

# Учебный вызов: `call_id` с префиксом и причина конца в `EVENT_CALL_STATE`.
TEST_CALL_ID_PREFIX = "test-"
TEST_END_REASON_HANGUP = "hangup"  # всё, что идёт через `async_hangup`
TEST_END_REASON_GUEST_HANGUP = "guest_hangup"  # отбой гостя до и после ответа
TEST_END_REASON_TIMEOUT = "timeout"  # окно ответа истекло
TEST_END_REASON_ERROR = "error"  # ответ не удался
TEST_END_REASON_PREEMPTED = "preempted"  # прерван настоящим звонком


@dataclass
class Go2RtcConfig:
    """go2rtc для стрима вызова: base_url + auth-заголовки + RTSP-хост (из entry)."""

    base_url: str
    headers: dict
    rtsp_host: str


@dataclass(eq=False, slots=True)
class _DownlinkSink:
    """Приёмник downlink-кадров на время разговора (ADR-0018).

    `feed` — G.711-кадр гостя; `on_end` — разговор окончен, приёмник снят."""

    feed: Callable[[bytes], None]
    on_end: Callable[[], None] | None = None


@dataclass
class ActiveCall:
    """Активный FCM-вызов, на который допустим hold/answer (в окне CallInvalidated)."""

    call_id: str | None
    place_id: str
    access_control_id: str
    deadline: datetime
    # Учебный вызов: собеседник внутри HA, событий звонка нет.
    test: bool = False


class _StaleTestAnswer(Exception):
    """Учебный ответ устарел: пока он ждал, настоящий `ring` вытеснил вызов."""


def _is_test_leg(manager: object) -> bool:
    """Плечо — учебный собеседник, а не SIP-диалог с панелью."""
    return isinstance(manager, TestCallPeer)


def _same_call(a: ActiveCall | None, b: ActiveCall | None) -> bool:
    """Один и тот же вызов по идентификаторам (дубль FCM `ring` — новый объект)."""
    return (
        a is not None
        and b is not None
        and a.call_id == b.call_id
        and a.access_control_id == b.access_control_id
    )


class DoorbellCallController:
    """Трекинг вызова + register-on-ring hold/accept через SipManager (один на entry)."""

    def __init__(
        self,
        hass: HomeAssistant,
        api: Any,
        fcm_token_getter: Callable[[], str | None],
        on_downlink: Callable[[bytes], None] | None = None,
        go2rtc: Go2RtcConfig | None = None,
        camera_resolver: Callable[[str], str | None] | None = None,
    ) -> None:
        self._hass = hass
        self._api = api
        self._fcm_token_getter = fcm_token_getter
        self._on_downlink = on_downlink or self._count_downlink
        self._go2rtc = go2rtc
        # access_control_id → camera_id (для видео-источника стрима вызова, B).
        self._camera_resolver = camera_resolver
        self._active: ActiveCall | None = None
        # Вызов, который сейчас снимает `async_hangup` (ждёт ACK): его повторный
        # FCM `ring` — дубль, а не новый звонок.
        self._ending: ActiveCall | None = None
        # Инвариант: плечо в `_manager` принадлежит `_active`. Hold ставит плечо
        # только для всё ещё активного вызова; ответ делает свой вызов активным,
        # а звонок другой панели во время ответа игнорируется.
        self._manager: SipManager | TestCallPeer | None = None
        self._bridge: AudioBridge | None = None
        # Приёмники downlink текущего разговора (ADR-0018): мост/счётчик ставит
        # ответ, WS-подписчики добавляются и снимаются сами. Пусто вне разговора.
        self._downlink_sinks: list[_DownlinkSink] = []
        # Uplink-микрофон (Phase C, ADR-0013): WS-транспорт кормит sink через
        # feed_uplink; SipManager.uplink_provider (=_pull_uplink) тянет next_frame
        # каждые 20мс. None вне активного вызова → uplink = тишина-keepalive.
        self._uplink_sink: UplinkSink | None = None
        self._call_timeout: asyncio.TimerHandle | None = None
        self._hold_timeout: asyncio.TimerHandle | None = None
        # Страховка залипшего `ringing` (нет FCM `ended`) и возврата терминала в idle.
        self._ring_timeout: asyncio.TimerHandle | None = None
        self._idle_timeout: asyncio.TimerHandle | None = None
        # Сериализует hold/answer: без него параллельные register создали бы 2 SipManager
        # на фикс-портах. Hold и accept проходят под одним локом.
        self._answer_lock = asyncio.Lock()
        self.downlink_packets = 0
        # Состояние вызова для sensor.*_call_state (EVENT_CALL_STATE). _last_* кешируют
        # ids активного вызова — на `ended` self._active уже может быть None. _last_state
        # дедуплицирует одинаковые подряд (несколько terminal-путей → один `ended`).
        self._call_state: str | None = None
        self._last_ac: str | None = None
        self._last_place_id: str | None = None
        self._last_call_id: str | None = None
        self._last_test = False
        self._call_started_at: str | None = None
        # Фоновые уборки моста/стрима (remote BYE, отбой учебного): пока идут,
        # общий стрим вызова ещё может быть удалён — учебный не стартует.
        self._pending_teardowns = 0
        # Поколение учебного вызова: меняется только при вытеснении учебного
        # настоящим `ring`. Учебный ответ сверяет его после подъёма моста.
        self._generation = 0

    # ---- трекинг активного вызова (из SIGNAL_DOORBELL) ----
    @callback
    def handle_signal(self, payload: dict[str, Any]) -> None:
        """SIGNAL_DOORBELL: `ring` → запомнить + держать SIP; `ended` → снять."""
        event_type = payload.get("event_type")
        attrs = payload.get("attributes") or {}
        # Диагностика гонки двух звонков (какой `ended` какой вызов трогает).
        if event_type in ("ring", "ended"):
            LOGGER.debug(
                "SIP signal %s: call_id=%s place=%s ac=%s (active call_id=%s ac=%s)",
                event_type, attrs.get("call_id"), payload.get("place_id"),
                payload.get("access_control_id"),
                self._active.call_id if self._active else None,
                self._active.access_control_id if self._active else None,
            )
        if event_type == "ring":
            self._handle_ring_signal(payload, attrs)
        elif event_type == "ended" and self._active is not None:
            self._handle_ended_signal(payload, attrs)

    @callback
    def _handle_ring_signal(
        self, payload: dict[str, Any], attrs: dict[str, Any]
    ) -> None:
        """Accept or reject an incoming `ring` signal and start SIP hold."""
        active = ActiveCall(
            call_id=attrs.get("call_id"),
            place_id=str(payload.get("place_id") or ""),
            access_control_id=str(payload.get("access_control_id") or ""),
            deadline=self._compute_deadline(attrs.get("call_invalidated")),
        )
        # Протухший ring: дедлайн окна ответа уже в прошлом (реплей FCM-очереди
        # после рестарта HA / устаревшее событие). Не поднимаем `ringing` — иначе
        # фаза залипнет без последующего `ended` (A-72).
        if dt_util.utcnow() >= active.deadline:
            LOGGER.info("SIP: протухший ring (дедлайн в прошлом) — игнор")
            return
        if self._active is not None and self._active.test:
            # Настоящий звонок всегда побеждает: учебный кончается до гвардов
            # ниже, иначе они проигнорировали бы `ring` во время учебного ответа
            # или разговора.
            self._preempt_test_call()
        if _same_call(active, self._ending):
            # Отбой этого вызова ещё ждёт ACK, менеджер уже забран: без
            # гварда дубль поднял бы `ringing` и лишний REGISTER.
            LOGGER.info("SIP: повторный ring завершаемого вызова — игнор")
            return
        if self._call_state == CALL_STATE_CONNECTING and self._answer_lock.locked():
            # Идёт ответ: плечо уже не `holding` (внутри `accept`) или ещё не
            # поставлено (fallback) — ветки ниже приняли бы ring за новый вызов
            # и сняли бы принимаемый. Как при разговоре (A-89): не трогаем.
            # Лок — чтобы прерванный ответ не оставил гвард навсегда.
            LOGGER.info("SIP: идёт ответ — игнор ring")
            return
        task = self._start_or_switch_ring_task(active)
        if task is None:
            return
        self._begin_ringing(active)
        self._hass.async_create_task(task)

    @callback
    def _preempt_test_call(self) -> None:
        """Настоящий `ring` вытесняет учебный вызов — синхронно, без сети.

        Конец фазы публикуется, пока `_active` ещё учебный (адресно его
        панели). Учебный ответ, если он идёт, увидит новое поколение и выйдет
        сам: лок чужой задачи здесь не трогаем. Сеть — в фоне."""
        self._generation += 1
        self._emit_call_state(CALL_STATE_ENDED, reason=TEST_END_REASON_PREEMPTED)
        self._cancel_call_timeout()
        self._cancel_hold_timeout()
        peer, self._manager = self._manager, None
        if peer is not None:
            peer.detach()
        bridge, self._bridge = self._bridge, None
        # Подписчики учебного разговора получают конец до `ringing` настоящего.
        self._clear_uplink_sink()
        self._active = None
        self._schedule_teardown(bridge, test=True)

    @callback
    def _begin_ringing(self, active: ActiveCall) -> None:
        """Сделать вызов активным и опубликовать `ringing` (настоящий и учебный)."""
        displaced = self._displaced_panel()
        self._active = active
        if displaced is not None and displaced != (
            active.place_id, active.access_control_id
        ):
            # Вытесняемый домофон сходит в `idle` (не `ended`, чтобы общая
            # карточка переключилась на новый вызов без экрана «Завершён», A-121).
            place_id, access_control_id = displaced
            self._hass.bus.async_fire(
                EVENT_CALL_STATE,
                {
                    "place_id": place_id,
                    "access_control_id": access_control_id,
                    "state": CALL_STATE_IDLE,
                    "call_id": None,
                    "started_at": None,
                },
            )
        self._emit_call_state(CALL_STATE_RINGING)
        self._schedule_ring_timeout()  # страховка залипшего ringing (нет `ended`)

    @callback
    def _displaced_panel(self) -> tuple[str | None, str | None] | None:
        """Панель, чью фазу вытесняет новый `ring`: (place_id, access_control_id).

        Это звонящая панель (A-121) либо панель, чей вызов уже кончился, но
        ещё не вернулся в `idle`: `ringing` нового звонка отменит таймер
        этого возврата (`_emit_call_state`), и без сброса здесь её сенсор
        остался бы в `ended`/`error`."""
        if self._active is not None:
            return self._active.place_id, self._active.access_control_id
        if self._call_state in (CALL_STATE_ENDED, CALL_STATE_ERROR):
            return self._last_place_id, self._last_ac
        return None

    def _start_or_switch_ring_task(self, active: ActiveCall) -> Any:
        """Validate ring ownership against any live SIP manager and return hold coroutine."""
        if self._manager is None:
            # register-on-ring: держим SIP сразу (зеркало приложения, ADR-0012).
            return self._async_hold_current()
        if self._manager.in_call:
            # Идёт разговор — одновременный второй вне scope, не рвём текущий.
            LOGGER.info("SIP: идёт разговор — игнор ring другого домофона")
            return None
        if _same_call(active, self._active):
            # Повторный ring того же держимого вызова — дедуп, не пере-hold.
            LOGGER.info("SIP: повторный ring держимого вызова — игнор")
            return None
        # holding + другой домофон → смена активного звонящего (A-89):
        # снять старый held и захватить новый (карта переключится на новый).
        # `self._manager` обнуляем сразу — иначе `_async_hold_current` увидит
        # ещё-живого старого и не поднимет новый. ENDED не эмитим: карта не
        # должна мигать «Завершён» — сразу RINGING нового (ниже).
        LOGGER.info("SIP: смена звонящего — снимаю держимый, захватываю новый")
        old_manager, self._manager = self._manager, None
        # Синхронно снять колбэки старого: поздний CANCEL/BYE №1 в окне до
        # `async_hangup` иначе дёрнул бы `_on_ring_cancelled` → обнулил бы уже
        # поднятый новый manager / стёр вызов №2 (cross-call порча).
        old_manager.detach()
        return self._async_switch_caller(old_manager)

    @callback
    def _handle_ended_signal(
        self, payload: dict[str, Any], attrs: dict[str, Any]
    ) -> None:
        """Handle an incoming FCM `ended` signal if it matches the active ring."""
        assert self._active is not None
        cid = attrs.get("call_id")
        ac = str(payload.get("access_control_id") or "")
        # Cross-call guard: `ended` от ДРУГОГО домофона/вызова не должен завершать
        # текущий активный вызов. Один контроллер обслуживает все домофоны, а
        # запоздавший `ended` первого (сброшенного) звонка мог прийти уже во время
        # второго → «Завершён» на живом разговоре (прод 2026-07-08). Завершаем
        # только если НЕТ доказательств, что событие про иной вызов: не совпал
        # call_id, либо не совпал access_control_id (когда они присутствуют).
        if (cid is not None and cid != self._active.call_id) or (
            ac and ac != self._active.access_control_id
        ):
            LOGGER.info(
                "SIP: `ended` относится к другому вызову (cid=%s ac=%s) — "
                "активный вызов не трогаем",
                cid, ac,
            )
            return
        # A-90: оператор снимает ring-уведомление со ВСЕХ устройств, когда вызов
        # приняли → шлёт FCM `ended` (reason=answered_elsewhere) сразу после «Принять»,
        # хотя SIP-диалог ещё жив (BYE приходит на несколько секунд позже). Для уже
        # ПРИНЯТОГО вызова источник истины о завершении — SIP (BYE/CANCEL/hangup/
        # страховка `_MAX_CALL_SEC`), не FCM. Иначе HA гасит «Вызов завершён» на живом
        # разговоре (прод 2026-07-08 20:57). Для неотвеченного (`holding`/`ringing`)
        # `in_call`=False → FCM `ended` по-прежнему корректно завершает.
        if self._manager is not None and self._manager.in_call:
            LOGGER.info(
                "SIP: FCM `ended` во время активного разговора — игнор "
                "(завершение придёт по SIP BYE/hangup)"
            )
            return
        self._emit_call_state(CALL_STATE_ENDED)  # до сброса _active (читает ids)
        self._active = None
        # CANCEL мог не прийти (ответ на др. устройстве) — снять держимый сами.
        if self._manager is not None and self._manager.holding:
            self._hass.async_create_task(self._async_release_held())

    def _compute_deadline(self, invalidated: str | None) -> datetime:
        """Дедлайн ответа: операторское `call_invalidated` или fallback-окно."""
        if invalidated:
            parsed = dt_util.parse_datetime(invalidated)
            if parsed is not None:
                return parsed
        return dt_util.utcnow() + timedelta(seconds=DOORBELL_CALL_WINDOW_FALLBACK_SEC)

    @property
    def in_conversation(self) -> bool:
        """Идёт ли отвеченный разговор — и после истечения окна ответа."""
        return self._manager is not None and self._manager.in_call

    def current_call(self, now: datetime | None = None) -> ActiveCall | None:
        """Активный вызов, если он есть и окно ещё не истекло; иначе None."""
        if self._active is None:
            return None
        if (now or dt_util.utcnow()) >= self._active.deadline:
            return None
        return self._active

    def call_by_id(self, call_id: str) -> ActiveCall | None:
        """Активный вызов с этим `call_id`; окно ответа не проверяется.

        Разговор живёт дольше окна ответа, а адресный отбой должен его снять."""
        if self._active is not None and self._active.call_id == call_id:
            return self._active
        return None

    # ---- учебный вызов ----
    @property
    def idle_for_test_call(self) -> bool:
        """Контроллер полностью свободен для учебного вызова.

        `current_call()` и `in_conversation` для этого мало: держимое плечо
        переживает дедлайн окна ответа до ring-таймаута, а отбой и фоновая
        уборка идут уже без активного вызова."""
        return (
            self._active is None
            and self._ending is None
            and self._manager is None
            and self._bridge is None
            and not self._answer_lock.locked()
            and self._pending_teardowns == 0
        )

    @callback
    def start_test_call(self, place_id: str, access_control_id: str) -> str:
        """Учебный вызов на панель: собеседник держит плечо, фаза `ringing`.

        Допуск (`idle_for_test_call` всех записей) проверяет вызывающий в том же
        шаге цикла событий. Мимо `SIGNAL_DOORBELL` и без `EVENT_SIP_CALL`."""
        call_id = TEST_CALL_ID_PREFIX + uuid4().hex
        call = ActiveCall(
            call_id=call_id,
            place_id=place_id,
            access_control_id=access_control_id,
            deadline=self._compute_deadline(None),
            test=True,
        )
        self._manager = TestCallPeer(
            uplink_provider=self._pull_uplink,
            on_ended=self._schedule_audio_cleanup,
            on_cancelled=self._on_ring_cancelled,
        )
        LOGGER.info("Учебный вызов: старт (ac=%s)", access_control_id)
        self._begin_ringing(call)
        self._schedule_hold_timeout()
        return call_id

    def live_test_call(self, call_id: str) -> tuple[TestCallPeer, str] | None:
        """Собеседник и фаза идущего учебного вызова с этим `call_id`, иначе None."""
        call, manager = self._active, self._manager
        if (
            call is None
            or not call.test
            or call.call_id != call_id
            or not isinstance(manager, TestCallPeer)
        ):
            return None
        assert self._call_state is not None  # учебный уже опубликовал `ringing`
        return manager, self._call_state

    # ---- register-on-ring: hold ----
    async def _async_hold_current(self) -> None:
        """На ring: mint → register_and_hold (держим INVITE). Degrade при ошибке."""
        async with self._answer_lock:
            if self._manager is not None:
                return  # уже держим/в разговоре
            call = self.current_call()
            if call is None:
                return
            fcm_token = self._fcm_token_getter()
            if not fcm_token:
                LOGGER.warning("SIP hold: FCM-токен не готов — REGISTER невозможен (degrade)")
                return
            manager = SipManager(
                fcm_token,
                uplink_provider=self._pull_uplink,
                on_ended=self._schedule_audio_cleanup,
                on_cancelled=self._on_ring_cancelled,
            )
            try:
                held = await manager.register_and_hold(
                    lambda: self._mint(call), fcm_call_id=call.call_id
                )
            except Exception:  # noqa: BLE001 — degrade: экран живёт от FCM, dismiss по таймеру
                LOGGER.warning("SIP hold: REGISTER/hold не удался — degrade", exc_info=True)
                held = False
            if not held:
                return
            if not _same_call(self._active, call):
                # Пока шли REGISTER/INVITE, вызов кончился (FCM `ended`) или
                # позвонила другая панель — плечо устарело. Отпускаем молча:
                # пользователь этот вызов не трогал. Hold нового вызова в очереди
                # найдёт `_manager is None` и поднимет своё плечо.
                LOGGER.debug("SIP hold: вызов сменился во время REGISTER/INVITE — плечо снято")
                await manager.async_hangup()
                return
            self._manager = manager
            self._schedule_hold_timeout()

    # ---- сервисы answer / hangup ----
    def _validate_answer_preconditions(
        self, call_id: str | None = None
    ) -> tuple[ActiveCall, str | None]:
        """Check under `_answer_lock` whether `async_answer` may proceed.

        Вызов мог кончиться, пока ответ ждал лок, — та же причина, что у
        сервиса без звонка. Без FCM-токена REGISTER не отправить (push-params),
        для человека это та же несостоявшаяся связь. Идущий разговор
        проверяется первым: окно ответа могло истечь, а разговор — нет.
        Учебному токен не нужен: REGISTER нет, плечо держит собеседник.

        Адресный ответ (`call_id`) сверяется раньше всего: пока он ждал лок,
        на место вызова мог прийти другой, и чужой идущий разговор не должен
        подменить причину на `call_already_active`."""
        if call_id is not None and self.call_by_id(call_id) is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="call_not_current"
            )
        if self.in_conversation:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="call_already_active"
            )
        call = self.current_call()
        if call is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="no_active_call"
            )
        if call.test:
            return call, None
        fcm_token = self._fcm_token_getter()
        if not fcm_token:
            raise HomeAssistantError(
                translation_domain=DOMAIN, translation_key="answer_failed"
            )
        return call, fcm_token

    async def async_answer(self, *, call_id: str | None = None) -> None:
        """Ответить: accept держимого INVITE, либо fallback register-on-answer.

        `call_id` — адресный ответ: если к моменту взятия лока активен другой
        вызов, отказ `call_not_current`, настоящий звонок не принимается.

        Отказ — переведённое исключение с причиной (правило Silver
        `action-exceptions`): сервис `answer` отдаёт его вызывающему."""
        async with self._answer_lock:
            call, fcm_token = self._validate_answer_preconditions(call_id)
            generation = self._generation

            self._emit_call_state(CALL_STATE_CONNECTING)
            bridge: AudioBridge | None = None
            own_sinks: list[_DownlinkSink] = []
            self.downlink_packets = 0
            self._cancel_hold_timeout()
            held_manager = (
                self._manager
                if self._manager is not None and self._manager.holding
                else None
            )

            # accept/async_answer парсят SDP-offer из сети (untrusted). При сбое, отказе или
            # отмене на любом шаге откатываем только ресурсы этой попытки (локальный stop
            # непубликованного моста без remote DELETE, sink, принадлежащий held-менеджер)
            # и выводим фазу из `connecting` (P1-1 / A-122, `_fail_answer`).
            try:
                bridge = await self._setup_audio_bridge(call)
                own_sinks = self._downlink_sinks  # приёмники этого ответа
                # Единственное окно вытеснения учебного ответа — подъём моста:
                # `TestCallPeer.accept` цикл событий не уступает.
                if self._answer_is_stale(call, generation):
                    raise _StaleTestAnswer
                if held_manager is not None:
                    # быстрый путь
                    ok = await held_manager.accept(on_downlink=self._dispatch_downlink)
                else:
                    # Fallback: held не поднялся → register-on-answer (приём не регрессирует).
                    # Только настоящий вызов: собеседник учебного держит плечо, пока
                    # вызов жив, а токен проверка вернула для каждого настоящего.
                    assert fcm_token is not None
                    ok = await self._answer_by_register(call, fcm_token)
            except _StaleTestAnswer:
                # Учебный вытеснен настоящим `ring`: фаза и общее состояние
                # уже его, откатываем только своё и отпускаем лок.
                await self._abandon_stale_answer(bridge, held_manager, own_sinks)
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="call_ended_during_answer"
                ) from None
            except Exception as err:  # noqa: BLE001 — degrade: мост и held снять, экран живёт от FCM
                LOGGER.warning("SIP answer: accept/register упал — снимаю мост (degrade)",
                               exc_info=True)
                failure = self._fail_answer(call)
                await self._rollback_aborted_answer(bridge, held_manager)
                raise failure from err
            except BaseException:
                self._end_cancelled_answer(call)
                await self._rollback_aborted_answer(bridge, held_manager)
                raise

            if not ok:
                failure = self._fail_answer(call)
                await self._rollback_aborted_answer(bridge, held_manager)
                raise failure
            self._bridge = bridge
            self._emit_call_state(CALL_STATE_ACTIVE)
            self._fire_call_state(True, test=call.test)
            self._schedule_call_timeout()

    async def _answer_by_register(self, call: ActiveCall, fcm_token: str) -> bool:
        """Fallback ответа: held не поднялся → register-on-answer новым SipManager."""
        manager = SipManager(
            fcm_token,
            uplink_provider=self._pull_uplink,
            on_ended=self._schedule_audio_cleanup,
            on_cancelled=self._on_ring_cancelled,
        )
        ok = await manager.async_answer(
            lambda: self._mint(call),
            on_downlink=self._dispatch_downlink,
            fcm_call_id=call.call_id,
        )
        if ok:
            # Поднят разговор с вызовом, который принял пользователь:
            # ring другой панели и FCM `ended` за время REGISTER/INVITE
            # его не вытесняют (как в `handle_signal` при разговоре).
            self._manager = manager
            self._active = call
        return ok

    @callback
    def _end_cancelled_answer(self, call: ActiveCall) -> None:
        """Отменённый ответ (отмена задачи сервиса) выводит фазу из `connecting`."""
        if self._active is call:
            self._emit_call_state(CALL_STATE_ERROR, reason=TEST_END_REASON_ERROR)
            self._active = None
        elif self._call_state == CALL_STATE_CONNECTING:
            self._emit_call_state(CALL_STATE_ERROR, reason=TEST_END_REASON_ERROR)

    def _answer_is_stale(self, call: ActiveCall, generation: int) -> bool:
        """Учебный ответ, чей вызов вытеснен, пока ответ ждал `await`."""
        return call.test and generation != self._generation

    async def _abandon_stale_answer(
        self,
        bridge: AudioBridge | None,
        held_manager: Any,
        own_sinks: list[_DownlinkSink],
    ) -> None:
        """Локальный откат устаревшего учебного ответа, без сети и чужого состояния.

        Подписчики учебного разговора получили конец при вытеснении, поэтому
        снимается только список этого ответа и без `on_end`; `_clear_uplink_sink`
        тронул бы уже настоящий вызов. Мост не публиковался — стрим go2rtc
        камера не собирала, DELETE не нужен."""
        held_manager.detach()
        if self._downlink_sinks is own_sinks:
            self._downlink_sinks = []
        if bridge is not None:
            await bridge.stop()

    @callback
    def _fail_answer(self, call: ActiveCall) -> HomeAssistantError:
        """Неудачный ответ — терминальная фаза `error` и причина для сервиса.

        Из `error` фазу возвращает в `idle` `_schedule_idle_reset` (A-72).
        Если за время ответа фаза ушла из `connecting`, вызов кончился без
        нас: гость повесил трубку (CANCEL/BYE) или пришёл FCM `ended`, и
        `ended` уже опубликован. `error` поверх него сообщил бы о сбое связи
        на звонке, который просто закончился, — и причина у отказа своя.

        Настоящий вызов остаётся активным: панель ещё звонит, повторный ответ
        пойдёт через register-on-answer. Учебный кончается здесь: откат снимет
        его собеседника, а без собеседника повторный ответ ушёл бы в SIP."""
        if self._call_state != CALL_STATE_CONNECTING:
            return ServiceValidationError(
                translation_domain=DOMAIN, translation_key="call_ended_during_answer"
            )
        self._emit_call_state(CALL_STATE_ERROR, reason=TEST_END_REASON_ERROR)
        if call.test and self._active is call:
            self._active = None
        return HomeAssistantError(
            translation_domain=DOMAIN, translation_key="answer_failed"
        )

    @callback
    def handle_door_opened(self, access_control_id: str) -> None:
        """SIGNAL_DOOR_OPENED: дверь открыта из HA → погасить звонок на панели.

        Только своя панель: открытие другой двери вызов не трогает. Синхронный
        callback лишь ставит задачу — `async_hangup` берёт `_answer_lock` и ждёт
        сеть, в диспетчере этого делать нельзя."""
        if self._active is None or self._active.access_control_id != access_control_id:
            return
        self._hass.async_create_task(self.async_hangup(expected=self._active))

    async def async_hangup(
        self, *, end_ringing: bool = True, expected: ActiveCall | None = None
    ) -> bool:
        """Завершить разговор (BYE) / снять держимый + снять аудио-мост.

        `end_ringing=True` (отбой пользователя, открытие двери) — звонок гасится
        на панели (`SipManager.async_end`). `False` (выгрузка записи) — тихое
        снятие без трогания панели (`SipManager.async_hangup`).

        `expected` — вызов, к которому относится отбой (открытие двери): если к
        моменту взятия лока активен уже другой вызов, ничего не трогаем.

        Возвращает, было ли что снимать. Судить об этом снаружи нельзя:
        `current_call()` гаснет по истечении **окна ответа**, а разговор живёт
        дальше — до страховки. Сервис, спросивший «идёт ли вызов» вместо
        «есть ли что снимать», отказывался завершать живой разговор с
        открытым микрофоном.

        Под `_answer_lock` — иначе гонка с `async_answer`: пока answer внутри
        лока await-ит `_setup_audio_bridge` (`self._bridge` ещё None, ставится
        ПОСЛЕ await'ов), параллельный hangup забрал бы teardown, не увидев
        ещё-None мост → answer присвоил бы `self._bridge` → orphaned ffmpeg +
        HTTP-listener моста. Вызывается только из сервис-хендлеров, таймеров и
        задачи открытия двери (не из методов под локом) — self-deadlock'а нет."""
        async with self._answer_lock:
            if expected is not None and not _same_call(self._active, expected):
                # Пока отбой ждал лок (hold держит его на REGISTER/INVITE), вызов
                # кончился или позвонила другая панель. Плечо прежнего вызова hold
                # уже отпустил; если плечо есть, оно — нового активного вызова, и
                # открытие чужой двери его не трогает.
                return False
            self._cancel_call_timeout()
            self._cancel_hold_timeout()
            manager, self._manager = self._manager, None
            bridge, self._bridge = self._bridge, None
            # Снимаемый вызов фиксируем до сети: `async_end` ждёт ACK (до
            # `ACK_TIMEOUT`), и FCM `ring` другой панели в это окно ставит новый
            # `_active` — его гасить и забывать нельзя.
            call = self._active
            had_call = manager is not None or bridge is not None or call is not None
            # Признак операции, а не контроллера: к концу отбоя `_active` может
            # быть уже настоящим вызовом другой панели.
            test = (call is not None and call.test) or _is_test_leg(manager)
            self._clear_uplink_sink()
            if had_call:
                # Гасим экран всегда, когда было что снимать. Под `manager is
                # not None` это не работало на штатной ветке degrade (нет
                # FCM-токена, не удался REGISTER/hold): отбой отчитывался
                # успехом, не погасив вызов, — карточка звонила до
                # ring-таймаута, а второе нажатие отвечало «нет вызова».
                # До сети: `_emit_call_state` читает ids из `_active`, а он
                # ещё наш; сбой сети ниже экран уже не оставит звонить.
                self._emit_call_state(CALL_STATE_ENDED, reason=TEST_END_REASON_HANGUP)
                self._fire_call_state(False, test=test)
            self._ending = call
            try:
                if manager is not None:
                    # Держимое плечо без вызова (окно ответа истекло, а снятие
                    # по ring-таймауту ещё в очереди) отвечать нельзя — только
                    # тихо отпустить.
                    if end_ringing and (manager.in_call or call is not None):
                        await manager.async_end()
                    else:
                        await manager.async_hangup()
            finally:
                self._ending = None
                if self._active is call:
                    self._active = None  # вызов окончен — не висит до idle-reset
                if test:
                    # Сеть учебного не держит лок: настоящий звонок её не ждёт.
                    self._schedule_teardown(bridge, test=True)
                else:
                    await self._teardown_audio_bridge(bridge)
            return had_call

    @callback
    def shutdown(self) -> None:
        """Выгрузка записи: погасить все таймеры контроллера.

        Зовётся после тихого `async_hangup`: тот публикует `ended` и взводит
        возврат в `idle`. Без этого шага таймеры переживали запись, и мёртвый
        контроллер публиковал фазы, когда записи уже не было. Новых звонков
        после этого нет: FCM-listener к этому моменту остановлен."""
        self._cancel_call_timeout()
        self._cancel_hold_timeout()
        self._cancel_ring_timeout()
        self._cancel_idle_timeout()

    async def _async_release_held(self) -> None:
        """FCM `ended` при держимом (CANCEL не пришёл) — снять held + dismiss."""
        async with self._answer_lock:
            if self._manager is None or not self._manager.holding:
                return
            self._cancel_hold_timeout()
            manager, self._manager = self._manager, None
            self._clear_uplink_sink()
            await manager.async_hangup()
            self._emit_call_state(CALL_STATE_ENDED, reason=TEST_END_REASON_TIMEOUT)
            self._active = None  # держимый снят — вызов окончен
            self._fire_call_state(False, test=_is_test_leg(manager))

    async def _async_switch_caller(
        self, old_manager: SipManager | TestCallPeer
    ) -> None:
        """A-89: смена активного звонящего. Снимаем СТАРЫЙ держимый (release SIP/RTP-
        порты) и поднимаем held нового вызова. `self._active`/`self._manager` уже
        выставлены под новый вызов в `handle_signal` (active=новый, manager=None),
        поэтому здесь трогаем только `old_manager` по ссылке, а затем `_async_hold_
        current` mint'ит новый held под новые ids. Оба шага берут `_answer_lock`
        последовательно (не вложенно) — self-deadlock'а нет. В окне release→hold
        `self._manager is None`, поэтому параллельный ring уходит в else-ветку
        `_async_hold_current`, а не в switch; дубль-hold отсекается гвардом в начале
        `_async_hold_current` (`if self._manager is not None: return`).

        Старым бывает и учебный собеседник: ring-таймаут учебного обнуляет
        `_active` сразу, а плечо снимает задачей `_async_release_held`."""
        async with self._answer_lock:
            self._cancel_hold_timeout()  # старый hold-таймаут снят — новый переставит
            try:
                await old_manager.async_hangup()
            except Exception:  # noqa: BLE001 — release старого не должен блокировать новый
                LOGGER.warning("SIP switch: release старого held упал", exc_info=True)
        await self._async_hold_current()

    async def _mint(self, call: ActiveCall) -> dict[str, Any]:
        """mint SIP-device для вызова с капом короче окна ответа (`_MINT_TIMEOUT_SEC`)."""
        async with asyncio.timeout(_MINT_TIMEOUT_SEC):
            return await self._api.mint_sip_device(call.place_id, call.access_control_id)

    @callback
    def _fire_call_state(self, active: bool, *, test: bool) -> None:
        """Сигнал шины о старте/конце SIP (UI: active=false → off + чистка хелпера).

        Учебный вызов молчит: `test` решает завершаемая операция по своим объектам."""
        if test:
            return
        self._hass.bus.async_fire(EVENT_SIP_CALL, {"active": active})

    @callback
    def _emit_call_state(self, state: str, *, reason: str | None = None) -> None:
        """Опубликовать фазу вызова на EVENT_CALL_STATE → sensor.*_call_state.

        Параллельно EVENT_SIP_CALL (тот гоняет input_boolean dismiss). Bus-event,
        а не dispatcher — консистентно с `_fire_call_state` и работает с MagicMock-hass
        в юнит-тестах. Дедуп одинаковых подряд: несколько terminal-путей дают один `ended`.
        Дедуп **identity-aware** (A-89): та же фаза, но ДРУГОЙ вызов (смена звонящего
        holding→ring другого домофона: RINGING→RINGING) обязан эмититься — иначе
        sensor нового домофона (фильтр по своим ac/place) не получит событие.

        Фаза учебного вызова несёт `"test": True`, терминальная — ещё `reason`;
        `idle` признака не несёт. У настоящего `reason` в payload не попадает.
        """
        if self._is_repeated_phase(state):
            return
        self._remember_phase(state)
        payload = self._call_state_payload(state, reason)
        self._hass.bus.async_fire(EVENT_CALL_STATE, payload)
        if payload.get("test") and state in (CALL_STATE_ENDED, CALL_STATE_ERROR):
            LOGGER.info(
                "Учебный вызов: завершён (ac=%s, причина=%s)", self._last_ac, reason
            )
        self._rearm_phase_watchdogs(state)

    def _is_repeated_phase(self, state: str) -> bool:
        """Та же фаза того же вызова (identity-aware дедуп, A-89)."""
        return state == self._call_state and (
            self._active is None
            or (
                self._active.place_id == self._last_place_id
                and self._active.access_control_id == self._last_ac
                and self._active.call_id == self._last_call_id
            )
        )

    @callback
    def _remember_phase(self, state: str) -> None:
        """Закешировать ids активного вызова, начало разговора и саму фазу.

        `idle` сбрасывает признак учебного: он живёт до конца снятия вызова."""
        call = self._active
        if call is not None:
            self._last_ac = call.access_control_id
            self._last_place_id = call.place_id
            self._last_call_id = call.call_id
            self._last_test = call.test
        if state == CALL_STATE_ACTIVE:
            self._call_started_at = dt_util.utcnow().isoformat()
        elif state in (CALL_STATE_ENDED, CALL_STATE_ERROR):
            self._call_started_at = None
        self._call_state = state
        if state == CALL_STATE_IDLE:
            self._last_test = False

    def _call_state_payload(self, state: str, reason: str | None) -> dict[str, Any]:
        """Payload EVENT_CALL_STATE из закешированных ids; учебный — с `test`/`reason`."""
        payload: dict[str, Any] = {
            "place_id": self._last_place_id,
            "access_control_id": self._last_ac,
            "state": state,
            "call_id": self._last_call_id,
            "started_at": self._call_started_at,
        }
        if self._last_test:
            payload["test"] = True
            if reason is not None:
                payload["reason"] = reason
        return payload

    @callback
    def _rearm_phase_watchdogs(self, state: str) -> None:
        """Watchdog'и фаз (A-72): вне `ringing` снять ring-таймаут; терминал
        (`ended`/`error`) — запланировать возврат в `idle`, иначе фаза залипает."""
        if state != CALL_STATE_RINGING:
            self._cancel_ring_timeout()
        if state in (CALL_STATE_ENDED, CALL_STATE_ERROR):
            self._schedule_idle_reset()
        elif state != CALL_STATE_IDLE:
            self._cancel_idle_timeout()

    @callback
    def _on_ring_cancelled(self) -> None:
        """Держимый вызов отменён (CANCEL: сброс панели / ответ на др. устройстве) →
        мгновенный dismiss экрана. Моста ещё нет (не отвечали) — только сигнал.
        У учебного так звучит отбой гостя до ответа."""
        self._cancel_hold_timeout()
        manager, self._manager = self._manager, None
        self._clear_uplink_sink()
        self._emit_call_state(CALL_STATE_ENDED, reason=TEST_END_REASON_GUEST_HANGUP)
        self._active = None  # CANCEL — вызов окончен, не путаем следующий
        self._fire_call_state(False, test=_is_test_leg(manager))

    @callback
    def _schedule_call_timeout(self) -> None:
        """Страховочный авто-hangup отвеченного разговора (нет BYE/сброса)."""
        self._cancel_call_timeout()
        self._call_timeout = self._hass.loop.call_later(
            _MAX_CALL_SEC,
            lambda: self._hass.async_create_task(self.async_hangup()),
        )

    @callback
    def _cancel_call_timeout(self) -> None:
        if self._call_timeout is not None:
            self._call_timeout.cancel()
            self._call_timeout = None

    @callback
    def _schedule_hold_timeout(self) -> None:
        """Страховочный release держимого вызова (нет CANCEL/ответа) — освободить порт."""
        self._cancel_hold_timeout()
        self._hold_timeout = self._hass.loop.call_later(
            _HOLD_MAX_SEC,
            lambda: self._hass.async_create_task(self._async_release_held()),
        )

    @callback
    def _cancel_hold_timeout(self) -> None:
        if self._hold_timeout is not None:
            self._hold_timeout.cancel()
            self._hold_timeout = None

    # ---- ring-таймаут окна ответа + возврат терминала в idle (A-72) ----
    @callback
    def _schedule_ring_timeout(self) -> None:
        """Таймер до дедлайна окна ответа (+грейс): если к нему всё ещё `ringing` —
        завершить. Закрывает залипание, когда FCM `ended` не приходит: degrade held
        (не поднялся `_schedule_hold_timeout`), неотвеченный звонок, протухший реплей
        FCM-очереди после рестарта HA."""
        self._cancel_ring_timeout()
        if self._active is None:
            return
        delay = max(0.0, (self._active.deadline - dt_util.utcnow()).total_seconds())
        self._ring_timeout = self._hass.loop.call_later(
            delay + _RING_GRACE_SEC, self._on_ring_expired
        )

    @callback
    def _cancel_ring_timeout(self) -> None:
        if self._ring_timeout is not None:
            self._ring_timeout.cancel()
            self._ring_timeout = None

    @callback
    def _on_ring_expired(self) -> None:
        """Окно ответа истекло, никто не ответил и `ended` не пришёл → завершить
        зависший `ringing`. Держимый INVITE (если поднят) снять корректно (release)."""
        self._ring_timeout = None
        if self._call_state != CALL_STATE_RINGING:
            return  # уже ответили/завершили — не мешаем
        if self._manager is not None and self._manager.holding:
            self._hass.async_create_task(self._async_release_held())
        else:
            self._emit_call_state(CALL_STATE_ENDED, reason=TEST_END_REASON_TIMEOUT)
            self._fire_call_state(
                False, test=self._active is not None and self._active.test
            )
        self._active = None

    @callback
    def _schedule_idle_reset(self) -> None:
        """Отложенный возврат терминала (`ended`/`error`) в `idle`: сенсор не должен
        залипать в конечной фазе. Карточка к этому времени уже показала финальный
        экран (её hold ~2.5с). Отменяется новым `ring`/фазой (см. _emit_call_state)."""
        self._cancel_idle_timeout()
        self._idle_timeout = self._hass.loop.call_later(_IDLE_RESET_SEC, self._on_idle_reset)

    @callback
    def _cancel_idle_timeout(self) -> None:
        if self._idle_timeout is not None:
            self._idle_timeout.cancel()
            self._idle_timeout = None

    @callback
    def _on_idle_reset(self) -> None:
        self._idle_timeout = None
        if self._call_state in (CALL_STATE_ENDED, CALL_STATE_ERROR):
            self._active = None
            self._emit_call_state(CALL_STATE_IDLE)

    # ---- активный вызов: интерфейс для camera-сущности ----
    @callback
    def active_call_media(self) -> tuple[str, AudioBridge] | None:
        """Активный отвеченный вызов → (camera_id, bridge) для camera.intercom_call.

        None, если нет активного разговора / нет моста / камера не разрешилась."""
        if self._bridge is None or self._manager is None or not self._manager.in_call:
            return None
        call = self.current_call()
        if call is None:
            return None
        cam_id = (
            self._camera_resolver(call.access_control_id)
            if self._camera_resolver else None
        )
        if not cam_id:
            return None
        return cam_id, self._bridge

    # ---- аудио-мост downlink ----
    async def _setup_audio_bridge(self, call: ActiveCall) -> AudioBridge | None:
        """Поднять аудио-мост и первый приёмник downlink. Возвращает bridge|None.

        Первый приёмник — мост, а без него — счётчик кадров (degrade). WS-подписчики
        (ADR-0018) подключаются к тому же списку и слышат гостя и без моста.
        go2rtc-стрим вызова НЕ создаётся здесь — это делает camera-сущность
        при открытии экрана (рефреш-на-открытии, ADR-0012 C)."""
        # Uplink-микрофон: sink на тот же PT, что downlink-мост (домофон — PCMU).
        # Источник кадров не привязан к карточке: всё, что зовёт feed_uplink
        # (сейчас WS-микрофон), говорит в дверь; до этого — тишина-keepalive.
        self._uplink_sink = UplinkSink(_DOWNLINK_PT)
        bridge = await self._start_bridge()
        self._downlink_sinks = [
            _DownlinkSink(bridge.feed_downlink if bridge is not None else self._on_downlink)
        ]
        return bridge

    async def _start_bridge(self) -> AudioBridge | None:
        """Мост downlink → AAC для go2rtc, или None (go2rtc не настроен / не поднялся)."""
        if self._go2rtc is None:
            return None  # go2rtc не настроен → счётчик (degrade)
        loop = asyncio.get_running_loop()
        host_ip = await loop.run_in_executor(None, detect_lan_ip)
        bridge = AudioBridge(host_ip, _DOWNLINK_PT)
        try:
            await bridge.start()
        except Exception as err:  # noqa: BLE001 — degrade
            # Причина в логе обязательна (A-160): ошибки bind/ffmpeg секретов не несут.
            LOGGER.warning(
                "Аудио-мост не поднялся — медиа недоступно (degrade): %s: %s",
                type(err).__name__, err,
            )
            await bridge.stop()
            return None
        except BaseException:
            await bridge.stop()
            raise
        LOGGER.info("Аудио-мост поднят (стрим вызова соберёт camera.intercom_call)")
        return bridge

    async def _rollback_aborted_answer(
        self,
        bridge: AudioBridge | None,
        held_manager: SipManager | TestCallPeer | None,
    ) -> None:
        """Локально откатить неудачный/отменённый answer без remote DELETE."""
        mgr_to_release = (
            held_manager
            if held_manager is not None and self._manager is held_manager
            else None
        )
        if mgr_to_release is not None:
            self._manager = None
            mgr_to_release.detach()
        self._clear_uplink_sink()
        try:
            if bridge is not None:
                await bridge.stop()
        finally:
            if mgr_to_release is not None:
                await mgr_to_release.async_hangup()

    async def _teardown_audio_bridge(self, bridge: AudioBridge | None) -> None:
        """Остановить мост + снять go2rtc-стрим вызова (best-effort)."""
        if bridge is None:
            return
        await bridge.stop()
        if self._go2rtc is not None:
            await remove_audio_stream(
                self._go2rtc.base_url, CALL_STREAM_NAME,
                async_get_clientsession(self._hass), self._go2rtc.headers,
            )

    @callback
    def _schedule_audio_cleanup(self) -> None:
        """on_ended от SipManager (remote BYE): снять мост + сигнал конца SIP.

        У учебного так звучит отбой гостя в разговоре."""
        self._cancel_call_timeout()
        self._cancel_hold_timeout()
        manager, self._manager = self._manager, None
        test = _is_test_leg(manager)
        bridge, self._bridge = self._bridge, None
        self._clear_uplink_sink()
        self._emit_call_state(CALL_STATE_ENDED, reason=TEST_END_REASON_GUEST_HANGUP)
        self._active = None  # remote BYE — разговор окончен
        self._fire_call_state(False, test=test)
        self._schedule_teardown(bridge, test=test)

    @callback
    def _schedule_teardown(self, bridge: AudioBridge | None, *, test: bool) -> None:
        """Снять мост и стрим вызова фоновой задачей, учтя её до конца.

        Уборку учебного ещё видит общий учёт стрима: настоящий вызов не
        опубликует свой стрим, пока поздний DELETE учебного может его удалить."""
        if bridge is None:
            return
        self._pending_teardowns += 1
        task = self._hass.async_create_task(self._run_teardown(bridge))
        if test:
            get_call_stream_cleanup(self._hass).track_test(task)

    async def _run_teardown(self, bridge: AudioBridge) -> None:
        try:
            await self._teardown_audio_bridge(bridge)
        finally:
            self._pending_teardowns -= 1

    # ---- uplink-микрофон (Phase C, ADR-0013) ----
    @callback
    def _pull_uplink(self) -> bytes | None:
        """uplink_provider для SipManager: один G.711-кадр из sink, или None (тишина)."""
        if self._uplink_sink is None:
            return None
        return self._uplink_sink.next_frame()

    @callback
    def _clear_uplink_sink(self) -> None:
        """Снять аудио разговора на teardown вызова: uplink-sink и приёмники downlink.

        Uplink — clear буфера + None. Приёмники downlink получают `on_end` (WS-подписчик
        шлёт карточке финальное событие) и снимаются: следующий вызов их не наследует."""
        if self._uplink_sink is not None:
            self._uplink_sink.clear()
            self._uplink_sink = None
        sinks, self._downlink_sinks = self._downlink_sinks, []
        for sink in sinks:
            if sink.on_end is None:
                continue
            try:
                sink.on_end()
            except Exception:  # noqa: BLE001 — сбой одного приёмника не мешает teardown
                LOGGER.debug("SIP downlink: приёмник упал на конце разговора", exc_info=True)

    @callback
    def feed_uplink(self, pcm: bytes, sample_rate: int) -> None:
        """Кадр микрофона (int16 mono PCM @ sample_rate) → sink. Нет вызова → дроп.

        Зовётся WS-транспортом (uplink_ws.ws_intercom_uplink). Если активного
        вызова нет (sink None) — кадр дропается без ошибки (звонок мог уже
        завершиться, пока браузер дослал буфер)."""
        if self._uplink_sink is not None:
            self._uplink_sink.feed(pcm, sample_rate)

    # ---- приёмники downlink (ADR-0018) ----
    @callback
    def add_downlink_sink(
        self,
        feed: Callable[[bytes], None],
        on_end: Callable[[], None] | None = None,
    ) -> Callable[[], None]:
        """Подключить приёмник downlink к текущему разговору. Возвращает снятие.

        Снятие идемпотентно: приёмник, уже снятый концом разговора, не трогается.
        Зовущий отвечает за то, что разговор идёт (WS-команда проверяет это до
        подписки); подключённый вне разговора приёмник снимется на его конце."""
        sink = _DownlinkSink(feed, on_end)
        self._downlink_sinks.append(sink)

        @callback
        def _remove() -> None:
            if sink in self._downlink_sinks:
                self._downlink_sinks.remove(sink)

        return _remove

    @callback
    def _dispatch_downlink(self, frame: bytes) -> None:
        """on_downlink для SipManager: кадр гостя → каждому приёмнику разговора.

        Приёмники независимы: исключение одного не лишает кадра остальных и не
        роняет приём RTP. Снимок списка — приёмник может сняться из `feed`."""
        for sink in tuple(self._downlink_sinks):
            try:
                sink.feed(frame)
            except Exception:  # noqa: BLE001 — один приёмник не глушит остальных
                LOGGER.debug("SIP downlink: приёмник отбросил кадр", exc_info=True)

    @callback
    def _count_downlink(self, payload: bytes) -> None:
        """Fallback downlink-sink (go2rtc нет): счётчик кадров — доказательство RTP."""
        self.downlink_packets += 1
        if self.downlink_packets == 1:
            LOGGER.info(
                "SIP downlink: пошёл RTP от домофона (первый кадр %d байт)", len(payload)
            )
