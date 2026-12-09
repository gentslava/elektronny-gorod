# Учебный вызов домофона — план реализации

> **Для исполнителей:** режим — subagent-driven (по умолчанию для репозитория, `AGENTS.md`). Задачи выполняются строго по порядку, у каждой свой цикл TDD и свой reviewer-гейт; шаги отмечаются чекбоксами (`- [ ]`). План не зависит от инструмента (`docs/plans/README.md`).

**Goal:** админ запускает с любого устройства учебный вызов на выбранную панель; это устройство — гость, на остальных идёт обычный разговор через карточку вызова, без события звонка, пушей и SIP с оператором.

**Architecture:** в `DoorbellCallController` вместо `SipManager` ставится учебный собеседник `TestCallPeer` с тем же срезом интерфейса; голос гостя приходит и уходит по пяти admin-only WS-командам; настоящий `ring` синхронно вытесняет учебный вызов, сетевая уборка учебного идёт в фоне, а общий стрим go2rtc защищён барьером в `call_camera`. Фронтенд получает параметризуемые `MicController`/`DownlinkPlayer`, отдельный элемент карточки гостя в общем бандле и правки карточки вызова при `test: true`.

**Tech Stack:** Python 3.14, Home Assistant ≥ 2026.12 (`websocket_api`, bus, entity registry), `audioop` через `UplinkSink`, pytest + PHC; Lit 3 + TypeScript, vitest + happy-dom, esbuild-бандл.

**Spec:** [`design.md`](design.md) (одобрен владельцем 2026-12-09, Codex R4 SPEC_OK). Решения дизайна не пересматриваются; план следует им буквально.

- **Date:** 2026-12-09
- **Owner:** владелец репозитория
- **Base:** `origin/feat/guest-audio-call-route` (PR #139, head `33fc881`). Ветка `feat/intercom-test-call`, отдельный PR с базой на ветку #139; вливается после проверки владельцем обеих вещей сборкой учебного вызова.
- **Plan revision:** коммит, которым этот файл попадёт в историю.
- **Revised:** 2026-12-09 — ревью Codex (PLAN_CHANGES, 5 Important и 3 Minor) учтено: схема сервисов с `ALLOW_EXTRA` и тесты под неё; выход устаревшего учебного ответа мимо общего rollback; повторная проверка актуальности после барьера; уборка камеры в допуске старта; R2 — незавершённая сборка стрима любого вызова (её поздний DELETE) тоже держит допуск учебного старта; освобождение binary handler `guest_mic` концом вызова; `test` снимается на `idle`; бандл в задаче 7; причины конца учебного.
- **Approved by / at:** _ждёт подтверждения владельца_.

## Global Constraints

- Голос в обе стороны — G.711 PCMU 8 кГц, кадры 20 мс по 160 байт; контроллер, мост и WS-подписки не отличают учебного собеседника от настоящего по формату.
- Формат событий `test_call/guest_audio` совпадает с `intercom_downlink`: `codec`, `sample_rate`, `frame_ms`, `data` (base64), пакеты по 2 кадра, событие `{"ended": true}`; переиспользуется `_DownlinkSubscription` из `downlink_ws.py`.
- `test_call/guest_mic` — те же границы `sample_rate`, что у `intercom_uplink` (`_MIN_SAMPLE_RATE` 8000 … `_MAX_SAMPLE_RATE` 192000, по умолчанию 48000), ответ с `handler_id`.
- Все пять команд гостя — только для админа: `@websocket_api.require_admin` над `@websocket_api.websocket_command`.
- Режим «тихо»: учебный вызов не идёт через `SIGNAL_DOORBELL` и не зовёт `EVENT_SIP_CALL` (`elektronny_gorod_sip_call`) ни на старте, ни на конце; признак «учебный» для подавления принадлежит завершаемой операции, а не контроллеру.
- Настоящий звонок всегда побеждает: учебный не стартует, пока занят любой контроллер любой записи или идёт уборка учебного стрима; настоящий `ring` вытесняет учебный в любой фазе.
- Код живого пути меняется только в точках развилки «учебный или настоящий»; каждая развилка покрыта тестом на оба исхода; существующие регрессии `tests/test_sip_call_controller.py` (в том числе `test_ring_of_other_panel_during_answer_is_ignored`, `test_ring_of_other_panel_during_fallback_answer_is_ignored`, `test_duplicate_ring_during_fallback_answer_is_ignored`) остаются зелёными без правок.
- Нет новых сущностей HA, опций интеграции и шагов config flow; новые строки `strings.json` дублируются в `translations/ru.json` и `translations/en.json`.
- Логирование — `%`-формат; голос не пишется ни в лог интеграции, ни в `eg-card diag` ни на каком уровне; в снимке диагностики нет идентификаторов (`test_call_id`, entity_id, ac). INFO на старте и конце учебного вызова: панель внутренним `access_control_id`, причина конца.
- Код и тесты — только под достижимые состояния (`.agents/rules/diagnose-before-fix.md`, раздел «Достижимость сценария»); в тестах и документах — placeholders (`P`, `A`, `B`, `c1`), никаких реальных ID и адресов.
- Фронтенд — Lit + TS в общем бандле `frontend/` → `custom_components/elektronny_gorod/www/eg-intercom-call-card.js`; собранный бандл коммитится в той же задаче, что меняет исходники.
- Markdown без ручных переносов внутри абзаца и пункта; проверка `bash .agents/hooks/check-markdown-wrap.sh <файл>`.
- Python-тесты запускаются обходом PHC из `docs/aidd/runbooks/testing.md`: в шагах ниже `eg_pytest` — функция оттуда (`PYTHONPATH=. .venv/bin/python -c '…pytest.main…'`). Фронтенд — `cd frontend && npx vitest run <файл>`, `npm run typecheck`, `npm run build`.
- Классы с префиксом `Test` в production-коде (`TestCallPeer`) получают `__test__ = False`, чтобы pytest не пытался собрать их из тестовых модулей.
- Коммиты — conventional, scope `test-call`, текст по-русски (`.agents/rules/git-history.md`).

## Review Focus

- Переподключение WS у гостя посреди вызова: home-assistant-js по умолчанию пересылает подписки после reconnect, и `test_call/start` создал бы новый вызов. Ожидание: старт подписывается с `{resubscribe: false}`, после `ready` уходит только `test_call/resume` с прежним id. Тест — задача 8.
- Два админа почти одновременно жмут «Позвонить» на двух устройствах. Ожидание: вызов один, второй получает `call_in_progress`. Тест — задача 6.
- Карточка гостя и карточка вызова на одном дашборде одной вкладки. Ожидание: в этой вкладке карточка вызова не поднимает плеер и микрофон и показывает «Вы — гость учебного вызова», эха нет. Тест — задача 9.
- Старт учебного вызова на другую панель, пока карточка ещё держит «Вызов завершён» прошлого звонка (`_call_state == ended`, idle-reset не наступил). Ожидание: старт разрешён, сенсор прошлой панели уходит в `idle`, учебной — в `ringing`. Тест — задача 2.
- Микрофон гостя на 44,1 кГц (часть Mac и Windows). Ожидание: голос гостя доходит до жителя кадрами по 160 байт без потерь формата. Тест — задача 1.

---

## Карта файлов

| Файл | Ответственность | Задачи |
|---|---|---|
| `custom_components/elektronny_gorod/sip/test_call_peer.py` (новый) | Учебный собеседник: срез `SipManager`, ритм 20 мс, голос гостя ↔ контроллер | 1 |
| `custom_components/elektronny_gorod/call_stream_barrier.py` (новый) | Учёт того, что ещё может удалить общий `CALL_STREAM_NAME`: уборка и сборка учебного, уборка камеры и сборка стрима любого вызова | 2, 5 |
| `custom_components/elektronny_gorod/sip/call_controller.py` | Старт, допуск, завершения, подавление событий, вытеснение, поколение ответа, `call_id` | 2, 3, 4 |
| `custom_components/elektronny_gorod/__init__.py` | `call_id` в сервисах, регистрация WS-команд гостя | 4, 6 |
| `custom_components/elektronny_gorod/services.yaml`, `strings.json`, `translations/ru.json`, `translations/en.json` | Поле `call_id`, исключение `call_not_current` | 4 |
| `custom_components/elektronny_gorod/sensor.py` | Атрибут `test`, helper `call_state_unique_id` | 4 |
| `custom_components/elektronny_gorod/call_camera.py` | Барьер перед публикацией стрима настоящего вызова, учёт уборки учебного | 5 |
| `custom_components/elektronny_gorod/test_call_ws.py` (новый) | Пять WS-команд гостя | 6 |
| `frontend/src/components/ws-command.ts` (новый), `mic-controller.ts`, `downlink-player.ts` | Имя и параметры WS-команды | 7 |
| `frontend/src/util/test-call-guest.ts` (новый), `frontend/src/eg-intercom-test-call-card.ts` (новый), `frontend/src/i18n.ts` | Флаг окна «гость», карточка гостя, строки | 8 |
| `frontend/src/eg-intercom-call-card.ts`, `www/eg-intercom-call-card.js` | Метка, запрет в `_open`, флаг гостя, `call_id` в сервисы; бандл | 9 |
| `docs/features/intercom-two-way-audio/test-call.md` (новый), `CHANGELOG.md`, `docs/testing/strategy.md`, `docs/project/project-map.md`, `docs/architecture/overview.md`, `AGENTS.md` | Документация | 10 |

Порядок: 1 → 2 → 3 → 4 → 5 → 6 (бэкенд-ядро, затем публичные контракты, затем WS) → 7 → 8 → 9 (фронтенд) → 10.

---

### Task 1: Учебный собеседник `TestCallPeer`

**Files:**
- Create: `custom_components/elektronny_gorod/sip/test_call_peer.py`
- Test: `tests/test_sip_test_call_peer.py`

**Interfaces:**
- Consumes: `UplinkSink(payload_type)` из `sip/uplink.py`; `PCMU_PAYLOAD_TYPE` из `sip/audio.py`; `PTIME_SEC`, `FRAME_BYTES`, `_pace_step` из `sip/rtp.py`.
- Produces: класс `TestCallPeer` (`__test__ = False`):
  - `__init__(self, *, uplink_provider: Callable[[], bytes | None], on_ended: Callable[[], None] | None, on_cancelled: Callable[[], None] | None) -> None`
  - свойства `holding: bool`, `in_call: bool`, `finished: bool`
  - `async accept(self, on_downlink: Callable[[bytes], None] | None = None) -> bool` — `False`, если не `holding`; иначе `in_call`, запуск задачи ритма
  - `detach(self) -> None` — синхронный тихий конец: сбросить `on_ended`, `on_cancelled`, `uplink_provider`, `on_downlink`; отменить задачу ритма; `finished = True`; каждому слушателю гостя `on_end` один раз. После `detach()` `accept()` отдаёт `False`
  - `async async_hangup(self) -> None` и `async async_end(self) -> None` — оба равны `detach()` (панели нет, «на панели» и «тихо» совпадают)
  - `feed_guest(self, pcm: bytes, sample_rate: int) -> None` — только при `in_call` в собственный `UplinkSink(PCMU_PAYLOAD_TYPE)`, иначе отбросить
  - `guest_hangup(self) -> None` — `holding`: конец + `on_cancelled()`; `in_call`: конец + `on_ended()`; `finished`: ничего
  - `add_guest_listener(self, feed: Callable[[bytes], None] | None, on_end: Callable[[], None] | None = None) -> Callable[[], None]` — снятие идемпотентно; на уже законченном собеседнике `on_end` зовётся сразу; `feed=None` — только уведомление о конце (так `guest_mic` снимает свой binary handler, задача 6)
  - `_tick(self) -> None` — один обмен: `on_downlink(guest_frame or _SILENCE)`, затем кадр `uplink_provider() or _SILENCE` каждому слушателю; сбой одного слушателя не мешает остальным (DEBUG без содержимого)
  - `_SILENCE = bytes([0xFF]) * FRAME_BYTES` (тишина PCMU, как в `RtpSession`)

- [ ] **Step 1: Написать падающие тесты**

```python
def test_guest_voice_dropped_before_accept(): ...      # feed_guest до accept; _tick после accept → on_downlink получил только _SILENCE
async def test_guest_voice_reaches_on_downlink_after_accept(): ...  # feed_guest(320 байт int16 @8000) → _tick → on_downlink(frame), len(frame) == 160, frame != _SILENCE
async def test_guest_voice_at_44100_is_encoded_to_160_byte_frames(): ...  # Review Focus: feed_guest(1764 байт @44100) → после тиков кадры по 160 байт, не тишина
async def test_resident_voice_goes_to_guest_listeners_and_silence_when_empty(): ...  # uplink_provider → b"\x01"*160, затем None → слушатель получил [b"\x01"*160, _SILENCE]
async def test_pacer_ticks_once_per_sleep_at_ptime(): ...  # asyncio.sleep модуля подменён: первый _tick до первого sleep, на каждый sleep один _tick, 0 <= аргумент <= PTIME_SEC
def test_guest_hangup_before_accept_is_cancel(): ...   # on_cancelled вызван 1 раз, on_ended нет, finished, слушатель получил on_end
async def test_guest_hangup_in_call_is_bye(): ...      # on_ended 1 раз, on_cancelled нет, задача ритма отменена
async def test_detach_is_quiet_and_blocks_accept(): ...  # detach → ни on_ended, ни on_cancelled; accept() is False; _tick не зовёт on_downlink
async def test_async_end_and_hangup_end_listeners_without_callbacks(): ...  # оба пути: on_end слушателей 1 раз, колбэки контроллера не зовутся
def test_listener_added_after_finish_gets_on_end_immediately(): ...
def test_failing_listener_does_not_starve_others(): ...
def test_end_only_listener_gets_no_frames(): ...  # add_guest_listener(None, on_end) → _tick его пропускает, on_end при конце 1 раз
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `eg_pytest tests/test_sip_test_call_peer.py -q`
Expected: FAIL — `ModuleNotFoundError: ...sip.test_call_peer`

- [ ] **Step 3: Реализовать `TestCallPeer` в `sip/test_call_peer.py`**

Ритм — цикл `while not finished: self._tick(); next_send, sleep_sec = _pace_step(next_send, loop.time()); await asyncio.sleep(sleep_sec)` (та же дрейф-компенсация, что у `RtpSession.run_uplink`). Голос гостя: `UplinkSink.feed` → `next_frame()` в `_tick`, второго кодера нет. Docstring модуля: голос не логируется.

- [ ] **Step 4: Тесты проходят**

Run: `eg_pytest tests/test_sip_test_call_peer.py -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add custom_components/elektronny_gorod/sip/test_call_peer.py tests/test_sip_test_call_peer.py
git commit -m "feat(test-call): учебный собеседник с ритмом 20 мс поверх UplinkSink"
```

---

### Task 2: Контроллер — старт, допуск, завершения, режим «тихо»

**Files:**
- Create: `custom_components/elektronny_gorod/call_stream_barrier.py`
- Modify: `custom_components/elektronny_gorod/sip/call_controller.py` (`ActiveCall` :108–115, `_handle_ring_signal` :201–253, `_validate_answer_preconditions` :398–419, `async_answer` :421–489, `async_hangup` :520–586, `_async_release_held` :601–612, `_fire_call_state` :637–640, `_emit_call_state` :642–689, `_on_ring_cancelled` :691–700, `_on_ring_expired` :753–765, `_schedule_audio_cleanup` :879–891)
- Test: `tests/test_sip_test_call.py`

**Interfaces:**
- Consumes: `TestCallPeer` (задача 1).
- Produces:
  - `call_stream_barrier.py`: класс `CallStreamCleanup` — учёт всего, что ещё может удалить общий `CALL_STREAM_NAME`: `track_test(self, aw: asyncio.Future[Any]) -> None` и свойство `test_pending: bool` (уборка и in-flight сборка учебного), `async wait_test(self) -> None` (ждёт снимок учебных, исключения не пробрасывает); `camera_teardown_started(self) -> None` / `camera_teardown_finished(self) -> None` (счётчик уборок `camera.intercom_call` любого вызова, задача 5); `track_build(self, fut: asyncio.Future[Any]) -> None` (in-flight сборка стрима любого вызова до завершения, включая её поздний DELETE в `_build_call_stream`, задача 5); свойство `busy: bool` — `test_pending`, счётчик камер > 0 или есть незавершённая сборка из `track_build`. `wait_test` сборки настоящих вызовов не ждёт. `get_call_stream_cleanup(hass: HomeAssistant) -> CallStreamCleanup` (один экземпляр в `hass.data[f"{DOMAIN}_call_stream_cleanup"]`). Настоящий вызов ждёт только учебную часть (`wait_test`); `busy` читает только допуск учебного старта
  - `ActiveCall.test: bool = False` (поле по умолчанию — существующие конструкторы не меняются)
  - константы модуля `TEST_CALL_ID_PREFIX = "test-"` и причины `TEST_END_REASON_HANGUP`, `TEST_END_REASON_GUEST_HANGUP`, `TEST_END_REASON_TIMEOUT`, `TEST_END_REASON_ERROR`, `TEST_END_REASON_PREEMPTED` (значения ниже)
  - `DoorbellCallController.idle_for_test_call: bool` (свойство) — `_active is None and _ending is None and _manager is None and _bridge is None and not _answer_lock.locked() and _pending_teardowns == 0`
  - `@callback DoorbellCallController.start_test_call(self, place_id: str, access_control_id: str) -> str` — возвращает `call_id` вида `test-<uuid4 hex>`; предусловие (глобальный допуск) проверяет вызывающий
  - `DoorbellCallController.live_test_call(self, call_id: str) -> tuple[TestCallPeer, str] | None` — `(собеседник, текущая фаза)`, если `_active` — учебный с этим `call_id` и `_manager` — его собеседник
  - `EVENT_CALL_STATE` учебного вызова в фазах `ringing`/`connecting`/`active`/`ended`/`error` несёт `"test": True`, а терминальная фаза — ещё `"reason"`; возврат в `idle` признака не несёт (атрибут сенсора снимается); у настоящего payload не меняется (ключей нет)
  - причины конца учебного (`TEST_END_REASON_*`, значения — строки): `hangup` (всё, что идёт через `async_hangup`: отбой жителя, открытие двери, страховка разговора `_MAX_CALL_SEC`, выгрузка записи), `guest_hangup` (`_on_ring_cancelled` и `_schedule_audio_cleanup` — у учебного их зовёт только отбой гостя), `timeout` (`_async_release_held` и `_on_ring_expired` — окно ответа), `error` (`_fail_answer`), `preempted` (задача 3)

- [ ] **Step 1: Написать падающие тесты** (хелперы — как в `tests/test_sip_call_controller.py`: `_collecting_controller`, `_call_states`, `_call_state_payloads`, `_ring`; SIP-менеджер — через `patch(_MGR_PATH)`)

```python
def test_start_publishes_ringing_with_test_flag(): ...
    # call_id = c.start_test_call("P", "A"): call_id.startswith("test-"); payloads[-1] == {..., "state": "ringing", "test": True, "call_id": call_id}
    # isinstance(c._manager, TestCallPeer) and c._manager.holding; EVENT_SIP_CALL ни разу не fired
@pytest.mark.parametrize("busy", ["real_ringing", "real_conversation", "held_leg_past_deadline", "hangup_in_flight", "answer_lock_busy", "teardown_pending", "bridge_published"])
async def test_idle_for_test_call_false_when_busy(busy): ...
    # каждое состояние строится публичным путём: ring → hold-задача с SipManager-моком; разговор — async_answer;
    # held_leg_past_deadline — ring, hold поднят, utcnow подменён на deadline+1с (< deadline+_RING_GRACE_SEC): current_call() is None, in_conversation is False, idle_for_test_call is False;
    # hangup_in_flight — async_hangup с async_end на gate; teardown_pending — remote BYE (on_ended) при DELETE на gate
def test_idle_for_test_call_true_on_fresh_controller(): ...
def test_start_during_ended_hold_of_other_panel_resets_it_to_idle(): ...  # Review Focus: ring A → FCM ended A → start_test_call("P","B"): payload idle для A, затем ringing для B с test
async def test_test_answer_without_fcm_token(): ...
    # контроллер с fcm_token_getter -> None: start → async_answer → собеседник accept, ACTIVE с test; SipManager (patch _MGR_PATH) не сконструирован
async def test_real_answer_without_fcm_token_still_refused(): ...  # тот же контроллер, настоящий ring: HomeAssistantError answer_failed (живой исход развилки)
@pytest.mark.parametrize(("path", "reason"), [("resident_hangup", "hangup"), ("guest_hangup_ringing", "guest_hangup"), ("guest_hangup_in_call", "guest_hangup"), ("ring_timeout", "timeout"), ("call_timeout", "hangup"), ("door_opened", "hangup"), ("unload", "hangup")])
async def test_test_call_ends_silently(path, reason): ...
    # фаза: последний payload учебной панели state == "ended", test is True, payload["reason"] == reason; INFO конца содержит reason; EVENT_SIP_CALL не fired ни на старте, ни на ответе, ни на конце;
    # собеседник finished; ring_timeout/call_timeout — сдвиг времени (async_fire_time_changed или вызов колбэка таймера)
async def test_real_call_still_fires_sip_call_events(): ...  # настоящий ответ → EVENT_SIP_CALL active True; отбой → False (живой исход развилки _fire_call_state)
async def test_test_hangup_cleans_network_in_background(): ...
    # учебный разговор с мостом, remove_audio_stream на gate: async_hangup() возвращается до DELETE; _pending_teardowns == 1; get_call_stream_cleanup(hass).test_pending is True; после gate.set() — 0 и False
async def test_real_hangup_cleans_network_inline(): ...  # настоящий: async_hangup не возвращается, пока DELETE на gate (живой исход развилки)
async def test_remote_bye_of_real_call_counts_pending_teardown(): ...  # _schedule_audio_cleanup → _pending_teardowns == 1 до конца DELETE; барьер учебного не трогается
def test_start_and_end_logged_at_info_without_audio(caplog): ...  # INFO с "Учебный вызов" и ac; ни одной записи с байтами кадра
async def test_idle_after_test_call_drops_test_flag(): ...  # start → отбой → idle-reset по таймеру (_IDLE_RESET_SEC): payload ended с test, затем idle без ключей "test" и "reason"
async def test_real_payload_has_no_test_keys(): ...  # настоящий ring → answer → hangup → idle: ни в одном payload нет "test"/"reason" (живой исход развилки)
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `eg_pytest tests/test_sip_test_call.py -q`
Expected: FAIL — `AttributeError: ... 'start_test_call'` / `ImportError: TestCallPeer`

- [ ] **Step 3: Реализовать в `call_stream_barrier.py` и `call_controller.py`**

- `_begin_ringing(self, active: ActiveCall) -> None` — вынести из `_handle_ring_signal` хвост «displaced idle → `_active = active` → `RINGING` → `_schedule_ring_timeout()`» без изменения поведения; `_handle_ring_signal` зовёт его и затем ставит hold-задачу, `start_test_call` зовёт его и затем `_schedule_hold_timeout()`.
- `start_test_call`: `ActiveCall(call_id=TEST_CALL_ID_PREFIX + uuid4().hex, place_id, access_control_id, deadline=utcnow() + DOORBELL_CALL_WINDOW_FALLBACK_SEC, test=True)`; `_manager = TestCallPeer(uplink_provider=self._pull_uplink, on_ended=self._schedule_audio_cleanup, on_cancelled=self._on_ring_cancelled)` ставится до `_begin_ringing`; INFO `"Учебный вызов: старт (ac=%s)"`. Через `SIGNAL_DOORBELL` не идёт.
- `_last_test: bool` кешируется в `_emit_call_state` рядом с `_last_ac`/`_last_place_id`/`_last_call_id`; сигнатура `_emit_call_state(self, state: str, *, reason: str | None = None) -> None`; при `_last_test` и `state != idle` в payload добавляются `"test": True` и, если задан, `"reason"`; `idle` (в том числе из `_on_idle_reset`) признака не несёт, и `_last_test` сбрасывается вместе с ним; на терминальной фазе учебного — INFO `"Учебный вызов: завершён (ac=%s, причина=%s)"`. Причину передаёт каждый терминальный путь по таблице из Interfaces: `async_hangup` — `TEST_END_REASON_HANGUP`, `_on_ring_cancelled`/`_schedule_audio_cleanup` — `GUEST_HANGUP`, `_async_release_held`/`_on_ring_expired` — `TIMEOUT`, `_fail_answer` — `ERROR`; у настоящего вызова переданная причина в payload не попадает.
- `_fire_call_state(self, active: bool, *, test: bool) -> None` — при `test` ничего не шлёт. Каждый вызов решает `test` по объектам своей операции: ответ — `call.test`; `async_hangup` — захваченный `call` или собеседник в захваченном `manager`; `_async_release_held` — захваченный `manager`; `_on_ring_cancelled`, `_schedule_audio_cleanup` — `self._manager` до обнуления; `_on_ring_expired` — `self._active` до обнуления.
- `_is_test_leg(manager: object) -> bool` — `isinstance(manager, TestCallPeer)` (модульная функция).
- `_validate_answer_preconditions` → `tuple[ActiveCall, str | None]`: проверка FCM-токена пропускается при `call.test`. Fallback register-on-answer для учебного недостижим (собеседник всегда держит плечо, пока `_active` учебный) — веток под него не добавлять, тест `test_test_answer_without_fcm_token` фиксирует, что `SipManager` не создаётся.
- `_pending_teardowns: int` и `_schedule_teardown(self, bridge: AudioBridge | None, *, test: bool) -> None`: счётчик +1 синхронно, фоновая задача `_teardown_audio_bridge(bridge)` с −1 в `finally`; при `test` задача ещё и `get_call_stream_cleanup(hass).track_test(...)`. `_schedule_audio_cleanup` зовёт его вместо прямого `async_create_task`. `async_hangup` для учебного (`call.test` или `_is_test_leg(manager)`) вместо `await self._teardown_audio_bridge(bridge)` под локом зовёт `_schedule_teardown(bridge, test=True)`; для настоящего — как раньше.

- [ ] **Step 4: Тесты проходят, живые регрессии зелёные**

Run: `eg_pytest tests/test_sip_test_call.py tests/test_sip_call_controller.py tests/test_call_services.py tests/test_sensor_call_state.py tests/test_call_camera_lifecycle.py -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add custom_components/elektronny_gorod/call_stream_barrier.py custom_components/elektronny_gorod/sip/call_controller.py tests/test_sip_test_call.py
git commit -m "feat(test-call): старт учебного вызова в контроллере без событий звонка"
```

---

### Task 3: Контроллер — вытеснение настоящим `ring` (шаги 1–6 дизайна)

**Files:**
- Modify: `custom_components/elektronny_gorod/sip/call_controller.py` (`_handle_ring_signal` после проверки протухшего ring :215–217 и до гвардов `_ending`/`connecting` :218–229; `async_answer` после каждого `await` :444–447)
- Test: `tests/test_sip_test_call_preempt.py`

**Interfaces:**
- Consumes: `start_test_call`, `_emit_call_state(..., reason=)`, `_schedule_teardown`, `_begin_ringing`, `get_call_stream_cleanup` (задача 2); `TestCallPeer.detach` (задача 1).
- Produces:
  - `_generation: int` — меняется только при вытеснении учебного
  - `@callback _preempt_test_call(self) -> None`
  - `_answer_is_stale(self, call: ActiveCall, generation: int) -> bool` — `call.test and generation != self._generation`
  - `class _StaleTestAnswer(Exception)` (модульный, приватный) — сигнал выхода устаревшего учебного ответа изнутри `try` в `async_answer`
  - `async _abandon_stale_answer(self, bridge: AudioBridge | None, held_manager: Any, own_sinks: list[_DownlinkSink]) -> None` — только локальный откат, без исключений

- [ ] **Step 1: Написать падающие тесты** (учебный ответ удерживается так же, как в `_answering_controller` существующих регрессий: gate внутри `_setup_audio_bridge` или внутри `accept` собеседника)

```python
@pytest.mark.parametrize("phase", ["ringing", "connecting_bridge", "connecting_accept", "active"])
async def test_real_ring_preempts_test_call(phase): ...
    # сразу после c.handle_signal(_ring(ac="B", call_id="c2")), без await:
    # payloads: [..., {"access_control_id": "A", "state": "ended", "test": True, "reason": "preempted"}, {"access_control_id": "B", "state": "ringing"} без ключа "test"]
    # c.current_call().call_id == "c2"; hold-задача настоящего поставлена; собеседник finished; подписчик intercom_downlink учебного разговора получил on_end
@pytest.mark.parametrize("window", ["bridge", "accept"])
@pytest.mark.parametrize("bridge_up", [True, False])
async def test_preempted_test_answer_exits_locally_and_releases_lock(window, bridge_up): ...
    # bridge_up=False — мост не поднялся (_start_bridge → None, первый приёмник — fallback self._on_downlink), существующий путь деградации
    # после gate.set() сервис получает ServiceValidationError call_ended_during_answer; нет ACTIVE с test-id; лок свободен
    # шпионы: _clear_uplink_sink вызван ровно 1 раз (синхронным вытеснением), _fail_answer и _rollback_aborted_answer не вызваны
    # bridge_up: bridge.stop awaited 1 раз; remove_audio_stream не вызван в выходе; c._bridge is None; c._downlink_sinks == []; c._uplink_sink is None
    # подписчик intercom_downlink учебного разговора получил on_end ровно 1 раз
async def test_real_hold_starts_while_test_delete_is_held(): ...
    # учебный active с мостом, DELETE учебного стрима на gate; ring c2 → после выхода учебного ответа register_and_hold настоящего вызван, пока gate не открыт
async def test_real_answer_reaches_active_and_ws_voice_while_test_delete_is_held(): ...
    # продолжение: async_answer настоящего → accept, ACTIVE для c2, EVENT_SIP_CALL active True, add_downlink_sink получает кадры _dispatch_downlink — всё при закрытом gate
async def test_real_fcm_ended_during_test_cleanup_ends_real_once(): ...  # ring c2 → ended c2 при удержанной уборке: ровно один ringing c2, затем ended c2; повторного ringing нет
async def test_test_cleanup_does_not_suppress_real_sip_call_events(): ...  # после вытеснения: ответ и отбой c2 дают EVENT_SIP_CALL True и False
async def test_stale_ring_does_not_preempt_test_call(): ...  # ring с call_invalidated в прошлом (реплей FCM после рестарта, A-72): учебный продолжается, payload ended не опубликован
async def test_ring_preempts_test_call_in_every_controller(hass): ...  # два контроллера подключены к SIGNAL_DOORBELL настоящим async_dispatcher_connect (как в async_setup_entry); учебный в первом; async_dispatcher_send(ring): первый вытеснен, оба в ringing c2
```

Исход «настоящий» этой развилки (гварды `connecting` и разговора по-прежнему игнорируют `ring`) покрывают существующие `test_ring_of_other_panel_during_answer_is_ignored`, `test_ring_of_other_panel_during_fallback_answer_is_ignored` и `test_duplicate_ring_during_fallback_answer_is_ignored`; они запускаются в Step 4 без правок, дублей не писать.

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `eg_pytest tests/test_sip_test_call_preempt.py -q`
Expected: FAIL — ring игнорируется гвардом `connecting` / учебная фаза не уходит в `ended`

- [ ] **Step 3: Реализовать вытеснение**

- В `_handle_ring_signal` после проверки протухшего дедлайна: `if self._active is not None and self._active.test: self._preempt_test_call()`. Это единственная новая развилка в `handle_signal`; гварды `_ending` и `connecting` ниже не меняются.
- `_preempt_test_call` по шагам дизайна: (1) `self._generation += 1`; `self._emit_call_state(CALL_STATE_ENDED, reason=TEST_END_REASON_PREEMPTED)` пока `_active` учебный; снять `_call_timeout`, `_hold_timeout`; `peer, self._manager = self._manager, None`, `peer.detach()` если это собеседник; `bridge, self._bridge = self._bridge, None`; `self._clear_uplink_sink()` (подписчики учебного разговора получают конец до `ringing` настоящего); `self._active = None`; (4) `self._schedule_teardown(bridge, test=True)` — сеть только в фоне. После возврата `_handle_ring_signal` идёт обычным путём: `_call_state` уже `ended`, гвард `connecting` не срабатывает, `_begin_ringing` публикует настоящий `ringing`.
- В `async_answer` запомнить `generation = self._generation` после `_validate_answer_preconditions`. Внутри существующего `try`: сразу после `bridge = await self._setup_audio_bridge(call)`, без `await` между ними, запомнить `own_sinks = self._downlink_sinks` (список, который поставил именно этот setup, — с приёмником моста или fallback-приёмником `self._on_downlink`); после этой строки и после `await held_manager.accept(...)`: `if self._answer_is_stale(call, generation): raise _StaleTestAnswer`.
- Перед `except Exception` и `except BaseException` добавить первым `except _StaleTestAnswer:` — `await self._abandon_stale_answer(bridge, held_manager, own_sinks)`, затем `raise ServiceValidationError(translation_domain=DOMAIN, translation_key="call_ended_during_answer") from None`. Так устаревший учебный ответ не попадает ни в `_fail_answer`, ни в `_rollback_aborted_answer` с его общим `_clear_uplink_sink`; живые ветки `except` не меняются.
- `_abandon_stale_answer` (шаг 3): `held_manager.detach()` (идемпотентно, собеседник уже закончен вытеснением); `if self._downlink_sinks is own_sinks: self._downlink_sinks = []` — снимается только список этого ответа, без `on_end` (подписчики учебного разговора получили конец при вытеснении; если вытеснение пришло во время `accept`, список уже заменён вытеснением, и условие ложно); `_clear_uplink_sink` не звать; `if bridge is not None: await bridge.stop()` без `remove_audio_stream` (мост не публиковался, стрим камера не собирала). Лок освобождается выходом из `async with`; `_async_hold_current` настоящего стартует сразу.
- Ветку `except BaseException` (отмена задачи ответа) под поколение не переделывать: отмена именно в окне между вытеснением и выходом учебного ответа не показана достижимой, а и в ней `_clear_uplink_sink` под `_answer_lock` не задевает настоящий вызов — его приёмники появятся только в его собственном ответе под тем же локом.
- Шаг 6 уже выполнен в задаче 2 (`_fire_call_state(..., test=)` по объектам операции); здесь только тест `test_test_cleanup_does_not_suppress_real_sip_call_events`.

- [ ] **Step 4: Тесты проходят, живые регрессии зелёные**

Run: `eg_pytest tests/test_sip_test_call_preempt.py tests/test_sip_test_call.py tests/test_sip_call_controller.py -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add custom_components/elektronny_gorod/sip/call_controller.py tests/test_sip_test_call_preempt.py
git commit -m "feat(test-call): настоящий звонок вытесняет учебный без ожидания сетевой уборки"
```

---

### Task 4: Публичные контракты HA — `call_id` в сервисах, атрибут `test` у сенсора

**Files:**
- Modify: `custom_components/elektronny_gorod/sip/call_controller.py` (`async_answer`, `_validate_answer_preconditions`)
- Modify: `custom_components/elektronny_gorod/__init__.py` (константы :84–89, `_service_answer`/`_service_hangup` :330–365, `_async_register_services` :720–721)
- Modify: `custom_components/elektronny_gorod/services.yaml`, `strings.json`, `translations/ru.json`, `translations/en.json`
- Modify: `custom_components/elektronny_gorod/sensor.py` (`__init__` :380, `_handle_call_state` :400–417)
- Test: `tests/test_call_services.py`, `tests/test_sensor_call_state.py`

**Interfaces:**
- Consumes: `ActiveCall.test`, `call_id` учебного, `_preempt_test_call` (задачи 2–3).
- Produces:
  - `DoorbellCallController.async_answer(self, *, call_id: str | None = None) -> None`; `_validate_answer_preconditions(self, call_id: str | None = None)` при несовпадении `_active` с `call_id` поднимает `ServiceValidationError(translation_key="call_not_current")`; эта сверка — первой, до `in_conversation` и `current_call()`, чтобы чужой идущий разговор не подменил причину на `call_already_active`
  - `DoorbellCallController.call_by_id(self, call_id: str) -> ActiveCall | None` — `_active`, если его `call_id` совпал (без проверки окна ответа: разговор живёт дольше окна)
  - `__init__.py`: `ATTR_CALL_ID = "call_id"`, `_CALL_ACTION_SCHEMA = vol.Schema({vol.Optional(ATTR_CALL_ID): cv.string}, extra=vol.ALLOW_EXTRA)` для `answer` и `hangup` (сейчас сервисы без схемы; `ALLOW_EXTRA`, чтобы существующие вызовы из автоматизаций с лишними полями не начали отвергаться — решение оркестратора 2026-12-09, «не ухудшить»)
  - `sensor.py`: `call_state_unique_id(place_id: str, access_control_id: str) -> str` (используется в `ElektronnyGorodCallStateSensor.__init__` и в задаче 6); атрибут `test: True` только при `data.get("test")`, иначе ключа нет

- [ ] **Step 1: Написать падающие тесты**

```python
@pytest.mark.parametrize("order", ["ring_then_service", "service_then_ring"])
async def test_answer_with_stale_test_call_id_refused(hass, order): ...
    # service_then_ring: запрос answer(call_id=test) ждёт _answer_lock (лок удерживает задача на gate), приходит ring c2, gate открыт
    # → ServiceValidationError translation_key "call_not_current"; настоящий не принят (accept не вызван), c2 остаётся ringing
@pytest.mark.parametrize("order", ["ring_then_service", "service_then_ring"])
async def test_hangup_with_stale_test_call_id_refused(hass, order): ...
    # → "call_not_current"; async_end настоящего не вызван; контроллеры других записей не тронуты
async def test_answer_and_hangup_with_matching_test_call_id(hass): ...  # учебный принят и завершён адресно
async def test_hangup_with_call_id_finds_its_controller_among_many(hass): ...  # две записи; отбой адресно снимает только свою
def test_call_actions_registered_with_schema(hass): ...  # hass.services.async_services()[DOMAIN]["answer"/"hangup"].schema is _CALL_ACTION_SCHEMA
async def test_call_actions_keep_accepting_unknown_fields(hass): ...  # {"foo": 1} без call_id → прежняя семантика (answer отвечает текущему, hangup снимает все); {"call_id": id, "foo": 1} → адресно
async def test_call_id_must_be_a_string(hass): ...  # {"call_id": ["x"]} → vol.Invalid; ни один контроллер не тронут
async def test_call_not_current_is_translated(): ...  # по образцу test_refusal_message_is_translated
# test_sensor_call_state.py
async def test_test_call_sets_test_attribute(hass, mock_api): ...  # событие с "test": True → attributes["test"] is True
async def test_real_call_has_no_test_attribute(hass, mock_api): ...  # следом событие без ключа → "test" not in attributes
async def test_test_attribute_cleared_on_idle_reset(hass, mock_api): ...  # настоящий контроллер: start_test_call → async_hangup → async_fire_time_changed(+_IDLE_RESET_SEC) → state idle, "test" not in attributes
def test_call_state_unique_id_matches_entity(): ...  # helper == прежний формат f"{DOMAIN}_call_state_{place}_{ac}"
```

Существующие тесты сервисов без `call_id` (`test_answer_picks_the_ringing_intercom`, `test_hangup_asks_every_controller` и др.) — исход «без `call_id`»; они не меняются.

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `eg_pytest tests/test_call_services.py tests/test_sensor_call_state.py -q`
Expected: FAIL — `call_not_current` не поднимается / нет атрибута `test`

- [ ] **Step 3: Реализовать**

- `_service_answer(hass, call)`: без `call_id` — прежний цикл. С `call_id`: контроллер, у которого `call_by_id(call_id)` не `None`; не нашёлся — `call_not_current`; нашёлся — `await controller.async_answer(call_id=call_id)` (повторная сверка под локом).
- `_service_hangup(hass, call)`: без `call_id` — прежний цикл по всем. С `call_id`: найти контроллер и `expected = controller.call_by_id(call_id)`; не нашёлся или `await controller.async_hangup(expected=expected)` вернул `False` — `call_not_current`; другие записи не трогать, к глобальной семантике не переходить.
- `services.yaml`: у `answer` и `hangup` необязательное поле `call_id` (`selector: text`); `strings.json` + переводы: `services.answer.fields.call_id`, `services.hangup.fields.call_id`, `exceptions.call_not_current` (ru: «Вызов, к которому относилось действие, уже закончился»).

- [ ] **Step 4: Тесты проходят**

Run: `eg_pytest tests/test_call_services.py tests/test_sensor_call_state.py tests/test_sip_test_call.py tests/test_sip_test_call_preempt.py tests/test_sip_call_controller.py -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add custom_components/elektronny_gorod/{__init__.py,services.yaml,strings.json,sensor.py,sip/call_controller.py} custom_components/elektronny_gorod/translations/ru.json custom_components/elektronny_gorod/translations/en.json tests/test_call_services.py tests/test_sensor_call_state.py
git commit -m "feat(test-call): адресные answer/hangup по call_id и признак test у сенсора фазы"
```

---

### Task 5: Барьер общего стрима вызова в `call_camera`

**Files:**
- Modify: `custom_components/elektronny_gorod/call_camera.py` (`_on_call_state` :125–132, `stream_source` :306–345, `_build_call_stream` перед `put_call_stream` :378–383)
- Test: `tests/test_call_camera_test_call.py`

**Interfaces:**
- Consumes: `get_call_stream_cleanup(hass)`, `CallStreamCleanup.track_test/wait_test` (задача 2); `ActiveCall.test` через `controller.current_call()`; `"test"` в `EVENT_CALL_STATE`.
- Produces: правило для задачи 6 — пока `get_call_stream_cleanup(hass).busy` (учебная уборка, уборка камеры или незавершённая сборка стрима любого вызова), старт учебного вызова запрещён.

- [ ] **Step 1: Написать падающие тесты** (каркас — `tests/test_call_camera_lifecycle.py`; go2rtc — мок с записью порядка PUT/DELETE)

```python
async def test_real_call_stream_waits_for_test_cleanup(hass): ...
    # отслеживаемая уборка учебного на gate → put_call_stream настоящего не вызван; после gate.set() — вызван; порядок: DELETE учебного раньше PUT настоящего
async def test_real_call_stream_not_delayed_without_test_cleanup(hass): ...  # пустой барьер → PUT сразу (живой исход развилки)
async def test_test_call_end_tracks_camera_teardown(hass): ...  # ended с "test": True → test_pending до конца _async_call_finished; ended без "test" → test_pending False (wait_test настоящего его не ждёт)
async def test_camera_teardown_of_any_call_keeps_cleanup_busy(hass): ...  # настоящий ended, provider refresh/DELETE камеры на gate: busy True, test_pending False; после gate.set() — busy False
async def test_real_build_keeps_cleanup_busy_without_delaying_the_call(hass): ...
    # настоящий active, PUT его сборки на gate: busy True, test_pending False; accept/ACTIVE/EVENT_SIP_CALL и кадры WS-подписчика прошли при закрытом gate; wait_test() возвращается сразу; после gate.set() — busy False
async def test_real_build_skips_put_when_call_ended_during_wait(hass): ...
    # учебная уборка на gate; настоящий active, его сборка ждёт wait_test; настоящий кончился (BYE через _schedule_audio_cleanup); gate.set()
    # → put_call_stream этой сборкой не вызван, remove_audio_stream этой сборкой не вызван, stream_source вернул None, HA Stream не создан
async def test_test_call_build_is_tracked_and_does_not_wait(hass): ...  # сборка для учебного: future отслеживается, сама барьер не ждёт (нет самоблокировки)
async def test_late_test_delete_keeps_real_stream_across_entries(hass): ...
    # две записи с общим go2rtc: учебный в A кончился, DELETE A на gate; настоящий в B active → PUT B после DELETE A; итог: стрим в go2rtc-моке есть
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `eg_pytest tests/test_call_camera_test_call.py -q`
Expected: FAIL — PUT настоящего уходит до DELETE учебного

- [ ] **Step 3: Реализовать**

- `_on_call_state`: для любого `ended`/`error` синхронно `camera_teardown_started()`, задача — обёртка над `_async_call_finished()` с `camera_teardown_finished()` в `finally` (только учёт, поведение уборки не меняется, настоящий вызов этого счётчика не ждёт); при `data.get("test")` задача дополнительно `get_call_stream_cleanup(self.hass).track_test(task)`.
- `stream_source`: in-flight future каждой новой сборки (там, где создаётся `_inflight_stream_future`) регистрируется `track_build(fut)` — только для допуска учебного старта: `_async_call_finished` эту future не ждёт (`call_camera.py:165–175`), а сборка, чей PUT вернулся после конца звонка, ещё делает поздний DELETE общего стрима (`:393–399`). Настоящий вызов, его hold/accept/ACTIVE/WS и `wait_test` этого учёта не ждут. Если сборка идёт для учебного вызова (`controller.current_call()` с `test`), та же future дополнительно `track_test(fut)` — её поздний DELETE входит в уборку учебного.
- `_build_call_stream`: перед `put_call_stream` для **настоящего** вызова `await get_call_stream_cleanup(self.hass).wait_test()` и сразу после ожидания `if not self._is_current(bridge): return None` — вызов, кончившийся за время ожидания, PUT не отправляет (инвариант `test_late_call_stream_build_does_not_outlive_the_call`); для учебного не ждать (его собственная future в барьере). Существующая проверка `_is_current(bridge)` после PUT остаётся как есть.

- [ ] **Step 4: Тесты проходят**

Run: `eg_pytest tests/test_call_camera_test_call.py tests/test_call_camera_lifecycle.py tests/test_call_camera.py -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add custom_components/elektronny_gorod/call_camera.py tests/test_call_camera_test_call.py
git commit -m "feat(test-call): поздняя уборка учебного стрима не удаляет стрим настоящего вызова"
```

---

### Task 6: Пять WS-команд гостя

**Files:**
- Create: `custom_components/elektronny_gorod/test_call_ws.py`
- Modify: `custom_components/elektronny_gorod/__init__.py` (регистрация рядом с `async_register_downlink_ws_command` :248)
- Test: `tests/test_test_call_ws.py`

**Interfaces:**
- Consumes: `idle_for_test_call`, `start_test_call`, `live_test_call`, `TestCallPeer.feed_guest/guest_hangup/add_guest_listener` (задачи 1–2); `call_state_unique_id` (задача 4); `get_call_stream_cleanup(hass).busy` (задачи 2, 5); `_DownlinkSubscription` (`downlink_ws.py`); `_DEFAULT_SAMPLE_RATE`, `_MIN_SAMPLE_RATE`, `_MAX_SAMPLE_RATE` (`uplink_ws.py`); `async_get_coordinator`, entity registry (как `history_ws._resolve_target`).
- Produces (все `@websocket_api.require_admin` → `@websocket_api.websocket_command` → `@callback`):
  - `elektronny_gorod/test_call/start` `{entity_id: str}` — подписка; первое событие `{"test_call_id": id, "state": "ringing"}`, далее `{"test_call_id", "state", "reason"?}` из `EVENT_CALL_STATE` с этим `call_id`; ошибки `not_found` (сущность не `sensor.*_call_state` загруженной записи), `call_in_progress`
  - `elektronny_gorod/test_call/resume` `{test_call_id: str}` — подписка; живой вызов — снимок текущей фазы, затем события; кончился или чужой — сразу `{"test_call_id", "state": "ended"}`, новый вызов не создаётся
  - `elektronny_gorod/test_call/hangup` `{test_call_id: str}` — `peer.guest_hangup()`; нет вызова — ошибка `not_found`
  - `elektronny_gorod/test_call/guest_mic` `{test_call_id: str, sample_rate: int}` — binary handler, привязанный к собеседнику этого вызова; ответ `{"handler_id": int}`; нет вызова — `not_found`. Жизненный цикл handler-а — на сервере: `peer.add_guest_listener(None, on_end=release)`, где `release` идемпотентно снимает binary handler и убирает `connection.subscriptions[msg["id"]]`; запись в `connection.subscriptions` при unsubscribe/разрыве снимает handler и end-listener, вызов не трогает. Так слот handler-а (в HA 2026.12 их не больше 255 на соединение, `websocket_api/connection.py` `async_register_binary_handler`) и ссылка на законченного собеседника освобождаются концом вызова; клиенту отдельный unsubscribe не нужен, live `intercom_uplink` не меняется
  - `elektronny_gorod/test_call/guest_audio` `{test_call_id: str}` — подписка `_DownlinkSubscription` через `peer.add_guest_listener(sub.feed, on_end=sub.end)`; нет вызова — `not_found`
  - `async_register_test_call_ws_commands(hass: HomeAssistant) -> None` (один раз на интеграцию, флаг в `hass.data`)
  - внутренние `_resolve_panel(hass, entity_id) -> tuple[str, str, str] | None` (`entry_id`, `place_id`, `access_control_id`), `_try_start(hass, entry_id, place_id, access_control_id) -> str | None` (синхронно: все контроллеры `idle_for_test_call` и `get_call_stream_cleanup(hass).busy` ложно, затем `start_test_call` у контроллера записи — проверка и установка в одном шаге event loop), `_find_test_call(hass, test_call_id) -> tuple[DoorbellCallController, TestCallPeer, str] | None`

- [ ] **Step 1: Написать падающие тесты** (каркас — `tests/test_uplink_ws.py`, `tests/test_downlink_ws.py`, `tests/test_history_ws.py`; не-админ — `hass_ws_client` с `hass_read_only_user` или `connection.user.is_admin = False` → `Unauthorized`)

```python
@pytest.mark.parametrize("command", ["start", "resume", "hangup", "guest_mic", "guest_audio"])
def test_every_guest_command_requires_admin(command): ...
def test_start_unknown_entity_is_not_found(): ...
@pytest.mark.parametrize("busy", ["real_ringing_other_entry", "real_conversation_other_entry", "test_cleanup_pending", "camera_teardown_after_real_call", "camera_teardown_after_real_call_other_entry", "late_real_build_other_entry_success", "late_real_build_other_entry_http_400"])
def test_start_refused_when_any_entry_busy(busy): ...  # ошибка "call_in_progress", ни один контроллер не начал вызов
    # camera_teardown_after_real_call(_other_entry): настоящий answer → hangup публичным путём, уборка camera.intercom_call (refresh провайдера/DELETE) на gate → start отказан; после gate.set() тот же start успешен
    # late_real_build_other_entry_*: последовательность test_late_call_stream_build_does_not_outlive_the_call, две записи с общим go2rtc: настоящий R в записи A, его PUT на gate (успех / HTTP 400) → hangup R,
    # основные уборки контроллера и камер закончились (счётчик камер 0, _pending_teardowns 0) → start учебного T в записи B отказан call_in_progress, пока builder R жив;
    # gate.set() → поздний DELETE R → тот же start проходит, T принят, его стрим собран и после всего остаётся в go2rtc-моке
def test_second_start_is_refused(): ...  # Review Focus: два start подряд → второй "call_in_progress", вызов один
def test_start_sends_id_and_ringing_then_phases(): ...  # события ringing → active → ended (reason "preempted" при вытеснении) с тем же test_call_id
async def test_test_call_never_reaches_doorbell_signal(hass): ...  # слушатель async_dispatcher_connect(SIGNAL_DOORBELL) не вызван на start → answer → hangup
def test_disconnect_keeps_call(): ...  # снятие подписок соединения (connection.subscriptions[...]()) → controller.live_test_call(id) не None
@pytest.mark.parametrize("phase", ["ringing", "active"])
def test_resume_snapshots_live_phase(phase): ...
def test_resume_after_end_while_offline_sends_ended_and_starts_nothing(): ...  # конец (отбой жителя) без подписок гостя → resume → ended; все контроллеры idle_for_test_call
def test_resume_unknown_id_sends_ended(): ...
def test_guest_hangup_before_and_after_answer(): ...  # фаза ended в обоих; before — через on_cancelled, after — через on_ended
def test_guest_mic_schema_matches_intercom_uplink(): ...  # 7999 и 192001 отвергаются, 44100 принимается, default 48000
async def test_guest_mic_frames_reach_resident_downlink_after_answer(): ...  # до ответа peer.feed_guest отбрасывает; после — подписчик intercom_downlink жителя получает не-тишину
async def test_guest_mic_handler_of_ended_call_never_feeds_next_call(): ...  # handler h1 вызова 1; вызов 1 кончился; вызов 2 принят; кадр через h1 → feed_guest второго собеседника не вызван (spy)
async def test_guest_mic_handler_is_released_when_its_call_ends(): ...
    # одно соединение, три вызова подряд start → guest_mic → отбой: после каждого конца слот connection.binary_handlers[h-1] is None и msg_id нет в connection.subscriptions;
    # число занятых слотов после серии не растёт; разрыв посреди вызова снимает handler, вызов жив (live_test_call не None)
async def test_guest_ws_debug_logs_carry_no_audio(caplog): ...  # caplog DEBUG за guest_mic и guest_audio: нет base64 из событий и байтов кадров
async def test_guest_audio_events_match_intercom_downlink_format(): ...  # ключи {codec, sample_rate, frame_ms, data}, 2 кадра на событие, {"ended": True} на конце
def test_register_commands_once(): ...
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `eg_pytest tests/test_test_call_ws.py -q`
Expected: FAIL — `ModuleNotFoundError: ...test_call_ws`

- [ ] **Step 3: Реализовать `test_call_ws.py` и регистрацию в `async_setup_entry`**

Подписка фаз: слушатель `hass.bus.async_listen(EVENT_CALL_STATE, ...)` регистрируется после `start_test_call` (событие `ringing` уже отработало синхронно), снимок фазы шлётся вручную; снятие слушателя — в `connection.subscriptions[msg["id"]]`. Отбой гостя и разрыв сокета различаются: разрыв только снимает подписки (ADR-0018 §3, A-161). Логи — DEBUG без кадров; INFO старта/конца пишет контроллер.

- [ ] **Step 4: Тесты проходят, полный suite зелёный**

Run: `eg_pytest tests/ -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add custom_components/elektronny_gorod/test_call_ws.py custom_components/elektronny_gorod/__init__.py tests/test_test_call_ws.py
git commit -m "feat(test-call): пять admin-only WS-команд гостя учебного вызова"
```

---

### Task 7: Параметризация `MicController` и `DownlinkPlayer`

**Files:**
- Create: `frontend/src/components/ws-command.ts`
- Modify: `frontend/src/components/mic-controller.ts` (конструктор :141–144, `_validSub` :315–321, `_subscribe` :324–345), `frontend/src/components/downlink-player.ts` (конструктор :228–231, `_subscribe` :396–409)
- Modify (сборка): `custom_components/elektronny_gorod/www/eg-intercom-call-card.js`
- Test: `frontend/test/mic-controller-uplink.test.ts`, `frontend/test/downlink-player.test.ts`

**Interfaces:**
- Produces:
  - `ws-command.ts`: `export interface WsCommand { type: string; [param: string]: unknown }`, `export const UPLINK_COMMAND: WsCommand = { type: "elektronny_gorod/intercom_uplink" }`, `export const DOWNLINK_COMMAND: WsCommand = { type: "elektronny_gorod/intercom_downlink" }`
  - `new MicController(getConn, onChange?, command: WsCommand = UPLINK_COMMAND)`, `MicController.setCommand(command: WsCommand): void` — другая команда (сравнение по содержимому) сбрасывает `_sub`, следующий кадр подписывается заново на том же сокете; сообщение подписки — `{ ...command, sample_rate }`
  - `new DownlinkPlayer(getConn, onChange?, command: WsCommand = DOWNLINK_COMMAND)`, `DownlinkPlayer.setCommand(command: WsCommand): void` — только вне `engaged`; сообщение подписки — `command` как есть, `{ resubscribe: false }` сохраняется

- [ ] **Step 1: Написать падающие тесты**

```ts
it("default uplink subscribe message is unchanged", ...)  // msg == { type: "elektronny_gorod/intercom_uplink", sample_rate: 48000 }
it("custom command carries its params", ...)            // setCommand({type: ".../test_call/guest_mic", test_call_id: "t1"}) → msg == { type, test_call_id: "t1", sample_rate: 48000 }
it("second test call on the same socket subscribes again", ...)  // stop(); setCommand(t2); start(); кадр → subscribes.length == 2, второй с t2, кадры идут с новым handler_id
it("same command keeps the subscription", ...)          // setCommand(равная команда) → повторной подписки нет
// downlink-player.test.ts
it("default downlink subscribe message is unchanged", ...)  // msg toEqual { type: "elektronny_gorod/intercom_downlink" }, options { resubscribe: false }
it("custom downlink command is sent as is", ...)            // { type: ".../test_call/guest_audio", test_call_id: "t1" }
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `cd frontend && npx vitest run test/mic-controller-uplink.test.ts test/downlink-player.test.ts`
Expected: FAIL — `setCommand is not a function`

- [ ] **Step 3: Реализовать**

`_validSub` дополнительно сравнивает ключ команды подписки (`UplinkSub.command`); живая карточка `setCommand` не зовёт, её поведение не меняется.

- [ ] **Step 4: Тесты, typecheck и сборка**

Run: `cd frontend && npx vitest run && npm run typecheck && npm run build`
Expected: PASS; `built → ../custom_components/elektronny_gorod/www/eg-intercom-call-card.js`

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ws-command.ts frontend/src/components/mic-controller.ts frontend/src/components/downlink-player.ts frontend/test/mic-controller-uplink.test.ts frontend/test/downlink-player.test.ts custom_components/elektronny_gorod/www/eg-intercom-call-card.js
git commit -m "feat(test-call): микрофон и плеер голоса принимают WS-команду и её параметры"
```

---

### Task 8: Карточка гостя `eg-intercom-test-call-card`

**Files:**
- Create: `frontend/src/util/test-call-guest.ts`, `frontend/src/eg-intercom-test-call-card.ts`
- Modify: `frontend/src/i18n.ts` (группа `testCall` в `Strings`, ru и en), `frontend/src/eg-intercom-call-card.ts` (импорт элемента рядом с `import "./eg-event-history-card.js"`, запись в `window.customCards`)
- Modify (сборка): `custom_components/elektronny_gorod/www/eg-intercom-call-card.js`
- Test: `frontend/test/test-call-card.test.ts`, `frontend/test/i18n.test.ts`

**Interfaces:**
- Consumes: `WsCommand`, `MicController.setCommand`, `DownlinkPlayer.setCommand`, `DownlinkPlayer.prime` (задача 7); `CallDiagnostics`, `DIAG_LOGGER` (`call-diagnostics.ts`); WS-команды задачи 6.
- Produces:
  - `util/test-call-guest.ts`: `TEST_CALL_GUEST_PENDING = "pending"`, `TEST_CALL_GUEST_EVENT = "eg-test-call-guest"`, `setTestCallGuest(value: string | undefined): void` (пишет `window.__egTestCallGuest` и шлёт `window`-событие), `testCallGuest(): string | undefined`
  - элемент `eg-intercom-test-call-card`, конфиг `{ call_state: string; name?: string }` (та же сущность `sensor.*_call_state`, что в карточке вызова)
  - i18n `testCall`: `title`, `call` («Позвонить (учебный вызов)»), `ringing` («Звоним…»), `active` («Разговор»), `ended` («Завершено»), `endedPreempted` («Завершено: прерван настоящим звонком»), `busy` («Сейчас идёт другой вызов»), `hangup`, `mic`, `label` («Учебный вызов»), `guestNotice` («Вы — гость учебного вызова»), `openDisabled` («Учебный вызов — дверь не открывается»)

- [ ] **Step 1: Написать падающие тесты** (фейк соединения — как `FakeConn` в `mic-controller-uplink.test.ts`, плюс `subscribeMessage` с записью `options` и событием `ready`)

```ts
it("call primes the player in the gesture before start", ...)  // prime() вызван до subscribeMessage; msg { type: ".../test_call/start", entity_id }, options { resubscribe: false }; флаг гостя "pending"
it("first event stores the id and sets the guest flag", ...)    // testCallGuest() === "t1"
it("status follows phase events", ...)                          // ringing/active/ended → тексты; reason "preempted" → endedPreempted; ошибка call_in_progress → busy
it("active starts mic and player with guest commands", ...)     // mic msg { type: ".../test_call/guest_mic", test_call_id: "t1", sample_rate }, player { type: ".../test_call/guest_audio", test_call_id: "t1" }
it("hangup sends the id", ...)                                  // { type: ".../test_call/hangup", test_call_id: "t1" }
it("reconnect resumes without a new call", ...)                 // Review Focus: socket сменился + ready → один resume с t1, start больше не отправлялся
it("ended call is not resumed after reconnect", ...)
it("second call re-subscribes the mic on the same socket", ...) // t1 ended → Позвонить → t2: подписка guest_mic с t2
it("ended and removal clear the guest flag", ...)
it("diagnostics carry role guest and no ids", ...)              // снимок содержит role: "guest"; строка не содержит "t1", entity_id, "sensor."
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `cd frontend && npx vitest run test/test-call-card.test.ts test/i18n.test.ts`
Expected: FAIL — элемент не зарегистрирован / нет `testCall` в строках

- [ ] **Step 3: Реализовать**

Маршрут звука гостя — `media` без опций: `setRoute` не вызывается, `prime()` — синхронно в обработчике «Позвонить», до `subscribeMessage` и до захвата микрофона. Плеер — один на карточку (контекст из жеста), `setCommand` перед каждым `start()`; микрофон — `setCommand` с новым `test_call_id` на каждый вызов. Переподключение — `ready` у `hass.connection`: живой id → `test_call/resume` с `{ resubscribe: false }`. Вёрстка — в стиле карточки вызова (`theme/tokens.ts`, `eg-icon`), полная раскладка; компактная не нужна.

- [ ] **Step 4: Тесты, typecheck и сборка**

Run: `cd frontend && npx vitest run && npm run typecheck && npm run build`
Expected: PASS; `built → ../custom_components/elektronny_gorod/www/eg-intercom-call-card.js`

- [ ] **Step 5: Commit**

```bash
git add frontend/src/util/test-call-guest.ts frontend/src/eg-intercom-test-call-card.ts frontend/src/i18n.ts frontend/src/eg-intercom-call-card.ts frontend/test/test-call-card.test.ts frontend/test/i18n.test.ts custom_components/elektronny_gorod/www/eg-intercom-call-card.js
git commit -m "feat(test-call): карточка гостя учебного вызова в общем бандле"
```

---

### Task 9: Карточка вызова при `test: true`

**Files:**
- Modify: `frontend/src/eg-intercom-call-card.ts` (`_enterActive` :364–390, `_answer`/`_hangup` :431–442, `_open` :460–474, `_renderStatus`, `_renderOpen`, `_renderCompact` :653–690, `connectedCallback`/`disconnectedCallback` — подписка на `TEST_CALL_GUEST_EVENT`)
- Modify (сборка): `custom_components/elektronny_gorod/www/eg-intercom-call-card.js`
- Test: `frontend/test/call-card-test-call.test.ts`

**Interfaces:**
- Consumes: атрибуты `test`, `call_id` сенсора (задача 4); `testCallGuest()`, `TEST_CALL_GUEST_PENDING`, `TEST_CALL_GUEST_EVENT` и строки `testCall` (задача 8).
- Produces: getter `_isTestCall: boolean` (`attributes.test === true` активного домофона), getter `_isGuestTab: boolean` (`_isTestCall` и флаг гостя `pending` или равен `attributes.call_id`), `_callServiceData(): Record<string, unknown> | undefined` (`{ call_id }` только при `_isTestCall`).

- [ ] **Step 1: Написать падающие тесты** (каркас — `call-card-dom.test.ts`, шпион `callService`)

```ts
it.each(["full", "compact"])("test call shows the label and a disabled open control (%s)", ...)  // текст label; eg-open-control disabled + подсказка openDisabled; компактная q-open disabled
it("_open never unlocks during a test call, even from a finished gesture", ...)  // test: true, событие open от eg-open-control (как после hold/slide) → callService("lock","unlock") не вызван
it("_open unlocks for a real call", ...)                        // test отсутствует → unlock вызван
it("answer and hangup pass call_id only for a test call", ...)  // test: callService("elektronny_gorod","answer",{call_id:"test-x"}); настоящий: ровно ("elektronny_gorod","answer") без третьего аргумента, то же для hangup
it("guest tab does not start player and mic for its test call", ...)  // Review Focus: флаг = call_id → при active ни subscribeMessage intercom_downlink, ни intercom_uplink; виден guestNotice; кнопки ответа скрыты
it("preempted test panel yields to the real call", ...)      // doorbells [A, B]: A ended с test, B ringing без test → карточка показывает B (bus → sensor → _active), метки учебного нет
it("another tab talks normally in a test call", ...)            // флага нет → плеер и микрофон стартуют как в живом звонке
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `cd frontend && npx vitest run test/call-card-test-call.test.ts`
Expected: FAIL — нет метки / `unlock` вызван

- [ ] **Step 3: Реализовать**

Запрет — первой строкой `_open` (`if (this._isTestCall) return;`), а не только `disabled` на контроле. `_enterActive` при `_isGuestTab` выходит до `_downlink.start()` и `_mic.start()`. Остальное поведение карточки (таймеры, диагностика, `guest_audio_route`) не меняется.

- [ ] **Step 4: Тесты, typecheck и сборка**

Run: `cd frontend && npx vitest run && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/eg-intercom-call-card.ts frontend/test/call-card-test-call.test.ts custom_components/elektronny_gorod/www/eg-intercom-call-card.js
git commit -m "feat(test-call): карточка вызова помечает учебный вызов и не открывает дверь"
```

---

### Task 10: Документация

**Files:**
- Create: `docs/features/intercom-two-way-audio/test-call.md`
- Modify: `CHANGELOG.md` (`[Unreleased]` → `### Added`), `docs/testing/strategy.md` (§9 Realtime intercom и живая приёмка), `docs/project/project-map.md`, `docs/architecture/overview.md`, `AGENTS.md` (структура: `test_call_ws.py`, `sip/test_call_peer.py`, `call_stream_barrier.py`)

- [ ] **Step 1: Написать инструкцию `test-call.md`**

Разделы: зачем; кто может (только админ); как добавить карточку гостя (YAML с `type: custom:eg-intercom-test-call-card`, `call_state: sensor.<placeholder>_call_state`); как провести (устройство-гость жмёт «Позвонить», на остальных — «Принять»); чем отличается от настоящего (нет события звонка, пушей, объявления на колонке, `elektronny_gorod_sip_call`; сенсор фазы показывает `ringing` с атрибутом `test: true` — автоматизации на состоянии сенсора сработают); дверь из карточки не открывается; настоящий звонок прерывает учебный; разрыв сети у гостя вызов не рвёт; чек-лист матрицы ADR-0018 §7 (Android, iPhone, macOS, Windows × `guest_audio_route` `media`/`call`) и как отличать строки `eg-card diag` гостя (`role: "guest"`).

- [ ] **Step 2: CHANGELOG, strategy, карты проекта**

CHANGELOG — одна строка в `### Added` про учебный вызов (без имён внутренних модулей). `strategy.md` §9 — пункт о покрытии учебного вызова (`test_sip_test_call*.py`, `test_test_call_ws.py`, `test_call_camera_test_call.py`) и о живой матрице устройств через учебный вызов без живых чисел (ADR-0015 §7). Карты — назначение новых модулей.

- [ ] **Step 3: Проверить переносы и gates документации**

Run: `bash .agents/hooks/check-markdown-wrap.sh docs/features/intercom-two-way-audio/test-call.md CHANGELOG.md docs/testing/strategy.md docs/project/project-map.md docs/architecture/overview.md AGENTS.md && eg_pytest tests/test_aidd_contracts.py -q`
Expected: exit 0; PASS

- [ ] **Step 4: Commit**

```bash
git add docs/features/intercom-two-way-audio/test-call.md CHANGELOG.md docs/testing/strategy.md docs/project/project-map.md docs/architecture/overview.md AGENTS.md
git commit -m "docs(test-call): инструкция учебного вызова, CHANGELOG и стратегия тестов"
```

---

## Execution mode и ревью

- **Режим:** subagent-driven.
- **Исполнители:** coordinator — основная сессия Claude Code; implementer — Claude subagent в своём worktree от `origin/feat/guest-audio-call-route`, задачи 1–10 по порядку; reviewers — Codex через Orca, read-only, каждый в своём worktree.
- **Матрица ревьюеров по задачам:**

| Задача | code-reviewer | ha-expert | security-auditor | qa-engineer |
|---|---|---|---|---|
| 1. `TestCallPeer` | да | — | да: голос не в логах | да |
| 2. Контроллер: старт, допуск, «тихо» | да | да: bus-события, lifecycle таймеров, unload | да: INFO старта/конца | да |
| 3. Вытеснение | да | да: lifecycle контроллера, гварды живого пути | — | да |
| 4. Сервисы и сенсор | да | да: services.yaml, схема, переводы, атрибуты entity | — | да |
| 5. Барьер стрима | да | да: lifecycle `camera.intercom_call` | — | да |
| 6. WS-команды гостя | да | да: `websocket_api`, подписки | да: `require_admin` на всех пяти, логи без кадров | да |
| 7. Компоненты фронтенда | да | — | — | да |
| 8. Карточка гостя | да | — | да: `eg-card diag` без идентификаторов | да |
| 9. Карточка вызова | да | — | да: запрет `lock.unlock` в `_open` | да |
| 10. Документация | да | — | — | — |

- **Gates кандидата:** `TESTS_PASS` (`eg_pytest tests/ -q` на CI-пинах, `cd frontend && npm test && npm run typecheck`, `python3 .agents/hooks/check-python-complexity.py <merge-base> HEAD`), `SECURITY_PRECHECK_OK` (`bash .agents/hooks/check-secret-logs.sh`), `bash .agents/hooks/pre-commit-hassfest.sh`, `DOCS_UPDATED`, `HISTORY_CLEAN`; freeze — clean worktree, base/head/tree SHA. Critical и Important находки закрываются до merge; правка инвалидирует аттестации (`AGENTS.md`). Worktree ревьюеров убираются `bash .agents/hooks/git-tidy.sh --apply --unlock` после вердиктов раунда.

## Живая приёмка владельцем (сборка `pr-N`)

- Учебный вызов с телефона на панель; разговор на втором устройстве по матрице ADR-0018 §7: Android, iPhone, macOS, Windows, у каждого `guest_audio_route` `media` и `call`. Сценарии: принять, микрофон вкл/выкл, «Звук» выкл/вкл, кратковременный обрыв сети у жителя и у гостя, отбой с каждой стороны.
- Во время учебного: нет события звонка, нет объявления на колонке, нет пушей, `elektronny_gorod_sip_call` не срабатывает; кнопка открытия в карточке неактивна, удержание и свайп дверь не открывают.
- Настоящий звонок во время учебного (если удастся совместить) — учебный завершается с «прерван настоящим звонком», настоящий принимается как обычно.
- Один настоящий звонок после всего — регресс живого пути: видео, голос гостя, микрофон, открытие двери, отбой.
- Логи: `eg-card diag` гостя с `role: "guest"`, без голоса и идентификаторов; INFO «Учебный вызов: старт/завершён».

## Self-review

- **Покрытие дизайна:** собеседник — задача 1; допуск по всем записям, «тихо», ответ без FCM-токена, страховки, дверь — задачи 2 и 6; шаги 1–6 вытеснения — задачи 2, 3, 5; `call_id` в сервисах — задача 4; признак `test` в событии и сенсоре — задачи 2 и 4; пять WS-команд, `require_admin`, `resume`, разрыв без конца вызова, привязка микрофона к id — задача 6; параметризация компонентов — задача 7; карточка гостя, флаг окна, роль в диагностике — задача 8; метка, запрет в `_open`, `call_id` только при `test` — задача 9; документация — задача 10. Разделы «Тесты» дизайна разнесены по задачам 1–9.
- **Согласованность имён:** `TestCallPeer`, `CallStreamCleanup`/`get_call_stream_cleanup`, `start_test_call`, `live_test_call`, `call_by_id`, `idle_for_test_call`, `_preempt_test_call`, `call_state_unique_id`, `WsCommand`/`setCommand`, `testCallGuest`/`setTestCallGuest` используются одинаково во всех задачах.
- **Отступление от шаблона навыка:** заголовок без ссылки на конкретный инструмент исполнения — планы репозитория tool-independent (`docs/plans/README.md`).
