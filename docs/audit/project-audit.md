Status: Active Owner: Lead Architect Agent Last reviewed: 2026-12-09 (A-165 opened, remediation-in-review on `fix/uplink-active-controller`: the uplink binary handler resolves the active call controller on every frame instead of keeping the one found at subscribe time, so a second account's call after a reload of the first gets the resident's voice; A-163 opened, remediation-in-review in PR #139: Android volume keys control the in-call stream while the mic is open, guest audio played as media; experimental card option `guest_audio_route: call` plays guest audio in a separate `latencyHint: "playback"` AudioContext created after capture (mic-context variant refuted by a live call: same MEDIA stream), default `auto` (`call` on Android, `media` elsewhere) per the owner's device matrix 2026-12-09; post-merge reconciliation: A-160 resolved — PR #137 merged as `82c5be6`, live calls 2026-12-09; A-161 and A-162 resolved — PR #138 squash `283b180`, owner acceptance on Wi‑Fi and mobile 2026-12-09; A-158 resolved without integration code — owner TURN verified from LTE, user note in call-card-install.md; A-164 opened: guest-audio player drops frames at the 250 ms lead cap on mobile; 2026-12-08: A-162 opened, remediation-in-review on `feat/guest-audio-ws`: guest audio over a HA WebSocket subscription independent of the video player, call-card video always muted, LIVE only on advancing frames; A-161 review findings R1/R2 (mic start/stop races) fixed on the same branch; A-161 remediation-in-review on `fix/mic-resubscribe`: call-card mic subscription bound to the WS socket, re-subscribe after reconnect; A-160 remediation-in-review on `fix/a160-bridge-port`: audio bridge listens on an OS-chosen port, degrade warning carries the cause; A-157 remediation-in-review on `fix/call-stream-put`: call stream PUT-only via `put_call_stream`; A-155 part 2, call camera outside a call: remediation-in-review on `fix/call-camera-idle`, review round 1 closed in code — late source build, bridge failure signal, card player gating, render tests, Stream registry WON'T FIX; round 2: call lock restored against late go2rtc provider registration; 2026-12-07: A-155 parts 1–2 remediation-in-review on `fix/health-false-problems`, call camera part open; 5.1 scope: A-155 + A-154 after Labs exit; A-155 opened: false problems in HA integration health; A-150 resolved: FCM mock warnings not reproducible on `80331f7`; A-154 revised: core two-way audio contract, evaluate in 5.x; PR #128 merged as `13b94f7`: A-150 `category` resolved, Labs two-way audio split out as A-154; release 5.0.0: PR #122 merged as `0348020` — A-140, A-151 resolved, A-150 partially resolved; A-120 confirmed live; PR #126 merged as `707bad5` — A-153 resolved; 2026-12-03: HA 2026.12 minimum slice B on `feat/ha-2026-12-minimum-r2`: A-150 and A-140 remainder REMEDIATION-IN-REVIEW; 2026-12-01: #117: A-18 revised, PR #118 merged as `214ab9f`: A-152 resolved; 2026-11-30: PR #115 merged as `3b90d4f`: A-55, A-128..A-140, A-147..A-149 resolved; pre-release review 4.1.0..2d065a9: A-129..A-146, A-55/A-128 remediation in fix/pre-5.0-hardening, A-127 reconciled with master 2d065a9; review round 1: A-136 absolute session lifetime, A-138 test wait, A-129 answer past the window; CodeRabbit on PR #115: A-128 non-list answer, A-136 eviction of expired sessions; HA 2026.11/2026.12 compatibility: A-147..A-150)

Source files:
- `custom_components/elektronny_gorod/**`
- `tests/**`
- `.github/workflows/**`

Related docs:
- `project-map.md`
- `source-of-truth.md`
- `architecture/overview.md`
- `ha-compatibility.md`
- `quality-scale.md`
- `security.md`
- `testing/strategy.md`
- `roadmap.md`

Used by agents:
- Все агенты при работе с конкретными находками

Quality gates:
- AUDIT_DONE

---

# Project Audit — все находки с приоритетами

Все известные проблемы. Каждая запись имеет evidence, рекомендуемый fix и first step. Дата актуальности — `Last reviewed:` во фронт-блоке.

## Приоритеты

- **P0** — критично (utечка секретов, тихие баги, блокеры релиза).
- **P1** — важно (HA best practices, code quality, надёжность).
- **P2** — желательно (UX, читаемость, лёгкие фиксы).
- **P3** — низкий (опечатки, мёртвый код, mikkogeometry).

## Status vocabulary (reconciliation — ADR-0010)

Этот файл — **единый источник правды** о том, что сделано/открыто (ADR-0010). Статус сверяется с git master, не пишется авансом:

- **✅ RESOLVED** — фикс **в master** (для нового закрытия обязателен commit SHA; legacy-запись может подтверждаться тем же RESOLVED finding в target master, что проверяет reconciliation hook).
- **🟢 resolved-in-branch (pending merge ...)** — код готов, но **ещё не в master**. Не считать закрытым для релиза. Перевести в RESOLVED после merge.
- **🟡 REMEDIATION-IN-REVIEW** — fix находится в candidate, но обязательные candidate-bound reviews, publication evidence или CI ещё не завершены; finding остаётся открытым для merge/release.
- **🟡 PARTIALLY RESOLVED** — часть закрыта, остаток описан.
- **🔴 OPEN / STILL OPEN** — не сделано.
- **🟡 WON'T FIX** — осознанно не чиним (с обоснованием).

🔴 Статус-плейсхолдеры без reconciliation запрещены: указывай либо merged-SHA, либо `pending merge <ref>`. Каноническую сверку гоняет `.agents/hooks/check-audit-reconciliation.sh`; Claude/Codex adapters делегируют ей.

## P0 — критичные

### A-01. Утечка access_token в логи

- **Status:** ✅ **RESOLVED** в hotfix-ветке `hotfix/p0-security`.
- **Area:** Security
- **Evidence:** `config_flow.py:77` — заменено на `LOGGER.debug("Access token captured (length=%d)", len(self.access_token))`.
- **Original Impact:** debug-логи содержали bearer-токен → полный доступ к чужому аккаунту.
- **Owner agent:** Security & Privacy.
- **Quality gate:** SECURITY_OK.
- **Details:** см. [`security.md#S-01`](security.md).

### A-02. Утечка headers с Bearer и request body в логи

- **Status:** ✅ **RESOLVED**. `http.py:_log_request` теперь:
  - использует `redact(headers)` из `_logging.py` (любые sensitive ключи → `***`);
  - для auth-paths (`/auth/*`) — body не упоминается даже как факт наличия;
  - для остальных — только размер body, не содержимое.
- **Area:** Security
- **Original Impact:** info-логи содержали Authorization headers и тело auth-запросов (с паролем/SMS).
- **Owner agent:** Security & Privacy.
- **Quality gate:** SECURITY_OK.

### A-03. Утечка response body на DEBUG

- **Status:** ✅ **RESOLVED**. `http.py:_log_response` теперь не читает body вообще (для streaming-safety); для auth-paths логируется только status; для остальных — status + content-length.
- **Area:** Security
- **Original Impact:** debug-логи содержали полный ответ на login/refresh — там accessToken/refreshToken.

### A-04. Утечка `entry.data` в логи

- **Status:** ✅ **RESOLVED**. `config_flow.py:283, 291` теперь логируют `entry.entry_id` вместо целого `entry.data`.
- **Area:** Security
- **Original Impact:** `entry.data` содержал токены.

### A-05. `ClientSession` per-request

- **Status:** ✅ **RESOLVED** в ветке `feat/shared-client-session` (ADR-0008). `HTTP.__init__(hass, ...)` + `async_get_clientsession(hass)` в `__request`. `ElektronnyGorodAPI.__init__` принимает `hass`. `config_flow` lazy-init API через `@property`.
- **Area:** Performance / HA-compat
- **Original Impact:** новый TLS-handshake на каждый запрос; не использовал общий pool HA; утечка сокетов.
- **Owner agent:** Architecture.

### A-06. Bug в `update_camera_state`: поиск по `"ID"` вместо `"id"`

- **Status:** ✅ **RESOLVED**. `coordinator.py:182` — заменено `c.get("ID")` → `c.get("id")`.
- **Area:** Correctness
- **Original Impact:** `update_camera_state` всегда падал с `UpdateFailed("Camera ... not found")`.

### A-07. Тесты — нерабочий stub из шаблона HA

- **Status:** ✅ **RESOLVED**. Stub `tests/test_config_flow.py` удалён. Добавлены реальные тесты: `tests/test_logging_redact.py` (redaction helpers), `tests/test_http.py` (HTTP client + Bearer-omission на pre-auth), `tests/test_entity_migration.py` (lock unique_id migration), `tests/test_visibility.py` + `tests/test_visibility_real.py` (visibility sync). `tests/conftest.py` использует `auto_enable_custom_integrations` фикстуру, `pytest.ini` сконфигурирован. Локально 67 tests pass. CI workflow `.github/workflows/python-tests.yaml` — открытый follow-up (см. A-24 / Tests-1).
- **Area:** Testing / Correctness

## P1 — важные

### A-08. Coordinator не имеет `update_interval`

- **Status:** ✅ **RESOLVED** в ветке `feat/coordinator-pattern` (slice 3a). `update_interval=timedelta(minutes=5)`, `_async_update_data` возвращает dict `{places, balances, cameras, locks}`. См. [ADR-0002](../decisions/0002-coordinator-pattern.md).
- **Area:** HA-compat / Architecture
- **Original Impact:** места загружались 1 раз; баланс не обновлялся автоматически.

### A-09. Entity не используют `CoordinatorEntity`

- **Status:** ✅ **RESOLVED** в ветке `feat/coordinator-entity` (slice 3b). Sensor / Camera / Lock наследуют `CoordinatorEntity[ElektronnyGorodUpdateCoordinator]`. Все `async_update` удалены — обновления приходят через `_handle_coordinator_update`. Backwards-compat shims из coordinator (`get_*_info`, `update_*_state`) тоже удалены (entities читают `coordinator.data` напрямую). Lock state-cycle переписан с `asyncio.sleep` на `async_call_later` — без блокировки event loop.
- **Area:** HA-compat
- **Original Impact:** нарушение паттерна; нет автоматического обновления при тике coordinator.

### A-10. `iot_class: cloud_polling` без реального polling

- **Status:** ✅ **RESOLVED**. Coordinator выполняет реальный cloud polling с `update_interval=timedelta(minutes=5)` и возвращает единый snapshot данных; `manifest.json:iot_class=cloud_polling` соответствует поведению.
- **Area:** HA-compat / Manifest
- **Evidence:** [`manifest.json:10`](../../custom_components/elektronny_gorod/manifest.json#L10) vs `coordinator.py`
- **Recommended fix:** либо включить polling (см. A-08) и оставить `cloud_polling`, либо сменить класс.

### A-11. `hacs.json` minimum HA = `2022.8.0`

- **Status:** ✅ **RESOLVED** — `hacs.json:homeassistant` поднят до `2024.10.4` (первая stable с `LockState` enum в `homeassistant.components.lock`, который импортирует `lock.py`). Та же версия в CI matrix как min job — см. `.github/workflows/python-tests.yaml`.
- **Area:** Manifest / HA-compat
- **Evidence:** [`hacs.json:3`](../../hacs.json#L3); код использует `ConfigFlowResult`, `LockState` (HA ≥ 2024.10).
- **Original fix:** поднять до фактической `2024.1.0` (заменено на `2024.10.4` после run 26413140290 — `LockState` отсутствовал в HA 2024.7/2024.8/2024.9, появился только в 2024.10).

### A-12. `unique_id` Camera/Lock содержит локализованное `name`

- **Status:** ✅ **RESOLVED** в ветке `feat/coordinator-entity` (slice 3c). Новый формат — camera `{DOMAIN}_camera_{id}`, lock `{DOMAIN}_lock_{place_id}_{ac_id}_{entrance_id|main}` (канонический — `entity_migration.lock_unique_id`). Existing entries мигрируются автоматически через `entity_registry.async_migrate_entries` в `async_setup_entry`. См. [ADR-0002](../decisions/0002-coordinator-pattern.md) §Entity naming.
- **Area:** HA-compat / Correctness
- **Original Impact:** при изменении `name` оператором — другой entity в HA registry; ломалась история состояний.

### A-13. Жёсткое русское имя `_attr_name = "Баланс аккаунта"`

- **Status:** ✅ **RESOLVED** в ветке `feat/coordinator-entity` (slice 3c). Sensor — `_attr_has_entity_name=True` + `_attr_translation_key="balance"` (раздел `entity.sensor.balance.name` в `strings.json` + `translations/{ru,en}.json`). Camera/Lock — `_attr_name=None`, имя из `device_info.name` (приходит из API оператора).
- **Area:** HA-compat / i18n

### A-14. Sensor баланса: нет device_class/state_class/правильного unit

- **Status:** ✅ **RESOLVED** в ветке `feat/bronze-entity-polish` (slice 3c). `_attr_device_class = SensorDeviceClass.MONETARY`, `_attr_state_class = SensorStateClass.TOTAL`, `_attr_native_unit_of_measurement = "RUB"` (ISO 4217; константа `CURRENCY_RUBLE` удалена из `homeassistant.const` в свежих HA). Long-term statistics в HA работают корректно.
- **Area:** HA-compat
- **Original Evidence:** [`sensor.py:55-59`](../../custom_components/elektronny_gorod/sensor.py#L55-L59): unit = `"₽"`.
- **Original Fix (для reference):**
  ```python
  _attr_device_class = SensorDeviceClass.MONETARY
  _attr_native_unit_of_measurement = CURRENCY_RUBLE  # из homeassistant.const
  _attr_state_class = SensorStateClass.TOTAL  # или MEASUREMENT
  ```

### A-15. Lock fake-таймер через `asyncio.sleep`

- **Status:** 🟡 **WON'T FIX** (решение владельца, 2026-09-05) — техническая часть закрыта, концептуальная отклонена.
- **Area:** Correctness
- **Evidence:** [`lock.py`](../../custom_components/elektronny_gorod/lock.py) — `LOCK_UNLOCK_DELAY = 5`, цикл состояния через `async_call_later`.
- **Что было исправлено:** `asyncio.sleep` в `async_update` заменён на `async_call_later` (A-46) — блокировки event loop нет.
- **Почему остальное не чиним:** исходная формулировка «домофон не закрывается физически, синтетическое состояние вводит в заблуждение» неверна. Электромагнитный замок домофона именно так и работает: открывается на несколько секунд и закрывается сам. Модель `lock` с автовозвратом отражает этот цикл точно, а `button` его потерял бы — у кнопки нет состояния, и пользователь не увидел бы, что дверь сейчас открыта. Замена `lock` → `button` сломала бы автоматизации пользователей ради ухудшения модели.
- **Follow-up:** если у какого-то оператора замок ведёт себя иначе (остаётся открытым до повторной команды), это отдельный случай — тогда нужен не переход на `button`, а корректное отражение реального состояния.

### A-16. `async_unsubscribe` не вызывается из `async_unload_entry`

- **Status:** ✅ **RESOLVED** в ветке `feat/coordinator-pattern` (slice 3a). Используется HA-canonical pattern: `entry.async_on_unload(coordinator.async_unsubscribe)` регистрируется в `async_setup_entry`. HA-core вызывает cleanup автоматически, независимо от исхода platform unload (в отличие от ручного вызова под `if unload_ok:`, который теряет cleanup при partial unload).
- **Area:** Reliability / Memory
- **Original Impact:** dispatcher-слушатель оставался подписан после unload.

### A-17. Дубликат логики в coordinator

- **Status:** ✅ **RESOLVED**. Извлечён `_collect_cameras_for_place(place_id)` helper в `coordinator.py` (плюс симметричный `_collect_locks_for_place`). Прежние `get_cameras_info` и `update_camera_state` shim-ы удалены — entities читают `coordinator.data` напрямую.
- **Area:** Maintainability
- **Follow-up:** см. A-61 — `_collect_locks_for_place` и `_collect_cameras_for_place` повторно тянут `query_screens_settings` + `query_access_controls` для одного place. Оставшийся duplicate уже на следующем уровне (per-place fan-out, не per-call).

### A-18. `available_sections` извлекается и игнорируется

- **Status:** ✅ **RESOLVED**. Вызов `query_sections` удалён из coordinator (endpoint `/rest/v1/places/{p}/screen-sections` возвращает UI-конфиг приложения, не нужный HA-интеграции). Подтверждение — в [`coordinator.py:_async_update_data`](../../custom_components/elektronny_gorod/coordinator.py) больше нет упоминаний `available_sections` / `query_sections`.
- **Revised 2026-12-01 (#117):** вывод «не нужный HA-интеграции» неверен: в ответе секция `ACCESS_CONTROL_CAMERA` «Соседние подъезды» — единственный источник камер соседних подъездов, и приложение запрашивает его в каждом опросе места (HAR 2026-12-01). `screen-sections` снова запрашивается в тике места и используется — см. [A-152](#a-152-камеры-соседних-подъездов-не-создавались). Исходная находка про извлечённый и выброшенный результат остаётся закрытой: результат теперь потребляется.
- **Area:** Dead code / Performance

### A-19. Широкий `except Exception` в API + `e.args[0]`

- **Status:** 🟡 ЧАСТИЧНО ЗАКРЫТО — чтение HTTP-статуса через `e.args[0]` заменили на `http.error_status()`. Остаток — сужение исключений в API вместе с A-20.
- **Area:** Robustness
- **Evidence:** [`api.py:61-66`](../../custom_components/elektronny_gorod/api.py#L61-L66), [`api.py:88-91`](../../custom_components/elektronny_gorod/api.py#L88-L91) и пр.
- **Impact:** `e.args[0]` может бросить `IndexError` для исключений без args.
- **Recommended fix:** ловить узкие исключения (`ClientResponseError`, `ClientError`, `asyncio.TimeoutError`); использовать `response.status` напрямую через try/finally.

### A-20. `raise ClientError(response)` — некорректное использование

- **Area:** Robustness
- **Evidence:** [`http.py:72`](../../custom_components/elektronny_gorod/http.py#L72)
- **Recommended fix:** `raise ClientResponseError(response.request_info, ...)`.

### A-21. Нет timeout/retry/backoff

- **Status:** 🟡 **PARTIALLY RESOLVED** — timeout закрыт (merged в master, commit `3885bb0`): `http.py` шлёт явный `ClientTimeout` (`_REST_TIMEOUT` total=30/connect=10; `_BINARY_TIMEOUT` total=60/connect=10 для snapshot). **Остаётся открытым:** retry/backoff (вынесен в follow-up — POST/login/ open_lock не идемпотентны, ADR-0006 mirror-app). Тесты — `tests/test_http.py`.
- **Area:** Reliability
- **Evidence:** `http.py`, `api.py`
- **Recommended fix (остаток):** helper для retry с backoff только для идемпотентных GET (5xx / connection errors).

### A-22. Поведение при 401 (auto-refresh — unknown)

- **Status:** 🟡 **PARTIALLY RESOLVED**. Подзадача «pre-auth endpoints НЕ должны получать stale Bearer» закрыта — [`http.py`](../../custom_components/elektronny_gorod/http.py) (комментарий «Bearer НЕ шлём на pre-auth endpoints (/auth/*) — иначе backend видит expired Bearer и отдаёт 401 даже на login, блокируя reauth flow»). Покрыто `tests/test_http.py`. Это разблокировало возможность native reauth flow (см. A-25).
- **Area:** UX / Reliability
- **Что осталось:** собственно `/auth/.../refresh` endpoint и его триггер по 401 в hot path — **по-прежнему не реализован**. При 401 координатор поднимает `ConfigEntryAuthFailed`, и HA запускает native reauth flow (`async_step_reauth` → `async_step_reauth_confirm`).
- **Note:** оригинальное приложение **в наблюдавшихся HAR-сессиях** не использует `/auth/.../refresh` endpoint. Это **не значит** что endpoint не существует — возможно, мы не поймали сценарий истечения access_token. См. [ADR-0006](../decisions/0006-mirror-app-behavior.md).
- **Текущая рекомендация:** **не реализовывать** auto-refresh «по интуиции». Сначала — подтвердить, когда приложение вызывает refresh: HAR с истечением access_token (запуск приложения после долгого простоя / форсированный logout-on-server) или код приложения (static-only). Живая проба исследовательским аккаунтом уточняет контракт эндпоинта и ротирует пару токенов: старый refresh_token может перестать действовать, поэтому — аккаунтом без боевой записи HA, новые токены сразу в ignored-хранилище, не в вывод. Только после этого — реализовывать в точном соответствии с приложением.
- **Fallback, пока сценарий не подтверждён:** при 401 — `ConfigEntryAuthFailed` и native reauth flow в UI. Это сейчас и работает.

### A-23. Отсутствует `diagnostics.py`

- **Status:** ✅ **RESOLVED** — добавлен `diagnostics.py` с `async_get_config_entry_diagnostics` + `async_redact_data(TO_REDACT)`. `TO_REDACT = SENSITIVE_KEYS ∪ PII-идентификаторы` (синхронизирован с `_logging.py`). Coordinator-снимок — только счётчики, без значений. 6 тестов `tests/test_diagnostics.py`. Закрывает [`security.md#S-08`](security.md) и [`#S-16`](security.md).
- **Area:** HA-compat / Security

### A-24. Нет workflow для pytest

- **Status:** ✅ **RESOLVED** — workflow Python Tests проверяет минимальную и текущую HA (`51fd3fb`).
- **Area:** CI
- **Evidence:** `.github/workflows/` содержит только hassfest, hacs, release.
- **Recommended fix:** см. [`testing/strategy.md`](../testing/strategy.md).

### A-25. Native reauth flow отсутствует

- **Status:** ✅ **RESOLVED** — `async_step_reauth` → `async_step_reauth_confirm` добавлены коммитом `718452e`, прямым в master после PR #93; переход 401 → `ConfigEntryAuthFailed` в координаторе пришёл в PR #93 (`fd268ae`). Запись ниже — исходная формулировка находки.
- **Area:** HA-compat / IQS Silver
- **Evidence:** reauth логика «зашита» в [`config_flow.py:get_account`](../../custom_components/elektronny_gorod/config_flow.py#L259), но нет `async_step_reauth_confirm`.
- **Recommended fix:** добавить отдельный reauth-step.

### A-26. Reconfigure flow отсутствует

- **Area:** HA-compat / IQS Gold
- **Recommended fix:** добавить `async_step_reconfigure`.

## P2 — желательно

### A-27. README.md: битая ссылка `[Русский]` на `/README.ru_RU.md`

- **Status:** ✅ **RESOLVED**. Языковой переключатель ведёт на существующий `/README.md`; английская версия — `/README.en_EN.md`.

### A-28. README.md: устаревший пример `electronic_city`

- **Status:** ✅ **RESOLVED**. Инструкция ручной установки использует каталог `custom_components/elektronny_gorod`.

### A-29. `info.md` / `hacs.json` минимальная HA не совпадает с фактом

- **Status:** ✅ **RESOLVED**. `hacs.json:homeassistant=2024.10.4`, README badge показывает `2024.10+`; см. A-11.

### A-30. `extra_state_attributes` ключи `Title Case`

- **Status:** ✅ **RESOLVED** — ключи в snake_case с переводами (PR #92, `6142672`).
- **Evidence:** [`lock.py:62-71`](../../custom_components/elektronny_gorod/lock.py#L62-L71), [`sensor.py:75-80`](../../custom_components/elektronny_gorod/sensor.py#L75-L80)
- **Recommended fix:** snake_case (`place_id`, `access_control_id`, ...).

### A-31. `time.py` использует local time

- **Status:** ✅ **RESOLVED** — используется UTC (`56aa225`). Доказательства в A-117.
- **Evidence:** [`time.py:8`](../../custom_components/elektronny_gorod/time.py#L8)
- **Recommended fix:** UTC или явный timezone.

### A-32. f-string в LOGGER

- **Status:** ✅ **RESOLVED**. Release security scan по `LOGGER\.[a-z]+\(f["']` возвращает 0 совпадений; используется ленивое `%`-форматирование.

### A-33. Magic strings (`"null"`, `"accessControlOpen"`)

- **Recommended fix:** в `const.py`.

### A-34. Manifest без `quality_scale`, `integration_type`

- **Status:** ✅ **RESOLVED** в ветке `feat/bronze-entity-polish` (slice 3c). `manifest.json`: `"quality_scale": "bronze"`, `"integration_type": "hub"` (по HA dev docs: «one config_entry → many devices» — аналог Tuya/SmartThings/Husqvarna cloud integrations).

### A-35. CHANGELOG.md отсутствует

- **Status:** ✅ **RESOLVED**. Корневой `CHANGELOG.md` ведётся в формате Keep a Changelog; секция `[Unreleased]` подготовлена к 4.0.0.

### A-36. CONTRIBUTING.md отсутствует

- **Recommended fix:** создать (минимально — ссылка на `docs/aidd/contributing.md` + dev setup).

### A-37. `parallel_updates` не задан

- **Status:** ✅ **RESOLVED** — платформы объявляют `PARALLEL_UPDATES` (PR #96, `8106437`).
- **Area:** HA-compat / IQS Silver
- **Recommended fix:** атрибут на entity-классах.

### A-38. Нет обработки unavailable / log-when-unavailable

- **Status:** ✅ **RESOLVED** — координатор сообщает о недоступности и восстановлении (PR #96, `8106437`).
- **Area:** HA-compat / IQS Silver
- **Recommended fix:** см. правила IQS.

## P3 — низкий

### A-39. `helpers.py` переизобретает stdlib

- `find` ≈ `next((x for x in items if cond(x)), None)` — удалён в `feat/ha-2026-12-minimum`: последний вызов ушёл из `config_flow.py` с A-151.
- `contains` ≈ `any(cond(x) for x in items)`.

### A-40. `ANDROID_DEVICES_CSV` закомментирован

- **Evidence:** [`const.py:39`](../../custom_components/elektronny_gorod/const.py#L39)
- **Recommended fix:** удалить или включить.

### A-41. DEFAULT_SNAPSHOT_WIDTH = 300

- **Evidence:** [`const.py:31`](../../custom_components/elektronny_gorod/const.py#L31)
- **Impact:** низкое разрешение по дефолту.
- **Recommended fix:** обсудить с owner.

## Изменения после первого аудита

### A-42. Camera availability частично закрыт (улучшение)

- **Status:** АРХИВ — историческое улучшение из PR #27. CameraEntity уже перешла на координатор в A-09/A-44.
- **Evidence:** [`camera.py:197-225`](../../custom_components/elektronny_gorod/camera.py#L197-L225) — `_attr_available`/`_attr_is_on` устанавливаются по факту наличия stream_url.
- **Что осталось:** logic находится в `async_update` и `stream_source`, а не идёт через coordinator — связано с A-09 (CoordinatorEntity). Полный fix требует перехода на coordinator pattern.

### A-43. `import base64` внутри метода

- **Status:** ✅ **RESOLVED**. `import base64` поднят на top of file `camera.py`.
- **Severity:** P3
- **Note:** `aiohttp.BasicAuth` вместо ручного кодирования — TBD, оставим в Итерации 3.

### A-44. `async_update` камеры делает доп. запрос к API

- **Status:** ✅ **RESOLVED** в ветке `feat/coordinator-entity` (slice 3b). `async_update` удалён из `camera.py` вместе с переходом на `CoordinatorEntity`. Stream URL получается лениво в `stream_source()` (по запросу от HA), camera availability определяется по наличию в `coordinator.data["cameras"]`.
- **Severity:** P1
- **Original Impact:** двойная нагрузка на оператора при каждом update.

### A-45. go2rtc credentials в `entry.data` plaintext

- **Status:** 🟡 **MITIGATED** — creds по-прежнему в `entry.data`/`entry.options` plaintext (HA-storage limitation), но больше **не утекают** в diagnostics: `go2rtc_username`/`go2rtc_password` в `TO_REDACT` (A-23 / S-16). Полное шифрование (`Store`/pin) — отдельный backlog-пункт, не блокер.
- **Severity:** P1 (security)
- **Evidence:** [`config_flow.py:362`](../../custom_components/elektronny_gorod/config_flow.py#L362), [`config_flow.py:419-420`](../../custom_components/elektronny_gorod/config_flow.py#L419-L420); подробно — в [`security.md#S-16`](security.md).
- **Recommended fix:** добавить `go2rtc_username`/`go2rtc_password` в `TO_REDACT` для diagnostics.py (см. S-08).

### A-46. Новый workflow `prerelease.yaml`

- **Status:** ИНФОРМАЦИЯ (не проблема)
- **Evidence:** [`.github/workflows/prerelease.yaml`](../../.github/workflows/prerelease.yaml)
- **Note:** workflow выкатывает pre-release zip для PR. С A-98 разделён на сборку (`prerelease.yaml`) и публикацию (`prerelease-publish.yaml`). Добавлен в карту проекта.

## Findings из первого HAR-анализа (2026-05-23)

> Источник — HAR-снимки в `research/api/*.har` (gitignored, конкретные имена не фиксируем). Подробности по endpoints — в [`architecture/api-reference.md`](../architecture/api-reference.md). Принцип ADR-0006: «mirror app behavior» соблюдён — все findings основаны на реальных запросах приложения.

### A-47. WebSocket / STOMP real-time канал не реализован

- **Area:** Feature gap (potential push)
- **Severity:** P1 (research-фаза), потенциально P0-feature после spec
- **Evidence:** `wss://myhome.proptech.ru:443/events` + `Sec-WebSocket-Protocol: v12.stomp, v11.stomp, v10.stomp` зафиксированы в HAR. Также `GET /rest/v1/stomp/available-features` как probe.
- **Impact:** возможно, через WebSocket приходят события домофона/камеры в real-time — это ключ к HA-автоматизациям «звонок в дверь → действие».
- **Каверзы:** в HAR содержимое STOMP-фреймов **не зафиксировано**. WebSocket может нести **не все** события — часть может идти через SIP (см. A-49) или FCM. До получения HAR или живой пробы с активным сценарием (реальный звонок в домофон с записью WS-фреймов) — **не строить spec**.
- **Recommended first step:** записать HAR со сценарием звонка через альтернативный capture (mitmproxy с WebSocket-decode опциями, либо `mitmdump --mode reverse:` для расшифровки). Когда фреймы будут на руках — отдельный feature folder с PRD.
- **НЕ делать:** не «угадывать» STOMP topics и схему сообщений (нарушение ADR-0006).
- **Новое наблюдение (HAR/flow «Мой Дом» 9.11.0, 2026-10-26):** кадры STOMP расшифрованы. `CONNECT` без credentials, `CONNECTED` с `user-name:<subscriber_id>` и heart-beat 10000,10000, `SUBSCRIBE /user/queue`; сразу приходит `MESSAGE {"type":"availableFeatures","payload":{placeId, featuresCodes, featuresParams}}`, хотя REST `stomp/available-features` в тех же сессиях отдаёт `data:null`. Других типов сообщений в сценариях обхода (камеры, события, вызовы из ленты) не было. Вывод «STOMP-фичи системно выключены» неточен — канал живой и несёт как минимум список фич; события вызова по-прежнему идут через FCM (ADR-0011). Нужен захват именно в момент звонка, чтобы закрыть вопрос. Подробности — [`api-reference.md`](../architecture/api-reference.md), раздел STOMP.

### A-48. Snapshot домофона (`accesscontrols/{ac}/snapshots`) не реализован

- **Severity:** P2
- **Evidence:** `GET /rest/v1/places/{p}/accesscontrols/{ac}/snapshots` зафиксирован в HAR. Возвращает JPEG bytes.
- **Impact:** наша интеграция показывает snapshot **камер**, но не **домофона** — а домофон тоже имеет камеру у двери.
- **Recommended fix:** добавить в `api.py` метод `query_access_control_snapshot(place_id, ac_id, w, h)`, аналогичный `query_camera_snapshot`. Создать camera entity для каждой `accesscontrols` или дополнительный snapshot endpoint в существующих camera entities.

### A-49. SIP credentials endpoint используется call stack

- **Status:** ✅ **RESOLVED** практической реализацией A-81 / ADR-0012: `api.mint_sip_device` + register-on-ring SIP stack принимают INVITE и медиа.
- **Original severity:** P1 (потенциал для звонков)
- **Evidence:** `POST /rest/v1/places/{p}/accesscontrols/{ac}/sipdevices` возвращает `{id, realm, login, password}` — SIP credentials для регистрации в SIP-сервере оператора.
- **Resolution evidence:** production + PCAP подтвердили stock sequence `REGISTER → INVITE → 100 Trying → 200 OK → RTP`; FCM даёт ring signal, SIP даёт call/media. См. A-81 и ADR-0012/0013.

### A-50. Camera motion event stream реализован; archive остаётся

- **Status:** ✅ **RESOLVED IN `feat/durable-event-history`** для verified forpost motion stream; Media Source/archive остаётся A-59 / Slice 2.
- **Original severity:** P2
- **Evidence:**
  - `GET /api/mh-camera-personal/mobile/v1/cameras/{id}/events` — `{externalEvents: [{ID, Time, Duration, isAvailable}], recordingDisabledEvents: []}`
  - `GET /rest/v2/forpost/cameras/{id}/events` — альтернативный v2 endpoint
- **Runtime evidence (9.9.0 AVD):** экран Events открывает archive на точном timestamp; archive даёт seek, список clips/duration и download. Signed playback/download URL — credential, не entity attribute.
- **Resolution evidence:** `api.query_camera_events` использует exact v2 query, parser отбрасывает `Message`, `HistoryManager` делает silent baseline и bounded dedup, а per-camera `EventEntity` принимает только verified `EventSubjectID=126`. Requested camera ID не смешивается с внутренним response `CameraID`; сбой одной камеры изолирован. Motion-history entity disabled-by-default, поэтому camera endpoint опрашивается только после её явного включения пользователем.
- **Remaining scope:** старый журнал, playback/download и signed URL не входят в entity; это Slice 2 в [`features/mobile-app-parity`](../features/mobile-app-parity/README.md).

### A-51. Bootstrap response (`device-installations`) не используется для discovery

- **Severity:** P2 (зависит от стабильности hardcoded URLs)
- **Evidence:** `POST /api/mh-customer-device/mobile/public/v1/customers/device-installations` возвращает `{AUTH_PROVIDER, MOBILE_URL.domain.{backend, genesys, stomp, expiredAt}, policy}`.
- **Impact:** интеграция уже вызывает endpoint при FCM bind, но игнорирует bootstrap response. Приложение **динамически** получает URLs (включая STOMP). У нас hardcoded `BASE_API_URL = "myhome.proptech.ru"` — если оператор переедет, мы сломаемся.
- **Recommended fix:** вызывать device-installations при первом setup + при истечении `expiredAt`, кэшировать в `entry.data`. Использовать `MOBILE_URL.domain.backend` вместо hardcoded.

### A-52. Header `traceparent` не отправляется

- **Severity:** P3
- **Status:** ⏸ ОТЛОЖЕНО — влияния отсутствия `traceparent` на работу интеграции не наблюдали. Вернуться при подтверждённом требовании API.
- **Evidence:** в HAR каждый запрос приложения содержит W3C trace context: `traceparent: 00-<32hex>-<16hex>-01`. У нас этого нет.
- **Impact:** теоретически мог бы помочь оператору при поддержке — но в нашем случае это просто **отклонение от паттерна приложения**.
- **Recommended fix:** генерировать `traceparent` per-request в `http.py` (uuid4 → 32 hex для trace, 16 hex для span). Не критично, но облегчает «зеркалирование».

### A-53. `GET /public/v1/operators` не используется

- **Severity:** P3
- **Evidence:** приложение запрашивает список операторов при старте.
- **Impact:** наша интеграция хардкодит один оператор. Если пользователь имеет аккаунты у разных операторов — не поддерживаем.
- **Recommended fix:** не приоритет; в текущей модели один config entry = один оператор.

### A-54. FCM-канал и `subscriberNotifications` — реализован как канал события вызова

- **Status:** ✅ **RESOLVED** — реализация находится в master (`b4cece3` event entity, `7244fc4` FCM listener; последующие fixes также merged). Переоценено: FCM-канал больше не «за пределами проекта». Эксперимент (`research/intercom-call-probe/FINDINGS.md`) доказал, что событие «вызов с домофона» приходит **именно по FCM** — реализовано (ADR-0011): `fcm.py` (`DoorbellFcmListener`, `firebase-messaging`, project `ntk-myhome`) + `api.register_push_device` / `unregister_push_device` (привязка токена через `subscriberNotifications` + `device-installations`) + `event`-сущность. Публичный Firebase-конфиг (не секрет) — в `const.py`; per-device creds — в `entry.data`. Весь флоу под graceful degradation.
- **Severity:** P3 → стала feature (P1 real-time path).
- **Evidence:** `POST /rest/v1/subscriberNotifications` + `device-installations` отправляют `pushToken` (FCM); FCM data-push несёт `CALL_INCOMING` / `CALL_END_ANSWERED_MOBILE`. См. [`api-reference.md` §Push-регистрация (FCM)](../architecture/api-reference.md).
- **Известный риск / техдолг:** см. A-80 («серая зона» приватных API Google).

### A-55. Unread response body в `request_sms_code`

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `4c31a6d`). Тот же класс в `delete_temp_pass` вынесен отдельной открытой находкой [A-141](#a-141-ответ-на-отзыв-временного-доступа-не-освобождается).
- **Как исправлено (`4c31a6d`):** `request_sms_code` вызывает `response.release()` после успешного запроса. Именно `release()`, а не чтение тела: SMS к этому моменту уже отправлена, и сбой чтения не должен превращаться для пользователя в ошибку запроса кода. Регрессия — `test_sms_request_releases_response` в `tests/test_api_auth.py`.
- **Severity:** P2 (выявлен code-reviewer-ом во время review ветки `feat/shared-client-session`).
- **Evidence:** [`api.py:request_sms_code`](../../custom_components/elektronny_gorod/api.py) (около строк 93-117) — после `await self.http.post(...)` метод просто `return` без чтения body. С прежним per-request `ClientSession` connection закрывался автоматически при exit `async with`. С shared session (после ADR-0008) — connection возвращается в pool только после consume body или GC.
- **Impact:** под нагрузкой может удерживать connection в "in-use" состоянии дольше необходимого. Не блокер, но slightly менее эффективно.
- **Recommended fix:** добавить `await response.read()` перед `return` либо использовать pattern `async with response:` для гарантированного освобождения connection. Сгруппировать с A-19/A-20 в одном PR.
- **Target:** Итерация 3 Bronze (slice 3e, вместе с tighter exception handling).

## Findings из второго HAR-research цикла + PR #35

> Источник — HAR-research циклы (gitignored снимки в `research/api/*.har`)
> + PR #35 «visibility sync + Bronze entity polish». Все находки подкреплены
> либо HAR, либо новым кодом в `coordinator.py` / `__init__.py`.

### A-56. DND switches реализованы

- **Status:** ✅ **RESOLVED** в PR #38 (commit `2dc07ae`). Новая платформа `switch.py` с 3 entity per place: master `dnd_root` (всегда available) + 2 dependent `dnd_intercom_calls` / `dnd_management_company_calls` (`_attr_available = root.status`). Coordinator fetches DND state в `_async_update_data`, `async_set_dnd()` wrapper для toggle с UA race-safety. Translation keys в `entity.switch.{key}.name` (ru/en). 4 unit-теста (`tests/test_dnd.py`). См. CHANGELOG `[3.2.0]` (TBD).

### A-57. Finance fields и blocking entities реализованы

- **Status:** ✅ **RESOLVED** — merged в master (commit `e5d9bbd`, PR #39). 2 entity per place добавлены к существующему balance device:
  - `binary_sensor.{place}_account_blocked` (BinarySensorDeviceClass.PROBLEM).
  - `sensor.{place}_days_to_block` (DURATION + UnitOfTime.DAYS). Coordinator `_fetch_balance` теперь extracts `days_to_block`, `days_to_warning`, `company`. 0 новых HTTP calls — поля из существующего `/finance` response. `amountSum` / `targetDate` / `payment_link` остались в `sensor.balance` extra_state_attributes — достаточно для automation (mobile_app.notify OPEN_URL, Lovelace tap_action: url, scripts).

  **Дизайн-урок**: первоначально был добавлен `button.{place}_pay` с press → persistent_notification, но удалён. HA `ButtonEntity` это server-side trigger, не подходит для browser-launch. Открытие URL — client-side concern (Lovelace tap_action / mobile push). `payment_link` как attribute даёт пользователю гибкость без navigating «button → notification → click».

  5 unit-тестов (TDD strict — RED first, потом GREEN). Translations ru/en. См. CHANGELOG.

### A-58. Real-time и durable REST history реализованы

- **Severity:** P1 (Silver real-time path для домофонных звонков).
- **Area:** Feature gap / real-time alternative.
- **Evidence:** Два кандидатных канала:
  1. **Polling** `POST /rest/v1/events/search?page={n}&sort=occurredAt,DESC` с body `{placeIds: [<PLACE_ID>]}` — см. [`api-reference.md` §events](../architecture/api-reference.md). Spring Pageable, retention ~6 месяцев, page size = 20. Latency 15-30s.
  2. **FCM mimicry** — приложение получает push через Firebase, конфиг внутри APK (`google-services.json`). Технически возможно зарегистрировать HA как FCM-receiver того же project. Latency sub-second. См. R-1..R-5 в roadmap Итерации 4.
- **Status:** ✅ **RESOLVED** в master (`b4cece3`, `7244fc4`) для **события вызова домофона** — выбран и реализован **FCM-канал** (push primary), не polling. Research R-1..R-5 фактически выполнен экспериментом `research/intercom-call-probe/` (live-проверка 3 каналов на прод-аккаунте): доказано, что вызов несёт FCM, латентность sub-second. Решение — **[ADR-0011](../decisions/0011-doorbell-fcm-channel.md)** (заменил гипотетический ADR-0009-event-delivery для этого use-case). Реализация — `fcm.py` + `event`-сущность + `api.register_push_device`. Polling `/events/search` остаётся возможным fallback/backfill, но для realtime-вызова больше не нужен.
- **Durable status:** ✅ **RESOLVED IN `feat/durable-event-history`** — отдельный `HistoryManager` читает page 0 раз в пять минут, первый ответ каждого source устанавливает silent baseline, bounded opaque-ID watermark переживает restart, а overlapping poll пропускается. В HA попадают только verified accepted/missed call events; старые страницы не переигрываются в automation. `history_ws.py` + `custom:eg-event-history-card` дают постраничный browse старых accepted/missed строк. Отдельная history entity создаётся на каждое место и привязывается к устройству адреса; карточка может независимо объединить несколько мест/аккаунтов и фильтровать по составному source key; прежний per-device режим сохранён. Dispatcher signal изолирован по config entry; добавление нового place/access-control не replay-ит его старую историю. Partial frontend refresh сохраняет ранее загруженные строки временно недоступного feed. Наблюдавшийся transient `502` на `events/search` остаётся изолированной деградацией: browse показывает safe unavailable, poller продолжает на следующем интервале без немедленного duplicate POST. History accepted/missed entities не используют несовместимый HA doorbell device class (он зарезервирован за realtime `ring`/`ended` entity). Entity permission/source binding и sanitized allowlist response не допускают replay в dispatcher/state или чтение произвольного аккаунта.
- **Remaining product scope:** archive playback/download через Media Source — Slice 2, не часть finding о delivery.
- **Каверзы:** канал опирается на приватные API Google — долгосрочных гарантий нет (см. A-80). Поэтому весь FCM-флоу под graceful degradation.
- **Scope:** v1 — только NTK/myhome (`myhome.proptech.ru`). Дом.ру (HMS/Huawei Push) и двусторонний звук (SIP) — отдельные будущие фичи.

### A-59. Video archive retention не учитывается при формировании URL

- **Status:** ✅ **RESOLVED** для архивной части — merged в master (commit `2ad236d`, PR #81), выпуск 4.1.0 — media source ограничивает дерево окном 14/7 дней и маппит `errorCode 11005` в понятное сообщение вместо общей ошибки камеры. Live-stream URL остаётся вне scope: там ретенция по-прежнему не проверяется до запроса.
- **Severity:** P3 (UX improvement).
- **Area:** Correctness.
- **Evidence:** Video retention зависит от типа камеры — 14d для intercoms (accessControl source), 7d для PUBLIC_CAMERA. Rolling-window («граница ползёт» по wall-clock). См. [`api-reference.md` §retention](../architecture/api-reference.md).
- **Impact:** интеграция при попытке получить video URL за пределами retention окна получит 500 с `errorCode 11005` («archive out of range»). Это ложная error для пользователя — данных физически нет, но HA показывает «video стримминг недоступен / ошибка».
- **Recommended fix:** helper `is_within_retention(camera_type, ts) -> bool` в `helpers.py` (mapping retention per source type) + проверка перед любым video URL request. Если вне retention — возвращать `None` (или раннее `UpdateFailed` с понятной причиной), не дёргать API.

### A-99. Пустые `dependencies` в manifest при наличии media source и HTTP view

- **Status:** ✅ **RESOLVED** — merged в master (commit `05d329f`), выпуск 4.1.0. `dependencies: ["http"]`, `after_dependencies: ["media_source"]`; ключи manifest пересортированы по правилу hassfest.
- **Severity:** **P3 (convention)** — функционального слома нет.
- **Area:** `manifest.json`.
- **Evidence:** интеграция предоставляет integration platform `media_source` (`media_source.py`) и регистрирует `HomeAssistantView` (`clip_proxy.py`), импортируя `homeassistant.components.http` на уровне модуля, при этом `manifest.json:dependencies` пуст. Core-интеграции в таком случае объявляют `http`, а провайдеры media source — `media_source` в `dependencies` либо `after_dependencies`.
- **Impact:** discovery работает в обе стороны (`async_process_integration_platforms` обрабатывает и уже загруженные компоненты, и `EVENT_COMPONENT_LOADED`), поэтому порядок setup не важен, и hassfest для custom-интеграций это не проверяет. Остаточный риск узкий: в конфигурации без `default_config` и без `media_source:` компонент не поднимется, архив не появится и clip view не зарегистрируется. Деградация консистентная — proxy-URL порождается только resolve-ом, поэтому битых ссылок не возникает.
- **Recommended fix:** `"dependencies": ["http"]`, `"after_dependencies": ["media_source"]`. Правка manifest требует явного подтверждения владельца (ask-first по AGENTS.md).

### A-60. Visibility migration v2 уже applied

- **Status:** ✅ **RESOLVED** (документируется для будущих изменений).
- **Area:** Migration / Documentation.
- **Evidence:** [`__init__.py:_migrate_legacy_disabled_state`](../../custom_components/elektronny_gorod/__init__.py) — one-time миграция, флаг `entry.options.visibility_migration_v2`. Сбрасывает legacy `disabled_by` markers (entity + device, level INTEGRATION/DEVICE/USER) → `None`. Применяется один раз per entry.
- **Impact / зачем фиксировать:** будущие изменения visibility-логики должны помнить, что flag `visibility_migration_v2` уже expended на всех existing entries. Если потребуется новая cleanup-стадия — использовать новый flag-ключ (`visibility_migration_v3` и т.д.), не reuse old.

### A-61. Двойной HTTP в per-place collectors

- **Status:** ✅ **RESOLVED** — merged в master (commit `71eb4dd`). Pre-fetch `screens` + `access_controls` в `_async_update_data` per place, передача в оба collectors как параметры. `_collect_cameras_for_place` signature расширена до 4 параметров. `_collect_locks_for_place` теперь pure-sync (нет awaitов). **Экономия: -2 HTTP per place per 5min refresh** (-576 calls/day для 1 place, scales linearly). 3 new unit-теста (TDD strict — RED first → GREEN после refactor). Behavioral NOTE: при ошибке `query_access_controls` теперь и cameras, и locks пусты для того place (раньше locks могли survive независимо — теперь per-place операция атомарна). См. CHANGELOG.

### A-62. FAVORITES section в `/settings/screens` не парсится

- **Severity:** P3 (correctness, fallback OK).
- **Area:** Feature gap / Correctness.
- **Evidence:** [`coordinator.py:_extract_hidden_ids`](../../custom_components/elektronny_gorod/coordinator.py) парсит только `PUBLIC_CAMERAS` и `ACCESS_CONTROLS` секции. Секция `FAVORITES` (см. [`api-reference.md` §screens](../architecture/api-reference.md)) игнорируется. FAVORITES может иметь mixed entity-types (camera + access_control_entrance) — отдельная семантика «избранное на главном экране приложения».
- **Impact:** у наших пользователей FAVORITES.hidden обычно пуст (исходя из observed HAR-снимков), поэтому fallback на PUBLIC_CAMERAS + ACCESS_CONTROLS даёт корректный результат. Но если пользователь явно скрыл что-то через FAVORITES в приложении — мы это не учтём.
- **Recommended fix:** расширить `_extract_hidden_ids` чтобы умело парсить FAVORITES с учётом mixed-typed items (item.type → camera / entrance), затем union с уже извлечёнными hidden_ids. Не блокер.

## Findings из production-логов (2026-05-26)

> Источник — production log `home-assistant_elektronny_gorod_2026-05-26T03-09-25.409Z.log`
> (gitignored, не фиксируем конкретные ID/имена/account_id). Каждый finding
> снят с фактического runtime-поведения интеграции в HA. Принцип ADR-0006
> соблюдён — фиксируем поведение, не догадки.

### A-63. HA prefetches `stream_source()` для hidden cameras

- **Status:** 🟡 **WON'T FIX** (revert через PR #46 — A-66 final). `stream_source()` оставлен **без** skip для hidden, всегда возвращает живой URL. Snapshot (`async_camera_image`) skip-ает для hidden (lifecycle-safe, on-demand).
- **Severity:** P2 (perf — был оригинальный finding) → **переоценён** как acceptable overhead.
- **Почему revert** — A-63 fix фундаментально несовместим с HA Stream lifecycle:
  - HA Stream worker создаёт session при первом `stream_source()` и pin-ится к возвращённому URL. Если возвращаем None, worker **никогда** не пере- запрашивает stream_source автоматически.
  - Cold start hidden → `self.stream` is None навсегда. Toggle ON не помогает.
  - Эксперимент с 3 вариантами (PR #44 X / #45 Y / #46 Z) подтвердил:
    - X (`_was_hidden` invalidate в stream_source) — не работает, source не дёргается
    - Y (registry listener + `Stream.stop()`/`update_source()`) — частично, требует reload entity
    - Z (revert skip + `Stream.update_source()` в `_ensure_go2rtc_stream`) — работает
  - HA Stream не designed для «entity внезапно перестаёт отдавать stream».
- **Original Evidence:** в production-логе 2026-05-26 повторяющиеся `Fetching camera <id> stream URL` для camera_id с `hidden=True`.
- **Реальный impact overhead:**
  - Без frigate: stream_source вызывается редко (только при открытии card) — overhead negligible.
  - С frigate: +10-20 HTTP/мин к operator. **Это поведение было в 3.1.0** — не регрессия.
  - Operator не имеет rate-limit на эти endpoints.
- **Cache rejected** — рассматривался cache stream URL в coordinator с TTL 30s, но opasen: cache может вернуть expired URL во время HA Stream recovery retry-loop, усугубляя failure. Cache snapshot — мало benefit для сложности.
- **Related (A-66):** Z подход добавил `Stream.update_source()` после каждого PUT в go2rtc — это форсит worker restart с обновлённым ffmpeg producer. Решает «invalid data при истечении operator токена» автоматически.

### A-66. go2rtc stale producer URL после long idle + revert A-63

- **Status:** ✅ **RESOLVED** в PR #46 (Z variant after experimentation). `camera.py:stream_source` больше не skip-ает для hidden cameras (revert A-63). Snapshot skip оставлен. `_ensure_go2rtc_stream` после каждого успешного PUT вызывает `Stream.update_source(rtsp_url)` если worker уже running — forces restart с обновлённым ffmpeg producer (избегаем 10-30s retry-backoff при истечении operator токена).
- **Severity:** P2 (UX — было «не грузится после toggle видимости»).
- **Area:** HA Stream lifecycle / go2rtc integration.
- **Evidence (production diagnostics 2026-05-26):**
  - redacted stream в go2rtc держал redacted producer URL
  - `curl` к этому URL → `connection reset` (token expired)
  - HA Stream worker retry → `Invalid data found when processing input` → `Server returned 404 Not Found` (после go2rtc evict config)
- **Эксперимент (3 PR-а, X/Y/Z):**
  - **X (PR #44):** `_was_hidden` flag + invalidate `_last_src` при transition. **Не работает** — HA Stream не вызывает stream_source повторно, invalidate в stream_source мёртвый код.
  - **Y (PR #45):** Registry event listener (hide=`Stream.stop()`, unhide=fetch+PUT+`update_source()`). **Работает только после reload entity** — cold start hidden даёт `self.stream is None`, нечего restart-ить.
  - **Z (PR #46, accepted):** revert stream_source skip + `Stream.update_source()` в `_ensure_go2rtc_stream`. HA Stream lifecycle работает as designed, минимум кода (+24/-4 LOC), `update_source()` обеспечивает что после каждого operator URL change worker сразу restart-ает с свежим producer.
- **Trade-off:** возвращены лишние HTTP к operator для hidden cameras (см. A-63 → Won't fix). Это меньшее зло чем broken video lifecycle.
- **Dev lessons:**
  - HA Stream не designed для «entity внезапно перестаёт отдавать stream» — никаких «оптимизаций» через возврат None из stream_source.
  - `Stream.update_source()` — официальный HA API для force restart worker с новым source. Использовать когда обновляется upstream producer config.

### A-64. `_sync_visibility` / migration → reload cascade + user override

- **Status:** ✅ **RESOLVED** — merged в master (commit `20867c4`). Три изменения в `__init__.py`:
  1. **Migration flag в `entry.data`** (НЕ `entry.options`) — listener `async_update_options` не срабатывает. Backward-compat: читает оба места, переносит из options в data при первом setup после обновления.
  2. **Reload только при `migration_changed`** — sync visibility теперь это live registry update (HA core подхватывает изменения `hidden_by` без reload entry). `sync_changed` больше не trigger reload.
  3. **`_sync_visibility` track user override** через `entity.options[DOMAIN]` (persistent в core.entity_registry, НЕ триггерит entry update listener):
     - `we_set_integration: True` — наша отметка после set INTEGRATION;
     - `user_shown: True` — детектится когда `we_set_integration=True`, а registry уже `hidden_by=None` (юзер кликнул «Показывать на панели»). С этого момента не восстанавливаем INTEGRATION даже если API hidden.
     - Auto-clear `user_shown` когда приложение тоже разрешит показ — цикл закрывается, следующий «Скрыть в приложении» снова даст INTEGRATION.

  5 новых тестов (`tests/test_visibility_user_override.py`): migration storage
  + backward-compat + user override persist across reload + auto-clear после un-hide в приложении + USER hidden_by regression-guard. 89 tests pass (84 → +5). См. CHANGELOG.
- **Original Severity:** P2 (UX — лишние reload на старте + перезапись user выбора каждые 5 минут).
- **Original Evidence:** production-лог 2026-05-26: 4× `Integration loading entry` за 34 сек после cold start (`10:07:06.579 → 10.114 migration → 10.117 reload → 18.017 reload → 40.117 reload`).
- **Связано:** этот fix закрывает known follow-up из A-63 (наш sync перезаписывал user «Показывать на панели» каждые 5 мин).

### A-65. Log noise от временно broken cameras

- **Status:** ✅ **RESOLVED** — merged в master (commit `d4ea4b3`). Per-entity counter `_consecutive_empty_count` в `ElektronnyGorodCamera`. В `stream_source()` при empty URL: counter incremented, level выбирается динамически — `WARNING` если counter==1, `DEBUG` если counter>=2. При первом успешном response counter сбрасывается → следующий fail снова WARNING. Per-entity = per-camera независимые counters (другая broken camera всегда получает WARNING для первого fail).
- **Severity:** P3 (observability).
- **Original Evidence:** production-лог 2026-05-26 — 10 одинаковых WARNING за полчаса от ОДНОЙ temporary-broken hardware-камеры. Особенно noise под нагрузкой frigate/webrtc preview которые тычут `stream_source` часто.
- **3 unit-теста** (`tests/test_camera_log_throttle.py`):
  1. 1й fail → WARNING, 2й-6й → DEBUG.
  2. Recovery (success) → counter reset → следующий fail снова WARNING.
  3. Per-camera counters независимы.
- **Skipped optional:** `INFO "Camera recovered after K failures"` — избыточно для production logs, можно добавить позже если будет потребность.
- **Out of scope:** transport exceptions из `get_camera_stream` (network/timeout) не throttle-аются — counter трогается только для empty-URL path. Это другой класс ошибок, логируется отдельно через `LOGGER.exception` в coordinator/HTTP слое.

## Findings из production-логов (2026-05-27)

> Источник — production log
> `home-assistant_elektronny_gorod_2026-05-27T06-00-36.030Z.log` (gitignored).
> Логи показывают deployed PR #43 (A-64) и PR #46 (A-66 final).

### A-67. Cold-start go2rtc state mismatch

- **Status:** ⏸ ОТЛОЖЕНО — старые прогревы не устранили видимую паузу. Принятый opt-in сценарий внешнего RTSP подтверждён отдельно в A-96.
- **Severity:** P2 (UX — 30-60 sec lag после HA restart до восстановления стримов).
- **Area:** HA Stream lifecycle / go2rtc integration.
- **Evidence (2026-05-27 12:57 log):**
  - HA start at 12:57:14.
  - **12:57:25.816** (через 11 сек) — `Error opening stream (Invalid data found ... rtsp://127.0.0.1:8554/eg_<redacted-a>)`.
  - 12:57:25.981, 12:57:25.998 — то же для двух других redacted streams.
  - 12:58:05.469 — для ещё одной redacted camera.
  - 12:58:49.988 — `go2rtc.server WRN ... i/o timeout url=rtsp://127.0.0.1:8554/eg_<redacted-c>`.
  - Recovery только в 12:58:54 (через ~90 сек после start) когда HA core позвал `stream_source` → fresh PUT в go2rtc → producer обновился.
- **Root cause:** go2rtc — отдельный процесс, **переживает** HA restart. При HA shutdown remained config со stale URL (operator token expired). После HA start, HA Stream worker (preload_stream) немедленно подключается к `rtsp://127.0.0.1:8554/eg_<id>`, go2rtc активирует ffmpeg producer с устаревшим upstream URL → fail. HA Stream backoff retry (10-30s) → через 1-2 минуты `stream_source` вызывается → A-66 force restart → работает.
- **Impact:** юзер открывает Lovelace в первые 1-2 минуты после restart → видит ошибки/чёрный экран. UX broken на ~60 секунд после cold start.
- **Recommended fix:** proactive go2rtc warmup в `async_added_to_hass`:
  - Для camera с `use_go2rtc=True` и не hidden → schedule async task через `async_call_later(2)` (даём HA core bootstrap).
  - Task делает `await self.coordinator.get_camera_stream(self._id)` + `await self._ensure_go2rtc_stream(url)` → fresh PUT в go2rtc.
  - Если HA Stream worker уже подключился → A-66 `Stream.update_source()` auto-restart его с fresh producer.
- **Trade-off:** +N HTTP к operator при startup (N = visible cameras). На 10 cameras = +10 HTTP в начале (один раз), приемлемо.
- **Test plan:**
  - unit-тест: warmup task scheduled при `async_added_to_hass` (use_go2rtc=True).
  - unit-тест: warmup НЕ запускается для hidden cameras / use_go2rtc=False.
  - integration-тест: после warmup `_ensure_go2rtc_stream` вызван (`_last_src` != None).

### A-68. Concurrent stream_source() для одной camera дублирует HTTP + go2rtc restart

- **Status:** ✅ **RESOLVED** — merged в master (commit `b771ba8`, PR #51). In-flight future-pattern в `Camera.stream_source()`. Если concurrent caller обнаруживает `self._inflight_stream_future is not None` — wait existing future вместо запуска параллельного fetch. Существующая логика вынесена в helper `_fetch_stream_source_impl()`. Future cleared в `finally` блоке → sequential calls после batch делают свежий fetch. Per-instance attr = per-camera dedup. 5 unit-тестов (`tests/test_camera_stream_dedup.py`): concurrent dedup / sequential fresh fetch / exception propagation / per-camera independence / cancellation safety net (P1 follow-up из code-review).
- **Severity:** **P2 (defensive concurrency cleanup)** — снижает thrash на operator API + go2rtc PUT при concurrent callers. Изначально классифицирован P1 UX (предполагалось что fix устранит видимое мигание видео), но production-тест 2026-05-27 показал что мигание имеет **отдельный root cause** — A-68 dedup его не устраняет.
- **Area:** HA Stream / go2rtc integration / API throttling.
- **Evidence (2026-05-27 12:59:21 log):**
  ```
  12:59:21.304 Fetching camera <redacted> stream URL ← запрос #1
  12:59:21.317 Fetching camera <redacted> stream URL ← запрос #2 (через 13 ms!)
  12:59:21.619 Response <redacted> video [200 OK]    ← разные tokens
  12:59:21.668 Response <redacted> video [200 OK]
  ```
  Этот случай — настоящий concurrent dedup. 13 мс ≪ `STREAM_RESTART_INCREMENT` (5 сек минимум для HA Stream retry) → не retry-цепочка, а два независимых caller'а (HA Stream worker + второй источник: Frigate / WebRTC probe / Lovelace card preview / HA Camera snapshot polling).

  Второй паттерн из лога (13:00:14-15, gap=0.88 сек, 2× `forced HA Stream restart`) **ambiguous**: 0.88 сек укладывается в окно retry-after-error, значит может быть следствием отдельного flicker-бага (HA Stream worker retries после `Invalid data found` → fresh `stream_source()` → fresh PUT → fresh restart). На этот паттерн A-68 dedup **не повлияет** (calls sequential, не concurrent).
- **Root cause:** `Camera.stream_source()` может быть вызван конкурентно из нескольких источников (HA Stream worker + Frigate + Lovelace tap + advanced WebRTC requests). Operator возвращает разные URL (fresh tokens каждый раз), поэтому `_last_src != src` → каждый concurrent дубль делает:
  - HTTP к operator
  - PUT в go2rtc
  - `Stream.update_source()` → restart worker
- **Impact:** при активном multi-consumer setup (Frigate motion detection + Lovelace card open + WebRTC) — defensive thrash без пользы (N HTTP вместо 1). С dedup'ом — N-1 HTTP сэкономлено per batch. **Не** фикс видимого «мигание видео после cold start» — у него другой root cause (см. отдельный track investigation, не закрыт).
- **Recommended fix:** in-flight deduplication через future-pattern в `stream_source`:
  ```python
  async def stream_source(self) -> str | None:
      if self._is_hidden():
          return None
      # A-68: dedup concurrent calls
      if self._inflight_stream_future is not None:
          return await self._inflight_stream_future
      fut = asyncio.get_running_loop().create_future()
      self._inflight_stream_future = fut
      try:
          result = await self._fetch_stream_uncached()
          fut.set_result(result)
          return result
      except BaseException as exc:
          fut.set_exception(exc)
          raise
      finally:
          self._inflight_stream_future = None
  ```
  Concurrent вызовы wait-ают первый → получают одинаковый URL → 1 HTTP + 1 PUT + 1 restart. Future-pattern (а не Lock) потому что Lock привёл бы к sequential HTTP, future re-uses single result.
- **Test plan:**
  - unit-тест: 2 concurrent `await stream_source()` → 1 mock HTTP call → оба получают одинаковый URL.
  - unit-тест: после первого finish — следующий call делает свежий HTTP (не stuck cache).
  - unit-тест: если первый бросает exception → второй тоже получает exception (без зависания).

### A-71. Operator forpost session TTL (~30 мин) — long-open video stops без refresh

- **Status:** ✅ **RESOLVED** — merged в master (PR #57, merge commit `aedf2a4`). Root cause = by-design лимит бэкенда (НЕ баг). **Auto-recovery**, три пути ([ADR-0009](../decisions/0009-camera-stream-auto-recovery.md)):
  - **v1 event-driven** — оборачиваем HA Stream update-callback; при `stream.available → False` throttled (`STREAM_RECOVERY_COOLDOWN=30s`) re-fetch свежего URL + `_ensure_go2rtc_stream`/`update_source`. Покрывает камеры с legacy HA Stream worker (**домофоны**).
  - **v2 go2rtc producer-health poll** — `GET /api/streams?src=eg_<id>` каждые `GO2RTC_HEALTH_POLL_INTERVAL=30s`; `bytes_recv` заморожен при `consumers>0` → stall → тот же recovery. Покрывает **go2rtc/WebRTC-only камеры (лифты)**, у которых нет legacy Stream worker.
  - **v3 proactive keep-alive** — каждые `GO2RTC_PROACTIVE_REFRESH_INTERVAL=25 мин` PATCH go2rtc с fresh operator URL **до** TTL hit (только для streams с активными consumers — не нагружаем сеть впустую).
  - **ROOT CAUSE (v3.2 fix, 2026-05-30):** `_go2rtc_upsert_stream` исторически использовал PUT-first. Эмпирически на go2rtc API: **PUT** на existing stream = DESTROY+RECREATE producer (consumers=0), **PATCH** = idempotent update (producer survives). Переключение порядка → PATCH-first решает catastrophic disruption WebRTC peers при каждом refresh.
  - **Прод-верификация v3.2 (2026-05-30 02:58→04:18):** 4 successful proactive cycles, peaceful (bytes_recv растут непрерывно, consumers сохраняются). Timestamp discontinuity (DTS jump между producers) — только 1 раз на cold-start, после стабилизации pipeline transitions проходят smoothly.
  - 20 unit-тестов (`tests/test_camera_auto_recovery.py`).
- **2026-07-16 extension:** A-71 остаётся закрыт для active-consumer recovery. Отдельный idle external-RTSP gap и новый per-entry writer трекаются как [A-96](#a-96-внешний-rtsp-после-простоя-требует-предварительного-открытия-камеры-в-ha) / [ADR-0014](../decisions/0014-go2rtc-stream-manager.md); live acceptance нового пути не заменяет историческую прод-верификацию A-71.
- **Severity:** **P2 (UX, by-design)**: видео останавливается через ~30 мин непрерывного просмотра. **Оригинальное приложение «Мой Дом» ведёт себя идентично** (зависает примерно через те же полчаса) — это архитектурный лимит бэкенда оператора, исходящего из того, что лайв не смотрят так долго. Помогает ручное переоткрытие карточки (= reopen в приложении).
- **Area:** HA Stream lifecycle / go2rtc producer / operator forpost session.
- **Symptom (user-reported 2026-05-27):** «долго открытое видео перестаёт воспроизводиться» — frozen / чёрный экран.
- **Evidence (`...2026-05-27T14-58-18.200Z.log`):**
  - Camera Подъезд (`<redacted>`): **16×** `Error demuxing stream while finding first packet (Operation timed out, rtsp://127.0.0.1:8554/eg_<redacted>)` непрерывно **20:34:30 → 20:54:23** (~20 мин) — **без единого** `Fetching camera <redacted> stream URL` в этом окне (refresh не происходит).
  - go2rtc producer: `error=EOF url=ffmpeg:elektronny_gorod_..._camera_<id>` (апстрим оператора закончил поток) + `i/o timeout url=rtsp://127.0.0.1:8554/eg_<id>` (consumers не получают пакетов).
  - **Чистый TTL** (по последнему раунду обновления, без загрязнения многократными reload): PUT **21:25:14** → first error **21:55:19** = **30:05** для трёх камер (минтились вместе → умерли вместе).
  - HAR (`session_MyHome_25-05.har`): `data.URL` = `https://forpost-N.novotelecom.ru:18081/rtsp/a<NNNNNN>/<token>/d=1` — **expiry в URL отсутствует**, TTL чисто серверный; сессия `a<NNNNNN>` минтится заново на каждый `/video`.
- **Root cause (causal chain):**
  1. `Camera.stream_source()` вызывается HA **один раз** при старте Stream worker'а → тянет operator URL (forpost session TTL ~30 мин) → PUT go2rtc.
  2. Worker держит соединение постоянно (preload / continuous consume).
  3. Через ~30 мин forpost закрывает сессию → go2rtc ffmpeg producer ловит EOF → авто-restart на **тот же** (уже мёртвый) URL → reconnect storm.
  4. `_ensure_go2rtc_stream` (единственный refresh source) вызывается **только** из `stream_source()`; HA повторно его не зовёт → URL не обновляется.
  5. HA Stream worker → «finding first packet timed out» → retry-backoff навсегда. Видео встало до ручного переоткрытия (fresh `stream_source()`).
- **Связь:** это и есть root cause, который искали [A-66](project-audit.md) и informal A-69/A-70 (PR #44-46, #52-53 — закрыты без устойчивого фикса). A-66 `Stream.update_source()` помогает **только** когда `stream_source()` повторно вызван; в long-open сценарии он не вызывается. [A-68](project-audit.md) dedup ортогонален.
- **TTL не читается клиентом и не нужен точно.** В URL нет expiry-поля; точное значение (~30 мин) не влияет на решение — это известный лимит бэкенда, воспроизводимый и в оригинальном приложении. Поэтому **active diagnostic patch (измерение TTL) не делается** — измерять нечего, мы уже знаем поведение.
- **Решение = design tradeoff (ADR-0009).** Конфликт с принципом [mirror-app-behavior]: интеграция воспроизводит приложение, а приложение **намеренно** даёт зависнуть. Рассмотренные варианты:
  - **Вариант 0 — pure mirror:** ничего не «чинить». Отклонён (HA-сценарии долгого просмотра ломаются сильнее, чем в мобильном приложении).
  - ✅ **Вариант 1 — auto-recovery (мягкая deviation) — ВЫБРАН:** при детекте stall (`stream.available → False`) автоматически дёрнуть свежий `stream_source()` — это **те же API-вызовы**, что делает приложение при reopen, просто автоматически. Не выдумывает новых эндпоинтов. См. [ADR-0009](../decisions/0009-camera-stream-auto-recovery.md).
  - **Вариант 2 — proactive keep-alive (полная deviation):** фоновый refresh каждые `T < TTL`. Отклонён как primary (паттерн, которого в приложении нет; лишние HTTP). Возможное будущее расширение для WebRTC-only.
- **Secondary:** [api.py:query_camera_stream](../../custom_components/elektronny_gorod/api.py#L343) `except Exception: return None` глотает бизнес-ошибку `Error != null` при HTTP 200 (см. api-reference §video) — маскирует диагностику истечения.

### A-77. HA Stream worker DTS discontinuity при producer restart

- **Status:** 🟡 **KNOWN limitation** (документирована в [ADR-0009 §v3+v3.2 Known limitation](../decisions/0009-camera-stream-auto-recovery.md) и [A-71](#a-71-operator-forpost-session-ttl-30-мин--long-open-video-stops-без-refresh)). Reactive workaround работает (v1 ловит и recovery'ит) — не блокер.
- **Severity:** **P3 (UX cosmetic)** — ~5 секунд gap в видео раз на cold-start cycle. Data loss нет, не блокирует UX надолго.
- **Area:** HA Stream / go2rtc producer transition.
- **Evidence (прод-лог 2026-05-30 03:04, после первого natural EOF):**
  ```
  03:04:26.610 ERROR (stream_worker) podezd_2: Timestamp discontinuity
     detected: last dts = 161820000, dts = 308832340
  03:04:27.437 ERROR (stream_worker) kalitka_2: ... last dts = 79306125,
     dts = 3652483608
  03:04:27.505 ERROR (stream_worker) kalitka_1: ... last dts = 79297362,
     dts = 2820243242
  03:04:30.559 ERROR (stream_worker) lift_pas_1: ... last dts = 161398890,
     dts = 1172830309
  ```
  4 камеры разом при **первом** natural EOF (~30 мин после cold-start). Subsequent cycles (03:23, 03:48, 04:13) прошли БЕЗ Timestamp discontinuity — pipeline стабилизировался.
- **Root cause:** go2rtc producer (ffmpeg к operator) при перезапуске начинает с свежих DTS (PTS/DTS обычно с нуля или с offset). HA Stream worker (тоже ffmpeg внутри) видит резкий jump DTS и считает это stream corruption — exits с `StreamWorkerError`. Это **fundamental HA Stream behavior**, не bug нашей интеграции.
- **Impact:** только при **первом** EOF после cold-start; subsequent producer restarts smooth (наблюдено в прод). v1 reactive recovery (`stream.available → False` callback) ловит worker error → fresh fetch + `update_source()` → restart worker → новый DTS baseline. **Gap ~5 сек**, потом OK.
- **Why subsequent transitions smooth (гипотеза):** после первого force restart worker pipeline переустанавливается с новой baseline. Дальнейшие EOF/restart cycles в пределах того же session-семейства держат DTS в близкой области. Точная динамика — не проверена, требует отдельной DIAG-сессии.
- **Mitigation (текущая):** v1 callback ловит и recovery'ит. Acceptable UX для большинства пользователей.
- **Recommended fix (если станет приоритетным — не в этом цикле):**
  - **Option A:** `ffmpeg:URL#input=-fflags +igndts+discardcorrupt#video=copy` в go2rtc source spec — ffmpeg игнорирует DTS jumps. Может иметь side effects на latency calculations / sync video+audio.
  - **Option B:** `ffmpeg:URL#input=-fflags +genpts` — regenerate PTS. Аналогично.
  - **Option C (изящный):** trigger producer restart по таймеру (контролируемо) *до* natural EOF, в момент когда уже есть будущий PATCH с новым URL — pipeline войдёт в "restarted" режим до того как настоящий EOF придёт. Тонкий код.
- **Trade-off отказа от fix:** один моргание ~5 сек раз на cold-start (приемлемо). Возможна жалоба от пользователя с критическим setup (recording, NVR pipeline) — тогда выбираем Option A.
- **Test plan:** прод-метрика — частота `Timestamp discontinuity` errors на стабильно работающей инсталляции (норма: 0-2/день после первого cold-start).
- **Связь:** [A-66](#a-66-go2rtc-stale-producer-url-после-long-idle--revert-a-63) (force restart механизм), [A-71](#a-71-operator-forpost-session-ttl-30-мин--long-open-video-stops-без-refresh) (auto-recovery архитектура), [ADR-0009](../decisions/0009-camera-stream-auto-recovery.md).

### A-78. Options flow — нельзя очистить go2rtc creds (voluptuous default back-fill)

- **Status:** ✅ **RESOLVED** — merged в master (PR #58, merge commit `0ae029d`).
- **Severity:** **P2 (UX-baked silent corruption — юзер думает «save успешен», а данные не меняются).**
- **Area:** `config_flow.py:OptionsFlowHandler.async_step_init` (schema construction), `go2rtc.py:validate_go2rtc` (UX-улучшение для 401).
- **Symptom:** Юзер открывает «Настройки go2rtc», очищает поля username/password, нажимает «Сохранить» — форма показывает «Параметры успешно сохранены», но при следующем открытии options creds **снова на месте**.
- **Evidence (production storage снимок 2026-05-30):** Юзер репортил bug; SSH'нул на сервер, посмотрел `/opt/homeassistant/.storage/core.config_entries`:
  ```
  "options": {
    "go2rtc_username": "admin",
    "go2rtc_password": "[REDACTED]",
    ...
  }
  ```
  Хотя юзер только что «сохранил» с пустыми полями.
- **Root cause (real, доказан unit-test'ом):** schema использовала `vol.Optional(KEY, default=str(old_value)): str` — это HA frontend омит пустые Optional поля при submit → voluptuous подставляет **default обратно** → user_input получает старое значение → save «успешен» без изменений. Документировано HA: «The default value is used if the user leaves the field empty» — это и есть наш сценарий. Изначально я диагностировал bug как «validate_go2rtc мапил 401 на unreachable» — это была ВТОРИЧНАЯ проблема (юзер видел misleading error). Реальный root cause обнаружен только когда юзер сказал «save проходит успешно» — это противоречило моей первой гипотезе.
- **Fix:** канонический HA pattern `add_suggested_values_to_schema`:
  ```python
  schema = vol.Schema({
      vol.Optional(CONF_GO2RTC_USERNAME): str,  # ← НЕТ default
      vol.Optional(CONF_GO2RTC_PASSWORD): str,
  })
  return self.async_show_form(
      step_id="init",
      data_schema=self.add_suggested_values_to_schema(
          schema, {CONF_GO2RTC_USERNAME: old, CONF_GO2RTC_PASSWORD: old}
      ),
  )
  ```
  Подсказка показывает текущие creds в UI, но empty submit остаётся empty. Плюс улучшен 401 detection в `validate_go2rtc` (отдельный `go2rtc_auth_failed` error code).
- **Regression-guard:** 3 unit-теста в `tests/test_options_flow_clear_creds.py`:
  - `test_clear_creds_when_use_go2rtc_off` — clear creds + uncheck = save empty (этот тест **FAIL без fix**).
  - `test_clear_creds_with_use_go2rtc_on_shows_auth_error` — UX для забывших unchecking.
  - `test_change_creds_to_new_values` — happy path смены.
- **Lesson learned:** при diagnose UX-багов **читай реальное persistent state** (HA storage, БД), не только UI feedback. Юзер сказал «creds не очищаются» — моя первая гипотеза была про validation block (logically valid, но не root cause). SSH'нув на сервер за 1 запрос и посмотрев `core.config_entries.json`, увидел что save реально проходит — это сразу указало на schema/voluptuous как настоящего виновника.


### A-79. validate_go2rtc — нет TCP-probe RTSP-порта

- **Status:** ✅ **RESOLVED** — feat/g7-rtsp-probe-and-tests.
- **Severity:** **P3 (UX-улучшение валидации; не блокирует работу).**
- **Area:** `go2rtc.py:validate_go2rtc` (новая фаза probe), `tests/test_go2rtc_validate.py`, `tests/test_go2rtc_upsert.py`.
- **Symptom:** До фикса: HTTP API go2rtc успешно валидируется, юзер жмёт «Сохранить» — а RTSP-порт `8554` закрыт (firewall, иной bind-address, go2rtc собран без RTSP). Юзер обнаруживает проблему только когда камера не воспроизводится — нет привязки причины к config-flow шагу.
- **Evidence:** аудит интеграции go2rtc-конфигурации (G-1..G-9 review по issue #29). HTTP probe покрывает только `/api` и `/api/streams`, RTSP-listener не проверяется ни разу.
- **Fix:** после успешного HTTP-чека делаем `asyncio.open_connection (rtsp_host, 8554)` с timeout 3с. При неудаче возвращаем отдельный error key `go2rtc_rtsp_port_closed` с понятным сообщением (firewall / bind-address / RTSP-support).
- **Regression-guard:** 39 unit-тестов в `tests/test_go2rtc_validate.py`
  + `tests/test_go2rtc_upsert.py` — first direct unit coverage для `validate_go2rtc` / `_go2rtc_upsert_stream` / `cleanup_go2rtc_stream` (раньше тестировались только через options-flow mock или camera integration). Закрывает также **G-9** из go2rtc-аудита.
- **Lesson learned:** при добавлении конфигурации с разделёнными транспортами (HTTP API + RTSP) — валидировать **каждый** транспорт отдельно. HTTP success ≠ RTSP success.

### A-80. FCM-приём вызова — «серая зона» приватных API Google + новая зависимость

- **Status:** 🟡 **KNOWN RISK / accepted tech-debt** (зафиксирован при реализации события вызова, [ADR-0011](../decisions/0011-doorbell-fcm-channel.md)). Не баг и не задача «исправить» — задокументированный риск с уже встроенным митигатором (graceful degradation).
- **Severity:** P2 (надёжность фичи, не блокер интеграции).
- **Area:** `fcm.py` (`DoorbellFcmListener`), `manifest.json:requirements`.
- **Risk 1 — приватные API Google.** Серверный приём FCM без Android-устройства опирается на **недокументированные приватные API** (checkin / register / MTalk). Google уже ломал их (20.06.2024 — «умерли» старые версии всех библиотек). Долгосрочных гарантий нет: «работает, пока работает».
- **Risk 2 — новая зависимость `firebase-messaging>=0.4.5`** (тянет protobuf / http_ece / cryptography). Раньше `requirements` был пуст (всё из HA core) — теперь интеграция имеет внешний pip-deps.
- **Field evidence 2026-08-10 (первичный симптом):** пользовательский production-report показал, что `firebase-messaging` завершает `FcmPushClient` на отдельном encrypted push с `binascii.Error: Incorrect padding`. Первоначальная гипотеза про отсутствующий Base64URL padding была неполной и заменена DIAG-evidence 2026-08-13 ниже; upstream PR #37 сам по себе production-формат оператора не закрывает.
- **Field evidence 2026-08-13 (DIAG-проба на проде):** истинная форма дефекта — не padding, а неразобранный список параметров. Оператор перешёл на VAPID, и `crypto-key` приходит как `dh=<87>; p256ecdsa=<87>`, тогда как библиотека срезает префикс по позиции (`[3:]` / `[5:]`, `fcmpushclient.py:425-426`). Остаток декодируется в 137 байт вместо 65 → `ValueError: Invalid EC key.` Апстрим этой формы не покрывает: в PR #37 разбор `;`-параметров **снят автором как спекулятивный** («never saw `;`-parameters»), а [issue #42](https://github.com/sdb9696/firebase-messaging/issues/42) предлагает `removeprefix("dh=")` — на нашем заголовке это оставляет хвост `; p256ecdsa=…` и не помогает. Per-message изоляция из PR #37 сняла бы падение, но ACK отправляется только при штатном возврате `_handle_data_message` (`fcmpushclient.py:605-608`), поэтому пуш о вызове был бы подтверждён и **молча потерян**. Наша нормализация заголовков в `fcm.py` выбирает сегмент по метке независимо от позиции; проверено на проде 2026-08-13.
- **Risk 3 — ToS.** Эмуляция клиента приложения формально не «официально поддержана» (как и весь mirror-app-подход, ADR-0006).
- **Mitigation:** весь FCM-флоу под graceful degradation — остальная интеграция (polling-данные) работает, `async_setup_entry` не падает. После merge PR #78 повторные фатальные остановки ограничены per-entry circuit breaker: одна контрольная попытка, затем автоматические пробы через 15 минут / 1 час / 6 часов / 24 часа и persistent Repairs warning. Логика изолирована в `fcm.py` за интерфейсом `SIGNAL_DOORBELL`; один проблемный аккаунт не влияет на остальные.
- **Watch:** lower bound `0.4.5` гарантирует проверенный shared-session API, а более новые upstream releases могут быть выбраны при чистой установке или повторном разрешении зависимости. Уже установленная `0.4.5` проактивно не обновляется: для гарантированной доставки root fix из PR #37 потребуется поднять minimum до версии с исправлением. Диапазон сохраняет риск несовместимого future release; после обновления нужен regression/live check FCM lifecycle.

### A-81. Приём вызова домофона по SIP + показ экрана вызова (фундамент two-way audio)

- **Status:** ✅ **RESOLVED** — реализация находится в master (включена в историю, влитую PR #69); точная pre-answer модель дополнительно подтверждена A-91.
- **Severity:** P1 (real-time path для домофонных звонков — двусторонний звук).
- **Area:** `sip/` (новый пакет, 14 модулей включая `bridge.py` и `uplink.py`), `call_camera.py` (новый), `api.mint_sip_device`, `services.yaml` (`answer` / `hangup`), `const.py:DOORBELL_CALL_WINDOW_FALLBACK_SEC`, `_logging.py:SENSITIVE_KEYS` (+`realm`), `go2rtc.py` (`upsert_audio_stream` / `remove_audio_stream`).
- **Что доставлено:** приём активного вызова домофона + downlink-вывод звука + показ экрана вызова. Модель **register-on-ring (ADR-0012, held-short-window)**: по FCM `CALL_INCOMING` (до нажатия «Ответить») минтит SIP-креды → `REGISTER` (Expires=30, проприет. push-params) → держит форкнутый сервером `INVITE` (100 Trying); по нажатию «Ответить» → `200 OK` (локальный SDP, G.711, без STUN/ICE/SRTP) → RTP-latching. SIP `CANCEL` (панель сбросила) → `487` + мгновенный dismiss экрана. Подробности — в [`call-answer-model.md`](../features/intercom-two-way-audio/call-answer-model.md)
  + [ADR-0012](../decisions/0012-register-on-ring.md).
- **Evidence:** полный Android PCAP 2026-07-13: три вызова подряд дали `REGISTER → INVITE → 100 Trying`; два held около 24с до `CANCEL`/`603`, один принят `200 OK` и перешёл в RTP. Production REGISTER теперь зеркалит Contact приложения (`Call-Id` из FCM, без лишнего `transport` parameter) и `Accept: application/sdp`. Suite **392 passed**.
- **Scope текущего master:** приём вызова (register-on-ring/ADR-0012) + **downlink-вывод звука гостя** (`sip/bridge.py` `AudioBridge`) + показ экрана вызова (`call_camera.py`) + **uplink-микрофон** через HA-WebSocket → `UplinkSink` → SIP-RTP (ADR-0013/A-85).
- **Deferred (из code-review, by-design на этом слайсе):**
  1. **A-21 layered timeout.** `mint_sip_device` латентно-критичен (REGISTER должен опередить INVITE) — обёрнут точечным `asyncio.timeout(8с)` в `call_controller.py` (`_MINT_TIMEOUT_SEC`). Shared `HTTP` дополнительно применяет глобальные REST/binary `ClientTimeout`; в [A-21](#a-21-нет-timeoutretrybackoff) остаётся только retry/backoff для идемпотентных GET.
  2. **Single concurrent call (by-design ограничение слайса).** Фиксированные порты SIP/RTP + модель **first-answer-wins** → один активный разговор одновременно. Guard в `call_controller.py` (два concurrent answer создали бы 2 `SipManager` на фикс-портах). Снятие ограничения (динамические порты / пул) — будущий слайс, не блокер.
- **Связанные findings:** [A-49](#a-49-sip-credentials-endpoint-не-используется) (`sipdevices` endpoint — теперь используется), [A-58](#a-58-real-time-event-delivery-resolved-durable-rest-history-remains) / [A-54](#a-54-fcm-канал-и-subscribernotifications--реализован-как-канал-события-вызова) (FCM-канал вызова — триггер для answer), [A-80](#a-80-fcm-приём-вызова--серая-зона-приватных-api-google--новая-зависимость) (та же mirror-app серая зона + push-params).
- **Контракт безопасности:** SIP `realm` (`{ac_id}.intercom.{operator}.ru` — содержит acId, парный к SIP-паролю) добавлен в `SENSITIVE_KEYS`; SIP login/password не логируются (no-secret-logs rule).

### A-86. FCM push-receiver умирает или зацикливает watchdog-восстановление

- **Status:** ✅ **RESOLVED** — исходная молчаливая смерть исправлена через **PR #66**; ограничение watchdog-цикла, конечный dependency fuse и нормализация Web Push headers по production evidence влиты через **PR #78** (merge `8b53fc4`).
- **Severity:** P1 (вызовы домофона молча перестают приходить — пропущенные звонки, статус интеграции при этом `loaded`, юзер не узнаёт).
- **Area:** `fcm.py` (`DoorbellFcmListener`: `_async_connect` / `_async_watchdog` / `_async_disconnect` / `async_stop`).
- **Симптом:** прод 2026-06-24 после сетевого блипа (работы с роутингом) — `firebase_messaging.fcmpushclient: Shutting down push receiver due to 3 sequential errors of type ErrorType.CONNECTION`; далее FCM-сокет мёртв, `CALL_INCOMING`-пуши не приходят, переподнятия нет.
- **Новый симптом 2026-08-10:** при `Incorrect padding` библиотека завершает клиент, двухминутный watchdog создаёт новый, а тот снова попадает в фатальную ошибку. Цикл повторяется для каждого затронутого config entry и может раздувать журнал Home Assistant до гигабайт.
- **Новый симптом 2026-08-12 (вторая форма production-инцидента):** Home Assistant подвисает, а в журнал уходит один и тот же traceback `_listen → _receive_msg → readexactly → raise self._exception` с растущим числом повторяющихся фреймов. Это **не** тот путь, который закрывал circuit breaker: клиент не остановлен, `run_state` циклически возвращается в `STARTED`, поэтому двухминутный watchdog видит здоровый receiver и никогда не размыкает circuit.
- **Исходный root cause (confirmed):** `FcmPushClientConfig.abort_on_sequential_error_count` по умолчанию `3` → библиотека выключает receiver навсегда после 3 ошибок подряд. `async_start` был fire-and-forget — контроля живости нет → молчаливая смерть.
- **Root cause второй формы (confirmed source inspection, firebase-messaging 0.4.5):** causal chain — `abort_on_sequential_error_count=None` → условие в `_try_increment_error_count` (`fcmpushclient.py:568`) всегда ложно → `_terminate()` недостижим → цикл `while self.do_listen` в `_listen` перечитывает мёртвый `StreamReader`, чей `_exception` перевыбрасывается тем же объектом и накапливает фреймы → `_logger.exception` печатает растущий traceback на каждой итерации в общем event loop → HA голодает, стоимость форматирования растёт квадратично. Наш watchdog слеп к этому состоянию, потому что `is_started()` — это `run_state == STARTED` (`fcmpushclient.py:790`), а `run_state` возвращается в `STARTED` после каждого успешного login (`fcmpushclient.py:600`). Иначе говоря, снятый предохранитель библиотеки был необходимым условием обеих форм инцидента.
- **Controlled reproduce (2026-08-13, прод):** `mtalk.google.com` намеренно заблокирован пользовательским правилом на роутере (AdGuard), чтобы проверить механизм на живой системе. Полученная последовательность точно соответствует проекту:

  ```
  08:43:40  FCM doorbell listener запущен
  08:43:45 … 08:45:35  5 × "Could not connected to MCS endpoint … [Errno -3]"
                       (паузы 3→12→27→48→75 с — start_seconds_before_retry_connect × n²)
  08:46:50  "Unable to connect to MCS endpoint after 5 tries, aborting"  ← _terminate()
  08:47:40  "FCM: push-receiver неактивен — выполняю одну попытку восстановления"  ← тик 2, SUSPECT
  08:47:41  FCM doorbell listener запущен                                ← VERIFYING
  08:47:46 … 08:49:36  ещё 5 × той же ошибки
  08:49:40  "частые попытки восстановления приостановлены"               ← тик 3, OPEN + Repairs
  --- блокировка снята ---
  09:05:40  "FCM: выполняю пробную попытку восстановления"                ← первый тик после дедлайна 09:04:40
  09:05:41  FCM doorbell listener запущен                                 ← VERIFYING
  09:07:40  "FCM: push-receiver восстановлен"                             ← HEALTHY, Repairs снят, backoff сброшен
  ```

  Три watchdog-тика по 2 минуты, ровно две попытки восстановления, затем пауза; Repairs issue отрисован с именем затронутого аккаунта. Ключевая строка — `aborting` в 08:46:50: это и есть `_terminate()`, недостижимый при `abort_on_sequential_error_count=None`. После снятия блокировки проба ушла на первом тике после дедлайна, а circuit закрылся только на следующем тике — «запущен» сам по себе подтверждением не считается. Эксперимент покрывает обе стороны state machine и подтверждает causal chain выше не только source inspection'ом, но и воспроизведением; за 6 минут degraded-состояния библиотека выдала 11 ERROR-строк вместо неограниченного потока.
- **Fix второй формы:** `abort_on_sequential_error_count` возвращён к конечному значению (`FCM_ABORT_AFTER_ERRORS = 3`). Причина, по которой его сняли в 2026-06-24 («receiver умирает молча»), устранена PR #78: мёртвого клиента теперь поднимает watchdog, частоту ограничивает circuit breaker, а пользователя извещает Repairs. Ложных срабатываний на живом сокете нет: `_reset_error_count(CONNECTION)` вызывается в `_handle_message` (`fcmpushclient.py:619`) после раннего `return` для `LoginResponse`, поэтому счётчик обнуляют только реальные data/heartbeat-сообщения — а они идут каждые 10–20 с (`server_heartbeat_interval` / `client_heartbeat_interval`).
- **Fix:** один двухминутный watchdog сохранён, восстановление конечное per entry: `HEALTHY → SUSPECT → VERIFYING → OPEN`; scheduled probe также возвращает listener в общий `VERIFYING`. Первая inactive-проверка наблюдает, вторая делает ровно один disconnect/connect, следующая неудача останавливает клиент. OPEN не создаёт отдельный timer/task и использует тот же watchdog для проб 15m → 1h → 6h → 24h (далее 24h). Persistent Repairs issue удаляется только после подтверждённого healthy-тика либо удаления entry; reload даёт немедленную новую попытку. Состояние и issue ID изолированы по `entry_id`, в Store/config entry ничего не пишется. Startup/watchdog/unload сериализованы per-entry lock; stop во время check-in или operator bind не запускает client и не вызывает несовместимый dependency `stop()` до start. Ошибка `stop()` started-client сохраняет ссылку, а config-entry unload возвращает failure, поэтому reload не создаёт replacement. Owner claim и сетевой start происходят после последнего fallible setup-await. Если прежний owner не остановился, entry всё равно загружается: только realtime FCM остаётся degraded с Repairs, без HA setup-retry loop и повторных warning каждые ~80с. Removal после failed unload повторяет stop retained owner; повторный failure сохраняет ownership, HA требует restart, поздние callbacks игнорируются. FCM использует shared HA aiohttp session; Repairs называет затронутый entry. Дублирование title (resident name + account ID) в persistent Repairs принято как P3 UX/privacy trade-off без расширения authenticated HA audience; обязательный control — redaction `title` в user-shared diagnostics. См. [`security.md#S-23`](security.md#s-23-config-entry-title-в-persistent-fcm-repairs).
- **Evidence:** focused FCM/removal suite — **43 passed**: state transitions, capped backoff, quiet OPEN, named Repairs lifecycle, multi-account isolation, shared session, no-secret output, pre-start cleanup, failed-unload/setup-unwind ownership/degraded-setup/removal guards, late-callback suppression и детерминированные startup/unload races. Свежий full-suite baseline после ребейза фиксируется в `docs/testing/strategy.md`.
- **Связь:** [ADR-0011](../decisions/0011-doorbell-fcm-channel.md) (FCM-канал вызова).

### A-87. Фаза вызова залипает в `ringing`/`ended` без FCM `ended` (ring-таймаут)

- **Status:** ✅ **RESOLVED** — merged PR #68 (`feat/intercom-call-ui`, merge `424cd1a`). Bug-fix. Root cause подтверждён runtime-evidence (прод logbook/logger 2026-07-06).
- **Severity:** P2 (карточка/сенсор показывают фантомный «Входящий вызов» бесконечно; статус интеграции `loaded`, реального звонка нет).
- **Area:** `sip/call_controller.py` (`handle_signal` / `_emit_call_state` / `_schedule_ring_timeout` / `_on_ring_expired` / `_schedule_idle_reset`).
- **Симптом:** прод 2026-07-06 — `sensor.*_call_state` двух домофонов застряли: один в `ringing`, другой в `ended` (одинаковый `last_changed` = момент старта HA). В logbook у застрявшего — единственное событие `→ ringing`, больше ничего.
- **Root cause (confirmed):** контроллер держит `ringing` до FCM `ended`, а страховочный release (`_schedule_hold_timeout`) ставится **только** при поднятом SIP-hold (`held=True`). В degrade (held не поднялся), при неотвеченном звонке без `CALL_END`, и при **реплее протухшей FCM-очереди после рестарта HA** (звонок пришёл во время downtime → `CALL_INCOMING` доставлен на старте, парный `CALL_END` — нет) фаза `ringing` не имеет таймаута. Плюс терминалы `ended`/`error` не возвращались в `idle`.
- **Fix:** (1) **ring-таймаут окна ответа** — на `ring` таймер до `call_invalidated`-дедлайна + грейс; если к нему всё ещё `ringing` → авто- `ended` (+ release держимого). (2) **guard протухшего `ring`** — если дедлайн окна ответа уже в прошлом, фаза `ringing` не публикуется. (3) **возврат терминала** — `ended`/`error` через `_IDLE_RESET_SEC` (~6с) сбрасываются в `idle`; отменяется новым `ring`/фазой.
- **Evidence:** прод logbook (`kalitka_2_call_state` — единственное `→ ringing` 20:34:43) + сверка кода (`_schedule_hold_timeout` под `held=True`). 6 тестов `test_sip_call_controller.py` (ring-таймаут expiry/noop-after-answer/schedule, протухший ring, ended→idle, new-ring отменяет idle-reset) + `test_event.py` (drain/cancel loop-таймеров call_controller после A-72). 367 тестов зелёные.
- **Связь:** [ADR-0011](../decisions/0011-doorbell-fcm-channel.md) (FCM-канал), [ADR-0012](../decisions/0012-register-on-ring.md) (register-on-ring / окно).

### A-85. Uplink-микрофон — говорить гостю (завершение two-way audio, ADR-0013)

- **Status:** ✅ **RESOLVED** — реализация находится в master (включена в историю, влитую PR #69). LIVE-подтверждено в проде **2026-06-24**: микрофон браузера дошёл до домофона, пользователь слышал себя у двери.
- **Severity:** P1 (закрывает двусторонний звук — последний хоп over A-81 downlink).
- **Area:** `uplink_ws.py` (новый — WS-команда + регистрация Lovelace-карты), `sip/uplink.py` (`UplinkSink`: микрофон-PCM → resample 8к → G.711-кадры), `sip/rtp.py` (дрейф-компенсированный пейсинг `run_uplink`), `sip/call_controller.py` (`feed_uplink` + lifecycle `UplinkSink`, `uplink_provider ← sink.next_frame`), `sip/manager.py` (`uplink_provider`), `www/eg-intercom-mic-card.js` (Lovelace-карта `getUserMedia` → HA-WS).
- **Что доставлено (механизм #1 — HA WebSocket binary-audio, ADR-0013):** своя Lovelace-карта `getUserMedia` → Int16 PCM по авторизованному HA-WebSocket (`elektronny_gorod/intercom_uplink`, `async_register_binary_handler`) → `DoorbellCallController.feed_uplink` → `UplinkSink` → resample/G.711 → `SipManager.uplink_provider` → дрейф-компенсированный RTP-uplink в домофон. **Без go2rtc/TURN/новых зависимостей** (`audioop-lts` уже есть; pure-Python).
- **Evidence:** loopback-самотест (синтетический тон через `UplinkSink`-логику → RTP → декод) — дрейф пейсинга **3мс / 9с**, **0 провалов**, тон цел; дрейф-фикс `rtp.py:run_uplink` устранил заикания (наивный `asyncio.sleep(0.02)` копил ~12% дрейфа → саттурация буфера → drop-кадры). Подробности — [ADR-0013](../decisions/0013-uplink-mic-transport.md) §Decision + research FINDINGS §D-audio-variants.
- **Отвергнутые варианты (эмпирически, не догадки):** #2 go2rtc WHIP-pull (нужен стрим-таргет/yaml + TURN на 4G), #3 go2rtc exec-backchannel (`exec:#backchannel=1` заблокирован через REST на Frigate-go2rtc + upstream-баги
  + TURN), #4 aiortc (конфликт `av<17` vs HA `av==17.0.1`, нет колёс armv7l). Пробы — `research/intercom-call-probe/` (scaffolding для будущего сравнения, не в проде).
- **Известные ограничения / accepted-risk:**
  1. **S-UP-01 (accept-risk, документировано).** Uplink-команда доверяет **всем** authenticated HA-юзерам — любой авторизованный HA-юзер может «говорить» в активный вызов. Паттерн **зеркалит HA voice-assistant** (тот же авторизованный WS, что весь UI); окно вызова эфемерно (~120с). Guard **не добавляется** by-design — см. [`security.md#S-19`](security.md).
  2. **P2-2 (multi-call selection недетерминирован).** При нескольких активных контроллерах WS-команда выбирает контроллер недетерминированно (single concurrent call — by-design ограничение слайса, см. A-81 deferred §2).
  3. **Area-B P3-1 (LAN-exposure downlink-аудио).** `AudioBridge` биндит `0.0.0.0` на порту от ОС ([A-160](#a-160-аудио-мост-не-поднимается-фиксированный-порт-40020-занят-исходящим-соединением)) для доступа go2rtc по LAN — эфемерно на время вызова, by-design. См. [`security.md#S-19`](security.md).
- **Deferred (polish, Slice 2b):** явная `stop`-команда (handler-слоты idle-копятся при многократном toggle в одной сессии — митигирован card-side кэшем подписки, не утечка данных, S-UP-02); hands-free (непрерывный поток, джиттер-буфер, UX mic-toggle).
- **Связанные findings:** [A-81](#a-81-приём-вызова-домофона-по-sip--показ-экрана-вызова-фундамент-two-way-audio) (downlink + приём вызова — фундамент, поверх которого строится uplink), [A-49](#a-49-sip-credentials-endpoint-не-используется) (`sipdevices`), [A-80](#a-80-fcm-приём-вызова--серая-зона-приватных-api-google--новая-зависимость) (mirror-app серая зона).

## Findings из рефактор-оценки camera.py / go2rtc.py (2026-06-23)

> Источник — code-reviewer-оценка `camera.py` (773 строки, god-class на
> 5 ответственностей, накоплен за 3 итерации A-71 v1/v2/v3) + `go2rtc.py`
> на тех-долг (2026-06-23). Главный вывод: go2rtc REST-логика размазана между
> модулями (upsert/src в `camera.py`, validate/cleanup в `go2rtc.py`, 3 копии
> auth-header). Оба finding-а ниже — **тех-долг (maintainability), не bug** —
> low-priority backlog, **не блокируют** аудио-фичу (two-way audio).
>
> **Reconciliation 2026-07-16:** [ADR-0014](../decisions/0014-go2rtc-stream-manager.md)
> довёл консолидацию ordinary operator-camera path: `Go2RtcClient`
> владеет HTTP/RTSP transport, `CameraStreamManager` — write/lifecycle,
> `camera.py` — HA triggers. Поэтому A-82 resolved в master через PR #71; A-83
> остаётся intentional backlog, A-84 только partially mitigated до
> live persistence check. Security status ведётся отдельно в `security.md`.

### A-82. go2rtc-transport в `ElektronnyGorodCamera` не вынесен в go2rtc-клиент

- **Status:** ✅ **RESOLVED** — PR #71, merge commit `bf5ba9b`. Live external-RTSP acceptance отдельно трекается в A-96.
- **Severity:** **P3 (maintainability)** — не bug, поведение корректно.
- **Area:** `camera.py` (god-class на 5 ответственностей), `go2rtc.py`.
- **Implementation evidence:** `go2rtc.py:Go2RtcClient` владеет list/get/PATCH/DELETE, auth headers и RTSP URL; `stream_manager.py` владеет operator-camera write/lifecycle. `camera.py` сохраняет только HA-specific wrappers/triggers и не делает go2rtc HTTP.
- **Tests:** `test_go2rtc_client.py`, `test_stream_manager*.py`, `test_camera_auto_recovery.py`, `test_camera_call_video_rtsp.py`.
- **Merge reconciliation:** transport/write ownership находится в `master`; live-сценарии A-96 приняты владельцем и больше не блокируют release readiness.

### A-83. Auto-recovery state machine (A-71) не выделена в отдельный helper

- **Status:** 🔴 **OPEN / backlog (low-priority, tech-debt)**.
- **Severity:** **P3 (maintainability)** — не bug; код работает в проде (ADR-0009, прод-верификация v3.2).
- **Area:** `camera.py` (`_on_stream_state_change`, `_async_recover_stream`, `_async_poll_go2rtc_health`, `_async_proactive_refresh`).
- **Evidence:** A-71 auto-recovery (v1 event-driven + v2 go2rtc producer-health poll + v3 proactive keep-alive) живёт прямо в `ElektronnyGorodCamera`: `_on_stream_state_change`, `_maybe_schedule_stream_recovery`, `_async_recover_stream`, `_async_poll_go2rtc_health`, `_async_proactive_refresh` Manager теперь владеет write/schedule/reconcile, но сами A-71 triggers намеренно остались в entity (ADR-0014 non-goal).
- **Motivation:** выделение в отдельный `_StreamRecovery` helper изолировало бы ~250 строк state machine от entity-логики (snapshot/stream/coordinator) — крупнейший вклад в god-class.
- **Risk / объём:** 🔴 **ВЫСОКИЙ риск.** Это **deterministic-tuned** код (тайминги `STREAM_RECOVERY_COOLDOWN` / `GO2RTC_HEALTH_POLL_INTERVAL` / `GO2RTC_PROACTIVE_REFRESH_INTERVAL` подобраны эмпирически, ADR-0009, PATCH-first ROOT CAUSE v3.2), работает в проде. Рефакторинг ломает auth молча, как и любая правка hot-path lifecycle. Объём **L**.
- **Recommended first step:** **НЕ делать спекулятивно.** Только через **отдельный ADR** (supersede/extend ADR-0009) + **DIAG-baseline** (снять прод-метрику recovery-циклов до рефактора, чтобы доказать поведенческую эквивалентность после). Без этого — оставить как есть. low-priority backlog.

### A-84. go2rtc config bloat — стрим дописывается, а не мёржится (unbounded)

- **Status:** 🟡 **MITIGATED** — PATCH-only в `master` (PR #71, `bf5ba9b`). Проверить размер сохранённого конфига после повторного обновления источника и рестарта go2rtc.
- **Severity:** **P2 (real bug + security-smell)** — не косметика: конфиг растёт безгранично, протухшие operator-токены копятся на диске.
- **Area:** `go2rtc.py:Go2RtcClient.async_patch_stream` (+ `upsert_audio_stream` для call stream), go2rtc config-persist.
- **Evidence (прод, 2026-06-23, найдено пользователем):** в `go2rtc_homekit.yml` **сотни** повторяющихся блоков `streams:`, каждый — одна камера со свежим operator-RTSP вида `ffmpeg:https://forpost-NN.novotelecom.ru:18081/rtsp/<accId>/<TOKEN>/d=1#video=copy#audio=aac#audio=opus` (TOKEN ротируется per-fetch). Симптом в логах: `go2rtc cleanup failed: 400 yaml: path not exist` (DELETE не находит стрим в дублирующемся YAML).
- **Hypothesis (нужен DIAG):** на каждое `stream_source()` (открытие камеры) интеграция получает у оператора **новый** ротируемый RTSP-URL → upsert'ит в go2rtc; go2rtc 1.9.14 на API-write **дописывает новый `streams:`-блок** в конфиг-файл (не merge в один map) → за время жизни интеграции — сотни блоков. YAML дубль-ключи: функционально побеждает последний, но файл растёт безгранично.
- **Impact:** (1) безграничный рост конфига; (2) протухшие **operator-токены на диске** в plaintext (security-smell, ср. [canonical no-secret-logs rule](../../.agents/rules/no-secret-logs.md)); (3) `cleanup failed: path not exist` на teardown стримов вызова.
- **Risk / объём:** трогает `stream_source` hot path (proven, история A-71) → **через DIAG + go2rtc-консолидацию** (план Task 2 / R1-R7). M-L.
- **Recommended first step:** controlled-DIAG на throwaway-стриме — какой write (PATCH vs PUT) дописывает блок (повторить upsert с разным src, посмотреть рост конфига) → выбрать фикс: пропускать re-upsert если src не изменился, или периодическая компакция конфига, или go2rtc-side опция → **сложить в go2rtc-консолидацию (R7)**. Пользователь чистит текущий конфиг сам.
- **2026-07-16 mitigation in branch:** ordinary `eg_<camera_id>` writes теперь идут только через PATCH-only client; PUT fallback удалён. Manager также удаляет ineligible zero-consumer streams. Это убирает известную destructive-write ветку, но не доказывает, что конкретная сборка go2rtc не персистит repeated PATCH как duplicate YAML.
- **Remaining acceptance:** после >1h/live cycles сравнить размер и структуру go2rtc config; без этого finding не закрывать.

### A-88. Видео вызова рвётся при конкурентных клиентах / пересборка стрима (anti-churn)

- **Status:** ✅ **RESOLVED** — merged PR #69. Прод-верификация сценария «2 устройства одновременно» остаётся эксплуатационной проверкой, не merge-блокером.
- **Severity:** **P1** — видео вызова нестабильно у пользователя («на ноуте нет — на телефоне есть», задержка 3/5/иногда 20с, иногда только картинка).
- **Area:** `call_camera.py` (`stream_source`), `sip/call_controller.py` (`active_call_media`), `go2rtc.py` (`upsert_audio_stream`), `camera.py` (общий `eg_<id>`).
- **Evidence (прод 2026-07-08, полный разбор: HA-лог + go2rtc-проба + браузерный WebRTC-хук):**
  - Видео вызова = **copy с общей forpost-камеры домофона**: `eg_intercom_call` **вложен** в `rtsp://127.0.0.1:8554/eg_<redacted>#video=copy` + аудио-мост. SIP от панели несёт **только аудио** (G.711), видео — из camera-API оператора.
  - go2rtc **отдаёт валидный кадр** (проба `frame.jpeg` = 65 КБ, `ff d8 ff`, H264) — серверный пайплайн исправен.
  - При нескольких консьюмерах (ноут + телефон, ringing-превью + стрим вызова) каждое открытие **пере-фетчит одноразовый operator-URL и пере-собирает продюсер** → redacted stream `Error opening (Invalid data)` / `Operation timed out`, у части клиентов видео пустое (браузерный хук: `frames=0 0x0`).
  - После звонка HA Stream worker `camera.*_intercom_call` **не гасится** → `404 eg_intercom_call` каждые ~60-90с 9+ минут.
- **Root cause:** пересборка/пере-PUT общего продюсера на **каждое** открытие клиента; одноразовый forpost-URL + (вероятно) одна operator-сессия на камеру → конкурентные консьюмеры рвут друг друга.
- **Recommended fix (фаза A):**
  1. Собирать стрим вызова **один раз на звонок** (warm-up на `answer`), внутри звонка все клиенты **делят один продюсер** — не пересобирать per-open (дедуп собранного URL, как `_last_src` в `camera.py`).
  2. Обновления только **PATCH** (не PUT — не убивает живой продюсер, A-71).
  3. **Teardown** `eg_intercom_call` + остановка HA Stream worker на завершении вызова (убрать вечные 404).
  4. НЕ давать вызову отдельный второй operator-pull (две сессии к одной камере → оператор рвёт одну) — делить единый продюсер камеры домофона.
- **First step:** дедуп сборки в пределах звонка в `call_camera.stream_source` + teardown стрима/worker на `ended`.
- **Resolution (merged PR #69):**
  1. ✅ Сборка стрима **один раз на звонок** — кэш `(bridge, url)` по объекту `bridge` (`call_camera.stream_source`), повторные открытия отдают готовый URL.
  2. ✅ **Dedup конкурентных первых открытий** — in-flight future (warm-up + фронтенд одновременно не пере-собирают, зеркалит A-68 в `camera`).
  3. ✅ **Shared producer** — `camera.async_go2rtc_video_rtsp()`: reuse `eg_<id>` без второго operator-pull, **только если продюсер живой** (`bytes_recv` > 0).
  4. ✅ **PATCH-first** upsert стрима вызова (`go2rtc.upsert_audio_stream`, A-71). Revised 2026-12-08: PATCH делал `eg_intercom_call` alias-ом `eg_<camera>` без моста голоса; заменён на PUT-only `put_call_stream` ([A-157](#a-157-patch-превращает-eg_intercom_call-в-alias-видеопотока)).
  5. ✅ **Teardown** `eg_intercom_call` на `ended`/`error` (`_teardown_call_stream`). Тесты: `test_call_camera.py`, `test_camera_call_video_rtsp.py`, `test_go2rtc_audio.py`. **Остаток:** прод-верификация «2 устройства одновременно → видео на обоих, без `Invalid data`; после `ended` нет 404».
- **Rollback:** всё в git-коммитах; прод-файлы восстанавливаются из git + docker cp.

### A-90. Живой разговор гаснет по FCM-пушу `ended` (авто-сброс принятого вызова)

- **Status:** ✅ **RESOLVED** — merged PR #69.
- **Severity:** **P1** — карта «Вызов завершён» на живом разговоре (домофон продолжает говорить), пользователь теряет управление вызовом.
- **Area:** `sip/call_controller.py` `handle_signal` (ветка `ended`).
- **Evidence (прод 2026-07-08 20:57):** оператор при «Принять» снимает ring-уведомление со ВСЕХ устройств → шлёт FCM `ended` (`reason=answered_elsewhere`) через ~0.7с после ответа, хотя SIP-диалог жив (реальный BYE — на ~6с позже). `handle_signal("ended")` принимал push за hangup и гасил `sensor.*_call_state`. Cross-call guard (A-88-серия) не ловит — тот же `call_id`/`ac`, не чужой вызов.
- **Root cause:** для принятого в HA вызова FCM `ended` — не сигнал завершения (это лишь снятие ring-уведомления), но код трактовал его как hangup.
- **Fix:** для уже принятого вызова (`self._manager.in_call`) FCM `ended` игнорируется — источник истины о завершении принятого разговора это SIP (BYE→`_schedule_audio_cleanup`, CANCEL→`_on_ring_cancelled`, `hangup`, страховка `_MAX_CALL_SEC`). Для неотвеченного (`holding`/`ringing`, `in_call`=False) FCM `ended` по-прежнему завершает (ответ был не в HA). Guard стоит **после** cross-call guard. Тесты — `test_sip_call_controller.py` (`test_fcm_ended_ignored_during_active_call`, `test_fcm_ended_clears_held_call_when_not_in_call`).
- **Известный tradeoff:** при потерянном SIP BYE экран «активен» до `_MAX_CALL_SEC` (120с) — приемлемо (BYE обычно приходит), backstop задокументирован.

### A-89. Мульти-вызов: смена звонящего домофона (не одновременные разговоры)

- **Status:** ✅ **RESOLVED** — merged PR #69. Прод-верификация сценария «звонок №1 не отвечать → звонок №2 → карта показывает №2 → принять №2» остаётся.
- **Severity:** **P2** — UX. Текущее поведение — by-design single concurrent call.
- **Area:** `sip/call_controller.py` `handle_signal` (ring-guard `if self._manager is not None: игнор параллельного ring`).
- **Fix (реализовано):** ring-guard ветвится по `self._manager.in_call` vs `holding`. `in_call` → игнор (одновременный второй вне scope). `holding` + `ring` другого домофона → `_async_switch_caller(old_manager)`: `old_manager. async_hangup()` под `_answer_lock` (release SIP/RTP) → `_async_hold_current` поднимает новый held; `self._manager` обнуляется синхронно в `handle_signal` (иначе hold нового вернётся рано на живом старом), повторный `ring` того же `call_id` — дедуп. Карта переключается синхронно (`self._active`=новый + `RINGING`, без промежуточного `ENDED`). **Два P1-фикса из code-review до merge:** (1) `_emit_call_state` дедуп сделан **identity-aware** (`state==_call_state` И тот же `call_id`) — иначе RINGING→RINGING при смене глушился, sensor №2 не получал события, карта не переключалась; (2) `SipManager.detach()` синхронно снимает колбэки старого manager при switch — иначе поздний CANCEL/BYE №1 в окне до `async_hangup` затирал вызов №2 (cross-call порча + утечка портов). Тесты — `test_sip_call_controller.py` (`test_ring_switches_caller_while_holding` с проверкой ids №2 в payload, `test_ring_same_held_caller_ignored`, `test_ring_ignored_during_active_call`, `test_switch_caller_releases_old_and_reholds_new`, `test_switch_detaches_old_manager_callbacks`).
- **Прод-риск (P2-C, не блокер):** rebind фикс-портов SIP/RTP сразу после release — asyncio-close отложен → возможен `EADDRINUSE`, hold №2 молча деградирует в register-on-answer. Проверить на живом железе (см. Verification B в плане).
- **Evidence (прод):** пока 1-й вызов held (ещё не отвечен), `ring` со 2-го домофона **игнорируется** → 2-й домофон не появляется, принять нельзя, пока 1-й не завершится.
- **Уточнение требования (пользователь):** НЕ нужны одновременные разговоры по нескольким домофонам. Нужна **смена активного звонящего**: курьер позвонил в один, потом в другой (пока не открыли) → экран должен **переключиться** на новый звонящий домофон.
- **Recommended fix (фаза B):** в `handle_signal` на `ring` различать **holding** (ещё не ответили) vs **in_call** (идёт разговор): при holding + новый ring — снять старый held (release) и захватить новый вызов (переключение звонящего домофона); при in_call — оставить текущий (одновременный разговор вне scope). Фикс-порты SIP/RTP свободны для held-переключения.
- **First step:** в ring-guard ветвление holding→release+re-hold нового вызова.

### A-91. Ложная атрибуция «Занято» SIP-механике HA

- **Status:** ✅ **RESOLVED** — merged PR #69; причина отделена от интеграции, штатная SIP-модель восстановлена и уточнена по полному PCAP.
- **Severity:** P1 — диагностическая изоляция временно отключала FCM/SIP и ломала реальный сценарий ответа, а исходная гипотеза обвиняла pre-answer hold HA.
- **Evidence (production + Android PCAP, 2026-07-13):** при полностью отключённых FCM/SIP механизмах HA штатное приложение воспроизводит «Занято» на связанной панели B во время звонка с A. Панели имеют общий place, но разные access-control id. В PCAP активен один Android Contact; забытых HA/Python SIP процессов и дополнительных registrar bindings не обнаружено. Штатный клиент на каждом звонке выполняет `REGISTER → INVITE → 100 Trying` и держит INVITE.
- **Fix:** удалена временная push-isolation; основной controller снова делает register-on-ring. Production REGISTER теперь точно передаёт `Call-Id` из FCM, `Accept: application/sdp` и форму Contact без лишнего `transport` parameter. Fallback register-on-answer использует тот же профиль. Suite **392 passed**.
- **Граница вывода:** доказано, что side effect не уникален для HA. PCAP не раскрывает внутреннюю логику группировки панелей, поэтому более узкая серверная/аппаратная причина не заявляется.

### A-92. HTML service-pipe/VPN block маскируется под обычную API-ошибку

- **Status:** ✅ **RESOLVED** — PR #108 в `master` (`baf296a`). Автор #107 подтвердил штатную работу `pr-108`. Распознавание блокировки проверено на локальных ответах.
- **Severity:** P2 — diagnostics/reliability, не regression текущего happy path.
- **Area:** `http.py`, `api.py`, `coordinator.py`, `diagnostics.py`, `strings.json` / `translations/*.json`.
- **Evidence (static APK 9.9.0 `ve/c.java`/`ve/d.java` + issue #107/#102):** stock client распознаёт HTML block-page по `<p id="REQUEST-ID">` либо блоку `id="info"` с `datetime:`/`ip:`, бросает отдельный `ServicePipeBlockException` и открывает `VpnWarningActivity`. Пользовательский текст явно связывает блокировку с работой вне РФ/VPN; в #107/#102 также зафиксированы ответы `403` с bot-challenge («if you are not a bot») и заголовком `X-SP-CRID`. В снятых HAR happy-path block page не встречался — формат подтверждён по статике APK и внешним репортам (ADR-0006).
- **Было:** `HTTP.__request` превращал любой non-2xx в generic `ClientError`; часть методов ловила широкий `Exception` и возвращала пустые коллекции (в [A-115](project-audit.md) это уже убрали для `query_cameras`/`query_public_cameras`/`query_screens_settings`/`query_dnd_settings`, но оставались `query_sections`, `query_old_cameras`, а также typed-классификация block-page, ошибка входа и request-id в diagnostics).
- **Реализация**
  - `http.py`: `_raise_if_service_pipe_block` проверяет ответы с HTML `Content-Type` (`200 text/html` и non-2xx, включая `binary=True`) либо non-2xx без `Content-Type` при наличии `X-SP-CRID` (не трогая `application/json`), сохраняет uncached prefix для не-блоковых `binary=True` потоков; `_read_bounded_body` читает не более `_MAX_BLOCK_BODY_BYTES` (64 KiB) через `content.read`/`read`/`text`; `_detect_service_pipe` распознаёт по телу 3 формы (`REQUEST-ID`, `id="info"` + `datetime:` + `ip:`, `403` с `"if you are not a bot"`), при подтверждённом блоке закрывает `response` (`close()`) и поднимает `ServicePipeBlockError(ClientError)` только с `status` и redacted `request_id` (`redact_request_id`: оставляет ASCII `[A-Za-z0-9:._-]` и маскирует середину при длине >8, иначе `***`), без сохранения `ClientResponse` и без IP, datetime, полного HTML, заголовков и auth-контекста в `str`/`repr` и `DEBUG`-логе (`redact_path(endpoint)`).
  - `api.py`: auth/profile методы (`query_contracts`, `verify_password`, `request_sms_code`, `verify_sms_code`, `query_profile`) мапят `is_service_pipe_block(e)` в `ValueError("waf_blocked")` с переводами `config.error.waf_blocked` в `strings.json` и `translations/{ru,en}.json`; `query_sections`, `query_old_cameras` и `query_event_download` явно пробрасывают `ServicePipeBlockError`; bool/optional-хелперы (`post_dnd_settings`, `query_camera_stream`, `register_push_device`, `unregister_push_device`) сохраняют контракт `bool`/`None`.
  - `coordinator.py` и `diagnostics.py`: при `ServicePipeBlockError` на `query_places` координатор записывает `last_waf_block` (`at` в UTC ISO и masked `request_id`) и поднимает `UpdateFailed("places: ServicePipeBlockError")` без ложного `ConfigEntryAuthFailed`/reauth; в per-place подзапросах `_note_failure` также фиксирует `last_waf_block`, а чистый тик (и пустой `places`) сбрасывает `last_waf_block = None`. `diagnostics.py` отдаёт `coordinator.last_waf_block` (через `redact_request_id`) рядом со счётчиками.
  - Регрессии и санитизированные RFC 5737 HTML-фикстуры (`tests/fixtures/servicepipe_shape1.html`, `servicepipe_shape2.html`, `servicepipe_403_bot.html`) добавлены в `tests/test_http.py`, `tests/test_api_auth.py`, `tests/test_config_flow.py`, `tests/test_operator_failures.py`, `tests/test_diagnostics.py`.

### A-93. Guest invitation есть в приложении, но нет HA action

- **Status:** ✅ **RESOLVED** — действие `create_home_invite` в `master` (PR #100, `05bc922`). Подтверждён NTK-контракт. ERTH остаётся static-only.
- **Severity:** P2 feature gap; **security-sensitive**.
- **Evidence:** AVD «Мой Дом» 9.9.0: People → Add guest показывает QR и share-link. APK Retrofit/DTO: `POST /api/mh-auth/mobile/v1/guests/link` с query `placeId`, `app`; response `{data:{link,message}}`. NTK `app=2`, ERTH `app=4`. Decrypted runtime capture подтвердил NTK POST без body, HTTP 200 response и HTTP 401 non-JSON при отсутствующем Authorization. Runtime link не сохранён, потому что это access credential.
- **Current behavior:** `query_places(place_id)` уже может получить people relations, но action создания приглашения отсутствует.
- **Implemented (`feat/guest-invite`):** response-only действие `create_home_invite`, admin policy, ни сущности, ни persistence. Наружу отдаются только `link` и `message`; всё прочее из ответа оператора отбрасывается, потому что ответ действия оседает в трассировке скрипта. Ключ `link` внесён в `SENSITIVE_KEYS` (ADR-0004), sentinel-тесты идут двумя слоями — через настоящий `http.py` и через действие. ERTH `app=4` остаётся static-only: неподтверждённый оператор получает отказ, а не запрос наугад.
- **Что именно реализовано:** приглашение **в дом** — принявший становится абонентом адреса (`PUT /rest/v1/subscriberinvites` на стороне гостя). Временный гостевой доступ с выбором объектов — отдельный экран приложения и отдельный контракт, см. A-118; путать их нельзя, у реализованного запроса нет ни списка объектов, ни срока.
- **Адресация — устройство, а не идентификатор:** запрос несёт только `placeId`, а числовой `place_id` в интерфейсе взять негде. Поле — устройство `model: Place`, родитель домофонов и камер. Побочный эффект важнее удобства: маршрут к аккаунту становится структурным (устройство создано под конкретной записью), тогда как перебор записей по совпадению `place_id` увёл бы запрос под чужой токен при совпадении идентификаторов в двух аккаунтах.
- **`WON'T FIX` — ядерный `async_register_admin_service`:** `ha-expert` предложил заменить им ручную проверку, отметив, что действие недоступно из автоматизаций. Факт верен: `automation/__init__.py` строит `Context(parent_id=...)` и стирает `user_id`, а `helpers/service.py:_async_admin_handler` проверяет права только `if call.context.user_id:`. Из этого следует обратный вывод: с ядерным помощником вызов из автоматизации проходит **без проверки**, а `automation.trigger` зарегистрирован обычным entity-сервисом — любой домочадец выпускал бы приглашения. Приглашение даёт третьему лицу устойчивый доступ на стороне оператора, вне контроля HA, — это сильнее, чем `lock.open`, который у домочадца и так есть. Цена решения названа в тексте отказа и в README; из скрипта, запущенного администратором, действие работает (скрипт передаёт `context` вызывающего).
- **Non-goal:** принимать invitation за гостя или публиковать people names/ account IDs в entity attributes.
- **Plan:** [`features/mobile-app-parity`](../features/mobile-app-parity/README.md).

### A-118. Временный доступ по выбранным объектам

- **Status:** ✅ **RESOLVED** — действия временного доступа в `master` (PR #101, `cfc69c7`). Успешную выдачу и отзыв действующего пропуска ещё предстоит проверить на адресе с `TEMP_PASS`.
- **Severity:** P2 feature gap; **security-sensitive** (выдача доступа к физическим точкам входа).
- **Живая проба 2026-10-05** (`research/scripts/probe-temp-pass.py`, наш текущий токен «Мой Дом», только чтение; значения маскированы, S-25): чтение `mh-temp-pass` работает нашим токеном без новой авторизации. `time-to-life` → `[3600, 14400, 43200, 86400]` — **сроки в секундах: 1 ч, 4 ч, 12 ч, 24 ч** (единицы раньше были неизвестны). `access-controls` → список объектов с полями `{id, name, roleName, externalId}` (в статике было `{id, name}`). Список выданных пропусков — пуст. `POST` создания → **404** (услуга `TEMP_PASS` на адресе не подключена: в перехваченном `available-features` аккаунта её нет). `DELETE /{id}` → 500 на несуществующем id (маршрут существует и доходит до сервиса), `GET /{id}` → 405 (путь известен только для DELETE). Вывод: читающая часть и маршруты отзыва доступны нашим токеном; блокирует только провижининг услуги оператором, и это не задача интеграции.
- **Путь B (гостевой доступ ЭГ) отклонён как дорогой.** Живая проба (`research/scripts/probe-eg-guests.py`): Keycloak `api.novotelecom.ru/auth/realms/weblk` выдаёт токен по тем же логину/паролю владельца (аккаунт общий), но этот токен `myhome.proptech.ru` отвергает (401), а `my.2090000.ru` закрыт anti-MITM WAF (403 вне зависимости от токена). Известные сторонние интеграции работают только через `myhome.proptech.ru` с собственной auth proptech (SHA1+MD5 / SMS); Keycloak, `2090000` и гостевой доступ не трогает ни одна. Итог: ЭГ-путь требует второй авторизации + обход WAF + второй бэкенд; `mh-temp-pass` даёт ту же функцию одним нашим токеном.
- **Evidence — только «Мой Дом» 9.10.0:** сервис `mh-temp-pass` и его UI-строки появились в этом релизе; в 9.9.0 не было ни эндпоинтов, ни строк. Раздел называется «Временный доступ», пункт — «Ссылка для доступа», экраны `CreateTempPassActivity` и `TempPassSettingsActivity` лежат в модуле `accesskeys`, то есть в ключах, а не в «Людях».
- **Доступность решает сервер по адресу — это главное ограничение фичи.** Вход в функцию оформлен как подключение: `"TEMP_PASS"` передаётся как `managed_service` в `ManagedServiceConnectActivity` / `ManagedServiceActiveActivity`, у промо-баннера состояния «Подключить» и «Выдать доступ». Показывается функция, только если синхронизация положила в Room-таблицу `feature {id, placeId, code, params}` запись с `code = "TEMP_PASS"`; без неё нет ни баннера, ни входа. Проверено на живом аккаунте: переустановка с чистой авторизацией баннер не вернула, то есть дело не в локально скрытом баннере. Само приложение называет функцию услугой, которую подключает владелец договора: строка `ms_temp_pass_restricted_guest_message` (9.11.0) — «У вас нет прав на подключение этой услуги… Только владелец договора может подключить услугу». Отсюда второе требование: создавать доступ может только владелец договора, не приглашённый в дом. Почему записи нет — услуга не подключена или функция ещё не раскатана, — по статике не отличить; платность ничем не подтверждена (платной известна только вторая managed-услуга, `KEY_NOTIFICATION`). Версия владельца — функция не доделана в «Мой Дом» и полностью реализована в приложении «Электронный город» — разбором ЭГ 3.7.2 ([`research/apk/eg-3.7.2-analysis.md`](../../research/apk/eg-3.7.2-analysis.md)) подтвердилась наполовину: в ЭГ гостевой доступ с выбором объектов реализован целиком и без признаков подключаемой услуги (виден только при подписке на договоре), но это другая функция за другим API-шлюзом — `my.2090000.ru/api/ntk-guests/` с Keycloak-входом владельца и отдельной учёткой гостя. Общих с «Мой Дом» путей и DTO нет, скрытого кода «гость с выбором объектов» в «Мой Дом» 9.11.0 тоже нет. Живая проверка 2026-10-05: ни один хост не отвечает на пути другого, токен «Мой Дом» на `ntk-guests` обрабатывается так же, как мусорный. Общий ли сервер за шлюзами (так считает владелец) — не опровергнуто, но интеграции с её токеном эта функция недоступна; ближайший аналог — этот `mh-temp-pass`.
- **Требование к будущей реализации:** доступность определять по записи `TEMP_PASS` на конкретном адресе, а не по версии приложения. Эндпоинты `mh-temp-pass` присутствуют в клиенте у всех, но запись приходит не всем, и какой именно ответ оператора наполняет `feature`, ещё предстоит установить — это часть T-043.
- **Скриншоты «Гостевой доступ» / «Выбор объектов» — из другого приложения.** Этих строк в ресурсах «Мой Дом» 9.10.0 нет вовсе; они принадлежат отдельному приложению «Электронный город» (`com.electronnijgorod.novosibirsk`), а оно ходит на другой API-шлюз (`my.2090000.ru` + Keycloak), с которым интеграция не работает. Продуктово это, вероятно, одна и та же функция, но утверждать это по имеющимся данным нельзя, и контракт брать надо из «Мой Дом». Со снимков в репозиторий не переносится ничего, кроме состава экрана: адрес, названия объектов и кадры камер остаются вне (S-25).
- **Чем отличается от A-93:** реализованное `POST /api/mh-auth/mobile/v1/guests/link` несёт только `placeId` и код бренда, списка объектов и срока в нём нет, а принимающая сторона делает `PUT /rest/v1/subscriberinvites` — то есть это приглашение в дом (членство абонента), а не временный доступ. Смешивать их в одном действии нельзя: у них разный субъект, разный срок и разный радиус поражения при ошибке.
- **Контракт снят статически** (APK 9.10.0, разбор — [`research/apk/9.10.0-analysis.md`](../../research/apk/9.10.0-analysis.md)). Сервис `mh-temp-pass` появился именно в этом релизе, в 9.9.0 его не было:
  ```
  GET    api/mh-temp-pass/mobile/v1/rest/v1/temp-passes?placeId=            → [TempPassRaw]
  GET    api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/access-controls?placeId=  → [{id, name}]
  GET    api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/time-to-life?placeId=     → [long]
  POST   api/mh-temp-pass/mobile/v1/rest/v1/temp-passes   {placeId, ttl, accessControlIds[]}
  DELETE api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/{id}   {placeId}   (DELETE с телом)
  ```
  `TempPassRaw {id, sharedLinkMessage, status, expiredAt, availableAccessControl[]}`, элемент — `{id, name, roleName}`.
- **Что ещё не известно:** допустимые `status`, единицы и диапазон `ttl` (сервер отдаёт их из `time-to-life`, константами их в клиенте нет), обязательность полей и коды отказов. По уточнённому ADR-0006 это не блокер реализации: контракт берётся из кода приложения с пометкой «static-only», значения уточняются живыми пробами исследовательским аккаунтом, приёмка — по первому живому подтверждению.
- **Plan:** [`features/mobile-app-parity`](../features/mobile-app-parity/README.md), задача T-043. Владелец решил реализовывать (2026-10-05); действие будет называться `create_temporary_access` — «Временный доступ», рядом с `create_home_invite` — «Пригласить в дом».

- **Дополнение 9.12.0 (2026-11-27, static-only):** подписанный APK сохраняет пять путей `mh-temp-pass` и тела запросов, но GET списка и POST создания теперь используют общий `shared.sync.data.api.temppass.TempPassRaw` с необязательным `openCount: null | {left:int,max:int}`. В клиентском парсере оба вложенных поля обязательны, сам объект допускает отсутствие/`null`; UI подписывает его «Осталось открытий». Новый параметр лимита при создании не найден. Действия HA принимают ответ словарём и явно выбирают известные поля, поэтому дополнительное поле их не ломает; счётчик наружу пока не возвращается. **Остаточный gap P3:** runtime значения/диапазоны/доступность счётчика не проверены, HA не показывает остаток. **First step:** T-044 — снять санитизированный ответ с подключённой услугой до/после открытия и отдельно согласовать поддержку поля; не менять запрос POST по догадке. Evidence: [`research/apk/9.12.0-analysis.md`](../../research/apk/9.12.0-analysis.md), `TempPassRawJsonAdapter` / `OpenCountRawJsonAdapter` и Retrofit `syb.java` / `tyb.java`.

### A-119. Поднятие `APP_VERSION` не доходило до уже настроенных записей

- **Status:** ✅ **RESOLVED** — версия приложения обновляется и у существующих записей (PR #100, `05bc922`).
- **Severity:** P2; расхождение с ADR-0006 (mirror app behavior).
- **Evidence:** `user_agent.py:from_json` восстанавливал `app_version` из `entry.data[CONF_USER_AGENT]`, а записывался этот ключ только при создании записи, reauth и миграции v1→v2. Пути «освежить версию у существующей записи» не было. Проба на записи v3 с сохранённым `9.9.0`: `str(user_agent)` давал `… | 9.9.0 (90900020) | …` при константе 9.10.0; то же значение уходило в `appVersion`/`appVersionCode` при регистрации push.
- **Почему это класс, а не разовая ошибка:** так же не доехали все прошлые бампы — версия фиксировалась в момент настройки аккаунта и жила вечно.
- **Fix:** `from_json` берёт `app_version` из константы. Всё, что описывает само устройство — модель, `uuid`, `account_id`, `operator_id`, `place_id`, версия Android, — по-прежнему восстанавливается из записи: настоящее приложение обновляется, а телефон под ним остаётся прежним, и смена идентификаторов выглядела бы у оператора как переезд аккаунта на новый телефон.
- **Tests:** `tests/test_user_agent.py` — три теста: устойчивость идентификаторов устройства, следование версии за константой (с защитой от вырождения, если фикстура совпадёт с текущей версией), round-trip.
- **Найдено:** `ha-expert` при аттестации кандидата `feat/guest-invite`.

### A-94. Access-key inventory/settings отсутствуют

- **Severity:** P2 feature gap; account/tariff-dependent.
- **Evidence:** одинаковые static Retrofit/DTO contracts в обеих APK 9.9.0: list by `placeId`, lookup, register, delete, rename, reactivate and new notification-status PUT under `mh-access-key`. Current AVD account did not expose the enabled screen, so runtime contract is missing.
- **Security:** `accessKeyCode` is a physical credential. It must be discarded at the parser boundary and never become `unique_id`, state, attributes, log or diagnostics. Stable identity is server `key_service_id`. A live probe of keys masks the code before printing.
- **Recommended fix:** after an enabled-account HAR or live probe (otherwise static-only per ADR-0006), ship read-only inventory disabled by default; notification switch is a later non-optimistic slice. Register/delete/rename/reactivate require separate admin/security approval.
- **Caveat:** APK labels key-use history “Coming soon”; do not claim support.
- **Plan:** [`features/mobile-app-parity`](../features/mobile-app-parity/README.md).

### A-95. Private-camera controls отсутствуют

- **Severity:** P2 feature gap; private hardware required.
- **Evidence:** static 9.9.0 contracts for feature-info, motion parameters/ sensitivity, event/continuous record mode, microphone/speaker volume, mirror and PTZ. No matching private camera was available on the research account.
- **Transport gap:** current `HTTP` wrapper has GET/POST/DELETE only; these settings require additive PUT support.
- **Recommended fix:** hardware HAR or live probe where hardware is available, otherwise static-only per ADR-0006 with ranges taken from the runtime `feature-info` response; feature-info gates every entity; response ranges drive `NumberEntity`; writes are non-optimistic and refresh authoritative state. Mirror/record/PTZ wait for exact enum/action capture.
- **Non-goal:** Wi-Fi provisioning, tariff purchase and firmware update.
- **Plan:** [`features/mobile-app-parity`](../features/mobile-app-parity/README.md).

### A-96. Внешний RTSP после простоя требует предварительного открытия камеры в HA

- **Status:** ✅ **RESOLVED** — preload revision смержена в PR #71 (`bf5ba9b`); startup/toggle/consumer сценарии прошли live, а финальный owner-acceptance после ручного рестарта go2rtc подтвердил восстановленные active producer и preload consumer. Release gate 4.0.0 закрыт.
- **Severity:** **P1 reliability** для opt-in external RTSP: stable URL существует, но после idle не выполняет свой контракт.
- **Area:** `stream_manager.py`, `go2rtc.py:Go2RtcClient`, camera/config-entry lifecycle, entity registry eligibility.
- **Symptom (owner report / PR #61):** `eg_<camera_id>` в go2rtc есть, но после простоя внешний RTSP отвечает `500/EOF`. Открытие камеры в HA минтит fresh operator URL и временно восстанавливает путь.
- **Live failure evidence (2026-07-16):** пять затронутых потоков присутствовали в go2rtc, но имели lazy producer (`url` без active metadata) и zero consumers; RTSP DESCRIBE возвращал 404/EOF. Живыми остались камеры с фоновым consumer. Canary preload против уже протухшего source вернул HTTP 500/TLS EOF.
- **Root cause:** operator source — одноразовая server-side session; PATCH менял URL, но не подключал lazy producer. URL истекал до первого внешнего consumer, поэтому регистрация stream не означала готовность RTSP.
- **Decision:** [ADR-0014](../decisions/0014-go2rtc-stream-manager.md) — сохраняется manager per config entry и PATCH-only source write, но initial flow становится `mint → PATCH → preload`. Reconcile сравнивает streams, preloads и active producer; cleanup удаляет preload до подсчёта внешних consumers. Main/hidden options default false; disabled всегда excluded.
- **Option-off regression and correction (2026-07-16):** replacement manager удалял preload, но из-за early return не выполнял stream reconcile. Live snapshot показал семь lazy `eg_*` с zero consumers и три active домофона с consumer. Итоговый lifecycle возвращает старый контракт: one-shot startup cleanup удаляет idle streams, но сохраняет active viewers и не запускает фоновые таймеры.
- **Hidden-toggle transient regression (2026-07-16):** при main option on и hidden sub-option off go2rtc временно показывал все enabled HA cameras, затем reconcile удалял hidden names. При выключении main option происходил такой же spike перед cleanup. Лишние operator mint/PATCH увеличивали время инициализации integration.
- **Transient root cause and correction:** HA мог вызвать `stream_source()` во время platform forwarding, до `_sync_visibility`. Eligibility управляла только preload, поэтому refresh безусловно делал mint/PATCH, а policy применялась постфактум. ADR-0014 вводит отдельный pre-mint background gate, консервативный API-hidden hint до sync и сохраняет persistent user-shown override. Setup/background request исключённой hidden camera возвращает stable RTSP name для HA Stream lifecycle, но делает zero operator, PATCH и preload calls.
- **Hidden HA-open regression and correction (2026-07-16):** первая версия gate применяла background policy ко всем refresh reasons. Поэтому явное открытие enabled hidden camera в HA возвращало имя отсутствующего go2rtc stream и WebRTC падал на RTSP DESCRIBE `404 Not Found`. После manager startup `ha_open`, `active_consumer` и `recovery` теперь могут лениво выполнить mint/PATCH для любой enabled registry camera. Background-ineligible hidden camera не получает preload; reconcile сохраняет её при active viewer и удаляет idle registration после ухода viewer. Disabled camera остаётся запрещена во всех manager paths.
- **Options-reload churn and latency (2026-07-16):** при изменении main/hidden checkbox полный config-entry reload сначала снимал все manager preloads, из-за чего producer counts массово падали в zero. Новый manager затем поднимал eligible cameras с jitter и только после reconcile удалял excluded streams; одновременно без необходимости перезапускались coordinator, platforms, history, FCM и SIP.
- **In-place correction:** ADR-0014 оставляет normal reload только для смены go2rtc URL/RTSP host/auth или отключения go2rtc. Совместимое изменение publication flags применяет текущий manager: сохраняет eligible preloads/HA consumers, cleanup-ит excluded из одного snapshot и scheduling-ит только newly eligible. Late background mint повторно проверяет policy до PATCH/preload; если PATCH уже начался, late registration проходит consumer-aware cleanup сразу после ответа и не отменяет option-off cleanup.
- **Policy-on latency follow-up (2026-07-16):** после in-place correction existing producers больше не обнулялись, но новые sources появлялись по одному с заметной задержкой. Причина локальная и детерминированная: `async_update_policy()` ошибочно переиспользовал cold-start hash jitter `0..60s`. Интерактивный path теперь ставит первую missing camera на `0s`, следующие на `0.5s`, `1.0s`, ...; сохранение options не ждёт operator mint/PATCH/preload. Cold startup сохраняет полный jitter для burst control.
- **Independent review triage (2026-07-16):** первый review PR #71 сообщил семь Important lifecycle/race гипотез без Critical. После проверки с владельцем retained только два соразмерных исправления: unload ждёт running reconcile и снимает pending preload даже при cancellation ambiguity; entity proactive timer пропускает background-eligible streams, чтобы manager preload не выдавал себя за external viewer и не синхронизировал все камеры в 28:30 burst. Per-camera lock/attach lease, main-off polling, removed-camera union и joined-reason upgrade отклонены как ненаблюдавшаяся сложность/overhead; удаление по одному пропавшему coordinator snapshot дополнительно опасно при временно неполном operator response.
- **Startup-grid production finding (2026-07-16):** при открытии трёх enabled hidden лифтов во время завершения setup два `ha_open` получили стабильный RTSP name без operator mint/PATCH и завершились 404; третий успел создать stream, получил upstream EOF и оставил HA-side `Lavf62.3.100` consumer после закрытия UI. Причины разделены и закрыты минимально: on-demand допускается до `manager.start`, background hidden остаётся gated; proxied recovery больше не вызывает `HA Stream.update_source()` с тем же URL и не может пересечься с idle stop через HA `_fast_restart_once`.
- **Startup-grid live verification (2026-07-16, `3a3ad02`):** после deployment ранние explicit lift-camera opens создают go2rtc streams и воспроизводятся; после закрытия HA UI лишний non-preload consumer не остаётся. Long-idle, scheduled 28:30 refresh и go2rtc-restart acceptance остаются отдельными незакрытыми сценариями.
- **Automated evidence in branch:**
  - `test_config_flow_keep_warm.py` — defaults/dependency/persistence;
  - `test_go2rtc_client.py` / `test_go2rtc_upsert.py` — PATCH-only source, dedicated preload API, producer sanitization + no streams PUT;
  - `test_stream_manager.py`, `test_stream_manager_reconcile.py`, `test_stream_manager_scheduler.py`, `test_stream_manager_lifecycle.py` — mint/PATCH/preload ordering, dedup/policy/cadence/retry, inactive-producer re-arm, restart, preload-first cleanup и unload; pre-visibility hidden gate доказывает zero background mint/PATCH/preload и сохраняет user-shown override; explicit HA-open до и после startup доказывает lazy mint/PATCH без preload при выключенной background publication; unload interleavings покрывают running reconcile и cancellation во время preload request; in-place options tests доказывают no reload/preload churn, main on/off, short interactive ramp при сохранённом cold-start jitter, transport fallback и concurrent late-mint/PATCH guards;
  - `test_sensor_rtsp_urls.py` — preloaded+active+fresh и no-secret attrs;
  - local gates: 131 focused, 151 related regressions, 549 full suite passed.
- **Production acceptance (accepted 2026-07-16):** затронутые камеры получают active preload и открываются externally после idle без HA-open; active consumer переживает PATCH; go2rtc restart → restore ≤60s; disabled/hidden cleanup policy; concurrent reasons → one mint/PATCH/preload; policy toggles не reload-ят integration и не обнуляют existing eligible producers; option-off удаляет idle registrations, unload снимает background consumers. Финальный read-only snapshot после выполненного владельцем рестарта показал `3/3` managed streams с active producer и preload consumer; за 5 секунд суммарный `bytes_recv` вырос примерно на 4.8 MB. Вместе с ранее пройденными startup-grid, hidden/on-demand, toggle-latency и orphan-consumer сценариями владелец принял live gate как готовый к 4.0.0. Точный checklist — [`features/go2rtc-stream-manager/design.md`](../features/go2rtc-stream-manager/design.md).
- **Security boundary:** source URL не хранится в manager state; diagnostic RTSP URL без credentials; errors/logs содержат только sanitized category/type.
- **Related:** A-71 остаётся production-proven active-consumer recovery; A-82 закрыт в master через PR #71; A-83 intentionally deferred; A-84 требует live config-persistence evidence.

### A-97. Независимый review можно было заменить self-review и пропустить до PR

- **Status:** ✅ **RESOLVED** — merged в PR #80 (`0c220a2`). Финальный candidate `ef96564` получил независимые code/security/HA/QA/docs approvals, durable PR evidence и зелёный remote CI; self-review больше не может закрыть обязательные review gates.
- **Severity:** P1 process/reliability.
- **Area:** `AGENTS.md`, `.agents/**`, Claude/Codex/Cursor/Copilot adapters, hooks, `workflow.md`, `docs/aidd/**`, ADR-0015/0016 и maintenance rules.
- **Evidence (2026-08-10):** после рекомендации subagent-driven режима короткое «го» было ошибочно интерпретировано как inline execution. FCM fix прошёл self-review, но PR #78 был опубликован до независимых code/HA/security reviews.
- **Root cause:** источники процесса не определяли единые semantics approval, immutable candidate tuple, reviewer independence и post-push CI/evidence; роли/rules/commands дополнительно копировались между tool-specific каталогами и расходились вместе с relative paths.
- **Fix in master:** ADR-0015 задаёт candidate lifecycle. ADR-0016 закрепляет `AGENTS.md` + `.agents/{roles,rules,commands,hooks}` как нейтральный source of truth; `.claude/**`, `.codex/**`, `.cursor/**`, Copilot instructions и command skills сведены к discovery/runtime adapters. Contract tests проверяют parity, thin adapters, canonical paths и отсутствие parent-relative Markdown fences. `TESTS_PASS` отделён от post-push `CI_GREEN`; live test baseline принадлежит только `testing/strategy.md`.
- **Acceptance:** AIDD changes опубликованы отдельным логическим PR; все обязательные reviewers одобряют один tuple; adapter contract tests, reconciliation/secret scanners, links и полный suite зелёные.

### A-98. PR Pre-Release падал с 403 для PR из форка

- **Status:** ✅ **RESOLVED** — PR #82 и `c9f7590` в `master`. Повторный прогон внешнего PR #81 действительно опубликовал `pr-81` с ZIP.
- **Severity:** P2 CI/release.
- **Сверка:** `approval_policy=all_external_contributors` подтверждена через GitHub API. [Публикация pr-81](https://github.com/gentslava/elektronny-gorod/actions/runs/33657307307/job/100338951541) и [cleanup после merge](https://github.com/gentslava/elektronny-gorod/actions/runs/33657563396) прошли.
- **Area:** `.github/workflows/prerelease.yaml`, `prerelease-publish.yaml`, `prerelease-cleanup.yaml`.
- **Evidence (2026-09-01):** run [33506288560](https://github.com/gentslava/elektronny-gorod/actions/runs/33506288560) на PR #81 — `Resource not accessible by integration` (HTTP 403) при создании релиза `pr-81`; первый прогон того же PR получил статус `action_required`. Настройка репозитория при этом `default_workflow_permissions: write`, а прогоны с веток самого репозитория (`release/4.0.1`, `fix/fcm-circuit-breaker`) успешны.
- **Root cause:** для события `pull_request` из форка GitHub всегда выдаёт read-only `GITHUB_TOKEN`; это не переопределяется ни настройкой репозитория, ни блоком `permissions:` в workflow. Прежняя одностадийная схема создавала релиз прямо из прогона на коде PR и потому работала только для веток внутри репозитория.
- **Fix:** сборка zip отделена от публикации. Публикация выполняется на событии `workflow_run` в контексте base-репозитория, где токен может иметь `contents: write`. Номер PR не берётся из артефакта (он подконтролен автору fork-PR и позволял бы перезаписать пререлиз чужого PR), а резолвится по доверенному `workflow_run.head_sha` через API. Публикацию для форков гейтит штатное одобрение прогона мейнтейнером (`approval_policy: all_external_contributors`), которое GitHub требует заново на каждый push: без него сборка не доходит до `conclusion == success`. Cleanup переведён на `pull_request_target`, поскольку при закрытии fork-PR токен точно так же read-only. **Revised 2026-12-07:** cleanup вернулся на `pull_request` и пропускает форки — GitHub заблокировал `pull_request_target` по умолчанию ([A-153](#a-153-пререлизы-pr-n-не-удалялись-после-merge-github-заблокировал-pull_request_target)).
- **Known limitations:** гейт публикации живёт **вне репозитория** — это настройка Actions `approval_policy`, которая должна иметь значение `all_external_contributors`; проверяется через `gh api repos/gentslava/elektronny-gorod/actions/permissions/fork-pr-contributor-approval`. Ни один файл репозитория не сломается и не предупредит, если её понизят: при дефолтном для публичных репозиториев `first_time_contributors` возвращающийся внешний контрибьютор получает прогон без одобрения, тот доходит до `conclusion: success`, и сборка публикуется автоматически. Одобрение прогона — общая кнопка на все workflow PR, поэтому решение «прогнать тесты» и решение «раздать сборку пользователям HACS» не разделены. Состояние PR перепроверяется непосредственно перед созданием релиза. Экшены закреплены мажорными тегами, а не SHA: решение владельца, поскольку пины без ручного обслуживания фиксируют и будущие уязвимости; цена — доверие к переносимому тегу в job с `contents: write`. Релиз пересоздаётся (delete + create), поэтому при сбое создания PR временно остаётся без пререлиза.
- **Связанный долг CI:** Python Tests уже имеет `contents: read`. HACS и hassfest наследуют `write` из настроек репозитория. Для них отдельно сузить права до требуемого минимума и проверить пины сторонних actions.

### A-109. Заявка Silver была поднята и отозвана в тот же день

- **Status:** ✅ **RESOLVED** — `1607abb` (PR #95); откат — прямой правкой `master`; повторная заявка после закрытия обоих правил — ветка `feat/silver-coverage`.
- **Severity:** **P2 (process)** — ложная заявка уровня качества в отгружаемом манифесте.
- **Area:** `manifest.json`, [`quality-scale.md`](../architecture/quality-scale.md), [`summary.md`](../summary.md).
- **Что произошло:** после закрытия пяти правил Silver уровень был поднят в манифесте с `bronze` на `silver`. Независимый `ha-expert` показал, что два правила уровня не выполнены, и заявка отозвана в том же изменении.
- **Root cause:** Silver-правило `test-coverage` («above 95% test coverage for all integration modules») спутано с Bronze-правилом `config-flow-test-coverage` (100% на `config_flow.py`). Второе действительно закрыто в [A-107](project-audit.md), и его evidence был подставлен под первое. Замер на кандидате: общее покрытие **85%**, ниже 95% — 19 модулей, в том числе `api.py` 44%, `sip/bridge.py` 30%, `sip/protocol.py` 43%, `sip/manager.py` 48%. Формулировка правила перепроверена у первоисточника.
- **Второе невыполненное правило:** `action-exceptions`. В документе стояло `n/a`, хотя интеграция регистрирует два действия. Сервис `answer` без активного вызова завершается успешно и молча пишет предупреждение в лог (`__init__.py:289-298`), `hangup` не сигнализирует вовсе — ровно тот дефект, который в этом же релизе исправлен для `lock.lock`. Вынесено в [A-110](project-audit.md).
- **Урок, записанный отдельно:** оба отзыва произошли по одной причине — evidence одного правила подставлялся под другое. В первый раз `config-flow-test-coverage` под `test-coverage`, во второй `docs-actions` под `action-setup`. Проверка заявки уровня должна начинаться с чтения текста правила, а не с поиска подходящей цифры.
- **Смежная ошибка, снята:** в первом заходе записано, что из Bronze остаётся `brands` и нужен PR в сторонний репозиторий. Это неверно — бренд опубликован: `custom_integrations/elektronny_gorod` содержит `icon.png`, `icon@2x.png`, `logo.png`, `logo@2x.png` (проверено 2026-09-06, контроль на несуществующей интеграции даёт 404). По написанному кто-то пошёл бы открывать ненужный PR.
- **Почему это не поймали автоматически:** hassfest выходит из IQS-валидатора для не-core интеграций сразу (`script/hassfest/quality_scale.py`), а Home Assistant поле `quality_scale` у кастомных вовсе не читает (`loader.py:854-859` возвращает `custom`). Единственная проверка такой заявки — независимый reviewer, и правило D-05 в [ADR-0010](../decisions/0010-aidd-state-reconciliation.md) требует ровно этого: не поднимать уровень выше подтверждённого гейтами.
- **Чем закончилось:** заявка поднималась дважды и дважды отзывалась, прежде чем стала верной. Второй отзыв: `ha-expert` показал по практике ревью ядра (PR #162463, #149736), что «above 95% **for all integration modules**» читается помодульно, а у нас 14 модулей были ниже порога при агрегате 95.02%. Тогда же QA нашёл, что заявка держалась на тесте без единого утверждения: снятие `test_every_method_guards_the_response_type` опускало покрытие до 94.77%. Итог — покрытие доведено так, что оговорка не нужна: **все 42 модуля выше 95%**. Чтобы заявка не держалась на разовом замере, порог закреплён в CI отдельным шагом, и он помодульный: агрегатного было бы мало — модуль, упавший до нуля, прячется за общей цифрой (ADR-0010 D-05). Живые цифры — в [`testing/strategy.md`](../testing/strategy.md), единственном их источнике.
- **Что было сделано до отзыва:** пять правил Silver закрыты по-настоящему и откатом не затронуты — переавторизация ([A-108](project-audit.md)), покрытие config flow ([A-107](project-audit.md)), `parallel-updates`, `log-when-unavailable`, документация. Плюс `runtime-data`: координатор переехал в `entry.runtime_data` с типизированным алиасом.

### A-110. Сервисы ответа и отбоя молча ничего не делают

- **Status:** ✅ **RESOLVED** — `ac4d5b6`, `c69163d` (PR #96).
- **Severity:** **P2** — элемент управления, который не работает и не объясняет почему.
- **Area:** `__init__.py:289-298`, `services.yaml`.
- **Evidence (2026-09-06):** `elektronny_gorod.answer` без активного вызова домофона проходит по всем контроллерам, не находит вызова и пишет `LOGGER.warning`, завершаясь успешно. `elektronny_gorod.hangup` не сигнализирует об отсутствии вызова вовсе.
- **Почему это дефект:** для вызывающего успешный сервис означает «сделано». Автоматизация, построенная на `answer`, не отличит ответ на звонок от промаха по времени. Это тот же класс, что кнопка «Закрыть» у замка, исправленная в этом релизе: правило Silver `action-exceptions` требует поднимать `ServiceValidationError`, когда пользователь ссылается на то, чего нет.
- **Как закрыто:** оба действия отвечают `ServiceValidationError` с переведённой причиной, когда отвечать или завершать нечего. Регистрация действий переехала в `async_setup` (правило Bronze `action-setup`): действие обязано существовать даже при незагруженной записи, иначе автоматизация падает с «сервис не найден» и человек ищет ошибку не там. Тем же классом закрыты переключатели «не беспокоить»: раньше отказ оператора уходил в лог, а тумблер молча возвращался.
- **Регрессия, найденная ревью и снятая:** первый вариант `hangup` отбирал контроллеры по `current_call()`. Этот признак гаснет по истечении **окна ответа**, а разговор живёт дальше — живой звонок с открытым микрофоном отказывался завершаться и держался до 120-секундной страховки. Теперь решение принимает сам контроллер: `async_hangup()` сообщает, было ли что снимать.
- **Вторая регрессия, найденная ревью и снятая:** переезд регистрации в `async_setup` был сделан без парной правки `async_unload_entry`, где действия снимались при выгрузке последней записи. `async_setup` компонента HA зовёт один раз за запуск (домен остаётся в `hass.config.components`), поэтому после первого же reload — смена опций, переавторизация, кнопка «Перезагрузить» или саморелоад миграции видимости — оба действия исчезали до перезапуска HA. Правило `action-setup` существует ровно затем, чтобы действие было даже при незагруженной записи; получилось наоборот. Независимо воспроизведено `code-reviewer` и `ha-expert`.
- **Связь:** блокирует заявку Silver вместе с `test-coverage` ([A-109](project-audit.md)).

### A-111. Открытие двери отчитывалось успехом, когда дверь не открылась

- **Status:** ✅ **RESOLVED** — `ac4d5b6`, `c881729` (PR #96).
- **Severity:** **P2** — действие, результат которого нельзя проверить.
- **Area:** `lock.py:async_unlock`.
- **Evidence (2026-09-07):** `ClientError` от оператора глотался, замок вставал в `JAMMED`, через две секунды возвращался в `LOCKED`, а вызов `lock.unlock` завершался успешно. Найдено `ha-expert` при сверке правила `action-exceptions` с первоисточником: правило прямо распространяется на действия платформ, а сетевой отказ — его пример для `HomeAssistantError`.
- **Почему это дефект:** автоматизация «открыть и впустить» не отличала открытую дверь от закрытой, а через две секунды исчезал и визуальный след. Тот же класс, что `answer`/`hangup` в [A-110](project-audit.md): предыдущий круг закрыл `lock.lock` — действие, которое не может сработать в принципе, — и пропустил то, которое реально отказывает.
- **Как закрыто:** состояние `JAMMED` остаётся (оно информативно), но действие поднимает `HomeAssistantError` с ключом `cannot_unlock` и переводом на оба языка.

### A-112. Недоступность оператора писала трейсбек на каждом цикле

- **Status:** ✅ **RESOLVED** — `e8bcf38`, `03cb952`, `89409e5`, `a9422fb` (PR #96).
- **Severity:** **P3** — журнал, в котором не найти ничего другого.
- **Area:** `coordinator.py:_async_update_data`.
- **Evidence (2026-09-07):** `LOGGER.exception("Failed to load subscriber places")` стоял на главном пути недоступности без ограничения по фронту: при интервале в пять минут это 288 полных трейсбеков за сутки молчания оператора. Рядом `UpdateFailed(f"places: {ex}")` вклеивал сырой текст исключения — против собственного обоснования в `_note_failure`, где текст оператора не выпускается наружу, потому что в нём бывает адрес или идентификатор.
- **Почему это дефект:** правило Silver `log-when-unavailable` требует одной записи о пропаже и одной о возвращении. Дедупликация в `_note_failure` покрывала только подзапросы по адресам; путь «оператор недоступен целиком» — тот самый, о котором правило, — не покрывала.
- **Как закрыто:** своего лога на этом пути нет вовсе — ядро само пишет об отказе один раз на переходе и о возвращении данных (`Error fetching … data` / `Fetching … data recovered`), так что любая своя строка была дублем. Наружу уходит тип исключения, а не текст. Тем же фронтом ограничена жалоба на пустой список адресов: у заблокированного аккаунта он пуст сутками.
- **Первая правка была неполной:** `code-reviewer` показал, что убран был трейсбек, а не объём. Слоем ниже, в `http.py`, стоял `LOGGER.error` на каждый неуспешный ответ REST — те же 288 записей в сутки на каждый endpoint, и они же сводили на нет дедупликацию `_note_failure` для подзапросов. Строка понижена до `debug` по тому же основанию, что уже было записано рядом для бинарной ветки: транспорт не знает, значим ли отказ, — решает вызывающий. Тогда же нашлось, что на `debug` URL auth-запроса печатался целиком, с телефоном в пути, хотя заголовки и признак тела та же функция уже прятала; URL пропущен через `redact_path`.
- **Известные хвосты, вынесенные за кандидат.** История событий (`history.py`) свои отказы пишет на `debug` и наружу их не поднимает: с возвратом транспорта к `debug` устойчивый отказ операторских event-эндпоинтов следа выше `debug` не оставляет. Достижимость сервиса при этом закрывает не этот фронт, а ядро (`Error fetching … data` на переходе); история же вспомогательная, поэтому правило Silver это не рушит — но пункт заведён осознанно, а не пропущен. Там же: восстановление видимости на старте (`_sync_visibility`) работает по снимку первого обновления, и если настройки экранов в этот момент недоступны или пришли неожиданной формой, скрытые интеграцией сущности показываются снова; поведение то же, что и до ветки. Неожиданная форма отмечается на `debug` — что именно не так, без тела (раздел в префиксе — тот, который спрашивали: для дрейфа корня строка приходит по разу на каждый запрошенный раздел); на уровне выше о ней сказать нечего, для человека это неотличимо от «ничего не скрыто». На фронт «Настройки экранов» садится только та, на которой разбор бросает (неитерируемое вместо списка): фронт владеет этим ответом, и там жалоба уже обычная.
- **Осознанная плата за разведённые фронты:** вложенность допускает пару строк «Камеры места: нет данных» и «Сборка камер: данные снова приходят» в одном цикле — разные фронты про разные факты. Имена разведены нарочно: пока внешний фронт назывался просто «Камеры», в журнале обе строки читались как об одном и том же. Слить их обратно значило бы вернуть то, ради чего они и разведены: отказ по общедомовым гасил бы камеру домофона у двери.

### A-113. Переключатели «не беспокоить» теряли одно из двух переключений

- **Status:** ✅ **RESOLVED** — `03cb952`, `6ffecf2` (PR #96).
- **Severity:** **P2** — действие, отменяющее соседнее.
- **Area:** `switch.py:_set_status`, `coordinator.py:async_set_dnd`.
- **Evidence (2026-09-07):** `code-reviewer` воспроизвёл на одном вызове `switch.turn_on`, нацеленном на два переключателя одного адреса: первый POST уходит с `INTERCOM_CALLS: True`, второй — с `INTERCOM_CALLS: False`. Человек включает два тумблера, у оператора включается один.
- **Root cause:** каждый переключатель строит полный payload из трёх пунктов, читая `coordinator.data`, а `async_set_dnd` снимок не трогала. Дефект держался на двух разных механизмах сразу, и первое объяснение было неверным в обе стороны: дебаунсер `async_request_refresh` первый вызов в окне выполняет **немедленно**, так что после первого переключения снимок как раз перечитывается у оператора, — устаревшие данные получают все последующие, отложенные на десять секунд. И сериализация действий тут не «ни при чём»: без неё все три переключателя строят payload из одного снимка одновременно, и записывать в него уже поздно. Механизм перепроверен по `update_coordinator.py` после находки `code-reviewer`.
- **Как закрыто:** обе половины — `async_set_dnd` записывает принятый payload в снимок и уведомляет подписчиков (иначе состояние в интерфейсе отстаёт до следующего обновления, и тумблер на глазах отскакивает назад), и сохранена сериализация действий. Закреплено на уровне действия: `test_turning_on_every_switch_of_a_place_keeps_all_three` падает при снятии любой из двух половин — до этого теста снятие `PARALLEL_UPDATES` переживал весь набор.

### A-114. Страховка от зависшего просмотра проверялась тестом, который не мог упасть

- **Status:** ✅ **RESOLVED** — `f09df52` (PR #96).
- **Severity:** **P3** — ложная уверенность в защите от [A-68](project-audit.md).
- **Area:** `tests/test_camera_stream_dedup.py`.
- **Evidence (2026-09-07):** `qa-engineer` показал, что `test_first_caller_cancelled_does_not_hang_waiters` принимал таймаут ожидания как «acceptable» — то есть считал допустимым ровно то зависание, ради которого написан. Единственное утверждение (`result2 is not None or result2 is None`) — тавтология, и при этом недостижимая строка.
- **Как закрыто:** таймаут теперь проваливает тест, а от отменённого владельца требуется именно `CancelledError`.
- **Что выяснилось попутно:** одиночные мутации этот тест не роняют не потому, что он слаб, а потому что инвариант защищён дважды — `except BaseException` разрешает future отменой владельца, а `finally` страхует сверху. Тест ловит снятие обоих механизмов сразу; прежняя версия не ловила и этого.

### A-115. Редакция телефона в журнале держалась не везде и не на всяком формате

- **Status:** ✅ **RESOLVED** — `ae4f83a` (PR #96).
- **Severity:** **P2 privacy** — номер абонента в логе, который люди прикладывают к issue.
- **Area:** `http.py:_log_response`, `_logging.py:_AUTH_PATH_ID_PATTERN`, `tests/test_http.py`.
- **Evidence (2026-09-07):** `security-auditor` показал две вещи. Первая: из трёх строк, где применяется `redact_path`, одна — в `_log_response` — не исполнялась ни одним тестом, потому что дублёр ответа отдавал константный `url`; снятие редакции с неё переживало все 1161 тест. Именно эта строка пишется на **каждом** auth-запросе, включая успешный вход, тогда как строка отказа — только на неуспешном. Вторая: маска `\+?\d+` прекращала совпадение на первом разделителе, поэтому номер вида `8 999 123-45-67` терял ровно одну цифру — в логе оставалось девять из десяти.
- **Почему это дефект, а не недосмотр покрытия:** поле в форме подписано «номер телефона или договора», формат не навязан и не проверяется, так что вводят как привычно. Строка пишется до отправки запроса — неудача запроса от утечки не спасает.
- **Как закрыто:** дублёр ответа зеркалит запрошенный URL, и существующее утверждение начало покрывать третью строку (мутация теперь роняет тест); маска закрывает сегмент целиком (`[^/?#]+`), проверено на шести формах записи номера.
- **Смежное, оттуда же:** после понижения лога транспорта до `debug` неудачная отвязка push-токена при удалении записи осталась вовсе без сигнала — метод отказ глотает, а вызывающий возврат игнорировал. Токен, оставшийся у оператора, — это push-и на устройство, которое интеграцию уже удалило. Теперь это `warning`.
- **Понижение оказалось слишком широким, и это тоже нашло ревью:** методы вроде `query_cameras` отказ глотают и возвращают пустой список, так что молчащий транспорт оставлял исчезнувшие камеры вообще без следа в журнале — на любом уровне. Правило требует одной строки на пропажу, а не нуля.
- **Промежуточная попытка была неверной и отозвана.** Сначала я завёл жалобу по фронту прямо в транспорте — `warning` на первый отказ пары «путь + статус». `ha-expert` и `security-auditor` независимо показали, что ключ по пути не работает в обе стороны: места, различающиеся только query-строкой (`finance?placeId=`), схлопываются в один ключ, и при двух местах успех одного чистит отметку другого — те же 288 записей в сутки; а на endpoint-ах с идентификатором в пути (архивная запись) ключ, наоборот, размножается, и `warning` приходит на каждый штатный «клип старше срока хранения». Транспорт вернулся к `debug`.
- **Как закрыто на самом деле (для данных координатора; история — отдельный хвост, записан в [A-112](project-audit.md)):** отказ перестали глотать в `query_cameras`, `query_public_cameras`, `query_screens_settings` и `query_dnd_settings` — пустой ответ оператора и его молчание разные вещи, и различить их может только вызывающий. Координатор уже логировал по фронту с правильной гранулярностью «вид данных + место», просто до него отказ не доходил. Источники камер разведены под отдельные фронты, чтобы отказ по общедомовым не уносил камеру домофона у двери.

### A-126. Diagnostics выгружает учётные данные из URL go2rtc

- **Status:** ✅ **RESOLVED** — в `master` (`c146870`, [PR #109](https://github.com/gentslava/elektronny-gorod/pull/109)). Подтверждено синтетическими регрессиями для `entry.data` и `entry.options`; живой стенд HA вне scope проверки.
- **Severity:** **P1** — если URL содержит учётные данные, они попадут в выгрузку diagnostics, которой пользователь может поделиться.
- **Evidence:** OptionsFlow сохраняет нормализованный `go2rtc_base_url`, включая userinfo. Diagnostics применяет редакцию по ключам к `entry.as_dict()`. Ключ URL отсутствует в `TO_REDACT`. Две изолированные пробы с синтетическим URL воспроизвели дефект в `entry.data` и `entry.options`.
- **Как исправлено (`c146870`):** `CONF_GO2RTC_BASE_URL` добавлен в `TO_REDACT` в `diagnostics.py`, поэтому `async_redact_data` полностью маскирует значение в `entry.data` и `entry.options` (защищая userinfo, reverse-proxy path tokens, query/fragment и не падая на битом punycode `xn--`), сохраняя сохранённые настройки подключения и config flow без изменений. Регрессии в `tests/test_diagnostics.py` и изолированных пробах зелёные на синтетических данных.
- **Acceptance:** выгрузка маскирует URL в обоих хранилищах, включая уже настроенные записи. Настройки подключения сохраняются. См. [S-30](security.md#s-30-учётные-данные-в-url-go2rtc-попадают-в-diagnostics).

### A-127. Архив может вернуть неиграемый сегмент или ссылку на вытесненную сессию

- **Status:** ✅ **RESOLVED** — в `master` через [PR #113](https://github.com/gentslava/elektronny-gorod/pull/113) (`2d065a9`; исправление готовилось в `fix/refactor-review-followups` поверх PR #112). Подтверждено синтетическими пробами и регрессиями; живой стенд вне scope. Сверено 2026-11-30.
- **Severity:** P2. Воспроизведение текущего события может начаться с пропуском видео или завершиться ошибкой `404`.
- **Evidence:** синтетические пробы на `0c0bddd` и `5369287` подтвердили ротацию на отброшенном ключевом кадре с повторным DTS, выдачу URL после вытеснения сессии и отсутствие явного закрытия ресурсов при сбое создания MPEG-TS. [Ревью PR #112](https://github.com/gentslava/elektronny-gorod/pull/112#pullrequestreview-6086725962).
- **Исправление:** `archive_hls.py` применяет проверку DTS перед ротацией и освобождает буфер и контейнер при сбое начальной настройки. `media_source.py` после ожидания готовности сверяет сессию с реестром и при вытеснении возвращается к эфиру, пока запись HA активна.
- **Проверка:** `test_archive_hls.py` и `test_media_source.py` покрывают эти пути через remux и resolve. Связанный сценарий воспроизведения — [A-124](#a-124-идущее-событие-в-медиабраузере-бесконечно-грузится-вместо-просмотра).

### A-128. Повреждённая строка ответа оператора скрывает камеры адреса

- **Status:** ✅ **RESOLVED** — частично через [PR #113](https://github.com/gentslava/elektronny-gorod/pull/113) (merge `2d065a9`), полностью — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `9ac8d30`, `9458883`).
- **Severity:** P2. Один `null` в списке мог исключить из снимка камеры других источников того же адреса.
- **Evidence:** в синтетическом обновлении с `null` среди исправных личных камер на `0c0bddd` и `5369287` терялись камеры домофона и пропускался запрос общедомовых камер. [Замечание в PR #112](https://github.com/gentslava/elektronny-gorod/pull/112#discussion_r4718233041).
- **Исправление и проверка (PR #113):** общий разбор списков личных и общедомовых камер в `coordinator.py` пропускает элементы, которые не являются объектами. `test_operator_failures.py` проверяет сохранение исправных камер всех источников, порядок устранения дублей и видимость.
- **Остаток, найденный пред-релизным ревью 2026-11-30:** граница закрывала только списки камер. `null` среди домофонов или подъездов и ответ `{"data": null}` вместо списка по-прежнему бросали исключение под фронтом сборки, и адрес терял все камеры и замки, хотя остальные строки были исправны.
- **Как закрыто (`9ac8d30`):** одна граница нормализации в координаторе — `_dict_rows` оставляет от операторского списка только объекты, не-список считает пустым; `_access_control_rows` нормализует домофоны один раз для сборщиков камер и замков, а домофон, у которого подъезды пришли, но ни один не разобрался, пропускается целиком — иначе он выглядел бы дверью без подъездов и дал бы лишние камеру и замок уровня домофона. Параметризованные регрессии — в `test_operator_failures.py`.
- **Revised 2026-11-30 (`9458883`, ревью CodeRabbit на PR #115):** «не-список считает пустым» оставляло тихую пропажу. Ответ домофонов с `data`, не являющимся списком (`null`, объект), разбирался как пустой, шаг считался успешным, и домофонные камеры и замки адреса исчезали из снимка без строки в журнале — против правила Silver `log-when-unavailable`. Так же молча пропадали личные и общедомовые камеры, хотя их запросы отдают отказ наружу именно ради видимой пропажи ([A-115](#a-115-редакция-телефона-в-журнале-держалась-не-везде-и-не-на-всяком-формате)). Теперь ответ всех трёх списков проходит `_operator_list`: не-список бросает `TypeError` под фронтом своего вида данных («Домофоны», «Камеры места», «Общедомовые камеры») — одна жалоба через `_note_failure` и одна строка о возвращении. Законный пустой список — успех; битые строки внутри списка, как и раньше, отбрасываются без отказа шага. Регрессия — `test_list_answer_that_is_not_a_list_complains_once` (`null` и объект для каждого из трёх видов: одна жалоба за три цикла, остальные данные адреса целы, исправный ответ — одна строка о возвращении).

### A-124. Идущее событие в медиабраузере бесконечно грузится вместо просмотра

- **Status:** ✅ **RESOLVED** — шаг 2 в `master` (`665b40c`, [PR #106](https://github.com/gentslava/elektronny-gorod/pull/106)). Старт с первого кадра подтверждён на синтетическом FLV через HA Media Source.
- **Severity:** **P2** — UX: самое свежее событие, пока камера ещё видит движение, в HA не открывается; в приложении его можно смотреть с начала и переключиться на эфир.
- **Area:** `media_source.py` (`_browse_day`, `async_resolve_media`, lifecycle архивных сессий), `archive_hls.py` (`ArchiveHlsSession`, `_BytePipe`, PyAV FLV→MPEG-TS remux, `ArchivePlaylistView`, `ArchiveSegmentView`), `clip_proxy.py` (`sign_scoped_token`/`verify_scoped_token`), `api.py` (`query_camera_archive_stream`), `__init__.py` (выгрузка).
- **Diagnostic evidence (2026-10-26, прод):** два снимка `GET /rest/v2/forpost/cameras/{id}/events` с интервалом ~90 с. У идущих событий окончание `Time + Duration` лежит в будущем относительно момента запроса (на 2–19 с) и сдвигается, пока длится движение (30 → 70 с, 110 → 139 с); завершённые события не меняются. Флаги `isAvailable` и `IsGotoEnabled` у идущего события уже `true`/`1`, поэтому браузер показывает его как готовый клип. `downloads` отдаёт файл без индекса `moov` (A-123), прокси ждёт бюджет подготовки и отвечает `503` — для зрителя это бесконечная загрузка. Владелец: в «Мой Дом» то же событие можно включить с начала, пока оно идёт, и переключиться на эфир.
- **Дополнительная диагностика (2026-11-26, стенд):** проверка нативного HA `Stream` + `HLS_PROVIDER` подтвердила, что штатный live HLS HA держит скользящее окно (`MAX_SEGMENTS=5`) и жёстко ставит `#EXT-X-START:TIME-OFFSET=-2.000,PRECISE=YES`, из-за чего плеер перепрыгивает к живому краю, а при росте окна теряет начальный сегмент `TS=timestamp`.
- **Causal chain:** признак «запись идёт» есть только во времени окончания, флаги его не отражают → браузер отдаёт идущее событие как клип → клип ещё не дописан → воспроизведение не стартует; а штатный HA live HLS при подключении к потоку архива режет начало события.
- **План:** шаг 1 — идущее событие (окончание не раньше, чем ~15 с назад) помечается «идёт запись» и открывает эфир этой камеры; шаг 2 — просмотр идущей записи с начала через поток архива `cameras/{id}/video?TS=<начало>` (как приложение) и интеграционный same-origin `#EXT-X-PLAYLIST-TYPE:EVENT` HLS без патчей HA core и фронтенда.
- **Как закрыто (шаг 1):** `media_source.py` считает событие идущим, пока `timestamp + duration > now - _LIVE_GRACE_SEC` (15 с, константа модуля). В списке дня такое событие остаётся играемым, а вместо длительности получает метку «● Идёт запись · HH:MM:SS» (ключ `recording_in_progress` в категории `common`, EN-fallback в модуле); заголовки завершённых событий не меняются. Resolve идущего события находит camera-сущность по стабильному unique_id в entity registry и делегирует эфир штатному camera media source HA через публичный `media_source.async_resolve_media` (`media-source://camera/<entity_id>`). Нет сущности, она выключена или эфир не разрешился — `Unresolvable` без отката на недописанный клип. Завершённые события по-прежнему идут через прокси клипа. Регрессия закреплена тестами A-124 в `tests/test_media_source.py`, включая границу окна grace. HLS-тип эфира `application/vnd.apple.mpegurl` нормализуется в `application/x-mpegURL`, потому что плеер медиабраузера фронтенда HA включает HLS только для него (находка на проде 2026-10-26: «Этот тип мультимедиа не поддерживается»).
- **Evidence для шага 2 (HAR «Мой Дом» 9.11.0, 2026-10-26):** приложение играет событие из списка, в том числе идущее, потоком архива `cameras/{id}/video?TS=<начало события>&TZ=<смещение, с>&LightStream=0&Format=H264&Speed=-1.0`; `data.URL` — HTTPS-поток `video/x-flv` того же вида, что эфир, новая ссылка на каждый запрос (раздел «Воспроизведение событий» в `api-reference.md`). Успешный ответ несёт `Error: null`, `ErrorCode: null`.
- **Как закрыто (шаг 2):** `api.query_camera_archive_stream(camera_id, start_ts, tz_offset)` запрашивает поток архива с параметрами в порядке приложения и возвращает `data.URL`; непригодное тело, `Error`/`ErrorCode` при HTTP 200 и отказ оператора (в том числе HTTP 500 / `11005` вне срока хранения, таймаут) дают `None`, ссылка и тело не логируются. `TZ` — смещение часового пояса HA в момент начала события (`dt_util`, учитывает летнее время). Перед минтом `async_ensure_archive_pyav` проверяет PyAV в executor и при отсутствии `av` обеспечивает зависимости `stream` через `homeassistant.requirements.async_get_integration_with_requirements(hass, "stream")` без запуска самой интеграции `stream` и без правки `manifest.json`; при отказе откат на эфир. Resolve идущего события создаёт `ArchiveHlsSession` (`archive_hls.py`), который серверной частью читает FLV по HTTPS через `async_get_clientsession(hass)` в ограниченный `_BytePipe` (`_PIPE_MAX_BYTES = 2 MiB`) и ремультиплексирует H.264 (+ опциональный AAC/MP3) в 2-секундные MPEG-TS сегменты (непрерывные DTS/PTS от 0). Лимиты байтов (остаток общего бюджета 64 MiB с учётом опубликованных сегментов через `_LimitedBytesWriter`) и длительности (`<= 6 s`) проверяются внутри ремукса на каждой записи/пакете до завершения сверхлимитного сегмента. Плейлист `/api/elektronny_gorod/archive/{session_id}/playlist.m3u8?t=<token>` отдаётся с `#EXT-X-PLAYLIST-TYPE:EVENT`, `#EXT-X-MEDIA-SEQUENCE:0`, `#EXT-X-START:TIME-OFFSET=0.000,PRECISE=YES`, неизменным `#EXT-X-TARGETDURATION:6`, `Cache-Control: private, no-store` и не удаляет уже опубликованные сегменты до завершения сессии (`#EXT-X-ENDLIST` при EOF или достижении лимитов). Единый бюджет `_ARCHIVE_READY_TIMEOUT_SEC` (12 с) охватывает обеспечение PyAV, минт ссылки и ожидание первого сегмента (или немедленный отказ worker/upstream); возвращается `PlayMedia(..., "application/x-mpegURL")`. Живая готовая сессия переиспользуется повторным и конкурентным resolve под per-entry lock; остановленная выбрасывается, и следующий resolve берёт свежую ссылку.
- **Жизненный цикл и ресурсы архивной сессии:** каждая сессия ограничена по буферу (64 MiB / 600 сегментов) и длительности сегмента (`6 s`), проактивно гасится по idle-таймеру (60 с, сбрасывается при каждом запросе плейлиста/сегмента), активных сессий одновременно не более 4 (вытеснение LRU), разрыв клиентского соединения обрабатывается без сбоев. Все терминальные пути worker-а (включая сбой remux после первого сегмента, переполнение лимитов и отмену) закрывают `_BytePipe` и останавливают upstream без потери уже опубликованных сегментов; таймаут `fut.result` отменяет future и блокирует запоздалую публикацию сегмента. `stop()` идемпотентен, закрывает `_BytePipe` и отменяет upstream до join задач и очистки сегментов. Остановка HA (`EVENT_HOMEASSISTANT_STOP` → `async_stop_all_archive_sessions`) гасит все активные сессии и таймеры даже без `async_unload_entry`. Выгрузка записи (`async_stop_archive_streams` в `async_unload_entry`) прерывает активный минт/проверку PyAV/ожидание готовности этого entry (не дожидаясь 30-секундного таймаута REST), затем под per-entry lock гасит активные сессии и дожидается фоновых остановок этого entry. Идентичность `self._coordinator(entry_id) is coordinator` перепроверяется после `query_camera_events`, под per-entry lock до проверки PyAV, до минта URL, сразу после минта URL до создания сессии и перед возвратом/откатом на эфир — уходящая (`UNLOAD_IN_PROGRESS`), остановленная или перезагруженная запись получает `Unresolvable` без создания сессии и без запуска эфира.
- **Решение по завершённым событиям:** они намеренно остаются MP4 через прокси клипа, а не поток архива: в медиабраузере HA конечный файл с перемоткой удобнее бесконечного потока, и это то же содержимое, что «Скачать» в приложении. Решение записано и комментарием в `media_source.py`.
- **Безопасность URL и разделение scope:** подписанный URL оператора остаётся строго внутри `aiohttp` в `ArchiveHlsSession._read_upstream`: `av.open` читает только in-memory `_BytePipe`, поэтому даже `libav.*` логи никогда не видят ссылку оператора. Клиентские URL используют непрозрачный 128-битный `session_id` и HMAC-токен (`sign_scoped_token`/`verify_scoped_token` из `clip_proxy.py`), привязанный к scope `"archive"` и `(session_id, entry_id, camera_id, event_id)` с проверкой идентичности активного координатора; токены `"clip"` и `"archive"` не взаимозаменяемы (`403` на перекрёстных и чужих запросах; `404` при выгрузке, остановленной, вытесненной или неизвестной сессии). Revised 2026-11-30: срок в архивном токене убран — 10-минутный TTL от выдачи обрывал воспроизведение живой сессии; токен действует ровно пока жива сессия, а сессия — не дольше 2 ч от создания ([A-136](#a-136-ссылка-архивного-просмотра-истекает-раньше-сессии), [S-21](security.md#s-21-mobile-app-parity-credential-surfaces)).
- **Границы проверки:** герметичные синтетические FLV (H.264, H.264+AAC, irregular GOP 0/2/5.2/7.2s, превышение длительности и байтового лимита) и прогрессивная отдача через `ArchivePlaylistView`/`ArchiveSegmentView` с декодированием реальных видео/аудио-кадров и PTS через `av` подтверждают сохранение сегмента `0.ts`, неизменный `TARGETDURATION:6` и независимость очереди/`stop()` от прогресса upstream; воспроизведение начала события в живом HA Media Browser и против живого API оператора остаются отдельной проверкой на стенде/проде.
- **Регрессия:** `tests/test_api_camera.py` (порядок query, бизнес-ошибки, HTTP 500, транспорт, отсутствие ссылки и тела в логах через настоящий `http.py`); `tests/test_archive_hls.py` (построение и рост EVENT-плейлиста от sequence 0, неизменный `TARGETDURATION`, сохранение `0.ts`, подписанные URL с проверкой живой сессии/чужих сессий/entry/camera/event и изоляции scope от `clip_proxy`, кодеки H.264/AAC/MP3 и отсев неподдерживаемого аудио/не-H.264, независимые байтовый и временной лимиты в remux до завершения сверхлимитного сегмента, bounded `_BytePipe` и немедленный cleanup при забитом pipe/ошибке/таймауте `fut.result`/отмене/зависшем upstream, идемпотентная остановка при `hass.async_stop()`, обеспечение `av` через `async_get_integration_with_requirements(hass, "stream")`, LRU-вытеснение, idle-таймер, разрыв клиента, герметичный end-to-end с декодированием реальных кадров/PTS при наличии `av`); `tests/test_media_source.py` (TZ по часовому поясу HA, регистрация clip+archive views, выдача same-origin EVENT playlist с MIME `application/x-mpegURL`, переиспользование, конкурентный resolve под per-entry lock, независимость двух записей, отдельный поток на каждое событие, прерывание задержанного минта/проверки PyAV при выгрузке без ожидания 30 с и без запуска эфира, единый бюджет readiness на задержанный минт, отказ PyAV-требований, откат на эфир, проброс `CancelledError`, `is_stopping`, завершённое событие без запроса архива); `tests/test_clip_proxy.py` (изоляция `clip` vs `archive` scope); `tests/test_stream_manager_lifecycle.py` (выгрузка записи останавливает её архивные потоки); `tests/test_init.py` (ленивый импорт `media_source`).
- **Plan revision:** `a124/r3` (архитектура same-origin EVENT HLS одобрена владельцем 2026-11-26 поверх `a124/r2`). Execution mode: dispatched worker (`gentslava/a124-archive-gemini4`), независимые ревью `code-reviewer`, `ha-expert`, `qa-engineer`, `security-auditor` на интеграционном кандидате.

### A-123. Недописанный клип архива кешируется на 10 минут и не воспроизводится

- **Status:** ✅ **RESOLVED** — merged PR #104 (`3c23502`); на проде владелец подтвердил: завершённая запись подгружается и играет вместо зависания.
- **Severity:** **P2** — UX: самое свежее событие в медиабраузере не воспроизводится до истечения кеша, хотя оператор уже отдаёт полный файл.
- **Area:** `clip_proxy.py` — путь загрузки после ожидания подготовки (`423`), `_cache_put`.
- **Diagnostic evidence (2026-10-26, прод):** клип события, запрошенный примерно через две минуты после события. Оператор несколько раз ответил `423` («storage preparing»), затем `200` и тело около 3,4 МБ со структурой `ftyp, free, mdat(size=0)` без `moov` — MP4, который ещё дописывается; `ffprobe`: «moov atom not found». Прокси закешировал его на `_CACHE_TTL` (600 с). После истечения кеша тот же адрес вернул полный файл около 4,6 МБ: `ftyp, moov, mdat`, H.264 1080p, 60 с.
- **Causal chain:** оператор снимает `423` раньше, чем запись закрыта, и отдаёт растущий MP4 без индекса → прокси проверяет только непустое тело и кеширует → все запросы в течение TTL получают неиграемый файл, к оператору не обращаясь.
- **Направление фикса:** перед кешированием проверять, что MP4 завершён (на верхнем уровне есть `moov`, у `mdat` ненулевой размер); недописанный файл не кешировать и обрабатывать как продолжение подготовки в пределах `_DOWNLOAD_PREPARE_BUDGET`, по исчерпании — `503` «запись готовится».
- **Как закрыто:** `_mp4_complete` обходит верхнеуровневые box-ы и требует `moov`; тело без него не кешируется и обрабатывается как продолжение подготовки (тот же бюджет `_DOWNLOAD_PREPARE_BUDGET` и пауза `_prepare_delay`, что у `423`), по исчерпании — `503` «запись готовится». Регрессия закреплена тестами `test_incomplete_clip_*` и `test_mp4_complete`; фикстуры тела клипа в `tests/test_clip_proxy.py` заменены минимальным валидным mp4.
- **Plan revision:** `a123/r1`, approved scope by repository owner gentslava, 2026-10-26. Execution mode: subagent-driven. Reviewers: `code-reviewer`, `qa-engineer`.

### A-122. Отменённый ответ на вызов не освобождает SIP/RTP-порты и аудиомост

- **Status:** ✅ **RESOLVED** — в `master` (`c146870`, [PR #109](https://github.com/gentslava/elektronny-gorod/pull/109)). Подтверждено синтетическими регрессиями; живой звонок с отменой ответа на панели отдельно не проверялся.
- **Severity:** **P1** — надёжность: после отменённого ответа следующие вызовы могут не подняться, пока HA не перезапущен. Триггер узкий (только внешняя отмена вызова `answer`; карточка вызывает его без ожидания), но последствие тяжёлое.
- **Area:** `sip/call_controller.py:async_answer` (fallback register-on-answer и `_setup_audio_bridge`), `sip/manager.py:register_and_hold` / `accept` / `async_answer`.
- **Evidence (2026-10-26):** чтение кода при ревью PR #103. `async_answer` ловит `except Exception`, но не `CancelledError`. Если задачу ответа отменить (скрипт остановлен, автоматизация в `mode: restart`), уже поднятый `AudioBridge` остаётся на 40020 и не попадает в `self._bridge`. Fallback-путь: локальный `SipManager` при отмене внутри `register_and_hold` держит SIP-порт 5066 (RTP 40016 занимается только в `accept`) и не попадает в `self._manager`. Путь держимого вызова: `accept` первым делом забирает `_held`, поэтому отмена на `create_datagram_endpoint` оставляет SIP-транспорт на 5066, который `async_hangup` этого менеджера уже не видит.
- **Сверка на текущем master:** синтетическая отмена держимого `accept` оставляла мост, а отмена или `OSError` при создании RTP-сокета — держимый SIP-вызов без освобождения.
- **Как исправлено (`c146870`):** `SipManager.register_and_hold`, `SipManager.accept` и `SipManager.async_answer` защищены `try/finally` до фиксации результата — закрывают `sip`/`sip_transport`/`rtp_transport` и освобождают потреблённый `_held` при `CancelledError`, `OSError` или некорректном SDP с пробросом отмены/исключения. В `DoorbellCallController` `_setup_audio_bridge` останавливает мост при `BaseException`; `async_answer` через единый `_rollback_aborted_answer` при `Exception`, `CancelledError` или `not ok` локально останавливает непубликованный мост (без remote go2rtc `DELETE` и риска `TimeoutError`), очищает `_uplink_sink`, тихо отвязывает и освобождает принадлежащее этой попытке held-плечо (`async_hangup`) и выводит фазу из `connecting` в `error` без вмешательства в другой вызов (штатный `hangup`/BYE для опубликованного моста по-прежнему чистит go2rtc stream через `_teardown_audio_bridge`). Регрессии в `tests/test_sip_manager.py`, `tests/test_sip_call_controller.py` и изолированных пробах зелёные.
- **Граница:** гвард ответа из A-120 смотрит на занятость `_answer_lock`, поэтому после отмены он не залипает навсегда; поведение проброса `CancelledError` и деградации при `Exception` сохранено.

### A-121. После смены звонящего сенсор вытесненной панели остаётся в `ringing`

- **Status:** ✅ **RESOLVED** — в `master` (`c146870`, [PR #109](https://github.com/gentslava/elektronny-gorod/pull/109)). Подтверждено синтетическими регрессиями с `ElektronnyGorodCallStateSensor`; живое переключение двух панелей отдельно не проверялось.
- **Severity:** **P2** — UX: автоматизации на `to: ringing` у вытесненной панели не срабатывают на её следующий звонок; экран вызова не страдает.
- **Area:** `sip/call_controller.py:handle_signal` (ветка смены звонящего A-89), `_emit_call_state`, `sensor.py:_handle_call_state`.
- **Evidence (2026-10-26):** чтение кода `code-reviewer` при ревью PR #103. При смене звонящего (A-89) контроллер намеренно не эмитит `ended` за вытесненный вызов, чтобы единая карточка не мигала «Завершён», и сразу публикует `ringing` нового вызова. `sensor.*_call_state` фильтрует `EVENT_CALL_STATE` по своим `access_control_id`/`place_id`, поэтому сенсор вытесненной панели ни одного события больше не получает; `_on_idle_reset` эмитит `idle` с идентификаторами нового вызова и его тоже не возвращает.
- **Как исправлено (`c146870`):** при переключении `handle_signal` на другой `(place_id, access_control_id)` контроллер отправляет адресный `EVENT_CALL_STATE` со state `idle` (`call_id=None`, `started_at=None`) для вытесненной панели до публикации `ringing` нового вызова, а дедуп в `_emit_call_state` учитывает `(place_id, access_control_id, call_id)` (чтобы переключение при `call_id=None` не подавлялось по `None == None`). `eg-intercom-call-card.ts` переходит сразу к новому звонящему без `_enterEnded`, а сенсор первой панели выходит в `idle` и снова переходит `idle → ringing` на следующем звонке. Регрессии в `tests/test_sip_call_controller.py`, `tests/test_sensor_call_state.py` и изолированных пробах зелёные.

### A-120. Открытие двери и «Отклонить» без ответа не завершают вызов на панели

- **Status:** ✅ **RESOLVED** — фикс в `master` (PR #103, `dadbef4`). [#98](https://github.com/gentslava/elektronny-gorod/issues/98) закрыт до фикса. Подтверждено владельцем на живом HA 2026.12 (пререлиз `pr-122`, 2026-12-07): открытие двери и «Отклонить» гасят вызов на панели и в HA — и до ответа, и после ответа; после «Отклонить» дверь ещё можно открыть.
- **Severity:** **P2** — панель, трубка в квартире и телефоны семьи звонят до таймаута (~30 с) после того, как дверь уже открыта или вызов отклонён в HA.
- **Area:** `lock.py:async_unlock` (только REST `accessControlOpen`, SIP не затрагивается), `sip/manager.py:HeldCall.release` / `SipManager.async_hangup` (держимый вызов снимается закрытием сокетов без финального ответа), `sip/call_controller.py:async_hangup`.
- **Diagnostic evidence (2026-10-26, до изменения production-кода):** Android PCAP штатного приложения синхронно с DEBUG-логом HA на семи звонках; разбор — [call-answer-model.md](../features/intercom-two-way-audio/call-answer-model.md) §6a. Открытие через HA без ответа: в логе HA `100 Trying` без финального ответа, вызов звонит до +30 с. Ответ в приложении → «Открыть»: `200 OK` → REST-открытие → `BYE` от приложения, панель отпускает сразу, HA получает `CANCEL`. Приложение `200 OK` → `BYE` через 0,8 с без RTP — тоже немедленное завершение.
- **Causal chain:** панель отпускает вызов только после `200 OK` какого-либо ответвления → HA держит INVITE с `100 Trying` и при открытии/«Отклонить» не шлёт ни `200 OK`, ни финального ответа (`release()` просто закрывает сокеты) → оператор продолжает форкать вызов до таймаута панели.
- **Рассогласование с документацией:** [call-card-ux-spec.md](../features/intercom-two-way-audio/call-card-ux-spec.md) строка 3 описывает «Отклонить» до ответа как decline, после которого вызов завершается, — фактически панель звонит дальше; строки 4–5 («открыть, не трогая SIP», «разговор не прерывается») противоречат и запросу #98, и поведению приложения при открытии во время разговора.
- **Целевое поведение (согласовано владельцем 2026-10-26):** открытие той же панели без ответа → REST-открытие, затем `200 OK` → `BYE` после `ACK`; открытие во время разговора → REST-открытие, затем `BYE` (как приложение); «Отклонить» без ответа → `200 OK` → `BYE`. Цена — вызов, вероятно, учитывается как принятый, другие устройства получают «отвечено на другом устройстве»; фиксируется в release notes.
- **Граница:** когда регистратор оператора не отвечает и HA не держит вызов (4 из 7 звонков сеанса), сбросить панель нечем; это не регрессия и закрывается отдельно, если будет доказан путь.
- **Как закрыто (PR #103, `dadbef4`, план [plan-end-call-on-open.md](../features/intercom-two-way-audio/plan-end-call-on-open.md) `issue-98/r1`):** `SipProtocol` различает `ACK` и засчитывает только `ACK` с Call-ID своего диалога; `SipManager.async_end` завершает держимый вызов `200 OK` → `ACK` → `BYE` (`200 OK` повторяется, пока не придёт `ACK`: первый интервал T1 = 0,5 с, далее удваивается, общий предел 2 с; без `ACK` — `BYE` по пределу) без RTP и моста, активный — `BYE`; освобождение держимого вызова гарантировано и при отмене; `CANCEL` после нашего `200 OK` подтверждается без `487`. Сервис `hangup` идёт через `async_end`; замок после успешного открытия шлёт `SIGNAL_DOOR_OPENED`, контроллер завершает вызов только той же панели. Выгрузка записи, FCM `ended`, hold-таймаут и смена звонящего по-прежнему снимают держимый вызов тихо — на вызов, завершённый в другом месте, интеграция не отвечает; держимое плечо без активного вызова и `hangup` отпускает тихо. Экран гаснет до ожидания `ACK`, сбой сети его не оставляет звонить; звонок другой панели, пришедший во время ожидания, отбой не трогает. Открытие двери несёт вызов своей панели: если, пока оно ждало лок, позвонила другая панель, отбой ничего не трогает; повторный `ring` снимаемого вызова игнорируется и вызов не оживляет. Hold ставит SIP-плечо только для всё ещё активного вызова: если за время REGISTER/INVITE позвонила другая панель или пришёл FCM `ended`, устаревшее плечо отпускается тихо, и «Принять» не может ответить чужой панели; разговор, поднятый fallback-ответом, остаётся за принятым вызовом. Пока идёт ответ, `ring` игнорируется (как во время разговора), поэтому звонок другой панели не уходит в смену звонящего и не снимает принимаемое плечо; прерванный ответ этот гвард не оставляет. Строки 199/201 `call-card-ux-spec.md` приведены к этому поведению.

### A-125. Камера, появившаяся после setup, есть в архиве, но не получает сущность

- **Status:** ✅ **RESOLVED** — PR #99 в `master` (`8ba7734`). Автор [#97 подтвердил](https://github.com/gentslava/elektronny-gorod/issues/97#issuecomment-5960419286) появление камер и работу потоков в go2rtc/Frigate на `pr-99`. Номер прежнего дубликата A-119 сохранён за обновлением версии приложения.
- **Severity:** **P2** — камера не появляется в HA и исключена из публикации go2rtc до reload записи.
- **Area:** `camera.py:async_setup_entry`, `media_source.py:_camera_visible`, `stream_manager.py:_enabled_registry_entry` / `_handle_registry_update`.
- **Diagnostic evidence (2026-10-02, до изменения production-кода):** в изолированной копии `648d055` выполнена активная PHC-проба на синтетическом API. Сначала setup получает дверь без camera ID, затем refresh — ту же дверь с camera ID. Снимок после refresh: `coordinator camera=yes`, `archive=yes`, `entity registry=no`, `go2rtc publishable=no`; после reload: `entity registry=yes`, `publishable=yes`. Три диагностических проверки прошли на HA 2026.9.0b6; дополнительно проверены отключённая сущность и camera ID только на уровне AC. Эти пробы доказывают механизмы кода, а не фактическую причину у автора issue.
- **Causal chain:** частичный первоначальный список камер → `camera.async_setup_entry` добавляет только этот список → позже coordinator уже знает новый ID, но platform не вызывает `async_add_entities` → архив показывает камеру напрямую из coordinator → manager не находит включённую registry camera и не публикует поток.
- **Другие возможные причины #97:** отключённая camera-сущность также видна в архиве, но исключена из go2rtc; ID только на уровне AC при непустом `entrances` может оставить камеру отдельной Public Camera. Последний сценарий сам по себе не запрещает go2rtc. Эти варианты не объявлены исправленными.
- **Связанный runtime-дефект:** реальный registry event после запуска manager показал `RuntimeError: Non-thread-safe operation invoked on an event loop other than the current one` в `async_call_later` → `loop.call_at`. `_handle_registry_update` — синхронная функция без `@callback`, поэтому HA отправляет её в executor; handler пытается запланировать prompt reconcile из другого потока. Добавление `@callback` сохраняет обработчик в event loop; регрессия проходит через HA event bus и настоящий таймер.
- **CI compatibility (2026-10-02):** hassfest отверг прежнее requirement `audioop-lts>=0.2.1;python_version>=3.13`: dependency самого HA запрещено повторять в manifest custom integration. Удаление одобрено владельцем явно. `audioop-lts==0.2.2` присутствует уже в [HA 2026.8.1 pyproject.toml](https://github.com/home-assistant/core/blob/2026.8.1/pyproject.toml), поэтому SIP audio продолжает получать модуль из HA; минимум и version не меняются.
- **Plan revision:** `issue-97/r3`, approved scope by repository owner gentslava, 2026-10-02: исправление, PR, связанный beta release и просьба автору проверить результат. `r2` уточняет связанный callback-дефект; `r3` включает явно одобренное владельцем удаление дублирующего `audioop-lts` из manifest после CI-отказа hassfest. Execution mode: subagent-driven.
- **Ownership / identities:** `camera_implementer` — `camera.py`, минимальная callback-правка `stream_manager.py` и `tests/test_camera_discovery.py`; root — manifest cleanup, docs, проверки и публикация. Independent read-only reviewer matrix: `code_reviewer` (5 осей), `ha_reviewer` (entity/coordinator/lifecycle), `qa_reviewer` (регрессии/tests), `security_reviewer` (hidden/disabled, privacy и отсутствие утечек). Финальные verdicts привязываются к clean committed base/head/tree; evidence публикуется в PR comment вне candidate tree.
- **Acceptance:** новый непустой ID получает ровно одну camera-сущность на обновлении без reload, с привязкой к существующему entrance; повторные обновления и временная пропажа не создают дублей и не удаляют entity; disabled/hidden и пользовательский выбор сохраняются; unload снимает discovery listener. Registry create позволяет существующему stream manager обработать новую камеру по прежней политике.
- **Verification / rollout:** targeted regression, полный прогон, независимое ревью и CI PR #99 прошли. После проверки беты автор закрыл [#97](https://github.com/gentslava/elektronny-gorod/issues/97#issuecomment-5966314171).

### A-117. Метка времени при входе была местным временем с подписью `Z`

- **Status:** ✅ **RESOLVED** — `56aa225`.
- **Severity:** **P3** — расхождение с приложением, сегодня терпимое оператором.
- **Area:** `time.py`, вызывается из `config_flow.py` при входе по паролю.
- **Evidence (2026-09-07):** `Time.get_timestamp()` брал `datetime.now()` — наивное местное время — и приписывал `Z`, то есть выдавал за UTC. У абонента в Новосибирске (домашний город оператора) метка уходила на семь часов вперёд настоящего UTC.
- **Почему не ломалось:** оператор выводит компактную метку из полученной ISO и по ней проверяет `hash2`. Обе метки брались из одного момента, поэтому врали одинаково и сходились между собой. Ломается это в тот день, когда оператор начнёт проверять окно давности.
- **Чем доказано расхождение:** три HAR-снимка, два устройства в разных часовых зонах. В снимке, снятом прокси в UTC, метка совпадает с временем отправки; в двух снимках с устройства в `+07` метка ровно на семь часов позади времени отправки. То есть приложение везде шлёт настоящий UTC, а не местное время. Все три входа получили `200` с токеном — оператор такую метку принимает. Точные значения намеренно не приводятся: это моменты входа из живых сессий владельца, а сами снимки не зря лежат вне репозитория. Проверить можно по `research/api/` — сверить поле `timestamp` тела запроса с заголовком `Date` его ответа: заголовок генерирует сам оператор, поэтому он не зависит ни от часов прокси, ни от зоны устройства. Во всех трёх снимках расхождение 0–2 секунды. Сверка с `startedDateTime` записи даёт тот же вывод, но слабее: она фиксирует зону прокси, а не устройства, и потому не отличает «приложение шлёт UTC» от «устройство стояло в UTC». Мы это поведение зеркалим — [ADR-0006](../decisions/0006-mirror-app-behavior.md).
- **Второй дефект, найденный по дороге:** метка собиралась срезом трёх символов с конца `isoformat()`. При ровной секунде доли секунды не печатаются вовсе, и срез отрезал хвост самих секунд — примерно один вход из миллиона уходил с покалеченной меткой. Заменено на `timespec="milliseconds"`.
- **Почему нашлось только сейчас:** в роадмапе пункт стоял строкой «A-31 UTC в `time.py`» без единого слова о том, что доказательства лежат в этом же репозитории. Тестов на модуль не было ни одного.

### A-116. Отказ настроек видимости на старте стирает пользовательский выбор

- **Status:** ✅ **RESOLVED** — в `master` (`c146870`, [PR #109](https://github.com/gentslava/elektronny-gorod/pull/109)). Подтверждено синтетическими регрессиями через `ElektronnyGorodAPI` и entity registry HA.
- **Severity:** **P3** — потеря настройки, которую нечем восстановить.
- **Area:** `__init__.py:_sync_visibility`, `coordinator.py` (фронт «Настройки экранов»), `api.py:query_screens_settings`.
- **Evidence (2026-09-07):** найдено `ha-expert` при аттестации PR #96, механизм перепроверен по коду. Если `/settings/screens` недоступен в момент загрузки записи, фронт подставляет пустые множества скрытого, и для каждой сущности `api_hidden` становится `False`. Дальше в `_sync_visibility` за **один проход** срабатывают две ветки подряд: `not api_hidden and user_shown` снимает флаг `user_shown`, а следующая `elif not api_hidden` снимает `we_set_integration`. Оба признака стёрты.
- **Как исправлено (`c146870`):** `api.py:query_screens_settings` возвращает сырой JSON без подмены `null`/`[]` на `{}`; единый разбор `_extract_hidden_ids` в `coordinator.py` возвращает `(hidden_ids, usable)` без дублирующих поверхностных проверок, отмечая `usable=False` при корне не-`dict`, отсутствии ключа `screens`, значении `screens` не-`list` (включая `None`, `{}` и `""`/`str`), разделе без `type`, `hidden` не-`list` или некорректном/отсутствующем `id` в нужной секции — при невалидном снимке фронт не помечается восстановленным (`_note_success` не вызывается), при этом сохраняются `{}` empty dict, пустые `hidden`, валидные ID (вкл. `0`) и mixed known/unknown типы разделов. `screens_failed_places` передаётся только при сбое/дрейфе, и `_sync_visibility` в `__init__.py` пропускает registry-записи для неверифицированных мест (и несопоставленных сущностей при сбое), не блокируя соседние места и сохраняя `hidden_by=USER` и снятие `hidden_by=INTEGRATION` на `{}`. Регрессии в `tests/test_visibility_user_override.py` (включая реальный `ElektronnyGorodAPI`), `tests/test_api_auth.py` и изолированных пробах зелёные на синтетических ответах.
- **Почему это дефект:** `user_shown` — это записанный факт «человек нажал «Показывать на панели» у сущности, которую спрятала интеграция». После стирания он неотличим от «никогда не нажимал»: когда настройки вернутся и оператор снова отдаст сущность скрытой, интеграция спрячет её заново. Выбор человека восстановить нечем — он нигде больше не хранится.
- **Смежная половина, записанная раньше:** сущности, скрытые интеграцией и **не** переопределённые человеком, на том же проходе показываются снова. Это заметно, но само чинится следующим успешным обновлением; потеря override — нет.
- **Чего это не касается:** скрытие, выставленное человеком вручную (`hidden_by=USER`), не трогается — снимается только своё.
- **Не регрессия ветки `feat/silver-coverage`:** до неё `query_screens_settings` возвращала `{}` на любой отказ, то есть тот же вход и тот же результат. Ветка добавила лишь узкий новый триггер (неразбираемая форма ответа) и при этом заменила строго худшее поведение: раньше разбор стоял вне защищённого блока, и дрейф схемы ронял всё обновление, а запись вообще не загружалась.
- **Куда копать:** различать «оператор сказал, что ничего не скрыто» и «мы не знаем, что скрыто». Второе не должно приводить к записи в реестр вовсе — ни к снятию скрытия, ни к стиранию флагов.

### A-108. Отзыв токена не приводил к предложению войти заново

- **Status:** ✅ **RESOLVED** — `fd268ae` (PR #93) и `718452e` (прямой коммит в master после него).
- **Severity:** **P2** — интеграция замолкала без объяснения причины.
- **Area:** `coordinator.py`, `config_flow.py`, `http.py`.
- **Evidence (2026-09-06):** при 401 от `/rest/v3/subscriber-places` координатор поднимал `UpdateFailed`. Нативного шага переавторизации во флоу не было вовсе — правило Silver `reauthentication-flow` числилось «работает, но без `async_step_reauth_confirm`».
- **Root cause:** отозванный токен обрабатывался как временная ошибка. Повтором это не лечится: сколько ни ждать, ответ тот же. Home Assistant предлагает войти заново только по `ConfigEntryAuthFailed`, поэтому запись просто уходила в «недоступна», и пользователю оставалось догадываться. Единственный обходной путь — добавить интеграцию заново и надеяться, что она узнает старую запись по совпадению имени, номера счёта и абонента.
- **Fix:** при 401 поднимается `ConfigEntryAuthFailed` (PR #93); `async_step_reauth` и `async_step_reauth_confirm` с формой входа и переводами добавлены коммитом `718452e`. Распаковка ответа из исключения вынесена в `is_unauthorized` рядом с местом создания этого исключения — до того она была размазана по шести местам `api.py`.
- **Смежный дефект:** поиск записи по совпадению полей ломался, если оператор менял отображаемое имя: вместо починки заводилась вторая запись, а первая оставалась сломанной. Нативный путь берёт запись у ядра и от полей не зависит. Тест `test_reauth_fixes_entry_even_if_operator_renamed_account` закрепляет именно это отличие — без него мутация, отключающая нативную ветку, проходила молча.
- **Tests:** `tests/test_reauth_trigger.py` (7) — 401 запускает флоу, `500`/`531`/таймаут не запускают; `tests/test_config_flow.py` — обновление записи, сохранение настроек go2rtc, переименование у оператора, переводы шага. Шесть мутаций, все ловятся.

### A-107. Config flow опирался на свойство ядра, удаляемое в 2027.6

- **Status:** ✅ **RESOLVED** — `fd268ae` (PR #93).
- **Severity:** **P2** — сейчас тихий UX-дефект, с HA 2027.6 полная поломка настройки.
- **Area:** `config_flow.py:async_step_user`.
- **Evidence (2026-09-06):** прогон тестов печатает предупреждение ядра «The deprecated function show_advanced_options was called from elektronny_gorod. It will be removed in HA Core 2027.6». В исходнике ядра (`data_entry_flow.py:650-666`, проверено и на 2026.8.1, и на 2026.9.0b6) свойство помечено `breaks_in_ha_version="2027.6"` и на всё время депрекации **безусловно возвращает `True`**.
- **Root cause:** первый шаг выбирал схему формы по `self.show_advanced_options`. Раз свойство всегда истинно, ветка «спрашиваем только телефон» была недостижима на всех поддерживаемых версиях: поле для вставки access-токена показывалось каждому пользователю, а не только опытному. Тест на это не падал, потому что ветку никто не покрывал — она и попала в список непокрытых строк.
- **Fix:** токен убран в свёрнутую секцию формы (`data_entry_flow.section`) — так ядро и предлагает заменять этот механизм, и так уже сделано в самом ядре (`androidtv`, `asuswrt` и другие). Обычный пользователь снова видит одно поле, опытный разворачивает второе, и от настроек аккаунта это больше не зависит. Первым порывом было просто снять условие и показать оба поля всем, но это потеряло бы исходный замысел — на что владелец и указал. Тест `test_config_flow_avoids_deprecated_core_api` не даёт свойству вернуться.
- **Связь:** тот же класс поломки, что [A-100](project-audit.md) — ядро убрало `via_device`, и установки остались без камер и замков. Разница в том, что здесь срок известен заранее.
- **Смежные находки:** причина отказа `no_contracts` и ключ ошибки `invalid_contract` выставлялись кодом, но перевода не имели — пользователь увидел бы сырой ключ вместо текста. Обе добавлены в три файла переводов. `test_flow_messages_are_translated` проверяет теперь и отказы, и ошибки; проверено мутацией — удаление любого перевода роняет тест. Ключ `invalid_access_token` наоборот стал мёртвым (пустое поле токена теперь означает «не заполнено») и удалён.

### A-106. Правки по находкам ревью вносились дословно, без проверки уместности

- **Status:** ✅ **RESOLVED** — `8c6deb5` (PR #90).
- **Severity:** **P2 (process)** — приводит к дефектам, внесённым ради закрытия gate.
- **Area:** `AGENTS.md`, [`pre-pr-checklist.md`](../../.agents/rules/pre-pr-checklist.md), [`code-reviewer.md`](../../.agents/roles/code-reviewer.md), `pyrightconfig.json`.
- **Evidence (2026-09-05):** security-review нашёл fail-open в выборе HTTP-метода и предложил `else: raise ValueError`. Правка внесена дословно — и оказалась формально мёртвым кодом: параметр объявлен `Literal["GET", "POST", "DELETE"]`, ветки исчерпывают тип. Дефект пережил пять кругов ревью четырьмя профилями и был замечен владельцем в IDE, а не гейтом.
- **Root cause (две причины):**
  1. Контракт описывал находки односторонне — «Critical и Important findings исправляются», «implementer исправляет их», «pushback и fix обязательны». Шага «проверить, верна ли находка и уместна ли предложенная правка» не было ни в одной формулировке, что создавало давление вносить правки механически. В той же сессии обратный пример подтвердил проблему: рекомендацию аудита по A-15 (`lock` → `button`) владелец отклонил по существу, и это было верно.
  2. `reportUnreachable` в pyright по умолчанию выключен, поэтому мёртвый код не ловился гейтом вовсе.
- **Fix:** формулировки во всех трёх контрактах переписаны: находка — утверждение о дефекте, а не наряд; implementer воспроизводит дефект и выбирает способ закрытия; обоснованный отказ — законный исход; правка не должна порождать новый дефект. Ревьюеру предписано разделять «дефект» и «рекомендация по исправлению» и проверять, не создаёт ли его совет недостижимую ветку или проверку, дублирующую тип. `reportUnreachable` и `reportUnusedExpression` включены как ошибки — проверено, что новый недостижимый код роняет гейт.
- **Остаточный риск:** аудит показал, что другого мёртвого кода в интеграции нет; единственное место — та самая ветка, теперь с `assert_never` и адресным подавлением.

### A-105. Превью камеры запрашивалось у оператора при каждом открытии

- **Status:** ✅ **RESOLVED** — `0673aed` (PR #89). Доработка — `8c6deb5` (PR #90).
- **Severity:** **P2** — заметная задержка на каждом открытии карточки.
- **Area:** `camera.py` (`async_camera_image`).
- **Evidence:** пользовательское наблюдение (2026-09-05): «открыл — белый экран, загрузилось, пошло видео; закрыл, снова открыл — снова белый экран». Кадр не переиспользовался между открытиями.
- **Root cause:** `async_camera_image` шёл в `/rest/v1/forpost/cameras/{id}/snapshots` на каждый вызов. Поле `_image` существовало, но работало лишь как запасной кадр на случай пустого ответа — ни TTL, ни переиспользования между открытиями не было. HA зовёт этот метод при каждом рендере превью и как постер перед запуском потока, поэтому карточка ждала операторский JPEG, показывая пустое место.
- **Fix:** stale-while-revalidate с потолком. Свежий кадр (моложе `SNAPSHOT_FRESH_SECONDS`) отдаётся из памяти; устаревший тоже отдаётся немедленно, а обновление уходит в фоновую задачу записи. Старше `SNAPSHOT_MAX_STALE_SECONDS` кадр за текущий уже не выдаётся — иначе `camera.snapshot` в автоматизации и постер экрана вызова, которые не поллят камеру, приложили бы вид «с момента последнего просмотра». Экран входящего вызова вообще ходит мимо кэша: гость стоит у двери сейчас, и приложение оператора в этот момент тоже перезапрашивает снимок. Ключ — нормализованный размер, тот самый, что уходит оператору. Параллельные вызовы объединяются на обоих путях: и холодном, и фоновом.
- **Смежный дефект (Critical, найден ревью):** бинарный путь `http.py` отдавал тело **любого** ответа, не проверяя статус. При отказе оператора 500 приходила непустыми байтами, проходила проверку «кадр получен» и попадала в кэш: исправный кадр уничтожался, а ошибка показывалась как превью весь TTL и переотравлялась при каждом обновлении. До кэша та же 500 портила один рендер и следующий запрос восстанавливал картинку — то есть кэш без этой проверки делал хуже, чем было. Исправлено в корне (статус на бинарном пути) плюс проверка JPEG-сигнатуры перед записью в кэш.
- **Tests:** снимочная секция `tests/test_camera_auto_recovery.py` — 32 теста (35 кейсов с параметризацией): кэш, немедленная отдача устаревшего, потолок устаревания, тело ошибки оператора вместо кадра, отказ в фоне, первый кадр без фонового дубля, одновременное первое открытие, дедупликация (в том числе при отмене ожидания), ключ по нормализованному размеру, скрытая и недоступная камера при прогретом кэше, правило размера на обоих путях, пауза на холодном и фоновом пути, отмена фонового фетча при удалении сущности, якоря на окна 30 с и 5 мин с обеих сторон, принадлежность операторского запроса записи, выбор свежайшего годного кадра и вытеснение старейшего, одна строка в журнале на отказ вместо строки на рендер. Проверка статуса на бинарном пути покрыта в `tests/test_http.py` — то есть в корне, а не только второй линией обороны. Плюс `tests/test_call_camera.py` — экран вызова ходит мимо кэша и не гоняет оператора на дефолтном интервале MJPEG. Фоновое обновление ожидается напрямую через задачу: `async_block_till_done()` фоновые задачи записи не ждёт, и зелёный прогон держался бы лишь на том, что мок резолвится без приостановки.
- **Доработано по прод-логам (2026-09-05, тест PR на живой системе):** белый экран воспроизводился и после кэша, потому что HA просит кадр в разных размерах — в журнале `80x80`, `300x169`, `390x219`, `490x276`, `1024x576` для списка, карточки и полноэкранного вида. Ключ по размеру означал холодный старт на каждом новом размере. Теперь, если кадра нужного размера нет, отдаётся имеющийся — но только не мельче запрошенного. Уменьшение безвредно, ядро масштабирует JPEG само; увеличение портит картинку, и подстановка иконки `80x80` на большую карточку давала не «чуть хуже», а нечитаемое месиво (замечено владельцем на скриншоте дашборда). Нужный размер догружается в фоне.
- **Пауза при отказе:** оператор отвечает `531` на `/snapshots` тех же трёх камер, что не отдают видео. Без паузы каждый рендер карточки бил в API, не давая кадра. Введён backoff с потолком; показатель ограничивается до возведения в степень (урок A-104). Первый успешный кадр сбрасывает счётчик.
- **Окна подобраны по проду:** свежесть 30 с (карточка HA опрашивает камеру примерно раз в 10 с — при равном интервале почти каждый опрос попадал в «протух» и порождал запрос), потолок устаревания 5 минут. Минуты не хватало: страницу закрывают и возвращаются позже, фоновой кадр к тому моменту протухал, запрос был потрачен впустую, а пользователя снова встречал белый экран. Потребителям, которым нужен именно текущий вид, потолок не помощник — экран вызова ходит мимо кэша.
- **Известное ограничение:** кадр, загруженный в фоне, доедет до открытой страницы не мгновенно, а на следующем опросе карточки (порядка десяти секунд). Заставить браузер перезапросить картинку интеграция не может: `entity_picture` не меняется, а запись состояния перерисовку не вызывает.
- **Второй круг ревью (2026-09-05, четыре профиля):** три вердикта блокирующих. Закрыто по существу: (1) при отказе оператора кадр возвращался мимо обоих новых правил — и мимо потолка устаревания, и мимо запрета растягивать мелкий кадр, то есть на карточку выдавалась суточная иконка ровно в том режиме, ради которого ветка писалась; (2) пауза при отказе стояла только на холодном пути, а прод-триггер наступает на прогретом — открытая карточка перерисовывается каждые несколько секунд и каждый раз уходила к оператору (замерено: 10 запросов вместо 1); (3) запись о выполняемом запросе снималась в `finally` ожидающего кадра, а ядро рвёт ожидание снимка через 10 с при 60-секундном запросе — медленный оператор получал вторую параллельную сессию; (4) словарь кэша не вытеснялся никогда, ключ приходит из query-строки `/api/camera_proxy`; (5) операторский запрос принадлежал `hass`, а не записи, и переживал выгрузку; (6) MJPEG-фолбэк экрана вызова наследовал дефолтные 0.5 с ядра, а его кадр идёт мимо кэша и мимо паузы — две операторские сессии в секунду на всё время разговора.
- **Отклонено с обоснованием:** (а) кламп размера кадра из query-строки — перебор размеров не даёт держателю image-токена ничего, чего у него нет и без перебора, а невалидная ширина уходила в URL оператора и до этой ветки; память ограничена бюджетом кэша, и это единственный дефект, который ветка действительно внесла; (б) отдельный backoff на каждый размер — оператор отдаёт `531` на весь `/snapshots` камеры, поэтому пауза per-camera и есть верная гранулярность, а per-size умножила бы запросы в реальном отказе; комментарий уточнён; (в) снятие `getattr`-фолбэка в `call_camera` — это ровно тот класс правки, против которого написан A-106; (г) `frame_interval` обычной камеры не влияет на нагрузку оператора вовсе — её гейтит кэш, а не тик лупа, поэтому величина интервала здесь вопрос свежести показанного кадра, а не числа запросов (у экрана вызова наоборот: он ходит мимо кэша, там интервал определяет нагрузку напрямую).

- **Третий круг ревью (2026-09-05):** security, HA и code-review закрыли candidate, QA вернул одну Important. Экран вызова при отказе оператора подставлял кадр из кэша до пяти минут давности, хотя докстринг, комментарий к константе и CHANGELOG обещали «всегда живой»; обе ветки поведения при этом были зелёными, то есть контракт не проверялся ничем. Разбор показал, что фолбэк внутри фетча перепроверял ровно то, что вызывающий с карточки уже нашёл пустым (до запроса доходят, только исчерпав и точный размер, и подстановку), — то есть для дашборда он не давал ничего, кроме одного кадра в узком окне, когда за время ожидания кэш успевал наполниться запросом другого размера; единственным его живым потребителем оказался путь, которому он противопоказан. Цена этого окна — один кадр до следующего опроса карточки, и тот же коммит сократил этот опрос с 30 до 10 секунд. Фолбэк удалён целиком; вместе с ним ушли поле `_image`, ставшее write-only, и выбор более старого кадра при наличии более свежего годного. Дополнительно: интервал MJPEG совпадал с окном свежести, а ядро отмеряет период до запроса — обновление срабатывало через тик, и половина показанных кадров была минутной давности при неизменной нагрузке; интервал взят в треть окна. Отказ снимка перестал быть виден на дефолтном уровне логирования — возвращена одна строка по фронту отказа и одна по восстановлению.
- **Окружение (устранено после merge):** репозиторный `.venv` содержал HA `2026.2.3` и Python 3.13 при объявленном минимуме `2026.8.1` и Python 3.14, поэтому команда, записанная как определение гейта `TESTS_PASS`, падала на любом коммите — 128 тестов на head ветки, 98 на base `0673aed`. Окружение пересобрано под пин `PHC_CURRENT`; туда же поставлен `pyright`, а `pyrightconfig.json` теперь указывает на `.venv`, иначе анализ молча брал первый `python` из PATH.
- **Известное ограничение (не регрессия ветки, воспроизведено security-review):** `?width=` из нескольких сотен цифр роняет `OverflowError` на `w / 16` в `camera.py` и `coordinator.py` — 500 и traceback в журнале на запрос. Тот же путь существует на `master`; вреда сверх траты запроса нет, секретов в трейсе нет.
- **Follow-up:** первое открытие камеры по-прежнему ждёт оператора — показать нечего. Прогрев кадров при старте не делается намеренно: это N параллельных запросов на каждую загрузку HA, а оператор и без того в отказе (A-102).

### A-104. `OverflowError` в расчёте паузы ронял открытие всех камер

- **Status:** ✅ **RESOLVED** — `d539337` (PR #86).
- **Severity:** **P1** — не открывается ни одна камера, включая исправные.
- **Area:** `stream_manager.py` (`_record_failure`), `camera.py` (`_recovery_cooldown`).
- **Evidence (прод, 2026-09-05):** `OverflowError: int too large to convert to float` из `_record_failure`, вызванного из `async_refresh`. Исключение уходило в `stream_source()`, поэтому HA получал ошибку вместо URL — в журнале следом `Error from stream worker: Error demuxing stream while finding first packet` для трёх лифтовых камер.
- **Root cause:** потолок `min()` применялся **после** возведения в степень, то есть `2 ** failure_count` вычислялось целиком. Счётчик неудач ничем не ограничен, а оператор отдаёт `500` сутками (см. A-102), поэтому примерно после 1024 неудач подряд умножение перестаёт помещаться во float. На пятиминутном шаге это около трёх с половиной суток непрерывного отказа.
- **Impact:** камеры не открываются вовсе. Счётчик живёт в памяти, поэтому перезапуск HA возвращает работоспособность — до следующего затяжного отказа.
- **Fix:** показатель степени ограничивается **до** возведения, предел выведен из самих констант. Та же форма нашлась и в `camera.py` — независимое ревью показало, что бэкофф из A-102 воспроизвёл дефект дословно; там последствие тяжелее, потому что исключение летит из `@callback`, который зовут HA Stream и оба таймера, и авто-recovery для камеры умирала бы насовсем.
- **Tests:** `test_retry_delay_survives_long_operator_outage` и параметризованный `test_backoff_is_capped` прогоняют счётчики до 100 000. Мутация «вернуть потолок после возведения в степень» роняет оба.
- **Урок:** один и тот же паттерн был воспроизведён в соседнем модуле через час после исправления. Клампить показатель, а не результат — и проверять границу, а не удобное маленькое значение: прежний `test_backoff_is_capped` пинил 99 и проходил с дефектом.

### A-102. Recovery потока долбит оператора при устойчивом отказе

- **Status:** ✅ **RESOLVED** — `fa93c14` (PR #87).
- **Severity:** **P2** — деградация внешнего API и шум в журнале; функционально камера и так не работает.
- **Area:** `camera.py` (`_maybe_schedule_stream_recovery`, `_async_recover_stream`), [ADR-0009](../decisions/0009-camera-stream-auto-recovery.md).
- **Evidence (прод, 2026-09-05):** оператор отвечал `500` на `/rest/v1/forpost/cameras/{id}/video` непрерывно с 08:08 до 09:53 для трёх лифтовых камер. Журнал: `go2rtc producer frozen (bytes_recv=812318, 1 consumer(s)) — triggering recovery` → запрос → `[500]`, и так раз в минуту без изменений; `bytes_recv` оставался тем же час за часом.
- **Root cause:** `STREAM_RECOVERY_COOLDOWN` фиксирован на 30 с и ограничивает только частоту, а не число попыток. ADR-0009 предполагал, что при мёртвом URL мы «падаем в штатный backoff HA», но для go2rtc-пути это неверно: v2-poll дёргает recovery сам, независимо от HA Stream worker. Итог — около 1400 бесполезных запросов в сутки на камеру и столько же строк `ERROR`.
- **Impact:** нагрузка на закрытый API оператора (риск для аккаунта), зашумлённый журнал, маскировка настоящих ошибок. Пользователь при этом видит либо неработающую камеру, либо невнятную ошибку клиента — так, `custom:webrtc-camera` в такой ситуации откатывается на поток снимков и сообщает `codecs not matched: video:JPEG` ([discussion #84](https://github.com/gentslava/elektronny-gorod/discussions/84); связь правдоподобна, но у автора не подтверждена).
- **Fix:** счётчик неудач подряд, пауза удваивается с потолком 30 минут (показатель ограничивается до возведения в степень — см. A-104), сброс при первом успехе. Ручное открытие камеры backoff не затрагивает — `stream_source()` идёт своим путём и всегда пробует заново.
- **Границы эффекта:** гасится реактивный путь через health-poll. При включённом `go2rtc_keep_warm` — а это конфигурация инцидента — независимый планировщик `stream_manager._record_failure` продолжает раз в 300 с обновлять источник, поэтому суточное число обращений падает примерно с 1400 до 340 на камеру, а не до нуля. Кроме того, отказ самого go2rtc возвращает непустой URL прямого оператора, и такой исход считается успехом: backoff покрывает отказ оператора, но не отказ go2rtc.
- **Tests:** `tests/test_camera_auto_recovery.py` — 5 тестов (рост паузы, потолок, сброс при успехе, подавление повторной фоновой попытки, независимость ручного открытия). Проверено мутациями: снятие backoff, неучёт неудачи, отсутствие сброса при успехе и снятый потолок — каждая роняет прогон.
- **Follow-up:** сама причина `500` на стороне оператора не диагностирована; отдельно стоит подумать, как показывать пользователю недоступность потока внятнее, чем молчаливым отсутствием видео.

### A-103. Версия на сайте поднималась вручную и отставала от релиза

- **Status:** ✅ **RESOLVED** — `88e352d` (PR #88).
- **Severity:** **P2** — публичный сайт вводит пользователя в заблуждение.
- **Area:** `website/index.html`, `website/src/data/project.ts`, `website/vite.config.ts`, `.github/workflows/website.yml`, [`release.md`](../aidd/runbooks/release.md).
- **Evidence:** релиз 4.1.0 вышел 2026-09-02, а сайт до 2026-09-05 показывал `4.0.1` в JSON-LD и в чипе шапки и вёл на release notes прошлого релиза. Обнаружено случайно, при разборе A-100; тем же порядком сайт больше полугода обещал минимум HA `2024.10.4`.
- **Root cause:** версия и минимальная HA дублировались в трёх местах (`project.ts`, JSON-LD, чип), а поднимались руками. Релизная процедура трогала сайт только «если менялся `website/**`», то есть при обычном релизе интеграции его никто не обновлял. Проверка совпадения, добавленная в A-100, ловила расхождение постфактум, но не мешала ему возникнуть.
- **Fix:** дублирования больше нет. `project.ts` читает `manifest.json` и `hacs.json`, разметку заполняет Vite при сборке через плейсхолдеры `%APP_VERSION%` / `%MIN_HA%`, ссылка на release notes собирается из версии манифеста. Деплой сайта триггерится и на `manifest.json`/`hacs.json` — иначе подъём версии не доходил бы до опубликованной страницы. Релизный чеклист требует прогона и деплоя сайта на каждом релизе, а не только при правках его исходников.
- **Tests:** `website/test/sync.test.ts` переориентирован: вместо сверки равных по построению значений он стережёт, чтобы константу не захардкодили обратно, и что файл release notes для текущей версии написан. Проверено мутациями: возврат хардкода в JSON-LD, возврат хардкода в `project.ts` и ненаписанный файл релиза — каждая роняет прогон.

### A-100. Камеры и замки пропали из HA после обновления ядра до 2026.9

- **Status:** ✅ **RESOLVED** — `8111d23` (PR #85).
- **Severity:** **P0** — часть сущностей не создаётся вовсе.
- **Area:** `camera.py`, `event.py`, `lock.py`, `sensor.py`, `__init__.py`, `history.py`, `hacs.json`, CI matrix.
- **Evidence (2026-09-02):** на проде после обновления HA сущности камер и домофонов стали недоступны; в логе — `RuntimeError: Detected code that calls DeviceInfo with via_device` из `homeassistant.helpers.frame`. HA 2026.8 объявил `via_device` устаревшим, а 2026.9 убрал его из `DeviceInfo` (в `async_get_or_create` он принимается до 2027.8), а `frame`-хелпер поднимает `MissingIntegrationFrame` до `RuntimeError`, когда фрейм интеграции не определяется — сущности здесь добавляются из генератора, поэтому предупреждение становится фатальным.
- **Root cause:** `via_device` адресовал родителя по `identifiers`, которые не уникальны между config entries. Замена `via_device_id` требует **готовый** `device_id`, то есть родительское устройство обязано существовать раньше, чем на него сошлётся первая платформа. Порядок forward-а платформ (`camera` раньше `sensor`) при этом против нас: устройство адреса исторически создавалось попутно сенсором баланса.
- **Fix:** новый модуль `device.py` — устройства адресов создаются явно в `async_setup_entry` **до** `async_forward_entry_setups`, а платформы передают готовый `via_device_id` в конструкторы сущностей. Id читается из реестра штатной обёрткой ядра `dr.async_get_device_id_by_identifier(..., config_entry_id=...)`, а не из собственной карты в `hass.data`: entry-scoping обеспечивает само ядро, отдельная очистка при unload не нужна, отступление от Bronze `runtime-data` не расширяется. Минимум HA поднят до `2026.8.1`; совместимость с deprecated-полем сознательно не поддерживается (решение владельца).
- **Migration:** отдельная миграция не нужна — `async_get_or_create` дописывает `via_device_id` существующему устройству по тем же `identifiers`, поэтому установки, обновляющиеся с «плоской» аварийной версии, получают иерархию на первом же старте. Инвариант закреплён тестом `test_flat_device_gets_linked_on_restart`.
- **Tests:** `tests/test_device_hierarchy.py` — 13 тестов. Фикстура шире одного домофона по трём осям, и каждая ось несущая. Два адреса ловят привязку к чужому месту. Вторая точка входа без `externalCameraId` — единственная конфигурация, где устройство создаёт только `lock.py`: `_collect_locks_for_place` заводит замок на каждую точку входа, а `camera`/`event`/`sensor` покрывают лишь подмножества и дедуплицируют по `(place_id, access_control_id)`. Параметр `with_account_history` убирает из записи `account_id`/`subscriber_id`: с ними `event.py` создаёт сущность истории аккаунта, которая попутно регистрирует адрес и маскирует отсутствие фикса, без них адрес не создаёт никто.
- **Mutation evidence (перемерено 2026-09-05 на 13 тестах):** роняют тесты — полный откат `__init__/camera/lock/sensor/event` к до-фиксовому коду (5 на 2026.8.1, 6 на 2026.9 — шестое падение даёт гейт ниже), удаление вызова `async_register_place_devices` (5), потеря связи только в `lock.py` (5), подмена адреса на первый попавшийся (2–3, смотря по ширине мутации), возврат `via_device` в `camera.py` + `lock.py` (1, на 2026.9), запись явного `None` вместо пропуска ключа (1), снятие guard-а пустого `place_id` в `async_register_place_devices` (1). **Не роняет и не должно:** снятие ныне удалённого дублирующего guard-а в `place_device_id` — пустой id и так не находится в реестре.
- **Гейт на сам отказ:** `test_setup_does_not_use_deprecated_via_device` проверяет, что после setup ядро не сообщило об устаревшем `via_device`. Это и есть исходный отказ — в проде сообщение поднималось до `RuntimeError`, потому что фрейм интеграции не определялся; в PHC фрейм определяется, поэтому остаётся предупреждение, по нему и ловим.
- **Почему нужны обе проверки:** они ловят регрессию разными путями, а не разные версии. На 2026.8.1 ловить нечего: `via_device` там поддерживаемый параметр, отказа нет — обе проверки на этом плече пусты. На 2026.9 pyright видит литеральный `via_device=` в типизированном коде, но только его; runtime-гейт срабатывает независимо от того, как собран `DeviceInfo`. Обратная сторона: если `via_device` добавить **рядом** с `via_device_id`, ядро упадёт с `HomeAssistantError` до отчёта об устаревании, и именно этот гейт промолчит. Сюита при этом краснеет — четыре теста иерархии падают на сломанной привязке, — но адресно такую правку ловит pyright. Прежняя формулировка «ловит pyright» была верна лишь наполовину.
- **Follow-up:** до этого PR иерархия устройств не была покрыта ни одним тестом, хотя «всё в устройствах» — заявленное свойство 4.0. Тесты добавлены вместе с фиксом.

### A-101. Статический анализ (pyright/Pylance) не входит ни в один gate

- **Status:** ✅ **RESOLVED** — `8111d23` (PR #85).
- **Severity:** **P2** — латентные дефекты и шум, скрывающий реальные находки.
- **Area:** весь `custom_components/elektronny_gorod/**`, CI.
- **Evidence (2026-09-03):** `pyright 1.1.411` на HA 2026.9 даёт **77 ошибок** в 18 файлах при нуле предупреждений; тот же счёт на `master` — регрессии в текущей ветке нет. Разбивка: `reportArgumentType` 25, `reportIncompatibleVariableOverride` 22, `reportPrivateImportUsage` 16, `reportPossiblyUnboundVariable` 8, `reportOptionalMemberAccess` 2, прочее 4.
- **Impact:** среди находок есть потенциально исполнимые: `http.py:140-147` читает `response`, который остаётся несвязанным, если `method` не входит в `GET`/`POST`/`DELETE` — сейчас недостижимо, но защищено только соглашением вызывающих; `config_flow.py:110` (`phone`) и `:383` (`result`) — того же класса. Основная масса (`reportIncompatibleVariableOverride` на `_attr_*`, `reportPrivateImportUsage` на HA-внутренностях) — известный шум типизации HA, который нужно осознанно подавить, иначе реальные ошибки в нём тонут.
- **Fix:** добавлен `pyrightconfig.json` (`typeCheckingMode: standard`, Python 3.14) и job `pyright` в `python-tests.yaml`; pyright ставится через pip, а не сторонним экшеном с mutable-ref (см. A-98 follow-up). Совпадение версии ядра между job-ом и current-плечом матрицы закреплено `test_pyright_job_types_against_current_matrix_core`: без него статическая половина гейта A-100 могла бы молча начать типизировать против другого ядра. Шум HA-типизации подавлен двумя правилами с обоснованием: `reportPrivateImportUsage` (ядро не экспортирует `DeviceInfo`, `LockState`, `HomeAssistantView`, websocket-хелперы, хотя это публичный API интеграций) и `reportIncompatibleVariableOverride` (интеграции штатно переопределяют `available`, `extra_state_attributes`, `native_value` как property). `reportMissingImports` оставлен на уровне ошибки, а объявленное в `manifest.json` `firebase-messaging` ставится в job: понижать правило нельзя — тогда опечатка в имени модуля проходит гейт, хотя это `ImportError` при загрузке интеграции. Результат: **0 ошибок, 0 предупреждений**.
- **Исправленные дефекты:** `http.py` — последняя ветка выбора метода стала `else`, метод типизирован `Literal`, иначе неизвестный метод уходил дальше с несвязанным `response`; `config_flow.py` — блоки перенесены внутрь своих веток, где `phone` и `result` заведомо связаны (первый случай был достижим при `user_input` без `CONF_PHONE`); `media_source.py` — пятый вызов `_coordinator` остался без `None`-guard; на практике он недостижим (предшествующий `self._camera()` уже возвращает `None` и роняет `BrowseError`), поэтому guard добавлен как защита контракта, а не как исправление наблюдаемого отказа; `go2rtc.py` — сигнатура `headers: dict = None` исправлена на `dict | None`; `sip/manager.py` — явная проверка futures вместо `AttributeError` посреди ожидания; `event.py` — `async_update_entity(**dict)` заменён явными kwargs; `clip_proxy.py` — sentinel-ы стали `Literal`, иначе тип не сужался до кортежа.
- **Остаточные подавления (3, точечные `# pyright: ignore`):** `camera.py:177` — прямые `__init__` базовых классов вместо `super()` из-за значимого порядка инициализации; `camera.py:417` — анализатор не связывает «`result` не None» с «менеджер существует»; `media_source.py:99` — `async_browse_media` возвращает `BrowseMedia`, тогда как база объявляет `BrowseMediaSource`.
- **Follow-up:** сузить возвращаемый тип `async_browse_media` до `BrowseMediaSource` — ядро читает только поля `BrowseMedia`, поэтому рантайм корректен, но это отдельный рефакторинг всего media source с риском для архива.

### A-73. config_flow + `async_migrate_entry` без тестов (Bronze IQS gate)

- **Status:** ✅ **RESOLVED** — merged в master, commit `3a60b15` (`tests/test_config_flow.py` — 3 ветки auth + go2rtc + abort/reauth; `tests/test_init.py` — миграции v1→2→3). Bronze config-flow gate закрыт. (ID ранее жил только в `summary.md` — формализован в audit 2026-07-07.)
- **Severity:** P1 — заявленный `quality_scale: "bronze"` формально **не defensible**; регрессии в 3-веточном flow и в миграциях ловятся только руками.
- **Area:** `config_flow.py` (user / contract / sms / password / advanced + go2rtc-меню + options), `__init__.py` `async_migrate_entry` v1→2→3.
- **Evidence (по коду):** в `tests/` **нет** `test_config_flow.py` и **нет** теста config-entry миграции. Есть только `test_options_flow_clear_creds.py` (узкий кусок options-flow) и `test_entity_migration.py` (про entity-registry `unique_id`, **не** про `async_migrate_entry`). Исходный scaffold-stub удалён (A-07). Детальный план — [`testing/strategy.md`](../testing/strategy.md) §1-3.
- **Impact:** HA Integration Quality Scale Bronze требует config-flow test-coverage → без этих тестов Bronze нельзя защитить на review.
- **Recommended fix:** `test_config_flow.py` (happy path всех 3 веток + abort `already_configured` / `reauth`) + `test_init.py` (миграции v1→2→3) по `testing/strategy.md`.
- **First step:** `test_config_flow` happy path phone+SMS + abort `already_configured` (минимальный Bronze-defensible набор).

### A-74. `helpers.py` crypto без golden vectors (тихий breakage auth)

- **Status:** ✅ **RESOLVED** — merged в master, commit `362237b` (`tests/test_helpers.py` — golden vectors для hash_password / hash_password_timestamp + list-utils). (ID ранее жил только в `summary.md` — формализован в audit 2026-07-07.)
- **Severity:** P1 — правка формулы или смена схемы бэкендом молча ломает login, CI это не поймает.
- **Area:** `helpers.py` — `hash_password` (SHA1 → base64), `hash_password_timestamp` (захардкоженные `prefix="DigitalHomeNTKpassword"` + `secret` + MD5 hex).
- **Evidence (по коду):** `test_helpers.py` **не существует**. Функции — reverse-engineered формат оператора; порядок конкатенации и prefix/secret load-bearing (см. `helpers.py:35-47`).
- **Impact:** нет регрессионного guard на auth-крипту — любой breakage тихий.
- **Recommended fix:** `test_helpers.py` с **golden vectors** (зафиксированные пары вход→ожидаемый хеш, снятые с эталона) для обеих hash-функций + `find` / `contains` / `dedupe_by_id` / `append_unique`.
- **First step:** снять 2-3 golden-пары для `hash_password` / `hash_password_timestamp` и закрепить параметризованным тестом.

## Findings пред-релизного ревью 4.1.0..2d065a9 (2026-11-30)

> Источник — независимые `code-reviewer` (вызовы/SIP), `code-reviewer` (камеры/архив), `ha-expert` и `security-auditor` по диапазону `4.1.0..2d065a9`; находки воспроизведены пробами в изолированных worktree. План исправлений — [`plans/2026-11-30-pre-5.0-hardening.md`](../plans/2026-11-30-pre-5.0-hardening.md). Находки безопасности того же ревью — S-31..S-34 в [`security.md`](security.md); там же правка текста S-14. Связанные записи выше: A-55 и A-128 (остаток закрыт в этой ветке), A-127 (сверен с `master`).

### A-129. `answer` сообщал об успехе, когда связь не поднялась

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `f0dafc1`, `a072a2a`).
- **Severity:** **P2** — действие, результат которого нельзя проверить; тот же класс, что [A-110](#a-110-сервисы-ответа-и-отбоя-молча-ничего-не-делают) и [A-111](#a-111-открытие-двери-отчитывалось-успехом-когда-дверь-не-открылась).
- **Area:** `sip/call_controller.py:async_answer`, `_validate_answer_preconditions`, `_fail_answer`; `__init__.py` (сервис `answer`).
- **Evidence:** A-110 закрыл случай «отвечать нечего», но отказ самой связи — нет FCM-токена для REGISTER, `accept`/fallback REGISTER вернули неуспех, исключение по дороге — уходил в `warning` и фазу `error`, а сервис завершался успехом. Второй `answer` во время разговора тоже проходил молча.
- **Как исправлено (`f0dafc1`):** отказ поднимается вызывающему с переведённой причиной: `no_active_call` и `call_already_active` — `ServiceValidationError`, несостоявшаяся связь — `HomeAssistantError` `answer_failed`, гость повесил трубку во время ответа — `call_ended_during_answer` (см. [A-130](#a-130-гость-повесил-трубку-во-время-ответа--фаза-error-вместо-ended)). Откат ресурсов попытки по-прежнему идёт через `_rollback_aborted_answer` (A-122). Пользовательское последствие — дополнение BREAKING-пункта про `answer` в `CHANGELOG.md`.
- **Revised 2026-11-30 (`a072a2a`, `ha-expert`, первый раунд ревью):** `call_already_active` был достижим только внутри окна ответа: `current_call()` гаснет по дедлайну, а разговор живёт дальше, и повторное «Ответить» в долгом разговоре получало `no_active_call`. Новое состояние не понадобилось: контроллер отдаёт уже существующий признак разговора (`_manager.in_call`) свойством `in_conversation`, сервис после поиска звонящего контроллера отвечает `call_already_active`, если где-то идёт разговор, а проверка под локом смотрит на разговор раньше окна. Регрессия — `test_answer_past_the_answer_window_names_the_conversation`.
- **Revised 2026-11-30 (второй раунд ревью, `code-reviewer` и `qa-engineer`):** порядок проверок внутри контроллера (разговор раньше окна) не был закреплён тестом: возврат прежнего порядка оставлял suite зелёным, а сценарий достижим — второй `answer`, ждавший `_answer_lock`, получает его после окна при идущем разговоре. Закреплено `test_answer_after_window_during_conversation_names_the_conversation` (контроллер напрямую, окно сдвинуто freezer-ом); на прежнем порядке тест падает с `no_active_call`.
- **Проверка:** `tests/test_call_services.py` (через сервис) и `tests/test_sip_call_controller.py`.

### A-130. Гость повесил трубку во время ответа — фаза `error` вместо `ended`

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `030baab`).
- **Severity:** **P3** — ложный сигнал сбоя связи на звонке, который просто закончился.
- **Area:** `sip/call_controller.py:_fail_answer`.
- **Evidence:** CANCEL/BYE или FCM `ended`, пришедшие, пока шёл ответ, уже публиковали `ended`; неудачный `accept` после этого ставил поверх `error`, и автоматизации на `to: error` срабатывали на обычный пропущенный звонок.
- **Как исправлено (`030baab`):** если за время ответа фаза ушла из `connecting`, `_fail_answer` не публикует `error` и отдаёт сервису отдельную причину `call_ended_during_answer`.
- **Проверка:** `test_guest_hanging_up_during_answer_ends_call_not_error` (`tests/test_sip_call_controller.py`), `test_guest_hanging_up_during_answer_is_named` (`tests/test_call_services.py`).

### A-131. Сенсор вызова первой панели залипает в `ended`, если за 6 с звонит вторая

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `a8a8832`).
- **Severity:** **P3** — автоматизации на `idle → ringing` первой панели не срабатывают на её следующий звонок.
- **Area:** `sip/call_controller.py` (сброс терминальной фазы в `idle`), `sensor.py:_handle_call_state`.
- **Evidence:** после `ended` контроллер через ~6 с публикует `idle` (A-87). Если в это окно позвонила другая панель, `idle` уходил с идентификаторами нового вызова, и сенсор первой панели, фильтрующий события по своим `place_id`/`access_control_id`, оставался в `ended`. Соседний сценарий смены звонящего во время `ringing` закрыт в [A-121](#a-121-после-смены-звонящего-сенсор-вытесненной-панели-остаётся-в-ringing).
- **Как исправлено (`a8a8832`):** панель, чья терминальная фаза ещё не сброшена, получает адресный `idle` до публикации нового вызова.
- **Проверка:** `tests/test_sip_call_controller.py`, `tests/test_sensor_call_state.py`.

### A-132. DELETE стрима go2rtc при отбое без таймаута держит `_answer_lock`

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `4313dd8`).
- **Severity:** **P2** — повисший go2rtc блокирует ответ на следующий звонок до пятиминутного таймаута общей сессии HA.
- **Area:** `go2rtc.py:cleanup_go2rtc_stream`, `sip/call_controller.py` (teardown моста).
- **Evidence:** отбой снимает стрим вызова под `_answer_lock`; `session.delete` шёл с таймаутом общей сессии HA (~5 мин), так что не отвечающий go2rtc держал лок, и «Принять» на следующем звонке ждало.
- **Как исправлено (`4313dd8`):** DELETE идёт с `_STREAM_API_TIMEOUT` (10 с); истечение бюджета — `TimeoutError`, он ловится отдельно и пишется на `debug`.
- **Проверка:** `test_cleanup_is_bounded_and_swallows_its_timeout` (`tests/test_go2rtc_validate.py`), `test_hangup_survives_a_hung_go2rtc` (`tests/test_call_services.py`).

### A-133. Таймеры контроллера вызова переживают выгрузку записи

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `4ea5aed`).
- **Severity:** **P3** — мёртвый контроллер публиковал `idle` поверх состояния нового после reload.
- **Area:** `sip/call_controller.py`, `__init__.py:async_unload_entry`.
- **Evidence:** таймеры окна ответа, hold, сброса в `idle` и страховки разговора не снимались при выгрузке записи; после reload во время звонка старый экземпляр по таймеру публиковал `EVENT_CALL_STATE`.
- **Как исправлено (`4ea5aed`):** `DoorbellCallController.shutdown()` гасит все свои таймеры, выгрузка записи его вызывает.
- **Проверка:** `test_unloaded_controller_publishes_nothing` (`tests/test_call_services.py`).

### A-134. `DeviceEntry.config_entries` устарел в HA 2026.10

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `0c450ff`).
- **Severity:** **P2** — `WARNING` на каждом вызове `create_home_invite` и `*_temporary_access` на HA 2026.10; с HA 2027.10 — поломка маршрутизации действий к записи-владельцу адреса. Тот же класс, что [A-100](#a-100-камеры-и-замки-пропали-из-ha-после-обновления-ядра-до-20269) и [A-107](#a-107-config-flow-опирался-на-свойство-ядра-удаляемое-в-20276), но срок известен заранее.
- **Area:** `__init__.py:_place_entry`.
- **Evidence:** с HA 2026.8 устройство принадлежит одной записи (`config_entry_id`), а множество `config_entries` с 2026.10 помечено устаревшим (`breaks_in_ha_version` 2027.10).
- **Как исправлено (`0c450ff`):** запись-владелец берётся из `config_entry_id`; для id устройства, собранного реестром из частей (до разделения устройств по записям — например, адрес двух аккаунтов, id сохранён в скрипте), части перебираются через `async_get_devices_for_composite_device_id`, чтобы выгруженная бывшая основная запись не закрыла живую вторую. Семантика на HA 2026.8.1 сохранена.
- **Проверка:** `tests/test_home_invite.py`, `tests/test_temporary_access.py`; сверка владельца устройства в `tests/test_device_hierarchy.py` переведена на `config_entry_id` (`6c063a3`).

### A-135. Мелкие расхождения SIP-кода и описаний действий

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `b0dcf0b`, `9e742f7`, `bd21a3b`).
- **Severity:** **P3** — гигиена, поведение не меняется.
- **Evidence и правка:** `sip/protocol.py` звал `asyncio.get_event_loop()` внутри корутины — заменён на `get_running_loop()` (`b0dcf0b`); комментарии про таймаут и автопереход из `error` расходились с кодом — приведены к нему (`9e742f7`); описание `create_home_invite` в `strings.json` и переводах не говорило, что действие только для администратора, хотя код отказывает не-администратору, — добавлено (`bd21a3b`).

### A-136. Ссылка архивного просмотра истекает раньше сессии

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `ad68bf4`, `1f64973`, `838ff1b`).
- **Severity:** **P2** — длинная идущая запись обрывалась на середине при живой сессии.
- **Area:** `archive_hls.py:sign_archive_token` / `verify_archive_token`, `clip_proxy.py:sign_session_token` / `verify_session_token`.
- **Evidence:** архивный токен подписывался с тем же 10-минутным TTL от выдачи, что и токен клипа; плеер перечитывает EVENT-плейлист по исходному адресу, поэтому через 10 минут живая сессия начинала отвечать `403`.
- **Как исправлено (`ad68bf4`):** токен без срока — HMAC над `session:archive:<session_id>:<entry_id>:<camera_id>:<event_id>` с per-boot секретом. Он действует ровно пока сессия зарегистрирована и жива: остановленная или вытесненная → `404`, чужая подпись → `403`; идентификатор остановленной сессии повторно не выдаётся. Неиспользованная ссылка умирает вместе с сессией по idle-таймеру (60 с).
- **Абсолютный предел (`1f64973`, рекомендация `code-reviewer` и `security-auditor`):** держатель ссылки, опрашивающий плейлист чаще раза в 60 с, держал сессию живой без предела. Теперь сессия живёт не дольше 2 ч от создания по монотонным часам (`_SESSION_MAX_LIFETIME_SEC`, с запасом больше любого просмотра одного события): по истечении view останавливает её и отвечает `404`, медиаисточник её не переиспользует и выдаёт новую ссылку. Память по-прежнему ограничена лимитом сессий (4 × 64 MiB), см. [A-145](#a-145-худший-бюджет-памяти-архива-и-прокси-клипов--около-05-gib) и [S-21](security.md#s-21-mobile-app-parity-credential-surfaces).
- **Проверка:** `tests/test_archive_hls.py` (живая, остановленная, вытесненная и чужая сессия; изоляция scope от `clip`; `test_archive_session_stops_at_absolute_lifetime` — опрос до предела `200`, после — `404` и сессия остановлена), `tests/test_media_source.py` (`test_resolve_does_not_reuse_session_past_absolute_lifetime`).
- **Revised 2026-11-30 (`838ff1b`, ревью CodeRabbit на PR #115):** абсолютный предел не учитывался при вытеснении. Очистка перед LRU в `enforce_active_session_limit` снимала только мёртвые сессии, а истёкшая остаётся `alive`, пока её не спросили; при полном лимите истёкшая сессия с более поздним доступом переживала годную с более ранним, и плеер годной получал `404`. Теперь истёкшие останавливаются тем же путём, что и мёртвые, до LRU, а вытеснение выбирает только среди годных. Регрессия — `test_session_limit_evicts_expired_session_before_valid_one` (лимит заполнен, истёкшая с недавним доступом и годная с давним → уходит истёкшая, годная отвечает `200`).

### A-137. Прокси клипа: трейсбек на общем таймауте загрузки и кэш после выгрузки

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `09a1a1c`, `c342868`).
- **Severity:** **P3** — шум в журнале и память, удерживаемая после выгрузки записи.
- **Area:** `clip_proxy.py` (загрузка клипа, `_cache_put`).
- **Evidence:** истечение общего бюджета загрузки (`_UPSTREAM_TIMEOUT`, `total=120`) выражается `TimeoutError`, который обработчик не ловил — зритель получал `500`, журнал трейсбек. Клип, дочитанный после выгрузки записи, клался в кэш, уже очищенный выгрузкой, и жил там до TTL.
- **Как исправлено:** таймаут → `502` без трейсбека (`09a1a1c`); клип выгруженной записи отдаётся начатому запросу, но в кэш не попадает (`c342868`).
- **Проверка:** `tests/test_clip_proxy.py`.

### A-138. Медиа-источник: `Unresolvable` глотался своим `except`, задачи архива задерживали старт

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `c22f0b3`, `7388a5f`, `f498aa8`).
- **Severity:** **P3**.
- **Area:** `media_source.py` (resolve идущего события), `archive_hls.py` (фоновые задачи).
- **Evidence:** `Unresolvable` для уходящей записи поднимался внутри `try`, чей собственный `except` его же перехватывал, и вызывающий получал другой исход вместо отказа уходящей записи; долгоживущие задачи архивной сессии (чтение upstream и worker ремукса) создавались как обычные задачи HA, а их HA дожидается при завершении старта.
- **Как исправлено:** `Unresolvable` пробрасывается как есть (`c22f0b3`); upstream и worker сессии — `async_create_background_task` (`7388a5f`).
- **Тест после перевода в фоновые (`f498aa8`):** `hass.async_block_till_done()` фоновые задачи не ждёт, и `test_session_caps_eviction_idle_and_upstream_errors` проверял `ended` наперегонки с задачей upstream — падал примерно в каждом третьем-шестом прогоне с чистым `__pycache__`. Тест теперь дожидается именно задач upstream и worker сессии (помощник `_until_stream_tasks_done`, таймаут-сторож) и проверяет, что они завершились без исключений; тем же помощником заменены два цикла опроса `ended` через `sleep`. 20 прогонов подряд на current-плече — без падений.
- **Проверка:** `tests/test_media_source.py`, `tests/test_archive_hls.py`.

### A-139. Поздняя камера не получает сущность истории движения (продолжение A-125)

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `2646b39`).
- **Severity:** **P3** — у камеры, появившейся после setup, нет истории движения до reload.
- **Area:** `event.py:async_setup_entry`.
- **Evidence:** [A-125](#a-125-камера-появившаяся-после-setup-есть-в-архиве-но-не-получает-сущность) добавил обнаружение новых camera ID только в платформу `camera`; `event` по-прежнему создавала сущности истории движения один раз при setup.
- **Как исправлено (`2646b39`):** `event` добавляет сущности истории движения через тот же `coordinator.py:async_add_cameras_as_discovered`, что и платформа `camera`, поэтому камера, появившаяся на обновлении координатора, получает и её — выключенную по умолчанию, как остальные. История движения опрашивается только для камеры с включённой сущностью (`HistoryManager._camera_enabled`), так что без неё камера оставалась без истории.
- **Проверка:** `tests/test_event.py`.

### A-140. Current-плечо CI ставило бету HA, тесты remux пропускались

- **Status:** ✅ **RESOLVED** — основное в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `6c063a3`, `4e5df4a`, `cf6d2da`, `5b69c04`); CI-only стаб `typings/voluptuous` удалён и проверяемое ядро переведено на выпущенный HA 2026.12.0 в `85d1319` — в `master` через [PR #122](https://github.com/gentslava/domru-elektronny-gorod/pull/122) (merge `0348020`).
- **Severity:** **P2** — gate «current HA» проверял не выпущенное ядро, а часть архива не проверялась вовсе.
- **Area:** `.github/workflows/python-tests.yaml`, `tests/test_device_hierarchy.py`, `tests/test_archive_hls.py`.
- **Evidence:** пин PHC current-плеча фактически ставил HA 2026.9.0b6 (бету). PyAV в CI не ставилась, и remux-тесты `test_archive_hls.py` уходили в `importorskip`. На HA 2026.10 падали два теста: сверка владельца устройства через `primary_config_entry` и гонка в `test_async_ensure_archive_pyav_paths` (ожидание через `sleep(0)` вместо самой пробы PyAV). pyright-job на HA 2026.10 ломался: ядро подменяет `voluptuous` на `probatio`, а pyright подмены не видит.
- **Как исправлено:** current-плечо — PHC с выпущенным HA 2026.10.4 (`cf6d2da`); под HA 2026.11 совместимого PHC нет — сочетание с ним не запускает pytest. PyAV ставится в оба плеча по пину `av==` из manifest интеграции `stream` установленного ядра (`5b69c04`); на current это отозванная на PyPI версия, но ставит её именно HA 2026.10.4, поэтому CI проверяет то, что получит пользователь. Тесты: `config_entry_id` вместо `primary_config_entry` (`6c063a3`), ожидание самой пробы PyAV (`4e5df4a`). Для pyright шаг CI кладёт стаб `typings/voluptuous/__init__.pyi` с `from probatio import *` — CI-only обход до подъёма минимальной HA до 2026.10, когда интеграция сама перейдёт на `probatio`.
- **Проверка:** зелёный suite на обоих плечах с PyAV и без skip в `test_archive_hls.py` — evidence даёт CI-прогон кандидата (ADR-0015 §7).
- **Revised 2026-12-03 (slice B подъёма минимума, `85d1319`):** с минимумом HA 2026.12.0 интеграция импортирует `probatio` сама, и стаб `typings/voluptuous/__init__.pyi` удалён из job-а pyright вместе с записью в `.gitignore`; pyright против 2026.12.0 зелёный без него. Матрицы min/current больше нет: CI проверяет одно выпущенное ядро 2026.12.0, поставленное поверх PHC 0.13.375 (PHC под 2026.12 нет), PyAV — по пину `stream` этого ядра. Правило «проверяемое ядро — выпущенное, не бета» сохраняется.

### A-141. Ответ на отзыв временного доступа не освобождается

- **Status:** 🔴 **OPEN** — найдено пред-релизным ревью 2026-11-30, вне scope ветки.
- **Severity:** **P3** — тот же класс, что [A-55](#a-55-unread-response-body-в-request_sms_code).
- **Area:** `api.py:delete_temp_pass`.
- **Evidence:** метод делает `await self.http.delete(...)` и не освобождает ответ; соединение общей сессии HA возвращается в pool только при сборке мусора.
- **Recommended fix:** как в A-55 — `release()` ответа на success-path; регрессия по образцу `test_sms_request_releases_response`.

### A-142. Ошибки повторного входа показываются на шаге `user` без описания аккаунта

- **Status:** 🔴 **OPEN** — `ha-expert`, пред-релизное ревью 2026-11-30.
- **Severity:** **P3** — UX.
- **Area:** `config_flow.py:async_step_reauth_confirm`.
- **Evidence:** `async_step_reauth_confirm` при вводе передаёт данные в `async_step_user`; любая ошибка формы (неверный телефон, WAF-блок, неверный пароль) рисуется уже шагом `user`, без описания «вход в {account}». Человек, открывший повторный вход из уведомления, видит форму первичной настройки и не знает, в какой аккаунт входит.
- **Recommended fix:** показывать ошибки шагом `reauth_confirm` с тем же placeholder-ом.

### A-143. Отказ не-администратору поднимается как `ServiceValidationError`

- **Status:** 🔴 **OPEN** — `ha-expert`, пред-релизное ревью 2026-11-30.
- **Severity:** **P3** — расхождение с конвенцией HA.
- **Area:** `__init__.py` (`create_home_invite`, `*_temporary_access`).
- **Evidence:** отказ по правам (`invite_requires_admin`, `temp_access_requires_admin`) поднимается как `ServiceValidationError`; ядро для этого случая использует `homeassistant.exceptions.Unauthorized`, по которому фронтенд и WebSocket различают «нет прав» и «неверный ввод».
- **Recommended fix:** `Unauthorized` с сохранением переведённого текста причины; проверить, что перевод доходит до пользователя.

### A-144. Имя устройства вызова захардкожено по-русски

- **Status:** 🔴 **OPEN** — `ha-expert`, пред-релизное ревью 2026-11-30.
- **Severity:** **P3** — та же категория, что закрытая [A-13](#a-13-жёсткое-русское-имя-_attr_name--баланс-аккаунта).
- **Area:** `call_camera.py` (`DeviceInfo(name="Вызов домофона")`).
- **Evidence:** устройство сущности `camera.*_intercom_call` получает русское имя и в английском интерфейсе; у сущности `_attr_name = None`, поэтому имя сущности тоже русское.
- **Recommended fix:** `translation_key` у устройства или сущности с переводом в `strings.json` + ru/en; существующий `entity_id` не менять.

### A-145. Худший бюджет памяти архива и прокси клипов — около 0,5 GiB

- **Status:** 🔴 **OPEN** — известное ограничение, записано в [`ha-compatibility.md`](../architecture/ha-compatibility.md#ограничения-ресурсов-архива); найдено `code-reviewer` (камеры/архив), пред-релизное ревью 2026-11-30.
- **Severity:** **P3** — каждый лимит ограничен, но вместе они складываются.
- **Area:** `archive_hls.py` (`_MAX_ACTIVE_SESSIONS`, `_MAX_SESSION_BYTES`, `_PIPE_MAX_BYTES`), `clip_proxy.py` (`_CACHE_MAX_BYTES`, `_CLIP_MAX_BYTES`, `_MAX_CONCURRENT_DOWNLOADS`).
- **Evidence:** до 4 архивных сессий по 64 MiB буфера плюс 2 MiB pipe, кэш клипов до 128 MiB и до двух загрузок по 32 MiB в полёте — в худшем случае около 0,5 GiB резидентной памяти. Для HA на Raspberry Pi с 1–2 GiB это заметно.
- **Recommended fix:** решить, нужен ли общий бюджет на оба механизма; до решения — описать ограничение в пользовательской документации (README — с подтверждения владельца).

### A-146. Карточка вызова не обрабатывает отказ `answer`/`hangup`

- **Status:** 🔴 **OPEN** — пред-релизное ревью 2026-11-30.
- **Severity:** **P3**.
- **Area:** `frontend/src/eg-intercom-call-card.ts` (вызовы `answer`/`hangup`).
- **Evidence:** карточка вызывает действия через `void this.hass?.callService(...)`. После A-110/A-129 действия отказывают ошибкой; HA показывает её всплывающим уведомлением, но rejection промиса в карточке не обработан — карточка не знает об отказе и не меняет своё состояние, а в консоли браузера остаётся unhandled rejection.
- **Recommended fix:** обработать rejection: показать причину в карточке и не оставлять её в фазе соединения.

## Findings совместимости с HA 2026.11 и 2026.12 (2026-11-30)

> Источник — исследование `ha-expert` на HA 2026.11.3 и 2026.12.0b2: полный suite запускался на обоих ядрах (PHC под 2026.11+ нет, харнесс поправлен локально — см. [`ha-compatibility.md`](../architecture/ha-compatibility.md#устаревшие-api-ядра)). Правки A-147..A-149 совместимы с минимальной HA 2026.8.1. Минимум поднимается до HA 2026.12.0 в 5.0 отдельным PR (решение владельца 2026-11-30); отложенное до него — A-150 и [`roadmap.md`](../roadmap.md).

### A-147. `DeviceInfo` стал dataclass в HA 2026.11, доступ ключом устарел в 2026.12

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `9792a41`).
- **Severity:** **P2** — на 2026.12 строка `Detected that custom integration ... sets DeviceInfo['via_device_id']` на каждое устройство домофона (76 в suite); с 2027.12 запись ключом перестанет работать, и устройства потеряют привязку к адресу ([A-100](#a-100-камеры-и-замки-пропали-из-ha-после-обновления-ядра-до-20269)).
- **Area:** `device.py` (`intercom_device_info`, бывший `linked_to_place`); тесты, читавшие `DeviceInfo` ключом.
- **Evidence:** с 2026.11 `DeviceInfo` — dataclass с совместимым доступом как к словарю; 2026.12 помечает этот доступ устаревшим (`breaks_in_ha_version` 2027.12), а вне фрейма интеграции поднимает `RuntimeError`. `linked_to_place` дописывал `via_device_id` в собранный объект. Присвоить атрибут нельзя: на 2026.8–2026.10 `DeviceInfo` — `TypedDict`. Других чтений и записей `DeviceInfo` ключом в production нет. На 2026.12b2 падали `test_setup_does_not_use_deprecated_via_device`, `test_linked_to_place_omits_key_when_unknown`, `test_balance_sensor_device_name_matches_raw_place_id`, `test_indoor_camera_gets_its_own_model`.
- **Как исправлено (`9792a41`):** связь с адресом передаётся в конструктор `DeviceInfo` через `**_place_link(...)` (типизированный `TypedDict`, чтобы pyright проверял ключ), и по-прежнему пропускается вместо `None`. Тесты читают поля фикстурой `device_info_fields` из `tests/conftest.py` (`as_dict()` на dataclass, словарь на старой линии). Новый `test_setup_reports_no_core_usage_of_integration` ловит любой отчёт ядра о коде интеграции при setup, а не только `via_device`.
- **Проверка:** `tests/test_device_hierarchy.py`, `tests/test_camera_auto_recovery.py` на 2026.8.1, 2026.10.4, 2026.11.3 и 2026.12.0b2.
- **Revised 2026-11-30 (`10e09c8`, ветка `feat/ha-2026-12-minimum`, pending merge):** с минимумом HA 2026.12 обход для `TypedDict` снят — связь передаётся полем `via_device_id=... or Undefined`, тесты читают атрибуты, фикстура `device_info_fields` удалена (A-150).

### A-148. Повторный вход перезагружал запись дважды и вызывал предупреждение ядра

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `b11da6a`, `e34ef65`, `37459b9`).
- **Severity:** **P2** — видимое пользователю: `WARNING` в журнале на каждом повторном входе (на 2026.8.1 с `breaks_in_ha_version` 2026.12, на 2026.12 — без срока) и лишний цикл выгрузки и загрузки записи.
- **Area:** `config_flow.py` (`get_account`, `_async_update_and_reload`), `__init__.py:async_update_options`, `coordinator.py:operator_credentials` и `auth_failed`.
- **Evidence:** reauth шёл через `async_update_reload_and_abort`, хотя у записи есть update listener. Ядро писало `has an update listener and should use it for scheduling a reload`; без go2rtc слушатель перезагружал запись из-за новых данных, а helper ставил вторую перезагрузку — две вместо одной. Устаревшая ветка «добавили тот же аккаунт ещё раз» делала `async_update_entry` и `async_reload` сама — тоже две, а заменяя данные целиком, теряла отметку миграции видимости и ключи FCM: миграция видимости шла заново, со сбросом отметок `disabled_by` и ещё двумя перезагрузками (всего три). Воспроизведено `tests/test_reauth_reload.py` на 2026.8.1 и 2026.12.0b2.
- **Как исправлено (`b11da6a`):** обе ветки только дописывают данные (`async_update_and_abort`), а загруженную запись перезагружает её слушатель — канон ядра, как в `harmony` и `waqi`. Flow сам ставит перезагрузку, только когда слушатель не сработает: setup упал до его регистрации или данные не изменились (ядро слушатель не зовёт, а координатор после отказа в токене уже не опрашивает оператора). Слушатель с go2rtc применял политику публикации без перезагрузки при любом изменении записи; теперь он перезагружает запись, если учётные данные в ней разошлись с теми, из которых собран клиент координатора (`operator_credentials`), — иначе клиент остался бы со старым токеном. Abort `reauth_successful`/`wrong_account`, восстановление User-Agent и `operator_id` (S-14) и options flow go2rtc не изменились.
- **Revised 2026-11-30 (`e34ef65`, `code-reviewer`, Minor):** короткий путь слушателя с go2rtc оставлял запись без опроса. Запись настроена токеном без refresh-токена, координатор остановился на `ConfigEntryAuthFailed` (после него ядро не планирует следующий опрос), пользователь вводит тот же токен, а оператор переименовал абонента: меняется только `CONF_NAME`, flow оставляет перезагрузку слушателю, а слушатель видит прежние учётные данные и применяет политику go2rtc на лету — ноль перезагрузок при «Повторный вход выполнен» (на `397c56d` была одна). Теперь слушатель перезагружает запись, если опрос остановлен отказом в токене: свойство координатора `auth_failed` — последний опрос неуспешен и `last_exception` — `ConfigEntryAuthFailed` (своего флага у ядра нет ни на 2026.8.1, ни на 2026.12.0b2, а `last_exception` при успехе не сбрасывается). Один `last_update_success` взял бы и обычный сбой связи, при котором ядро само планирует опрос, — смена политики go2rtc во время сбоя перезагружала бы запись без нужды. Решение о перезагрузке делят `ConfigFlow._async_update_and_reload` и `async_update_options`, оба места названы в докстрингах. Регрессии — `test_reauth_with_same_token_after_auth_failure_reloads_once` (ровно одна перезагрузка без жалобы ядра; до правки — ноль) и `test_go2rtc_policy_during_outage_is_applied_without_reload` (при сбое связи — ни одной; признак по одному `last_update_success` его роняет).
- **Revised 2026-11-30 (`37459b9`, ревью CodeRabbit на PR #115, Minor):** перезагрузка после повторного входа могла поставить вторую. `async_unload_entry` сначала ждёт остановки потоков архива и только потом останавливает FCM-клиент; в этом окне клиент ещё пишет новые ключи в `entry.data` (`_on_credentials_updated`, флаг `_stopping` выставляет лишь `async_stop`). Слушатель на время выгрузки остаётся зарегистрированным (ядро снимает его в `_async_process_on_unload` уже после `async_unload_entry`) и зовётся eager-задачей прямо в момент записи; координатор ещё держит токен до входа, поэтому слушатель вызывал `async_reload`, а ядро, сериализуя перезагрузки `setup_lock`, выполняло её следом — две перезагрузки вместо одной с go2rtc и без. Caller trace: `_async_save_and_notify` → `async_update_options` → `async_reload` при `entry.state` `UNLOAD_IN_PROGRESS` и занятом `setup_lock`; так на 2026.8.1, 2026.10.4 и 2026.12.0b2. Теперь слушатель пропускает запись в состоянии `UNLOAD_IN_PROGRESS`: ключи уже в записи и достанутся следующему setup, а после простой выгрузки перезагрузка не нужна вовсе. Отвергнуто: выставлять `_stopping` раньше — callback отбросил бы ключи, и следующий setup зарегистрировал бы у Google новое устройство; `setup_lock.locked()` — замок держит и обычный setup, где поведение слушателя не менялось. Регрессия — `test_fcm_keys_written_during_reload_do_not_reload_again` (с go2rtc и без: одна перезагрузка, ключи сохранены, ни одной жалобы ядра; до правки — две).
- **Revised 2026-11-30 (`75a9e09`, ветка `feat/ha-2026-12-minimum`, pending merge):** устаревшей ветки «добавили тот же аккаунт ещё раз» больше нет — повторное добавление даёт abort `already_configured` и запись не трогает, поэтому перезагружает запись после входа только reauth (A-150, S-14).
- **Вне scope:** запись ключей FCM в `entry.data` (`fcm.py:_on_credentials_updated`) тоже будит слушатель; без go2rtc это одна перезагрузка записи после первой регистрации FCM, с go2rtc — ни одной. Поведение прежнее, правкой не затронуто.
- **Проверка:** `tests/test_reauth_reload.py` (загруженная запись с go2rtc и без, неизменённые данные, запись после неудачного setup, устаревшая ветка, тот же токен после отказа, ключи FCM посреди выгрузки: ровно одна перезагрузка и ни одной жалобы ядра; сбой связи с go2rtc — ни одной), `test_new_operator_credentials_reload_even_with_live_policy`, прежние тесты reauth и options в `tests/test_config_flow.py`, `tests/test_stream_manager_lifecycle.py`.

### A-149. Имя оператора не строкой роняло сущности устройства

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `a8d80c1`).
- **Severity:** **P3** — дрейф схемы оператора, в HAR не наблюдался; последствие — пропажа замка, камеры, событий и сенсора вызова без понятной причины.
- **Area:** `coordinator.py` (`_access_control_rows`, `_append_camera_entries`, `_row_name`); потребители имени — `device.py:intercom_device_info`, `camera.py`, `event.py`, `lock.py`, `sensor.py`.
- **Evidence:** имена домофонов, подъездов и камер шли из ответа без проверки типа и становились именами устройств. Ядро собирает `entity_id` склейкой имени устройства и сущности, поэтому число или объект давали `TypeError` в `entity_registry._async_get_full_entity_name` на каждой сущности устройства, хотя само устройство создавалось. Воспроизведено на 2026.8.1, 2026.11.3 и 2026.12.0b2 — поведение не новое. Предположение исследования о `TypeError` реестра устройств на 2026.12 для имени не подтвердилось: строгая проверка типов 2026.12 (`_validate_str`) касается `manufacturer`, `model`, `model_id`, `serial_number`, `sw_version`, `hw_version` и `configuration_url`, а их интеграция задаёт константами.
- **Как исправлено (`a8d80c1`):** имя приводится к тексту на той же границе, где нормализуются строки домофонов и камер ([A-128](#a-128-повреждённая-строка-ответа-оператора-скрывает-камеры-адреса)): число становится строкой, объект — `None`, и срабатывает прежняя запасная подпись (id камеры; домофон без имени, как при отсутствующем поле).
- **Проверка:** `test_non_text_operator_names_keep_entities` в `tests/test_device_hierarchy.py` (число и объект: устройства с текстовым именем или запасной подписью, сущности созданы, ни одной ошибки добавления).

### A-150. Изменения ядра 2026.11 и 2026.12, отложенные до подъёма минимума

- **Status:** ✅ **RESOLVED** — в `master` через [PR #122](https://github.com/gentslava/domru-elektronny-gorod/pull/122) (merge `0348020`), релиз 5.0.0: slice A — код без совместимого legacy (`21de7fd`..`4264819`, `b3f4212`), slice B — минимум `2026.12.0` в `hacs.json` и публичных документах (`2851410`), CI на одном ядре HA 2026.12.0 поверх PHC с обходом импорта (`85d1319`), событие реестра в тесте в форме ядра (`295cd3d`). Проверено на финальном HA 2026.12.0; сверка исходников 2026.12.0b3 → 2026.12.0 изменений, касающихся интеграции, не нашла ([`ha-compatibility.md`](../architecture/ha-compatibility.md#устаревшие-api-ядра)). Последний пункт — предупреждения моков FCM — на `80331f7` не воспроизводится; встроенный two-way audio ядра вынесен в [A-154](#a-154-встроенный-two-way-audio-камеры-ядра-как-замена-своего-микрофона); план — [`2026-11-30-ha-2026-12-minimum.md`](../plans/2026-11-30-ha-2026-12-minimum.md).
- **Severity:** **P3** — сегодня ничего не ломают; часть требовала минимальной HA 2026.12 (поднят в slice B), часть — решения.
- **Evidence и что сделать:**
  - unload, вернувший `False`, с 2026.11 ядро поднимает как `ConfigEntryError` с общим текстом — ✅ RESOLVED (`0a36644`): неподтверждённая остановка FCM-приёмника поднимает `ConfigEntryError` с переведённой причиной `fcm_listener_not_stopped`, платформы выгружаются через `async_unload_platforms_or_raise`, методы записи возвращают `None` (`4264819`). Регрессия `test_unload_blocked_when_fcm_stop_raises` через штатную выгрузку;
  - `ir.async_create_issue(config_entry_id=…)` для FCM-issue — ✅ RESOLVED (`a071a78`): issue привязан к записи, при удалении его снимает ядро (`IssueRegistry.async_clear_config_entry` — только удаление, не выгрузка), ручная уборка в `async_remove_entry` удалена. Регрессии `test_remove_entry_deletes_fcm_repair_issue` (штатное удаление) и `test_reload_keeps_live_fcm_repair_issue`;
  - встроенный two-way audio камеры (Labs, 2026.11) — вынесен в [A-154](#a-154-встроенный-two-way-audio-камеры-ядра-как-замена-своего-микрофона): это будущая оценка, а не отложенная правка совместимости;
  - `UpdateFailedUnreachable` (2026.12) — ✅ RESOLVED (`2421401`): таймаут и обрыв сети при запросе списка адресов — недоступность, переход пишется на `info` («is unavailable»); ответ оператора с ошибкой и блокировка ServicePipe остаются `UpdateFailed`. Состояние сущностей и фронты жалоб по подзапросам не меняются;
  - `category` в manifest — ✅ RESOLVED ([PR #128](https://github.com/gentslava/domru-elektronny-gorod/pull/128), merge `13b94f7`): поля `categories` (домофоны, камеры, замки из раздела `security_safety`) и `connectivity: ["cloud"]` по схеме hassfest 2026.12;
  - около 600 предупреждений `coroutine ... MagicMock can't be awaited` в `fcm.py:298`, когда в окружении тестов установлен настоящий `firebase-messaging` — ✅ RESOLVED: на `80331f7` с установленным `firebase-messaging` 0.4.5 полный прогон даёт 1855 passed без skip и одно предупреждение `PytestAssertRewriteWarning` про `anyio`, к FCM не относящееся; артефакт ушёл с прошлыми правками тестов, отдельная правка не нужна;
  - совместимый с ядрами до 2026.12 код — ✅ RESOLVED: `import probatio` вместо `voluptuous` (`21de7fd`), `DeviceInfo` атрибутами без обхода для `TypedDict` и фикстуры `device_info_fields` (`10e09c8`, [A-147](#a-147-deviceinfo-стал-dataclass-в-ha-202611-доступ-ключом-устарел-в-202612)), `dr.BaseDeviceEntry` вместо голых `identifiers` и `None` из `async_setup_entry`/`async_migrate_entry` (`4264819`). После rebase на `master` то же сделано для устройства камеры соседнего подъезда из PR #118 (`neighbor_camera_device_info`, в `10e09c8`): auto-merge оставил там вызов удалённого `_place_link`. Миграции данных (`async_migrate_entry` 1→2→3, `entity_migration.py`) остаются;
  - устаревшая ветка повторного добавления аккаунта в обход reauth — ✅ RESOLVED (`75a9e09`, закрывает остаток [S-14](security.md#s-14-uuid-не-привязан-к-ha-install_id)): тот же токен или тот же счёт и абонент — abort `already_configured`, запись не меняется; локальный перевод `reauth_successful` удалён — с 2026.10 его переводит ядро;
  - вторая половина условия `auth_failed` закреплена тестом (`7d5fefd`, открытый Minor PR #115): после отказа в токене и успешного опроса смена политики go2rtc не перезагружает запись.

## Findings по issue #116 (2026-12-01)

> Источник — разбор `reverse-engineer` 2026-12-01: HAR «Мой Дом» `2026-12-01-sms-wrong-code`, `2026-07-15-login-sms-flow`, `2026-07-15-login-password-flow`, статика APK 9.12.0. План — [`plans/2026-12-01-issues-116-117.md`](../plans/2026-12-01-issues-116-117.md).

### A-151. Вход по SMS: отказ оператора показывался как «Неизвестный ответ», неверный код — как «Некорректный формат»

- **Status:** ✅ **RESOLVED** — в `master` через [PR #119](https://github.com/gentslava/domru-elektronny-gorod/pull/119) (merge `04e7056`) и синхронизацию с 5.0 в [PR #122](https://github.com/gentslava/domru-elektronny-gorod/pull/122) (merge `0348020`). Подтверждено владельцем на пререлизе `pr-122` (HA 2026.12, 2026-12-06): неверный код — «неверный код», повторное добавление того же аккаунта — abort `already_configured` без изменения записи. Причину отказа у автора [#116](https://github.com/gentslava/elektronny-gorod/issues/116) подтвердят строки WARNING из его журнала (отказ шага и форма договоров).
- **Severity:** **P2** — пользователь не может войти и не видит, почему; без debug-лога причину не видно и разработчику.
- **Area:** `api.py` (`_raise_auth_error`, `query_contracts`, `verify_password`, `request_sms_code`, `verify_sms_code`, `query_login_subscriber`, `_login_segment`), `config_flow.py` (`async_step_user`, `async_step_password`, `async_step_contract`, `async_step_sms`, `get_account`, `_login_subscriber`, `_known_subscriber`), `helpers.py:normalize_login`, `strings.json` и переводы.
- **Evidence:** отклонения от [ADR-0006](../decisions/0006-mirror-app-behavior.md). (1) Каждый шаг входа узнавал один статус, всё прочее становилось `unknown_status` («Неизвестный ответ получен») — у автора #116 на 4.1.0 было именно это, значит, отказ был не неверным кодом. Приложение 9.12.0 разбирает тело `{errorCode, errorTitle?, errorMessage?}` и различает плановые работы 502–504, `errorCode` 3002, 400, 401, 403, 406, 409 и 429 (таблица в [`api-reference.md`](../architecture/api-reference.md#ошибки-подтверждения-кода)). (2) Неверный код по HAR — `406` с `errorCode` "3001", а интеграция показывала «Некорректный формат данных». (3) После входа интеграция вызывала `GET /rest/v1/subscribers/profiles`, которого приложение не делает ни в одном HAR; оно берёт абонента из `GET /rest/v3/subscriber-places`. (4) Номер уходил как введён, а приложение шлёт в путь и тело 10 цифр. (5) На `master` строка `API request failed` понижена до DEBUG, и без debug-лога отказ не оставлял следа.
- **Как исправлено:** отказ шага входа разбирается по порядку проверок приложения: плановые работы, затем `errorCode` (3002 — неверный код на подтверждении), затем статус — общие 401/403/409/429 и шаговые 400/406 (подтверждение: 400 `invalid_login`, 406 `invalid_code`; пароль: оба `invalid_password`). Новые ключи формы `planned_work`, `operator_refused`, `contract_problem`, `cannot_connect` (таймаут и сеть) и `operator_message`: для 403 и 409 приложение показывает текст оператора, форма тоже — одной строкой без управляющих символов, до 200 символов, через `description_placeholders`; в журнал текст не пишется. WAF — прежний `waf_blocked`, неизвестное — прежний `unknown_status`. Каждый отказ пишется в журнал WARNING одной строкой: шаг, путь через `redact_path`, статус, `errorCode` (проверка символов, до 32). Номер, похожий на телефон, приводится к 10 цифрам, как `r67.p` приложения; номер договора уходит как введён. Логин в путях входа экранируется `quote(login, safe="")`, как параметр пути у Retrofit приложения: `/`, `?` и `#` в номере договора не меняют путь и не обходят маску `redact_path` (security M-1).
- **Revised 2026-12-01 (ревью `code-reviewer` и `ha-expert`, Important):** абонент брался из `subscriber-places` как «первый в списке», а у гостя `accountId` там `null` (HAR гостевой сессии, `subscriberType: "guest"`; в `/auth/v2/login` у того же абонента номер счёта есть). Воспроизведено через штатный flow: новая запись гостя по SMS получала заголовок `Ivan (None)`, `account_id` `None` в данных и в User-Agent (`event.py` тогда не создаёт историю), повторный вход гостя и повторный вход, где первым пришёл чужой абонент, давали ложный `wrong_account`. Профиль отдавал абонента самого токена, так что это был регресс ветки. Теперь источник выбирается по тому, что вход уже знает: вход по SMS — `subscriberId` и `accountId` выбранного договора, как в приложении, имя — из `subscriber-places` по `subscriber.id`; повторный вход любым способом — абонент по `CONF_SUBSCRIBER_ID` записи, `accountId` из ответа, а при `null` — из записи; абонента нет среди мест — `wrong_account`. Новая запись паролем или токеном: абонент токена; мест нет — `no_contracts`; несколько абонентов — см. следующий пункт; подстановка «первого» сохранила бы чужого. Имя, номер счёта или `id` абонента неизвестны — ошибка формы `unknown_account`, а не запись с `None` и не `KeyError` с «Unknown error» (ревью раунда 2, code Minor 1). Повторное добавление руками узнаёт запись по номерам счёта и абонента без имени: имя из списка мест может отличаться от сохранённого, и тогда заводился бы дубль. Формат `entry.data` и проверка `wrong_account` (S-31) не менялись; заголовок новой записи — прежний `Name (accountId)`, но имя теперь из списка мест.
- **Revised 2026-12-01 (решение владельца по PR #119):** запасной `GET /rest/v1/subscribers/profiles` убран. Эндпоинта нет и в коде приложений: GET не объявлен ни в одном разобранном клиенте — ни в «Умный Дом.ру» 9.9.0 и 9.12.0, ни в «Мой Дом» 9.12.0 (`research/apk/umnydom-9.12.0-analysis.md`), есть только `PUT …/profiles/places/{id}/nickname`, — так что приложение не может сделать такой запрос в принципе. Отклонение от ADR-0006 закрыто: интеграция профиль не запрашивает вовсе, `api.query_profile` удалён. Если `id` абонента не известен (новая запись паролем или токеном, повторный вход старой записи без сохранённого абонента), абонент один — он; иначе его задаёт номер договора: логин входа паролем (HAR `login-password-flow`: логин равен `subscriber.accountId`) или номер счёта, сохранённый в старой записи. Договор не известен или совпал не ровно с одним абонентом — ошибка формы `ambiguous_subscriber`: войти по SMS, где абонента задаёт выбранный договор (снято в раунде 7, см. ниже). Для повторного входа старой записи без номеров выбрана та же ошибка, а не привязка наугад: форма повторного входа принимает телефон, вход по SMS там же даёт договор, а чужой абонент молча перенёс бы запись на другой счёт (S-31).
- **Revised 2026-12-01 (раунд 5, static «Мой Дом» 9.12.0):** ответ 307 на шаге телефона (`yv6`: один `ContractAddressRaw` → ввод кода без выбора адреса) раньше давал `unknown_status`; теперь договор берётся из тела и сразу запрашивается SMS, отказ запроса SMS показывается в форме телефона.
- **Revised 2026-12-01 (раунд 7, static «Мой Дом» 9.12.0 и «Умный Дом.ру»):** токен выдаётся на одного абонента: SMS-подтверждение несёт `LoginPhoneRaw{…, subscriberId}` выбранного договора (`LoginPhoneRawJsonAdapter`), вход ER ID — `POST api/mh-auth/mobile/v1/customers/{customerId}`, пароль — по одному договору; мульти-аккаунта в сессии нет (`AccountRaw`/`AccountsDataRaw` — ответ 403 проверки адреса при регистрации). Поправка к прежнему разбору HAR: 25 ответов `subscriber-places` без фильтра — всегда места одного абонента, а все 8 ответов «владелец + гость» из 33 — это `?placeId=…`, участники одного места, а не места токена. «Несколько абонентов у токена» не подтверждается ни кодом приложения, ни HAR, поэтому выбор абонента убран целиком: абонент входа — абонент токена (`api.query_login_subscriber`), вход, знающий абонента (SMS, повторный вход), сверяет его, как раньше; больше одного абонента в ответе без фильтра — дрейф формы: строка WARNING без PII и `unknown_account`. Удалены `_subscriber_by_contract` и `ambiguous_subscriber`.
- **Revised 2026-12-01 (раунд 8, ответ автора #116):** у автора — абонента Дом.ру — `POST auth/v3/auth/{login}/confirmation` отвечает 403 с `errorCode: "UNKNOWN"` и текстом «Неизвестная ошибка». Сверка с «Мой Дом» и «Умный Дом.ру» 9.12.0 (static; код трёх шагов входа у них совпадает) нашла два отличия интеграции: приложение кладёт `profileId` договора (`o6e.T` → `vp2.d`, строка) в тела запроса SMS (`ContractAddressRaw`, `gj2`) и подтверждения (`LoginPhoneRaw`, `sf0`), а интеграция не слала его никогда; Moshi приложения поля со значением null не пишет, а интеграция слала явный JSON `null`. Теперь тела собираются по моделям приложения в их порядке, null и отсутствующие поля не отправляются. Справочник: `operatorId` 1 — Новотелеком, 2–74 — филиалы Дом.ру с биллингом RIAS; во всех HAR входа `operatorId = 1` и `profileId: null`. Связь отличий с 403 у автора не подтверждена: это сверка с приложением, а не исправление причины. Для подтверждения на ответ 300/307 `auth/v2/login` пишется строка WARNING о форме договоров (оператор, ключи, null, тип и длина `profileId`) без PII. Обязательность полей — как у `ContractAddressRawJsonAdapter` приложения: только `operatorId` и `address`; `accountId`, `profileId`, `subscriberId`, `placeId` допускают null. Договор без обязательного поля, тело не объект или не список объектов — `unknown_status` одним путём (было: 307 с `{}` давал `KeyError`). Номер абонента или счёта договора null: в тела запросов они не уходят; при SMS без `subscriberId` абонент записи — абонент токена, без `accountId` — счёт из ответа. Форма записи «только со счётом» (`account_id` без `subscriber_id`) недостижима: с `1d2fdac` оба номера пишутся только вместе, записи старше не хранят ни одного, миграций, удаляющих `subscriber_id`, нет; находка CodeRabbit 4752915862 — `WON'T FIX`, такая запись при повторном входе получает абонента токена.
- **Revised 2026-12-06 (синхронизация `feat/ha-2026-12-minimum` с `master` после PR #119):** повторное добавление того же аккаунта — по семантике `feat/ha-2026-12-minimum` (остаток [S-14](security.md#s-14-uuid-не-привязан-к-ha-install_id)): abort `already_configured` через `_async_abort_entries_match` без перезаписи записи; `_readd_or_continue` с обновлением записи и строковой сверкой номеров удалён при разрешении конфликта. F-17 (сверка номеров, сохранённых другим типом) — `WON'T FIX`: расхождение типов недостижимо. Новый вход пишет `account_id` строкой и `subscriber_id` числом — `accountId` договора `auth/v2/login` строка, `subscriberId` число (5 ответов из 5 в HAR), `subscriber.accountId` в `subscriber-places` строка или null, `subscriber.id` число (во всех ответах 13 HAR), модель приложения `SubscriberRaw{accountId: String, id: long}` (static «Умный Дом.ру» 9.3.0); `query_login_subscriber` и `get_account` типы не меняют. Записи прежних версий писали те же поля ответа профиля без преобразования (`1d2fdac`, `88f93e2`). Ответа профиля нет ни в одном снимке, поэтому его типы прямо не наблюдались; опора — те же поля абонента в `auth/v2/login` и `subscriber-places` выше и модель `SubscriberRaw` приложения, миграции `__init__.py` их не трогают. Тест `test_adding_again_matches_ids_stored_as_other_types` подставлял недостижимые типы и удалён; `test_adding_the_same_account_again_updates_it_despite_new_name` переписан на `already_configured` без изменения записи. Та же позиция и для повторного входа (`followup/ha-2026-12-minimum`): `_is_same_account` сравнивает номера напрямую, без `str()`, а тест `test_reauth_matches_account_across_stored_types` с переставленными типами удалён — [S-31](security.md#s-31-повторный-вход-молча-перепривязывал-запись-к-другому-аккаунту) ссылается сюда. На достижимых данных исход прежний: у пары одного типа `str(a) == str(b)` равносильно `a == b`, а запись без номеров (`None`) не сверяется ни так, ни так.
- **Отступления:** у формы одно поле на телефон и номер договора, поэтому нормализуется только ввод из цифр и `+ ( ) -` пробела с 10 цифрами без ведущих 7/8 или 11 цифрами с ведущей 7/8; договор из 11 цифр с ведущей 7/8 был бы обрезан (в HAR договор — 7 цифр). Имя абонента в `subscriber-places` может отличаться от того, что раньше приходило из профиля: при повторном входе имя записи может смениться на имя из списка мест. Новая запись токеном или паролем для гостя невозможна (`unknown_account`): номер счёта гостя есть только в договоре SMS-входа. Сетевой сбой теперь `cannot_connect`, а не `unknown_status`.
- **WON'T FIX (security M-2):** даты в именах HAR-снимков в документации остаются — это практика проекта, по ним сверяются версии приложения; значений из снимков в документах нет.
- **Проверка:** `tests/test_config_flow_operator_refusals.py` — штатный config flow с подменой сессии aiohttp: каждый класс отказа на подтверждении, запросе SMS, пароле и данных абонента, включая 503 с `errorCode` 3002 (`planned_work`), `ClientResponseError` без статуса (`unknown_status`), нечитаемое тело (освобождается, код `unknown`) и небезопасный `errorCode` (`errorCode=unknown`); текст оператора; сетевой сбой; варианты записи номера, номер договора и логин с `/?#`; гость по SMS и при повторном входе; два абонента — второй договор SMS, повторный вход за чужим, вход паролем по договору, вход паролем — абонент токена, повторный вход старой записи по сохранённому номеру счёта, дрейф (два абонента в ответе без фильтра) — `unknown_account` и строка WARNING без PII; запрос профиля не уходит ни в одном сценарии; `unknown_account`; повторное добавление с другим именем — `already_configured`, запись не меняется; WARNING со статусом и `errorCode` без номера, кода, пароля и токена — по записям логгеров интеграции (F-08). Ревью раунда 2 (F-15…F-17, M10): абонента договора нет среди мест — `no_contracts`; при SMS номер счёта из договора, даже если места отдают другой; абонент на двух местах — один абонент; абонент без `id` — единственный и найденный по договору. `tests/test_helpers.py` — таблица границ `normalize_login`. `tests/test_config_flow_error_translations.py` — каждый ключ ошибки из `api.py` и шагов flow переведён в `strings.json`, `en.json`, `ru.json`. `tests/test_api_auth.py` — `query_login_subscriber` и прежние контракты.

## Findings issue #117 (2026-12-01)

### A-152. Камеры соседних подъездов не создавались

- **Status:** ✅ **RESOLVED** — в `master` через [PR #118](https://github.com/gentslava/elektronny-gorod/pull/118) (merge `214ab9f`). Автор [#117](https://github.com/gentslava/elektronny-gorod/issues/117) подтвердил на пререлизе `pr-118` (2026-12-01): вместо одной камеры подъезда — семь (свой и шесть соседних), диагностика — секция `ACCESS_CONTROL_CAMERA` из 6 элементов без отсева по тарифу и `externalCameraId`; скрытие соседа в приложении после перезагрузки записи даёт `hidden_by=integration` только ему. Видео соседних камер и выгрузка схемы элемента не присланы.
- **Severity:** **P2** — камеры, которые приложение показывает в разделе «Соседние подъезды», в HA отсутствовали.
- **Area:** `coordinator.py` (`_collect_cameras_for_place`, `_collect_neighbor_cameras`, `_extract_hidden_ids`, устранение дублей), `api.py:query_sections`, `camera.py` / `device.py:neighbor_camera_device_info`, `media_source.py:_has_archive`, `diagnostics.py`, `response_schema.py`.
- **Evidence:** HAR 2026-12-01 — приложение на cold start и при каждом refresh запрашивает `GET /rest/v1/places/{p}/screen-sections` вместе с `cameras`/`accesscontrols`/`public/cameras`; ответ одноподъездного аккаунта — пустая секция `ACCESS_CONTROL_CAMERA` «Соседние подъезды». `GET /rest/v1/forpost/cameras` (список) приложение не вызывает. Интеграция `screen-sections` не запрашивала (A-18), `api.py:query_sections` глотал любой отказ в пустой список.
- **Static-only (APK 9.12.0):** элемент секции — `NeighborCameraRaw{accessControlId, name, previewAvailable, videoDownloadAvailable, allowSlideshow, allowVideo, quota?, timeZone, externalCameraId?, serviceActivated, recordType?}`; UI — `isTariffProRequired = !serviceActivated`, `isCameraUnavailable = externalCameraId == null`; видео и снимок — по `externalCameraId`. Видимость в `settings/screens` — элемент `{id: accessControlId, type: NEIGHBORING_ENTRANCE}` в разделе `NEIGHBOR_CAMERAS`. Живой непустой ответ и скрытие соседа в `settings/screens` HAR-ом не сняты; на пререлизе автор #117 подтвердил элементы `NEIGHBORING_ENTRANCE` и скрытие (см. Status), но тип самого раздела назвал `NEIGHBORING_ENTRANCES`, а не `NEIGHBOR_CAMERAS` из APK — не сверено, пока нет файла диагностики. Скрытие от типа раздела не зависит (элемент ищется в любом разделе); от него зависит только защита от дрейфа `hidden` (`coordinator._NEIGHBOR_SCREEN_TYPE`) — follow-up после сверки.
- **Как исправлено (candidate):**
  - `screen-sections` — отдельный шаг «Соседние подъезды» в тике места: отказ или не-список — одна жалоба и одна строка о возврате (`log-when-unavailable`), остальные камеры места остаются. `query_sections` больше не глотает отказ.
  - Камера соседа создаётся только из секции `ACCESS_CONTROL_CAMERA`, при `externalCameraId` и `allowVideo is True` и `serviceActivated is True` (paywall приложения, как у сторонних интеграций); `id = str(externalCameraId)`, `source = "neighbor"`, `accessControlId` — под `neighbor_access_control_id`, не `access_control_id`, поэтому камера не прилипает к нашему домофону (`intercom_device_info`, `_resolve_call_camera_id`). Отсечённые по тарифу считаются в диагностике.
  - Устранение дублей по рангу источника intercom > place > public > neighbor (`helpers.dedupe_by_id(rank=…)`): победитель не зависит от порядка сборки и адресов, свой подъезд остаётся домофонной камерой; при равном ранге по-прежнему побеждает первый. Сосед последний (**Revised 2026-12-01**, ревью candidate, решение оркестратора; было intercom > neighbor > place > public): общедомовой список содержит и камеры подъездов аккаунта (HAR), и победа соседа отнимала бы у такой камеры сущность истории движения и фоновый опрос, делала бы архив зависимым от `videoDownloadAvailable` и переносила бы скрытие с `PUBLIC_CAMERAS` на `NEIGHBORING_ENTRANCE` — скрытая в приложении камера раскрылась бы. Секция соседей только добавляет камеры, которых нет в других источниках.
  - **Изменение прежнего поведения без соседей:** раньше при совпадении `id` побеждала камера первого по списку адреса, теперь — источник по рангу. Если одна камера приходит домофонной в одном адресе и общедомовой или камерой места в другом, она становится камерой домофона: переезжает на устройство подъезда, получает 14-дневный архив вместо 7-дневного и видео вызова. `unique_id` камеры не меняется. Это исправление, но пользователь с такой раскладкой увидит переезд — описано в CHANGELOG.
  - Своё устройство камеры под устройством адреса (`Neighbor Entrance Camera`, `via_device_id`, identifier `camera_<id>`), без замка, вызова и сущности истории движения; `unique_id` прежнего формата; новые соседи — через общий `async_add_cameras_as_discovered`.
  - Видимость: скрытый элемент `NEIGHBORING_ENTRANCE` в любом разделе `settings/screens`; элемент другого или неизвестного типа соседа не скрывает, по умолчанию сосед видим; скрытие — тем же `hidden` → `hidden_by=INTEGRATION`. После CodeRabbit на PR #118: `hidden` не списком в разделе `NEIGHBOR_CAMERAS` — дрейф, место непригодно, и `_sync_visibility` не снимает скрытие соседей (класс A-116; отсутствующий `hidden` — не дрейф); элемент `NEIGHBORING_ENTRANCE` в `PUBLIC_CAMERAS`/`ACCESS_CONTROLS` при разборе этих разделов пропускается, чтобы номер чужого домофона не скрыл камеру или подъезд с тем же номером.
  - Архив media source — только при `videoDownloadAvailable is True`, срок как у общедомовых (7 дней, срок соседа в приложении не установлен).
  - Фоновый опрос истории движения соседей не трогает **намеренно**: приложение события чужих подъездов в фоне не запрашивает, а каждый сосед добавил бы запрос в каждый цикл истории (ADR-0006). Зафиксировано комментарием в `history.py:_async_poll_cameras`.
  - Диагностика для автора #117: в выгрузке и одной debug-строкой JSON — счётчики секций и элементов и обезличенная схема всего ответа `screen-sections` (с конвертом `sections` и его ключами верхнего уровня: конверт снимает координатор после записи, CodeRabbit на PR #118) и `settings/screens` по каждому месту (`response_schema.py`): дерево ключей, тип, для `bool`/`null` значение, для строк и чисел только длина или число цифр и признак совпадения с id своей камеры, домофона или подъезда; как есть — только перечисления: `type` секции и `type` в `settings/screens` вида `[A-Z_]+` до 64 символов, `title` — только у секции `ACCESS_CONTROL_CAMERA` и без цифр; ключ открыт, только если похож на имя поля (`[A-Za-z_][A-Za-z0-9_]*`), иначе маска (номер, UUID, телефон, адрес); правила действуют только в объектах — элементах корня, вложенный список их не наследует; не больше 20 элементов на список; место — номер по порядку. Сводка (`summary`) берёт ключи и типы через те же `masked_key`/`enum_or_mask` (ревью security: раньше шла мимо маски). Схема прошлого опроса не переживает опрос без мест или прерванный; JSON debug-строки собирается только при включённом debug. Регрессия-сторож проверяет, что ни одна строка, число или ключ-данные синтетического ответа, кроме перечислений, не попадает ни в выгрузку, ни в лог; мутанты каждого правила маски ею ловятся.
- **Остаётся до RESOLVED:** повторные ревью candidate после правок по замечаниям раунда 1 (`code-reviewer`, `security-auditor`, `qa-engineer`; `ha-expert` — APPROVE раунда 1), CI и подтверждение формы ответа и скрытия соседа автором #117 по выгрузке диагностики на пререлизе.

## Findings CI (2026-12-07)

### A-153. Пререлизы `pr-N` не удалялись после merge: GitHub заблокировал `pull_request_target`

- **Status:** ✅ **RESOLVED** — в `master` через [PR #126](https://github.com/gentslava/domru-elektronny-gorod/pull/126) (merge `707bad5`). Условие выполнено: закрытие самого PR #126 дало прогон [47765020987](https://github.com/gentslava/domru-elektronny-gorod/actions/runs/47765020987) на `pull_request`, job `cleanup` выполнился и написал «No pre-release for this PR — nothing to delete».
- **Severity:** **P3** CI/release — висящие пререлизы засоряют список релизов, функциональность не страдает.
- **Area:** `.github/workflows/prerelease-cleanup.yaml`.
- **Evidence (2026-12-07):** все прогоны `PR Pre-Release Cleanup` с 2026-12-03 (закрытие PR #123, #124, #119, #125, #122) заканчивались `startup_failure` без единого job, страница прогона — общее «This run likely failed because of a workflow file issue». Файл workflow с ноября не менялся, последний успешный прогон — 2026-12-01. Прогоны того же репозитория на `pull_request` и `workflow_run` стартуют нормально. Тот же симптом с той же даты массово описан в issue публичных репозиториев ([пример](https://github.com/OpenHands/OpenHands/issues/20410)): GitHub по умолчанию перестал запускать `pull_request_target` в публичных репозиториях без явной политики событий Actions. Официального объявления в выборке не было; вывод сделан и методом исключения — файл не менялся, другие события стартуют. Пререлиз `pr-122` удалён вручную.
- **Как исправлено (candidate):** триггер — `pull_request: closed`; job пропускает PR из форка явно (`head.repo.full_name == github.repository`), потому что на `pull_request` форку выдаётся read-only `GITHUB_TOKEN`. Удаление падает на любой ошибке, кроме `release not found`: прежний `|| echo` выдавал отказ в правах за «нечего удалять».
- **Known limitations (решение владельца 2026-12-07):** пререлиз PR из форка удаляется вручную — `gh release delete pr-N --yes --cleanup-tag`. Ежедневная уборка по расписанию и ручной запуск отклонены как лишние; включать `pull_request_target` политикой Actions не стали. Тоже вручную — пререлиз PR из ветки репозитория, закрытого без merge при конфликте с `master`: на `pull_request` GitHub такой PR не запускает ([документация](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request)). Порядок — в [runbook](../aidd/runbooks/release.md#pr-pre-release).
- **Условие RESOLVED:** закрытие PR из ветки репозитория даёт прогон `cleanup` на `pull_request`, который выполняется (а не `skipped`) и удаляет пререлиз или пишет «nothing to delete».

## Findings 5.0 follow-up (2026-12-07)

### A-154. Встроенный two-way audio камеры ядра как замена своего микрофона

- **Status:** 🔴 **OPEN / backlog** — в 5.1 вместе с [A-155](#a-155-работоспособность-интеграции-в-ha-202612-показывает-штатные-состояния-как-проблему); релиз 5.1 ждёт выхода функции из Labs (решение владельца, 2026-12-07). Исследование контракта 2026-12-07 — [`native-two-way-audio-research.md`](../features/intercom-two-way-audio/native-two-way-audio-research.md). Одного `two_way_audio=True` недостаточно: голос из кнопки HA go2rtc отдаёт только источнику с обратным каналом (backchannel), а у `eg_intercom_call` такого нет. Нужен свой приёмник: exec-backchannel годится только для стенда, для поставки — RTSP-backchannel endpoint интеграции. План утверждён владельцем 2026-12-08 — [`2026-12-07-a154-native-talk.md`](../plans/2026-12-07-a154-native-talk.md): PR2a–PR4, каждый можно отложить; CI-job с настоящим go2rtc 1.9.15 и 1.10.0; канал ADR-0013 остаётся до сравнения. Одновременная передача с нескольких устройств не поддерживается (ADR-0013, revised 2026-12-08): арбитра uplink нет, находки об этом — `WON'T FIX`.
- **Severity:** **P3** — сегодня ничего не ломает: собственный uplink-микрофон (ADR-0013) работает.
- **Area:** `call_camera.py`, `sip/bridge.py`, карточка вызова; [ADR-0013](../decisions/0013-uplink-mic-transport.md).
- **Evidence:** в HA 2026.11 камера получила встроенный two-way audio в Labs (выделено из [A-150](#a-150-изменения-ядра-202611-и-202612-отложенные-до-подъёма-минимума), где пункт числился отложенной правкой совместимости). По исходникам 2026.12.0 контракт для интеграции один: камера объявляет `CameraEntityCapabilities(two_way_audio=True)` через `_attr_camera_entity_capabilities` (`camera/entity.py`); кнопку разговора фронтенд показывает, только если у камеры есть WebRTC и пользователь включил `camera.two_way_audio` в Labs (`Camera.camera_capabilities`). Голос идёт обратным каналом того же WebRTC-сеанса: у Reolink — через go2rtc в RTSP камеры (поэтому только RTSP), у Matter — напрямую в камеру. Ограничения из [заметок к 2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/#talk-back-through-your-cameras): микрофон доступен только по HTTPS, в приложениях Home Assistant по HTTP — пока нет; то же ограничение у нашей карточки.
- **Что сделать:** ядро само прячет кнопку за переключателем Labs, поэтому прототип можно делать заранее, а выпускать — в 5.1 после выхода из Labs. Прототип: проверить, как go2rtc отдаёт обратный канал от WebRTC источнику стрима вызова, и довести голос до SIP uplink (`sip/bridge.py`); затем сравнить с нашим каналом (WS-binary, ADR-0013) по задержке, браузерам и приложениям. Решение — правкой ADR-0013.

### A-155. «Работоспособность» интеграции в HA 2026.12 показывает штатные состояния как проблему

- **Status:** ✅ **RESOLVED** — часть 1 в `master` через [PR #134](https://github.com/gentslava/domru-elektronny-gorod/pull/134), часть 2 — через [PR #135](https://github.com/gentslava/domru-elektronny-gorod/pull/135) (merge `caba2cf`); обе проверены владельцем на живой установке 2026-12-08: вне звонка «Вызов домофона» в `idle`, «Работоспособность» без жёлтого. Часть 2 — состояние `camera.intercom_call` вне вызова: решение `ha-expert` — [исследование](../features/intercom-two-way-audio/call-camera-idle-research.md), [план](../plans/2026-12-08-a155-call-camera-idle.md) (доступная `idle`, `STREAM` только в вызове). Видео и голос гостя в самом звонке — отдельно: [A-157](#a-157-patch-превращает-eg_intercom_call-в-alias-видеопотока). Часть 1: `days_to_block` доступен со значением `unknown`, пока блокировка не запланирована; прямой URL оператора вместо go2rtc пишется WARNING первой строкой серии (дальше DEBUG до потока через go2rtc) без совета про учётные данные, совет остаётся только на `*_http_401` от go2rtc API (`camera.py`, `_log_go2rtc_fallback`). Воспроизведено тестом через публичный путь: открытие камеры присоединяется к фоновому refresh, у которого `PUT /api/preload` кончился `preload_timeout`, — ровно строка из живого журнала. Камера вызова вне звонка — отдельный PR, см. «Часть 2» ниже. Диагноз по живому журналу 5.0.0 (2026-12-07); в 5.1 вместе с [A-154](#a-154-встроенный-two-way-audio-камеры-ядра-как-замена-своего-микрофона), отдельного 5.0.1 не будет.
- **Severity:** **P2** — у каждого пользователя с исправным счётом карточка интеграции пишет «В этой интеграции есть проблема», хотя всё работает; журнал ведёт по ложному следу.
- **Area:** `sensor.py` (`ElektronnyGorodDaysToBlockSensor.available`), `call_camera.py` (`available`, `STREAM`, HA Stream на конце вызова, поздняя сборка источника, `video_unavailable`), `frontend/src/components/call-stage.ts` и `eg-intercom-call-card.ts` (монтирование плеера вызова), `camera.py` (fallback после `preload_timeout`).
- **Evidence:** диалог «Работоспособность» (HA 2026.12) считает недоступные сущности и ошибки журнала интеграции. На живом HA с 5.0.0:
  - `sensor.<адрес>_days_to_block` — `unavailable`, пока счёт не под блокировкой: `available` требует `days_to_block is not None`, а `/finance` отдаёт `daysToBlock: null` при `blockType: "NOT_BLOCKED"` ([api-reference](../architecture/api-reference.md), HAR 9.11.0). То есть сущность недоступна в нормальном состоянии счёта;
  - `camera.intercom_call` — `unavailable` вне вызова намеренно (A-88: иначе Stream worker ретраит мёртвый `eg_intercom_call`), но для диалога это тоже «недоступная сущность»;
  - строка ERROR «go2rtc недоступен (preload_timeout); fallback на direct operator URL. Проверь go2rtc_username/password» при исправном go2rtc: остальные камеры в ту же минуту шли через go2rtc, а у этой камеры оператор не отдавал ни снимок (HTTP 500), ни видео (Stream worker: `End of file` на прямом адресе оператора). `preload_timeout` — go2rtc не дождался продюсера от источника оператора; совет про логин и пароль go2rtc здесь неверен, а уровень ERROR для сбоя на стороне оператора завышен.
- **Что сделать:** `days_to_block` оставить доступным со значением `unknown`, пока блокировка не запланирована; для камеры вызова найти состояние вне вызова, которое не считается недоступностью и не запускает Stream worker (проверить с `ha-expert`); карточка вызова сейчас сама опирается на `unavailable` и показывает «камера недоступна» (`frontend/src/eg-intercom-call-card.ts`, `_stageState`), поэтому её признак меняется вместе с сущностью; сообщение после `preload_timeout` и других сбоев источника — WARNING первой строкой серии без совета про учётные данные, совет оставить для отказа go2rtc в авторизации.
- **Часть 2 — диагноз до правки (2026-12-08).** Воспроизведено на настоящих `Camera` и `Stream` ядра HA 2026.12.0 (PHC): запись поднята целиком, звонок прошёл публичным путём контроллера (FCM `ring` → `async_answer` → `async_hangup` или BYE с панели), HLS-открытие сделано так же, как его делает `camera/stream`, worker подменён заглушкой, держащей соединение. Снимок после конца вызова, все четыре варианта (отбой и BYE × preload выкл. и вкл.): `camera.stream` прикреплён, выход `hls` на месте, поток `stream_worker` жив; следующий `async_create_stream()` отдаёт тот же Stream; после выгрузки записи во время звонка поток тоже жив. Причинная цепочка: `_teardown_call_stream()` снимал только `eg_intercom_call` в go2rtc и кэш → `self.stream` оставался у камеры → worker ретраил снятый источник (без preload — до idle-таймаута HLS, с preload вечно: `Stream.stop()` при preload не останавливает worker) → те самые 404 из A-88. Там же видно, что WebRTC-провайдер камеры вызова не выбирался никогда: `STREAM` был постоянным, а при добавлении сущности `stream_source()` пуст, поэтому разговор шёл через HLS и HA Stream.
- **Часть 2 — что сделано.** Вне вызова камера доступна в `idle`, без `STREAM`; снимок — JPEG-заглушка из байтов в коде. На `active` при готовом media камера объявляет `STREAM`, выбирает провайдера публичным `async_refresh_providers()` и только потом публикует состояние, чтобы новый плеер получил WebRTC в capabilities. На `ended`/`error` — снять `STREAM` и провайдера, остановить и отсоединить HA Stream (при preload — у отсоединяемого Stream своя копия настроек без keepalive, настройка пользователя не меняется), снять `eg_intercom_call`. Карточка монтирует плеер камеры вызова только по опубликованному `STREAM` и снимает его на `ended`/`error`, в full и compact; до публикации в разговоре — «Загрузка видео…»; «Видео недоступно» — для `unavailable` или отсутствующей сущности, для камеры вызова до ответа и для звонка, в котором видео не будет (ревью-раунд 1 ниже). Принятое ограничение: штатный more-info, открытый до звонка, остаётся на заглушке до переоткрытия (frontend 20261125.5 не перечитывает capabilities) — в [`call-card-install.md`](../features/intercom-two-way-audio/call-card-install.md). Тесты: `test_call_camera_lifecycle.py`, `test_call_camera.py`, `frontend/test/call-stage.test.ts`, `frontend/test/call-card-dom.test.ts`.
- **Часть 2 — ревью-раунд 1 (2026-12-08).** Каждая находка сначала воспроизведена своим тестом (RED на `a0e3d7d`).
  - *Поздняя сборка источника воскрешала поток после отбоя* (Important). HLS-открытие ждало первую сборку `eg_intercom_call`, звонок за это время кончился, сеть ответила после teardown: upsert снова создавал стрим в go2rtc, а `stream_source()` отдавал URL, по которому ядро создавало и запускало Stream (без preload и с ним). Ядро между возвратом `stream_source()` и запуском worker-а цикл не отдаёт, поэтому закрыто на стороне источника: сборка и ждущие её открытия сверяют, что мост ещё принадлежит идущему звонку (`_is_current`), — после ожидания видео, после upsert (применившийся поздно upsert снимается повторно) и после ожидания чужой сборки. Тесты: поздний ответ на шаге видео и на шаге upsert × preload выкл./вкл., BYE между сборкой и пробуждением ждущего открытия; каждая из трёх проверок убивается своим тестом.
  - *Остановленные Stream копятся в реестре ядра* (Minor) — **WON'T FIX**. Реестр `stream` ядра только пополняется, читает его лишь остановка HA; так же отсоединяют Stream интеграции ядра (`nest` при отказе продления RTSP, `imou` на каждом idle-цикле). Остановленный Stream не держит ни потока, ни выходов, ни токена; создаётся он только при HLS-открытии звонка (с WebRTC-провайдером go2rtc HA Stream не создаётся вовсе), а после правки выше — и не на позднем ответе. Переиспользование держало бы Stream прикреплённым вне звонка, а ядро читает `camera.stream` напрямую: `Camera.available` берёт его `available`, `async_get_stream_image` через `async_get_image` запускает worker.
  - *Мост не поднялся — «Загрузка видео…» до отбоя* (Important). Без моста контроллер всё равно переходит в `active`, а media у звонка нет до конца. Камера вызова, у чьего контроллера идёт разговор, ставит атрибут `video_unavailable: true` (`active` чужой записи камеру не трогает), конец звонка его снимает; карточка без `STREAM` и с отметкой показывает «Видео недоступно / Аудиовызов продолжается», как до части 2. Тест идёт через публичный ответ контроллера; `AudioBridge` в нём подменён, а его `start()` падает с `OSError("bind")`, как при занятом порте.
  - *Без `doorbell_camera` плеер монтировался на превью с устаревшими capabilities* (Important). Признак «камера вызова» карточка брала из фазы, а на ringing/connecting без `doorbell_camera` выбрана та же камера вызова: плеер появлялся при features 0, и тот же `ha-camera-stream` доживал до разговора, не перечитав capabilities. Теперь признак — выбранная сущность совпадает с `camera` из конфига; плеер камеры вызова монтируется только по `STREAM` в любой фазе, до ответа — «Видео недоступно». Бит снимается лишь на конце звонка, когда плеера уже нет, поэтому плеер не зависит от промежуточного рендера, и ключ на звонок не нужен. DOM-тест (happy-dom) повторяет пробу ревьюера: ringing при features 0, затем `active`,0 и `active`,2 одной пачкой — плеер новый и прочитал capabilities уже со `STREAM`.
  - *Тесты не рендерили шаблоны* (Important). `frontend/test/call-card-dom.test.ts` рендерит настоящую карточку в full и compact (`EgCallStage.render()`, `_renderCompact()`): до `STREAM` плеера нет, на `ended` снят, следующий звонок — новый экземпляр. Мутации QA (`content === "video"` → `true` в стейдже, `mountsPlayer(stageState)` → `cam` в compact) дают RED.
  - *Нет регрессии на `_call_lock`* (Minor). Тест «конец звонка, пока начало выбирает провайдера» добавлен. Мутации показали, что после правки поздней сборки лок и проверки `_is_current` закрывают этот сценарий порознь: тест краснеет, только если убрать и то и другое. Лок поток не защищает (HLS-открытие идёт мимо него), поэтому в раунде 1 он был снят — ошибочно, см. раунд 2.
- **Часть 2 — ревью-раунд 2 (2026-12-08).** Все три ревьюера: снятие лока открыло другое окно. После того как источник собран при живом звонке, ядро в `async_refresh_providers()` ещё ждёт `async_register_camera()` провайдера go2rtc, а тот ходит в REST (`preload.list`, при preload — `preload.enable`); провайдер присваивается камере только после регистрации. Конец звонка в это окно (отбой, BYE, выгрузка) видел провайдера `None` и ничего не снимал, а поздняя регистрация оставляла провайдера и при preload — preload `eg_intercom_call`. Воспроизведено на настоящем `WebRTCProvider` go2rtc ядра с подменённым REST-клиентом: шесть вариантов (preload выкл./вкл. × отбой/BYE/выгрузка) RED на `c305920`. Лок начала и конца вызова возвращён: конец ждёт начатое начало и снимает провайдера и preload после регистрации; проверки `_is_current` остаются — они закрывают HLS-открытие, которое идёт мимо лока. Мутации: без лока краснеют шесть тестов регистрации; без каждой проверки — свои тесты поздней сборки; тест «конец во время выбора провайдера» — только без лока и проверок вместе. Тесты с настоящим провайдером требуют `go2rtc-client`: CI ставит его шагом по образцу PyAV — пин из manifest `go2rtc` установленного ядра (решение координатора по делегированию владельца, 2026-12-08).

### A-157. PATCH превращает `eg_intercom_call` в alias видеопотока

- **Status:** ✅ **RESOLVED** — в `master` через [PR #136](https://github.com/gentslava/domru-elektronny-gorod/pull/136) (merge `19d9449`), проверено владельцем на живой установке 2026-12-08 (см. «Приёмка»). Ревью: code-reviewer, ha-expert, qa-engineer, с раунда 2 — security-auditor, шесть раундов; F4 — `WON'T FIX`, сток ядра — [S-37](security.md#s-37-учётные-данные-go2rtc-в-stream_source-камер-уходят-в-go2rtc-и-журнал-ядра).
- **Severity:** **P2** — звук SIP-моста в стрим вызова не попадает. Гостя всё равно слышно: видеопоток оператора сам несёт звук камеры домофона (AAC 44,1 кГц, go2rtc добавляет Opus), и вызов отдаёт его. Поэтому заметного отказа нет, но голос идёт по видеопотоку оператора с его задержкой, а не по SIP, и мост ffmpeg работает впустую.
- **Area:** `go2rtc.py` (`upsert_audio_stream`, PATCH-first; теперь `put_call_stream`), `call_camera.py`.
- **Evidence:** [шаг 0 A-154, S0.1](../features/intercom-two-way-audio/native-talk-stand-step0.md#s01--состав-после-upsert_audio_stream). Настоящий `upsert_audio_stream` на go2rtc 1.9.15 и 1.10.0 делает только `PATCH`; go2rtc при совпадении пути rtsp-URL с существующим стримом делает alias (`streams.Patch`), и `eg_intercom_call` становится тем же объектом, что `eg_<camera>`: только видео, мост голоса не запрашивается. `PUT` создаёт стрим из всех `src`.
- **Прод-evidence 2026-12-08:** лог HA показывает, что мост поднят (`AudioBridge: HTTP-сервер …#audio=aac#audio=opus`) и стрим вызова собран. При этом read-only `/api/streams` во время вызова отдаёт для `eg_intercom_call` и `eg_<camera>` побайтно одинаковый JSON: один producer (видеопоток оператора: H264, AAC 44,1 кГц, Opus), те же consumers с теми же id. Источника моста среди producers нет. После отбоя удаляется только имя `eg_intercom_call`, `eg_<camera>` остаётся. Teardown при этом пишет в DEBUG `go2rtc cleanup failed: 400 yaml: path not exist` — записи стрима в конфиге go2rtc нет.
- **Что сделать:** заменить PATCH на PUT для стрима вызова (тот же `put_call_stream()`, что в A-154), затем на живом вызове проверить, что в producers есть источник моста и `eg_intercom_call` не совпадает с `eg_<camera>`.
- **Исправление (ветка `fix/call-stream-put`):** `upsert_audio_stream` заменена на `put_call_stream`: один `PUT /api/streams?name=eg_intercom_call&src=…&src=…`, без PATCH. Ошибка — `RuntimeError` с методом и статусом или типом исключения, без адреса go2rtc и `src`. Тесты `tests/test_go2rtc_audio.py` проверяют, что PATCH не уходит, PUT несёт все `src`, текст ошибки не содержит источников; на старом коде они падают.
- **Семантика go2rtc 1.9.15 и 1.10.0** (`internal/streams/api.go`, `streams.go`, `internal/app/config.go` в обеих версиях побайтно совпадают; `pkg/yaml/yaml.go` совпадает по алгоритму, различается только импорт yaml-библиотеки):
  - `PUT` вызывает `streams.New(name, srcs...)`: новый объект стрима из всех `src` записывается в карту под этим именем поверх прежнего. Оставшийся после сбоя `eg_intercom_call` заменяется целиком, а `eg_<camera>` не трогается: видео берётся из него по rtsp, а не alias-ом.
  - Затем `app.PatchConfig(["streams", name], srcs)` пишет стрим в YAML-конфиг go2rtc: заменяет ключ, если он есть, иначе добавляет его, а при отсутствии секции `streams:` дописывает её в конец. Поэтому URL оператора с токеном в PUT не передаётся (см. ниже).
  - `DELETE ?src=<name>` удаляет имя из карты и вызывает `PatchConfig(path, nil)`. Если секции `streams:` в YAML нет, это `yaml: path not exist` и ответ 400 — отсюда строка прод-лога: PATCH ничего в YAML не пишет. После PUT запись в YAML есть, и DELETE снимает её вместе с runtime-стримом. Повторный DELETE после этого отвечает 200: секция `streams:` остаётся, отсутствующий ключ — no-op.
  - Если go2rtc не может записать конфиг, PUT отвечает 400 уже после создания runtime-стрима. Звонок, который ещё идёт, получает `None` вместо URL, и стрим снимается на teardown или заменяется следующим PUT. Если звонок за время запроса кончился, стрим снимается сразу, как и после успешного позднего PUT (ревью раунда 1, F3).
- **Ревью раунда 1 — что ещё исправлено:**
  - **Звук камеры в первом источнике.** `#video=copy` для rtsp-источника не фильтр: RTSP-клиент go2rtc читает из фрагмента только `media` ([`internal/rtsp/rtsp.go`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/rtsp/rtsp.go#L95-L108), [`pkg/rtsp/client.go`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/pkg/rtsp/client.go#L206-L215), то же в 1.9.15), а потребитель берёт каждую дорожку из первого подходящего источника ([`add_consumer.go`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/streams/add_consumer.go#L35)). После одного PUT AAC-потребитель всё ещё получал звук камеры. Теперь видео идёт как `rtsp://…/eg_<camera>#media=video`: SDP фильтруется до видео, H264 передаётся как есть нативным RTSP-клиентом, без ffmpeg. Проба на настоящих go2rtc 1.9.15 и 1.10.0 (камера H264 + AAC 44,1 кГц с тоном 440 Гц, мост `AudioBridge` с тоном 1000 Гц, сборка настоящим `stream_source()`): до правки RTSP-потребитель по умолчанию — AAC 44,1 кГц, 440 Гц, мост не запрашивался; после — AAC 8 кГц, 1000 Гц, и Opus-потребитель тоже 1000 Гц; видео H264.
  - **URL оператора в YAML.** Когда go2rtc отказал в PATCH, менеджер отдаёт камере прямой URL оператора (fallback), и он уходил первым `src` в PUT, то есть в YAML go2rtc. Теперь видео идёт в стрим вызова, только если это RTSP go2rtc-стрима `eg_<camera>` на `rtsp_host:8554`; иначе стрим вызова собирается из одного моста — голос без видео. Регрессия — `test_call_stream_never_carries_the_operator_url` на настоящих камере и менеджере.
  - **Учётные данные go2rtc в YAML (раунд 2, security-auditor, S-A157-01 → [S-36](security.md#s-36-источники-стрима-вызова-в-yaml-go2rtc-токен-оператора-и-учётные-данные-go2rtc)).** RTSP-URL камеры несёт логин и пароль go2rtc (`include_credentials=True`); если в конфиге go2rtc они заданы `${ENV}`, PUT записывал пароль открытым текстом. Теперь источник видео собирается без userinfo: `rtsp://127.0.0.1:8554/eg_<camera>#media=video`. RTSP-сервер go2rtc 1.9.15 и 1.10.0 не спрашивает авторизацию у loopback-подключений ([`internal/rtsp/rtsp.go`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/rtsp/rtsp.go#L72-L75)), и штатный `ffmpeg:<имя стрима>` go2rtc ходит так же ([`internal/ffmpeg/ffmpeg.go`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/ffmpeg/ffmpeg.go#L224-L225)). Проба на обеих версиях с RTSP-авторизацией через `${ENV}`: пароля нет ни в `src`, ни в YAML, ни в `/api/config`; с LAN-адреса без учётных данных — 401; видео H264 приходит, звук — из моста.
  - **URL для HA без RTSP-логина (раунд 3, qa-engineer F-QA-R3-1; было и до A-157).** `stream_source()` камеры вызова отдавал `rtsp://<rtsp_host>:8554/eg_intercom_call` без учётных данных. Если в go2rtc заданы `rtsp.username/password` (интеграция поддерживает `go2rtc_username/go2rtc_password`), подключение не с loopback получает 401, и HA, а также go2rtc ядра в отдельном контейнере, не получал ни видео, ни голоса. Теперь URL для HA строит тот же `Go2RtcClient.rtsp_url(..., include_credentials=True)`, что у обычных камер, из настроек звонка. В источники PUT логин по-прежнему не идёт (S-36). Регрессия — `test_call_stream_url_for_ha_carries_go2rtc_credentials` через настоящий setup. Проба на go2rtc 1.9.15 и 1.10.0 с RTSP-авторизацией через `${ENV}`: URL из `stream_source()` по LAN-адресу открывает H264 и AAC, звук только из моста; тот же URL без учётных данных — 401. Дальше ядро обращается с этим URL как с источником любой камеры с RTSP-паролем: go2rtc-провайдер ядра пишет его в свой YAML, ошибку регистрации — в журнал (раунд 4: `ha-expert`, `qa-engineer`, `security-auditor`); это контракт ядра, у камер домофона так было и раньше, — принято как [S-37](security.md#s-37-учётные-данные-go2rtc-в-stream_source-камер-уходят-в-go2rtc-и-журнал-ядра).
  - **Без видео только WebRTC (раунд 2, code-reviewer F4) — `WON'T FIX`.** Если go2rtc отказал в PATCH камеры домофона, стрим вызова — один мост, и HLS-worker ядра падает с `Stream has no video`: по контракту ему нужно видео. Голос при этом идёт через WebRTC — основной транспорт карточки, его провайдер выбирается до публикации `STREAM` и играет аудио без видео. Это двойная деградация, URL оператора в PUT запрещён по безопасности, а не собирать стрим вовсе — строго хуже.
- **Провал живой приёмки pr-136 (2026-12-08) и исправление.** Состав был верный (`rtsp://127.0.0.1:8554/eg_<camera>#media=video` и `ffmpeg:http://<lan>:40020#audio=aac#audio=opus`), но на каждом из пяти звонков первый HA stream worker падал с `Error opening stream (Invalid data found when processing input, rtsp://<lan>:8554/eg_intercom_call)` через ~5 с после ответа; ядро переводило камеру звонка в `unavailable` на 10 с (`Camera.available = stream.available`), и карточка показывала «Видео недоступно» без видео и голоса. На pr-135 (alias без моста) этого не было.
  - **Причина.** HA открывает `rtsp://` с `stimeout=5000000`, то есть 5 с на сокет (`homeassistant/components/stream/__init__.py:177-183`, `worker.py:640-643`). RTSP-сервер go2rtc отвечает на DESCRIBE только после `stream.AddConsumer` ([`internal/rtsp/rtsp.go`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/rtsp/rtsp.go), tcpHandler), а тот для дорожки аудио дозванивается до источника моста ([`add_consumer.go:51`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/streams/add_consumer.go#L51); `Producer.Dial` держит мьютекс на всё время `GetProducer`, [`producer.go:63-77`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/streams/producer.go#L63-L77)). Для `ffmpeg:` это exec, ждущий публикации ffmpeg ([`internal/exec/exec.go:117-127`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/exec/exec.go#L117-L127)). Вход go2rtc для http — `-fflags nobuffer -flags low_delay -i` без ограничения анализа ([`internal/ffmpeg/ffmpeg.go:66`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/ffmpeg/ffmpeg.go#L66)), и на mpegts моста ffmpeg выдаёт первый байт через 5,9 с (с `-analyzeduration 500000` — через 1,5 с). DESCRIBE ждёт дольше таймаута ядра. Мост ни при чём: первые байты клиенту через 0,3–0,6 с после подключения. Прогрев `frame.jpeg` просит только видео и мост не поднимает.
  - **Почему не параметры ffmpeg и не ожидание готовности.** Опции входа через src не передать: `Validate` отклоняет любой src с пробелом ([`internal/streams/handlers.go:121,130`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/internal/streams/handlers.go#L121-L134)), а `{input}` превращает producer в шаблон. Ожидание готовности обоих источников через preload перед публикацией `STREAM` даёт видео на ~8,5 с вместо ~3,5 с и пишет preload в YAML go2rtc. Мост в ADTS вместо mpegts анализируется так же долго (5,8 с).
  - **Решение.** Источник моста — нативный `http://<lan>:40020`: go2rtc распознаёт mpegts по sync-байту и разбирает сам ([`pkg/magic/producer.go:52-54`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/pkg/magic/producer.go#L52-L54)). AAC 8 кГц идёт в HLS и MSE, Opus для WebRTC даёт второй источник, который go2rtc ядра добавляет к стриму камеры, — `ffmpeg:<камера>#audio=opus` (`homeassistant/components/go2rtc/__init__.py:467-476`). Демуксер mpegts go2rtc не ищет синхронизацию ([`pkg/mpegts/demuxer.go:79-80`](https://github.com/AlexxIT/go2rtc/blob/v1.10.0/pkg/mpegts/demuxer.go#L79-L80)); поток, начатый посреди пакета, роняет источник (`magic: unsupported header`, DESCRIBE 404 — проверено на обеих версиях). Поэтому мост рассылает только целые TS-пакеты по 188 байт, и клиент, подключившийся посреди потока, начинает с границы пакета.
  - **Evidence на стенде** (настоящие go2rtc 1.10.0 и 1.9.15, настоящий `AudioBridge` с G.711 кадрами по 20 мс, HA-открытие PyAV с опциями ядра, эмуляция go2rtc ядра для WebRTC). Прод-состав: HA worker — `Invalid data` через 5,2 с после открытия, WebRTC получает медиа на 10 с. Итоговый код: HA worker открывает h264 и aac 8 кГц из моста за 3,4–3,5 с, как стрим без моста (3,49 с), WebRTC получает opus за 4,6 с. Рассылка с принудительно разрезанными чтениями: прежний цикл отдал подключившемуся клиенту не 0x47 в 3 подключениях из 24, новый — в 0 из 24.
  - **Открытый вопрос.** Прогрев `frame.jpeg` на прод-составе на стенде не завершался и падал по таймауту 8 с (`TimeoutError`) на обеих версиях; корень не искали, на открытие потока не влияет.
- **Приёмка (2026-12-08, `pr-136` на `04bc46b`, go2rtc 1.10.0, HA 2026.12.1).** Read-only `/api/streams` во время вызова: producers `eg_intercom_call` — видео камеры (1 медиа) и `http://<lan>:40020` (звук моста), JSON не совпадает с `eg_<camera>`; через ~1 с после ответа к стриму подключены HLS worker ядра и go2rtc ядра (WebRTC), ни одного `Error opening stream`; recorder не показывает `unavailable` у камеры вызова; голос гостя слышен, микрофон, дверь и отбой работают; teardown без `400 yaml: path not exist`. Задержка ~10 с у картинки и звука вместе вне дома — не этот дефект, см. [A-158](#a-158-вне-дома-карточка-вызова-играет-hls-с-задержкой-10-с). Разовые отказы приёма — [A-159](#a-159-invite-не-приходит-на-вызов-вскоре-после-предыдущего).

### A-158. Вне дома карточка вызова играет HLS с задержкой ~10 с

- **Status:** ✅ **RESOLVED** — без правки кода интеграции: причина вне интеграции, закрыта инфраструктурой владельца (TURN); проверено с LTE 2026-12-09 на коде [PR #138](https://github.com/gentslava/domru-elektronny-gorod/pull/138) (`283b180`): плеер переключается на WebRTC, видео через ~4 с после ответа, голос в реальном времени. Для пользователей без TURN — строка в [`call-card-install.md`](../features/intercom-two-way-audio/call-card-install.md#требования-и-ограничения).
- **Severity:** **P2** — разговор с гостем с задержкой ~10 с у картинки и звука вместе; голос владельца гостю идёт сразу (uplink ADR-0013, мимо WebRTC).
- **Area:** вне интеграции: WebRTC ядра HA до телефона вне домашней сети; `ha-camera-stream` фронтенда.
- **Evidence:** владелец у панели на LTE: взмах руки и звук появляются в карточке одновременно через ~10 с. Плеер HA (`src/data/camera-streams.ts`, `selectCameraStreams`, frontend 20261125.5) при `frontend_stream_types` с HLS и WebRTC показывает HLS, пока WebRTC не сообщил видео, и остаётся на HLS, если WebRTC не поднялся. Серверная цепочка быстрая: стенд (go2rtc 1.10.0, настоящий `AudioBridge`) — мост → наш go2rtc → opus-транскод go2rtc ядра 0,44–0,74 с; RTP оператора на проде ровный (медиана 20,0 мс, p95 21 мс, не больше одного разрыва > 40 мс за вызов), поэтому дрейф keepalive-тишины моста, найденный на стенде при джиттере 0–60 мс, на проде не достижим и не чинится.
- **Причина:** с LTE у телефона нет пути до go2rtc дома без TURN или проброса порта WebRTC; без relay-кандидата WebRTC не соединяется, и плеер остаётся на HLS ядра (собственная задержка ~3–10 с).
- **Что сделано:** у владельца поднят свой TURN (coturn в Dokploy, проект Home Assistant; relay только на хост HA) и прописан в `homeassistant: webrtc: ice_servers`; на роутере проброшены 3478 UDP/TCP и диапазон relay-портов.
- **Приёмка (2026-12-09):** вызов с LTE через настроенный TURN и проброс — плеер переключился на WebRTC, видео через ~4 с после ответа, голос в реальном времени (см. приёмку [A-162](#a-162-карточка-вызова-видео-стоит-на-первом-кадре-голос-гостя-пропадает-вместе-с-видео)).
- **Документация:** в [`call-card-install.md`](../features/intercom-two-way-audio/call-card-install.md#требования-и-ограничения) добавлено: вне дома без TURN или проброса WebRTC видео идёт с задержкой HLS, и как задать TURN в `homeassistant: webrtc: ice_servers`. Голос после [A-162](#a-162-карточка-вызова-видео-стоит-на-первом-кадре-голос-гостя-пропадает-вместе-с-видео) идёт по соединению с HA и от WebRTC не зависит (ADR-0018), поэтому строка говорит о задержке видео, а не всего разговора.
- **Необязательный follow-up:** параметры ffmpeg моста (`-muxdelay 0 -muxpreload 0 -pes_payload_size 0`, AAC 48 кГц) на стенде снижают задержку моста с ~0,6 до ~0,1 с.

### A-159. INVITE не приходит на вызов вскоре после предыдущего

- **Status:** 🔴 **OPEN / needs DIAG** — 2026-12-08, два эпизода.
- **Severity:** **P2** — вызов нельзя принять: «Вызов не принят: голосовая связь с домофоном не поднялась».
- **Area:** `sip/manager.py` (`register_and_hold`, `INVITE_TIMEOUT`), register-on-ring ([ADR-0012](../decisions/0012-register-on-ring.md)).
- **Evidence:** журнал HA 2026-12-08: из ~20 вызовов за день в двух (18:29:27 и 18:33:51) после FCM `ring` REGISTER завершился `200 OK`, но INVITE не пришёл за 8 с; повторные REGISTER на «Ответить» — тоже без INVITE; затем FCM `CALL_END_UNKNOWN`. Оба вызова пришли через ~24 с после отбоя предыдущего принятого; такие же интервалы в 15:19 и 17:11–17:12 прошли нормально. Под записью SIP/RTP (`tcpdump` на портах 5066/40016, 18:38–19:37) воспроизвести не удалось: четыре вызова подряд приняты.
- **Что сделать:** поймать отказ под записью SIP: что происходит с регистрацией и BYE предыдущего вызова, приходит ли INVITE на другой контакт. Без пакетного evidence код не менять.

### A-160. Аудио-мост не поднимается: фиксированный порт 40020 занят исходящим соединением

- **Status:** ✅ **RESOLVED** — в `master` через [PR #137](https://github.com/gentslava/domru-elektronny-gorod/pull/137) (merge `82c5be6`), проверено на живых вызовах 2026-12-09 (см. «Приёмка»). Причина подтверждена на проде 2026-12-08.
- **Severity:** **P1** — вызов принимается, но без картинки и голоса гостя: «Видео недоступно», гость слышит владельца (uplink идёт мимо моста).
- **Area:** `sip/bridge.py` (`AudioBridge.start`), `sip/call_controller.py` (`AUDIO_HTTP_PORT = 40020`, `_setup_audio_bridge`).
- **Evidence:** журнал HA 2026-12-08 21:34:48 и 21:35:08: на оба вызова `Аудио-мост не поднялся — медиа недоступно (degrade)` сразу после INVITE; исключение не пишется. На хосте `ss -tanp`: 40020 занят исходящим TCP-соединением локального прокси (`127.0.0.1:40020 → 127.0.0.1:7890`); проба `bind(("0.0.0.0", 40020))` с `SO_REUSEADDR` в контейнере HA — `[Errno 98] Address in use`. `ip_local_port_range` хоста — `32768 60999`: 40020 внутри диапазона эфемерных портов, ядро вправе отдать его любому исходящему соединению, и пока оно живо, мост не поднимается. Без моста `camera.intercom_call` не собирает стрим вызова, поэтому пропадает и видео.
- **Что сделать:** мост слушает порт, выбранный ОС (`port=0`), `go2rtc_src` строится из фактического порта; в предупреждение degrade — тип и errno исключения. Порт RTP 40016 (UDP) тоже в эфемерном диапазоне; отказов по нему нет, без evidence не трогаем.
- **Исправление (ветка `fix/a160-bridge-port`):** `AudioBridge` больше не принимает порт: сервер слушает `0.0.0.0:0`, после `start()` порт берётся из сокета сервера, и `go2rtc_src` отдаёт `http://<lan>:<этот порт>`. Константа `AUDIO_HTTP_PORT` удалена. Предупреждение degrade в `_setup_audio_bridge` пишет тип и текст исключения (`OSError: [Errno 98] Address in use`). Тесты: `test_bridge_starts_on_a_port_the_os_chose` (настоящий сокет, порт занят другим сокетом, GET по адресу из `go2rtc_src` отдаёт `200` и `video/mp2t`) и `test_answer_degrades_when_bridge_fails_and_logs_the_cause`. RTP 40016 и SIP 5066 не тронуты.
- **Приёмка (2026-12-09, живые вызовы):** в каждом вызове мост поднимался на порту, выбранном ОС (в журнале — `AudioBridge: HTTP-сервер на :<эфемерный порт>`), предупреждений degrade нет.

### A-161. Гость не слышит владельца: микрофон карточки шлёт кадры в handler прежнего соединения

- **Status:** ✅ **RESOLVED** — в `master` через [PR #138](https://github.com/gentslava/domru-elektronny-gorod/pull/138) (squash `283b180`) вместе с [A-162](#a-162-карточка-вызова-видео-стоит-на-первом-кадре-голос-гостя-пропадает-вместе-с-видео); принято владельцем живыми вызовами 2026-12-09 (см. «Приёмка»). Причина подтверждена на проде 2026-12-08.
- **Severity:** **P1** — гость не слышит владельца, если звонок принят с телефона, где приложение Home Assistant переподключило WebSocket после прошлой подписки микрофона (экран блокировался, приложение уходило в фон, сменилась сеть).
- **Area:** `frontend/src/components/mic-controller.ts` (`MicController.start`, кэш подписки `_sub`), бандл `custom_components/elektronny_gorod/www/eg-intercom-call-card.js`.
- **Evidence:** журнал HA 2026-12-08, три вызова подряд с телефона владельца: на каждый — тысячи `Received binary message for non-existing handler 1` (7060 и 9280 за вызов), каждый вызов на новом id соединения, а строки `intercom_uplink: подписка микрофона` нет ни разу. RTP uplink в домофон — тишина, пик −99 dBFS. Телефон второго члена семьи в тех же условиях подписывается на текущем соединении, uplink −7…−15 dBFS. Один раз (21:58:23) соединение переподключилось посреди разговора, и карточка до конца вызова слала кадры в handler снятого соединения.
- **Причина:** `MicController` кэшировал `{handler_id, sample_rate}` на всё время жизни карточки (slot-leak guard S-UP-02, «один handler на вкладку») и переподписывался только при смене частоты. Binary-handler, который регистрирует `connection.async_register_binary_handler` в `uplink_ws.py`, живёт только пока живо его WebSocket-соединение: HA снимает его при разрыве. home-assistant-js-websocket при переподключении ставит в `connection.socket` новый WebSocket, а объект соединения и карточка остаются прежними. Causal chain: переподключение WS → handler прежнего соединения снят → `start()` видит кэш и не подписывается → кадры с прежним `handler_id` уходят в новый сокет → HA отбрасывает каждый как «non-existing handler» → в RTP uplink тишина.
- **Исправление (ветка `fix/mic-resubscribe`):** подписка помнит сокет, на котором получен `handler_id`, и годна, только пока это текущий `connection.socket`. `start()` на другом сокете подписывается заново; на том же сокете переиспользует handler (slot-leak guard в пределах соединения сохранён). Каждый кадр отправляется в текущий сокет и только с `handler_id`, полученным на нём: если сокет сменился посреди разговора, первый же кадр запускает одну переподписку, кадры до её ответа отбрасываются, затем поток идёт в новый сокет с новым `handler_id`. Слушатели событий соединения не нужны: смена сокета видна на пути кадра. Ошибка подписки (`no_active_call` и др.) на старте и посреди разговора идёт в `_fail`: микрофон останавливается, кадры не уходят. Тесты `frontend/test/mic-controller-uplink.test.ts`: повторный `start()` после переподключения (на старом коде падает: одна подписка на два сокета), тот же сокет без второй подписки, переподключение посреди разговора, ошибка подписки на старте и посреди разговора. Бандл карточки пересобран. Устаревшая `www/eg-intercom-mic-card.js` кэширует подписку так же; в задачу не входит — её место заняла карточка вызова.
- **Ревью (2026-12-08, независимый code-reviewer, head `43b9c0c`):** сам reconnect-fix корректен; две гонки `MicController`, существовавшие и до A-161, достижимы через настоящий UI. R1: `stop()` во время ожидания ответа подписки не отменял `start()` — карточку убрали со страницы, а после ответа захват оживал и слал кадры. R2: два быстрых тапа «Микрофон» до ответа подписки давали два захвата и два handler, выключение останавливало один. **Исправлено в ветке `feat/guest-audio-ws`:** один владелец запуска — метка запуска и его промис; `stop()` снимает метку, продолжение отменённого запуска освобождает поздние ресурсы (дорожки, AudioContext, worklet), а уже полученный handler остаётся для следующего запуска на том же сокете; повторный `start()` во время запуска возвращает тот же промис. Кнопка показывает запуск в полёте как «включён», второй тап выключает. Тесты через публичные `start()`/`stop()` (`frontend/test/mic-controller-uplink.test.ts`) и двойной тап настоящей кнопки карточки (`frontend/test/call-card-audio.test.ts`) падают на `43b9c0c`. R3 (формулировка CHANGELOG) исправлена.
- **Приёмка (2026-12-09, `pr-138`/`pr-139`, режим по умолчанию):** звонок принят в Android-приложении Home Assistant; микрофон подписался на текущем соединении, в uplink RTP — речь владельца, гость его слышит. Подробности вызовов — в приёмке [A-162](#a-162-карточка-вызова-видео-стоит-на-первом-кадре-голос-гостя-пропадает-вместе-с-видео).

### A-162. Карточка вызова: видео стоит на первом кадре, голос гостя пропадает вместе с видео

- **Status:** ✅ **RESOLVED** — в `master` через [PR #138](https://github.com/gentslava/domru-elektronny-gorod/pull/138) (squash `283b180`), [ADR-0018](../decisions/0018-guest-audio-ws-downlink.md); принято владельцем живыми вызовами 2026-12-09 (см. «Приёмка»).
- **Severity:** **P1** — разговор принят, гость слышит владельца, а владелец не видит и не слышит гостя.
- **Area:** `frontend/src/eg-intercom-call-card.ts` (`_enterActive`, `_unmute`), `frontend/src/components/call-video.ts` (`ha-camera-stream .muted`), `ha-camera-stream` фронтенда HA.
- **Evidence:** живые вызовы на проде 2026-12-08. SIP downlink от домофона громкий (пик −6 dBFS), аудио-мост его отдаёт (средний уровень −20…−28 dB), стрим `eg_intercom_call` в go2rtc несёт H264 + AAC, его непрерывно читают HLS-воркер HA и go2rtc. При этом на обоих телефонах (владелец на LTE через TURN, второй член семьи в домашнем Wi‑Fi) карточка показывала только постер, застывший на секунде ответа, бейдж LIVE и ни звука гостя. С десктопного браузера в LAN WebRTC обычной камеры работает (прямой UDP и принудительный TURN relay, 25 к/с, opus). До настройки TURN WebRTC на LTE не доходил до `loadeddata`, HLS оставался, и звонок играл с задержкой ~10 с (A-158) — это согласуется с причиной ниже.
- **Причина:** фронтенд 20261125.5 (`src/data/camera-streams.ts`, `selectCameraStreams`; `ha-web-rtc-player.ts`) показывает HLS, пока WebRTC не сообщил `loadeddata`, а затем убирает HLS; `loadeddata` — ещё не воспроизведение, сторожа кадров нет. Карточка на `active` снимала у видео mute (`_muted = false`, блокировку автоплея угадывала по `navigator.userActivation.hasBeenActive`), а кнопка звука не вызывала `video.play()`. Автоплей со звуком без жеста оставляет WebRTC-видео на паузе на первом кадре; HLS уже убран — картинки нет, а голос гостя ехал внутри того же видео, поэтому пропадал и он.
- **Исправление (ветка `feat/guest-audio-ws`):** голос гостя — отдельной WS-подпиской `elektronny_gorod/intercom_downlink`: контроллер раздаёт каждый G.711-кадр списку приёмников разговора (мост go2rtc, WS-подписчики), подписчик получает пакеты по 40 мс base64 и проигрывает их `DownlinkPlayer` карточки через Web Audio с запасом 80 мс; AudioContext будится в жесте «Принять», без жеста — CTA. Мост не поднялся — голос всё равно доходит. Видео в карточке всегда без звука (muted-автоплей разрешён без жеста); сторож кадров раз в секунду будит `play()` у видео на паузе после `loadeddata`, LIVE — только когда `currentTime` растёт, иначе «Загрузка видео…». Откат на HLS по сторожу не сделан — обоснование в ADR-0018. Кнопка «Звук» управляет громкостью голоса гостя. Для приёмки живым звонком карточка пишет диагностику в журнал HA: пока идёт звонок — снимок раз в 2 с и на событиях через `system_log.write` (logger `custom_components.elektronny_gorod.card`, строки «eg-card diag»): плееры в DOM, состояние `<video>` и кадры, WebRTC `getStats` (тип пары кандидатов, входящие видео и звук), голос гостя, микрофон — без адресов и идентификаторов; `diagnostics: false` выключает. Тесты: `tests/test_downlink_ws.py`, `frontend/test/downlink-player.test.ts`, `frontend/test/call-card-audio.test.ts`, `frontend/test/call-video.test.ts`, `frontend/test/call-diagnostics.test.ts`.
- **Ревью PR #138, раунд 1 (head `d92c76b`, code-reviewer, security-auditor, QA):** R1 — разрыв WS до ответа подписки или переподписки голоса гостя (hajs 9.9.0 отклоняет её `connectionLost()`, затем публикует `ready`) останавливал плеер до конца разговора; R2 — HA скрыл и показал ту же карточку (`removeChild`/`appendChild`) посреди разговора, а голос гостя не возвращался; R3 / SEC-R1 (унаследовано) — карточку сняли, пока `_enterActive` ждал `Permissions.query`, и микрофон всё равно стартовал у снятого элемента; SEC-R2 — `diagnostics: false` посреди звонка не останавливал запись; `lastError` «[object Object]» для ошибок hajs. **Исправлено:** разрыв соединения при подписке голоса гостя и микрофона — часть разговора (ждём `ready`, подписываемся на новом сокете), останавливают только конец разговора, `stop()` и отказ сервера; карточка на `connectedCallback` заново согласует звук, таймеры и диагностику с фазой; вход в разговор несёт поколение, которое отсоединение и выход отменяют; снятие опции диагностики — `cancel()` без последнего снимка; ошибки hajs нормализует `frontend/src/util/ha-ws.ts`. Тесты (до правки красные на `d92c76b`): разрыв до ответа первой подписки и переподписки — у плеера (`downlink-player.test.ts`, фейк повторяет `_handleClose` → `ready` hajs 9.9.0) и у микрофона (`mic-controller-uplink.test.ts`), читаемая ошибка сервера; скрытие и показ той же карточки с новым hass и без; снятие карточки при ожидании `Permissions.query` (отложенный и сразу разрешённый варианты); `diagnostics: false` посреди звонка (`call-card-audio.test.ts`); `ha-ws.test.ts`, `cancel()` в `call-diagnostics.test.ts`. Проба security-auditor проходит: `captures 0, binaryFrames 0`; `before 1, after 1`.
- **Ревью PR #138, раунд 2 (head `638485f`, ha-expert и code-reviewer):** HA-R2-01 / R2-A — `HuiCard.hass` присваивает hass и скрытой карточке, и переход `ringing` → `active`, пока карточка скрыта, поднимал голос гостя, AudioContext и диагностику у невидимого элемента. **Исправлено:** пока карточка отсоединена, `willUpdate` не выполняет переходы фаз и не ставит удержание «завершён»; ресурсы по фазе на момент показа поднимает `connectedCallback`. Тест `call-card-audio.test.ts` (ответ, пока карточка скрыта: ресурсов нет, после показа — одна подписка и один AudioContext, следующий hass второй подписки не даёт) красный на `638485f`; сценарии раунда 1 зелёные. R2-B (Minor): `diagnostics: false` сразу после ухода карточки не гасил последний снимок, который ещё собирался после `stop()`, — `_diagStop` выходил раньше `cancel()`, потому что репортёр уже не шёл. Теперь выключение опции всегда вызывает `cancel()` (эпоха записи меняется); тесты в `call-card-audio.test.ts` и `call-diagnostics.test.ts` (первый красный на `638485f`). Пробы ревьюеров (`hidden-hass-probe`, `diagnostic-stop-probe`, `review-detached-card`) на исправлении проходят.
- **Ревью CodeRabbit PR #138 (на head `d92c76b`), сверено с `8af4f40`:** оба Major (переподписка после разрыва, возврат карточки) закрыты раундом 1 (`4f87354`), «`diagnostics: false` посреди звонка» — там же и R2-B (`ac5a321`). Исправлено: неполный пакет downlink уходит не позже 40 мс (разрыв RTP > 40 мс бывает до раза за вызов, A-158); LIVE — по приросту показанных кадров, `currentTime` — запасной признак; MJPEG-плеер (`img` без `<video>`) — ни LIVE, ни вечной «Загрузки видео…»; CTA звука и поверх заглушек; `MicController` сообщает карточке о конце запуска (на HTTP подсказка про HTTPS оставалась скрытой) и `stop()` сразу освобождает дорожку незавершённого запуска; диагностика — пакет событий не уходит дважды, записи по очереди, последняя запись `stop()` последняя, эпоха отмены фиксируется при постановке в очередь; документация — `logger.logs`, кнопка «Звук» при заблокированном звуке, раздел 7 дизайна моста; тест отбоя проверяет снятие подписки. WON'T FIX: доигрывание запланированного звука после `ended` — хвост ~80–120 мс после конца разговора, карточка всё равно снимает плеер на смене фазы (ADR-0018, Consequences). Новые тесты красные на `8af4f40` (8 frontend, 1 pytest).
- **Приёмка (2026-12-09, владелец, `pr-138`/`pr-139`, режим по умолчанию):**
  - *Домашний Wi‑Fi, Android-приложение Home Assistant:* видео LIVE 1280×720 через WebRTC (прямая пара host, TCP); голос гостя по WS — 650 кадров за 13 с, 0 потерь; микрофон подписан на текущем соединении, в uplink RTP — речь ([A-161](#a-161-гость-не-слышит-владельца-микрофон-карточки-шлёт-кадры-в-handler-прежнего-соединения)); дверь открыта.
  - *Мобильный интернет:* видео через ~4 с после «Принять» (WebRTC UDP, prflx), голос в обе стороны в реальном времени. В одном из вызовов плеер голоса гостя выбросил часть кадров на пределе запаса — отдельно, [A-164](#a-164-голос-гостя-на-мобильном-интернете-плеер-выбрасывает-кадры-на-пределе-запаса-250-мс).
  - *Не этот дефект:* при первом тесте 2026-12-09 собеседница «не слышала» — причина в нулевой громкости медиа на Android; это A-163 (ведётся в PR #139), не A-162.

### A-163. Кнопки громкости Android регулируют не тот канал при открытом микрофоне

- **Status:** 🟡 **REMEDIATION-IN-REVIEW** — 2026-12-09, PR #139, опция карточки `guest_audio_route` (умолчание `auto`); [ADR-0018 §7](../decisions/0018-guest-audio-ws-downlink.md).
- **Severity:** **P1** — разговор идёт, голос гостя доходит, но собеседник его не слышит и кнопками громкости вернуть не может.
- **Area:** `frontend/src/components/downlink-player.ts` (AudioContext голоса гостя будится в тапе «Принять»), `frontend/src/components/mic-controller.ts` (захват микрофона после ответа), Chromium Android (`audio_manager_android.cc`, `AudioManagerAndroid.java`), AOSP `AudioService`.
- **Evidence:** живой вызов 2026-12-09, HA Companion для Android, WebView Chrome 158. Диагностика карточки: голос гостя принят и сыгран без потерь (`dl rx = played = 650` кадров, `ctx running`), а собеседница ничего не слышала: аппаратные кнопки во время разговора меняли громкость звонка, медиагромкость была на нуле.
- **Причина (causal chain):** тап «Принять» будит AudioContext голоса гостя до захвата микрофона → его вывод открыт с usage MEDIA → `getUserMedia` с AEC/NS включает `MODE_IN_COMMUNICATION` → Android направляет кнопки громкости в канал разговора → кнопки не меняют громкость голоса гостя, а медиа = 0 — тишина. Новый AudioContext после захвата сам по себе не помогает: Chromium отдаёт ему уже открытый или недавно закрытый физический поток с теми же параметрами вывода, то есть тот же MEDIA-поток; новый поток (и канал разговора) получает только контекст с другими параметрами вывода. Источник — исходники Chromium M158 и AOSP 16 и живой тест 2026-12-09 на том же телефоне в Chrome (медиа = 0, громкость звонка > 0): новый контекст по умолчанию после захвата при живом раннем контексте — медиа (D), после `close()` раннего сразу — медиа (E), через 6 с — канал разговора (H), только микрофон и затем контекст — канал разговора (A); при живом раннем контексте `latencyHint: "playback"` — канал разговора (F), `latencyHint: 0.15` — медиа (G). `dumpsys audio` с телефона не снимался. Страница не может назначить кнопкам медиаканал при открытом микрофоне.
- **Решение владельца (2026-12-09):** кнопки во время разговора должны регулировать канал голоса гостя, звук — в громкий динамик; новое поведение сначала экспериментальное за опцией карточки, по умолчанию — текущее; loopback через `RTCPeerConnection` отклонён.
- **Исправление (PR #139):** опция `guest_audio_route: auto | media | call`. Сначала она была экспериментальной с умолчанием `media`; живой тест на устройствах 2026-12-09 (решение владельца) сделал умолчанием `auto`: `call` на Android, `media` на iPhone, iPad, macOS, Windows и остальных, явные `media` и `call` перекрывают автовыбор. Существующие конфигурации на Android без опции теперь получают `call`; на iPhone явный `call` даёт очень тихий голос гостя. Первая реализация (голос гостя в AudioContext микрофона) опровергнута живой приёмкой пререлиза 2026-12-09 на Android: диагностика показала `route: call`, `ctx_src: mic`, `after_capture: true`, а голос при медиа = 0 не слышен и кнопки регулируют звонок — контекст микрофона с параметрами по умолчанию получил тот же MEDIA-поток (сценарий D). Теперь в `call` голос гостя, пока микрофон захвачен, играет в отдельном AudioContext с `latencyHint: "playback"`, созданном сразу после того, как `getUserMedia` вернул живую дорожку (сценарий F); до захвата, без него и пока браузер не запустил этот контекст — в своём контексте, без ожидания микрофона; выключение микрофона закрывает контекст `call` и возвращает голос в свой, повторное включение создаёт новый. Диагностика `dl`: `route` (итоговый), `route_cfg` (заданный), `ctx_src` (own | call), `after_capture`, `latency_hint`, `ctx_rate`, `base_ms`, `out_ms`, `as_type`; события `dl_out_call` / `dl_out_own`, `call_ctx_<state>`. Тесты: `frontend/test/downlink-player.test.ts`, `frontend/test/call-card-audio.test.ts`, `frontend/test/mic-controller-uplink.test.ts`.
- **Ревью (2026-12-09, code-reviewer, head `7004e17`):** R1 (Important) — микрофон выключили, пока свой контекст ещё доигрывал хвост, запланированный до перехода в контекст микрофона: сброс расписания забывал этот хвост, и следующий кусок вставал поверх него (две части речи одновременно). Достижимо: тап «Микрофон» сразу после автостарта захвата при пачке пакетов после сетевой задержки. **Исправлено:** каждый вывод помнит конец своего расписания, и при переходе на вывод следующий кусок встаёт не раньше этого конца; тест в `downlink-player.test.ts` красный на `7004e17`.
- **Что осталось:** повторное независимое ревью; живая проверка `call` на Android, iPhone, macOS и Windows по матрице ADR-0018 §7. По её итогам `call` становится умолчанием либо удаляется, и в инструкцию идёт «регулируйте громкость медиа; при выключенном микрофоне кнопки снова регулируют медиа». Запасной путь (не реализован): уведомление Companion `command_volume_level` для медиапотока.

### A-164. Голос гостя на мобильном интернете: плеер выбрасывает кадры на пределе запаса 250 мс

- **Status:** 🔴 **OPEN** — 2026-12-09, один эпизод; follow-up приёмки [A-162](#a-162-карточка-вызова-видео-стоит-на-первом-кадре-голос-гостя-пропадает-вместе-с-видео).
- **Severity:** **P3** — короткие пропуски голоса гостя в отдельных вызовах на мобильном интернете; разговор не срывается.
- **Area:** `frontend/src/components/downlink-player.ts` (`JITTER_DEFAULTS`, предел запаса `max` 250 мс в `JitterScheduler`).
- **Evidence:** диагностика карточки 2026-12-09, вызов на мобильном интернете: плеер голоса гостя выбросил 78 кадров по 20 мс (~1,5 с за 14 с разговора) — после пачки пакетов при росте RTT запас упирался в предел 250 мс, и сверх него кадры выбрасывались. Во втором вызове в тех же условиях — 0 потерь; в домашнем Wi‑Fi — 0 потерь.
- **Что сделать:** решить, поднимать ли предел или делать запас адаптивным. Без живого evidence по задержке доставки (RTT, размер пачек на мобильном интернете в нескольких вызовах) предел не менять.

### A-165. Микрофон карточки после перезагрузки одной из двух записей кормит контроллер прошлого вызова

- **Status:** 🟡 **REMEDIATION-IN-REVIEW** — 2026-12-09, ветка `fix/uplink-active-controller`, PR будет открыт.
- **Severity:** **P2** — при двух записях (два аккаунта) после перезагрузки одной из них голос жителя может не доходить до домофона в звонке, отвеченном другой записью; сам вызов, видео и голос гостя работают.
- **Area:** `custom_components/elektronny_gorod/uplink_ws.py` (`ws_intercom_uplink`, binary-handler `_on_binary`), в связке с `frontend/src/components/mic-controller.ts` (кэш подписки `_sub` на том же сокете и частоте).
- **Evidence:** разбор кода и пробы извлечённых функций при исследовании учебного вызова (I1 отчёта этапа 1 приватного репозитория, принят независимым ревью R2). Предпосылки достижимы штатным путём: config flow не запрещает две разные учётные записи, каждая запись кладёт свой контроллер в общий реестр `SIP_DATA` под `entry_id`, перезагрузка записи вынимает старый контроллер и ставит новый в конец реестра, а карточка держит подписку микрофона между вызовами на том же соединении и частоте (`MicController.stop` не обнуляет `_sub`). Регрессионные тесты `tests/test_uplink_ws.py` (`test_ws_handler_follows_active_call_to_other_entry`, `test_ws_handler_follows_reloaded_entry`, `test_ws_handler_drops_frames_without_active_call`) воспроизводят дефект на коде до исправления: кадры уходят в контроллер, с которым делалась подписка, а не в контроллер текущего вызова. Живой SIP-вызов на двух аккаунтах не выполнялся.
- **Причина (causal chain):** `ws_intercom_uplink` находит активный контроллер один раз на подписке, и binary-handler замыкает этот объект → вызов на записи A, карточка подписалась, handler держит контроллер A → звонок закончен, страница открыта, `_sub` карточки сохранён → запись A перезагружена: в реестре B, A2, а старый A выгружен и его `UplinkSink` снят → следующий вызов отвечает запись B, карточка на том же сокете и частоте переиспользует прежний `handler_id` → кадры уходят в выгруженный A, `feed_uplink` их отбрасывает → гость в звонке B не слышит жителя.
- **Исправление:** binary-handler ищет контроллер текущего вызова на каждом кадре той же функцией `_find_active_controller`, что и подписка; нет активного вызова — кадр отбрасывается. Подписка по-прежнему требует активного вызова (`no_active_call`), толерантность к битым кадрам сохранена. Карточка не меняется.
- **Что осталось:** независимое ревью.

## Maintenance rules (повтор)

См. [`project-map.md#maintenance-rules`](../project/project-map.md#maintenance-rules).

## Связь с roadmap

| Audit ID | Итерация в [`roadmap.md`](../roadmap.md) |
|---|---|
| A-01..A-05, A-43, A-45 | Итерация 1 (hotfix-релиз) |
| A-06, A-07 | Итерация 1-2 (test infra доехала с Bronze polish) |
| A-08..A-14, A-16..A-21, A-23, A-24, A-44, A-55 | Итерация 2 (Bronze IQS — shipped в 3.1.0) |
| A-60 | Итерация 2 (visibility migration v2 — shipped в 3.1.0) |
| A-15, A-22 (остаток), ✅ A-25, A-26, A-37, A-38, A-48, A-51, A-52 | Итерация 3 |
| ✅ A-56 + ✅ A-57 + ✅ A-61; A-59/A-62 + REST-history remainder A-58 | Итерация 3 (Silver feature gaps) |
| 🟡 A-63 (Won't fix — incompatible с HA Stream lifecycle) + ✅ A-64 (PR #43) + ✅ A-65 (PR #49) + ✅ A-66 (PR #46) | Итерация 3 (Silver — runtime polish из реальных логов 2026-05-26) |
| A-67 (P2 cold-start warmup, TBD) + ✅ A-68 (PR #51 — dedup concurrent stream_source) | Итерация 3 (новые findings из лога 2026-05-27, отдельные PR) |
| ✅ A-71 (long-open video freeze ~30 мин — auto-recovery, ADR-0009) | Итерация 3 (design tradeoff: mirror vs HA-UX) |
| ✅ A-58 + ✅ A-54 (doorbell event via FCM в master, ADR-0011) + 🟡 A-80 (FCM «серая зона» — known risk), A-47 (P3/skip), A-50 | Итерация 4 (real-time event delivery — реализован FCM-канал вызова) |
| ✅ A-81 (register-on-ring ADR-0012 + downlink AudioBridge + call_camera.py, master/PR #69) — закрывает практическую часть A-49 (`sipdevices` используется) | Итерация 4 (two-way audio: приём вызова + downlink-вывод + экран вызова) |
| ✅ A-85 (uplink-микрофон ADR-0013: HA WS-binary #1, дрейф-фикс rtp.py, Lovelace-карта; live-прод 2026-06-24, master/PR #69) — завершает two-way audio (говорить гостю) | Итерация 4 (two-way audio: uplink-микрофон; #2/#3/#4 эмпирически отвергнуты) |
| ✅ A-82 (resolved in PR #71) + 🔴 A-83 (A-71 triggers intentionally remain in camera) + 🟡 A-84 (PATCH-only source mitigation, live persistence check open) + ✅ A-96 (preload revision accepted live after restart) | external RTSP stream-manager track, ADR-0014; 4.0.0 release gate closed |
| ✅ A-73 (config_flow/миграции — тесты, `3a60b15`) + ✅ A-74 (helpers golden vectors, `362237b`) + 🟡 A-21 (ClientTimeout, `3885bb0`; retry — follow-up) | Итерация 3 (test-debt + reliability; closed 2026-07-07) |
| ✅ A-87 (ring/idle watchdog, PR #68) + ✅ A-88 (video anti-churn) + ✅ A-90 (FCM-ended guard), merged PR #69 | Итерация 4 (UI + надёжность видео/жизненного цикла вызова) |
| ✅ A-89 (смена звонящего домофона во время held) + ✅ A-91 (штатная pre-answer SIP-модель подтверждена PCAP), merged PR #69 | Итерация 4 (мульти-вызов + production diagnostics) |
| ✅ A-92 (ServicePipe/WAF detection + `waf_blocked` + diagnostics `last_waf_block`, merged PR #108) | P2 reliability |
| A-50 + остаток A-58 + A-59 | mobile-app parity: durable history/archive + Media Source |
| ✅ A-93 (home invitation response action, PR #100) | mobile-app parity |
| A-94 | mobile-app parity: access keys (enabled-account evidence gate: HAR or live probe, else static-only) |
| A-95 | mobile-app parity: private-camera settings (hardware evidence gate: HAR or live probe, else static-only; enums only observed) |
| A-27..A-36, A-39..A-41, A-53 | по мере touch / документирование |
| A-42, A-46 | информация (не задача) |
| 🟡 A-55, 🟡 A-128 (остаток), 🟡 A-129..A-140, 🟡 A-147..A-149 (`fix/pre-5.0-hardening`); 🔴 A-141..A-146 | доводка перед 5.0 ([план](../plans/2026-11-30-pre-5.0-hardening.md)); открытые — после релиза, по мере touch |
| ✅ A-150, ✅ A-140 (slices A и B, PR #122) | подъём минимальной HA до 2026.12.0 в 5.0 отдельным PR ([roadmap](../roadmap.md), [план](../plans/2026-11-30-ha-2026-12-minimum.md)) |
| ✅ A-151 (PR #119, PR #122) | 5.0, issue #116 ([план](../plans/2026-12-01-issues-116-117.md)) |
| ✅ A-153 | CI: уборка пререлизов `pr-N` вне итераций, PR #126 |
| 🔴 A-154 | 5.1: встроенная кнопка разговора на `camera.intercom_call`, после выхода из Labs |
| ✅ A-155 | 5.1: «Работоспособность» без ложных проблем (PR #134, PR #135) |
| ✅ A-152 | камеры соседних подъездов (#117) в 5.0, PR #118; follow-up — тип раздела соседей в `settings/screens` после файла диагностики автора |
| ✅ A-157 | 5.1: голос гостя по SIP — PR #136 |
| ✅ A-158 | вне дома HLS ~10 с — TURN владельца, проверено с LTE; строка для пользователей в документации карточки |
| 🔴 A-159 | needs DIAG: INVITE не приходит на вызов вскоре после предыдущего — поймать под записью SIP |
| ✅ A-160 | P1: мост на порту от ОС — PR #137 |
| ✅ A-161 | P1: микрофон карточки переподписывается на новом соединении HA — PR #138 |
| ✅ A-162 | P1: голос гостя по HA-WS независимо от видео, видео карточки без звука, LIVE по кадрам — PR #138, ADR-0018 |
| 🟡 A-163 | P1: кнопки громкости Android при открытом микрофоне — опция `guest_audio_route` (умолчание `auto`: `call` на Android, `media` на остальных), PR #139, ADR-0018 §7; живая проверка на 4 платформах выполнена 2026-12-09 |
| 🔴 A-164 | P3: голос гостя на мобильном интернете — выброс кадров на пределе запаса 250 мс; решать по живому evidence |
| 🟡 A-165 | P2: микрофон карточки после перезагрузки одной из двух записей шёл в контроллер прошлого вызова — handler ищет активный вызов на каждом кадре, ветка `fix/uplink-active-controller` |

## Next reading

- For security details: `security.md`
- For testing: `testing/strategy.md`
- For HA-compat: `ha-compatibility.md`
- For implementation order: `roadmap.md`
- For gate criteria: `quality-gates.md`
