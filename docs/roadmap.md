Status: Active Owner: Lead Architect Agent Last reviewed: 2026-12-07 (A-156: Дом.ру entries present as «Умный Дом.ру», with A-93 Дом.ру home invitation, in review, release TBD; 5.1 scope: A-155 + A-154, no 5.0.1; 5.0.0 released, hacs/default rename PR #15842 opened; 2026-12-06: project name «Дом.ру и Электронный город» in 5.0, repo rename after release — ADR-0017; 2026-11-30: backlog reconciled with master d4e0512; HA minimum raise to 2026.12.0 in 5.0 as a separate PR)

Source files:
- `audit/project-audit.md` (источник find-ов)
- `audit/security.md`
- `architecture/quality-scale.md`

Related docs:
- `audit/project-audit.md`
- `architecture/quality-scale.md`
- `testing/strategy.md`
- `aidd/quality-gates.md`

Used by agents:
- Lead Architect, разработчик, Validator

Quality gates:
- PLAN_APPROVED

---

# Roadmap — план на 3 итерации

Каждая задача в roadmap **ссылается на находку из аудита**. Без evidence — не roadmap, а вишлист.

Текущий порядок исправлений и полевых проверок ведётся в [актуальной очереди](summary.md#актуальная-очередь). Ниже сохранены этапы проекта и их результаты.

## Итерация 1 — Hotfix P0 + AIDD MVP ✅ COMPLETED

**Цель:** убрать утечки токенов из логов, исправить тихий баг, заложить AIDD-документацию.

**Acceptance:** quality gate `SECURITY_OK` для P0 закрыт; `AUDIT_DONE` зелёный; AIDD-структура существует и связана.

### Tasks

- [x] **A-01** Удалить `LOGGER.debug("Access token is %s", self.access_token)` — [`config_flow.py:77`](../custom_components/elektronny_gorod/config_flow.py#L77).
- [x] **A-02** В [`http.py:11-13`](../custom_components/elektronny_gorod/http.py#L11-L13) создать `_redact_headers()` и не логировать `data` для auth endpoints.
- [x] **A-03** В [`http.py:22-25`](../custom_components/elektronny_gorod/http.py#L22-L25) ввести redaction body для auth-paths.
- [x] **A-04** Заменить `entry.data` → `entry.entry_id` в [`config_flow.py:283, 291`](../custom_components/elektronny_gorod/config_flow.py#L283).
- [x] **A-05** Перевести [`http.py`](../custom_components/elektronny_gorod/http.py) на `async_get_clientsession(hass)`; прокинуть `hass` через `ElektronnyGorodAPI` и `ElektronnyGorodUpdateCoordinator`.
- [x] **A-06** Исправить `c.get("ID")` → `c.get("id")` в [`coordinator.py:182`](../custom_components/elektronny_gorod/coordinator.py#L182).
- [x] **A-07** Удалить `tests/test_config_flow.py` (или пометить `@pytest.mark.skip("rewrite per docs/testing/strategy.md")`).
- [x] **A-43** Поднять `import base64` в top of file в [`camera.py`](../custom_components/elektronny_gorod/camera.py); рассмотреть `aiohttp.BasicAuth`.
- [x] **A-45 / S-16** Отдельные поля `go2rtc_username` и `go2rtc_password` маскируются в diagnostics. URL — отдельная находка A-126. Хранение в HA остаётся платформенным ограничением.
- [x] **AIDD-1** Full AIDD заложен (сделано в текущем цикле работы).
- [x] **ADR-0001** записать «принятие AIDD».
- [x] **Release** hotfix (patch-релиз) с changelog `security: redact tokens in logs`.

**Quality gates passed:** `SECURITY_OK` (P0 cleared), `AUDIT_DONE`, `DOCS_UPDATED`.

> Итерация оставалась незакрытой из-за дрейфа: все задачи P0 были сделаны и выпущены, но галочки не проставлялись. Статусы сверены с [`project-audit.md`](audit/project-audit.md) 2026-09-05. Единственный незакрытый пункт — A-45 (`MITIGATED`): go2rtc-креды не логируются и попадают в `TO_REDACT`, но по-прежнему лежат в `entry.data` в открытом виде — это ограничение хранилища HA, а не упущение.

## Итерация 2 — Bronze quality scale ✅ COMPLETED

**Цель:** довести интеграцию до Bronze. См. [`architecture/quality-scale.md#bronze`](architecture/quality-scale.md).

**Статус:** Bronze IQS shipped. Все обязательные критерии Bronze закрыты; pytest CI matrix также работает на минимальной и текущей HA-версиях.

**Acceptance — met:**
- `manifest.json` содержит `quality_scale: "bronze"` и `integration_type: "hub"` ✓ (A-34);
- entity имеют `_attr_has_entity_name = True` и стабильный `unique_id` ✓ (A-12, A-13);
- coordinator имеет `update_interval` и обновляет данные ✓ (A-08, A-09);
- `pytest tests/` зелёный локально (411 tests pass) ✓;
- CI workflow `.github/workflows/python-tests.yaml` создан и зелёный ✓.

### Tasks (closed)

- [x] **A-08** ✅ — `update_interval=timedelta(minutes=5)` + `_async_update_data` возвращает dict.
- [x] **A-09** ✅ — Sensor / Lock / Camera переведены на `CoordinatorEntity` + `_handle_coordinator_update`. Старые `async_update` удалены.
- [x] **A-12** ✅ — stable `unique_id` Camera/Lock + миграция legacy через `entity_registry.async_migrate_entries`.
- [x] **A-13** ✅ — `_attr_has_entity_name = True` + `_attr_translation_key="balance"` (sensor); Camera/Lock — имя в `device_info.name`. Раздел `entity` добавлен в `strings.json` + переводы.
- [x] **A-14** ✅ — Sensor баланса: `device_class=MONETARY`, `state_class=TOTAL`, `unit="RUB"` (ISO 4217; константа `CURRENCY_RUBLE` удалена из `homeassistant.const` в свежих HA).
- [x] **A-16** ✅ — `coordinator.async_unsubscribe()` зарегистрирован через `entry.async_on_unload` в `async_setup_entry`.
- [x] **A-17** ✅ — `_collect_cameras_for_place` + `_collect_locks_for_place` helpers извлечены. (Оставшийся duplicate fan-out на per-place уровне — см. A-61.)
- [x] **A-18** ✅ — `query_sections` удалён из coordinator.
- [x] **A-34** ✅ — `quality_scale: "bronze"`, `integration_type: "hub"` в `manifest.json`.
- [x] **A-44** ✅ — `async_update` камеры удалён вместе с переходом на `CoordinatorEntity` (stream URL лениво в `stream_source()`).
- [x] **Tests baseline** ✅ — `tests/test_logging_redact.py`, `tests/test_http.py`, `tests/test_entity_migration.py`, `tests/test_visibility.py`, `tests/test_visibility_real.py` + `conftest.py` фикс + `pytest.ini`. Локально 67 tests pass.
- [x] **PR #35 extras** ✅ — Visibility sync через `hidden_by` ↔ `/settings/screens` + one-time migration `visibility_migration_v2` (см. A-60). Bearer-omission на pre-auth endpoints (см. A-22 partial).

### Tasks (deferred → Итерация 3)

- [x] **A-10** ✅ Реальный polling включён (`update_interval=5 min`), `iot_class: cloud_polling` соответствует поведению; ADR-0003.
- [x] **A-11** ✅ Поднят `hacs.json:homeassistant` до `2024.10.4` — первая stable HA с `LockState` enum, который импортирует `lock.py`. Та же версия пинится как min в CI matrix (см. python-tests.yaml).
- [x] **A-12** ✅ slice 3c — stable `unique_id` Camera/Lock + миграция legacy через `entity_registry.async_migrate_entries`.
- [x] **A-13** ✅ slice 3c — `_attr_has_entity_name = True` + `_attr_translation_key="balance"` (sensor); Camera/Lock — имя в `device_info.name`. Раздел `entity` добавлен в `strings.json` + переводы.
- [x] **A-14** ✅ slice 3c — Sensor баланса: `device_class=MONETARY`, `state_class=TOTAL`, `unit="RUB"`.
- [x] **A-16** ✅ slice 3a — `coordinator.async_unsubscribe()` зарегистрирован через `entry.async_on_unload` в `async_setup_entry`.
- [x] **A-17** ✅ Извлечены `_collect_cameras_for_place` / `_collect_locks_for_place`.
- [x] **A-18** ✅ Неиспользуемый `query_sections` удалён из coordinator.
- [ ] **A-19** (остаток) Сузить `except Exception` в `api.py` до `ClientResponseError`/`ClientError`/`asyncio.TimeoutError`. Небезопасная распаковка `e.args[0]` убрана — статус ответа читается через `http.error_status()`, оставшиеся два обращения защищены `isinstance` (PR #96).
- [ ] **A-20** Заменить `raise ClientError(response)` на корректное `ClientResponseError`.
- [ ] **A-21** 🟡 Timeout закрыт (REST 30с / binary 60с / connect 10с); остаётся retry/backoff только для идемпотентных GET.
- [x] **A-23 + A-45** ✅ `diagnostics.py` redacts secrets/PII; `TO_REDACT` покрывает `SENSITIVE_KEYS`, включая go2rtc credentials.
- [x] **A-44** ✅ Legacy `async_update` камеры удалён при переходе на CoordinatorEntity.
- [x] **Tests-1..N** ✅ Реальные config-flow/init/migration/coordinator/API/SIP/ frontend тесты добавлены; release-candidate suite — 392 backend + 48 frontend.
- [x] **CI-1** ✅ Создан `.github/workflows/python-tests.yaml` с matrix по двум HA-версиям (min 2024.10.4 + current 2026.5.4), pip-cache и coverage artifact.
- [x] **A-34** ✅ slice 3c — `quality_scale: "bronze"`, `integration_type: "hub"` в `manifest.json`.
- [x] **A-35** ✅ `CHANGELOG.md` ведётся и подготовлен к 4.0.0.
- [ ] **A-36** Создать `CONTRIBUTING.md` со ссылкой на `aidd/contributing.md`.
- [x] **A-27..A-29** ✅ README links/install path и badge минимальной HA синхронизированы.
- [x] **ADR-0002** ✅ CoordinatorEntity + update_interval — `accepted`.
- [x] **ADR-0004** Стратегия редакции применяется в логах и diagnostics.

**Quality gates achieved:** `SECURITY_OK`, `REVIEW_OK`, `DOCS_UPDATED`. Integration Quality Scale: **Bronze**. `TESTS_PASS` — локально зелёный, CI follow-up в Итерации 3.

## Итерация 3 — Silver + Full AIDD (≈ 5-7 дней)

**Цель:** Silver Quality Scale + расширенная агентская инфраструктура + закрытие feature gaps, открытых HAR-research циклом.

**Acceptance:**
- Silver criteria по [`architecture/quality-scale.md#silver`](architecture/quality-scale.md);
- coverage ≥ 80% по модулям;
- agent-skills hooks работают.

### Tasks

#### HA features

- [x] **A-15** Решить судьбу `fake_timer_lock` в `lock.py` — либо удалить, либо переписать `lock` → `button`. Требует ADR-0005. **WON'T FIX** (решение владельца 2026-09-05): `lock` точнее отражает суть замка домофона, чем `button`.
- [ ] **A-22** (остаток) Поведение при 401: pre-auth Bearer-omission уже сделан (PR #35); осталось — подтвердить, когда приложение вызывает refresh (HAR со сценарием истечения или код приложения; живая проба уточняет контракт и ротирует токены), затем реализовать `/auth/.../refresh` **точно как в приложении** (см. [ADR-0006](decisions/0006-mirror-app-behavior.md)). До подтверждения — текущее поведение (`ConfigEntryAuthFailed` → native reauth в UI).
- [x] **A-25** Native reauth flow (`async_step_reauth_confirm`) — сделано в [A-108](audit/project-audit.md): триггер 401 в PR #93, шаги reauth — коммитом `718452e`.
- [ ] **A-26** Reconfigure flow (`async_step_reconfigure`).
- [x] **A-37** `PARALLEL_UPDATES` задан во всех шести платформах: `1` у `lock`/`switch` (там есть действия), `0` у остальных — PR #96.
- [x] **A-38** `log-when-unavailable` — жалоба по фронту с гранулярностью «вид данных + место», девять фронтов; PR #96, [A-112](audit/project-audit.md).
- [ ] Repairs flow для edge-cases (заблокированный аккаунт, истёкший договор).

#### Silver feature gaps (HAR-research findings)

- [x] **A-56** ✅ DND switches: master + 2 dependent через `/settings/do_not_disturb` (`switch.py`, PR #38).
- [x] **A-57** ✅ Finance: account-blocked + days-to-block entities; payment amount/date/link remain safe balance attributes (PR #39; browser navigation is not a HA Button use-case).
- [x] **A-58 realtime** ✅ Doorbell event delivery implemented through FCM (ADR-0011); REST polling is not the realtime source.
- [x] **A-58 history remainder** ✅ Реализовано в `feat/durable-event-history`: page-0 silent baseline per source, bounded ID dedup across restart, config-entry-scoped dispatch и отдельный unload-safe poll lifecycle.
- [x] **A-59** Video retention helper — `is_within_retention(camera_type, ts)`, проверка перед video URL request. Закрывает ложные 500 для лифт/публичных камер.
- [x] **A-61** ✅ Двойной HTTP устранён: `screens` + `access_controls` prefetch per place (commit `71eb4dd`).
- [ ] **A-62** FAVORITES section в `_extract_hidden_ids` — расширить парсинг с учётом mixed-typed items. Fallback OK, не блокер.

#### Mobile app parity 9.9.0

Единый PRD/research/plan/tasklist: [`features/mobile-app-parity/`](features/mobile-app-parity/README.md). Static-only write paths реализуются с пометкой «static-only» и приёмкой по первому живому подтверждению (ADR-0006).

- [x] **A-50 + A-58 remainder** ✅ Access-call и verified camera-motion events реализованы в `feat/durable-event-history` с baseline/dedup и PII-safe DTO; camera-motion polling начинается только после включения entity.
- [x] **A-59 / Slice 2** Archive Media Source, retention mapping и on-demand signed URL resolution — выпущено в 4.1.0.
- [x] **A-93** Guest invitation: NTK `app=2`, response-only admin action addressed by the place device; the link never persists in the integration. Admin gate is deliberate — an automation drops the caller, so the action is unavailable there by design.
- [ ] **A-156 + A-93 Дом.ру** Запись договора Дом.ру представляется «Умным Дом.ру» целиком (UA, `appId`, Firebase, SIP `app-id`), и приглашение в дом уходит с его `app=4` (`feat/domru-home-invite`, PR #131, в ревью). Релиз — решение владельца позже. Приёмка — первое живое подтверждение на договоре Дом.ру: привязка push, звонок, разговор, приглашение.
- [ ] **A-94** Access keys: read-only inventory first, notification switch only after an enabled-account HAR or live probe; key code is never HA state/ID.
- [ ] **A-95** Private-camera settings: feature-gated sensitivity/volume first; record/mirror/PTZ after a hardware HAR or live probe confirms enums/actions.

#### Production-log polish (A-63..A-66 — отдельные PR)

> Findings собраны из production-лога (см. audit §A-63..A-66).

- [x] ~~**A-63**~~ → **Won't fix** (PR #46 final). Оригинальная идея skip `stream_source()` для hidden cameras фундаментально несовместима с HA Stream lifecycle. Эксперимент в 3 PR (#44 X / #45 Y / #46 Z) подтвердил. Skip оставлен только в `async_camera_image` (snapshot). Лишние HTTP к operator приемлемы (поведение 3.1.0, без rate-limit). См. audit A-63.
- [x] **A-64** ✅ Reload cascade + user override (PR #43). Migration flag в `entry.data`, sync через `entity.options[DOMAIN]` track per-entity user_shown override.
- [x] **A-66** ✅ Historical HA Stream stale-source recovery (PR #46), позже расширено A-71. В stream-manager ветке camera больше не владеет write boundary; recovery делегирует PATCH-only manager'у.
- [x] **A-65** ✅ Log throttling от broken cameras (PR #49). Per-entity `_consecutive_empty_count` counter в `ElektronnyGorodCamera`. 1й fail → WARNING, 2й+ подряд → DEBUG. Counter сбрасывается на первый success.
- [x] **A-125** Новые камеры появляются без перезагрузки записи (PR #99). Автор #97 подтвердил сущности и потоки на бете.

#### Production-log polish (2026-05-27 — новые findings)

> Логи 2026-05-27 показали 2 новых проблемы после deployment A-64/A-66.

- [x] **A-68** ✅ **P2 defensive** Concurrent `stream_source()` dedup (PR #51). In-flight future-pattern в `Camera.stream_source` — concurrent callers wait first future вместо параллельного fetch. N concurrent callers → 1 HTTP + 1 PUT + 1 `Stream.update_source()` restart. **Scope clarification**: defensive cleanup для concurrent-thrash (Frigate / WebRTC probe / Lovelace card в параллель). **Не фикс** «мигание видео после cold start» — у него отдельный root cause (production-тест 2026-05-27 подтвердил: с A-68 мигание остаётся). Investigation flicker'а перенесена в отдельный track (требует browser-side runtime diagnostic: Network m3u8/m4s + Console MediaSource events).
- [x] **A-67** P2 Cold-start go2rtc warmup — **attempted, didn't help**. Эксперимент в 3 итерациях (A-67 PUT-only pre-warm / A-71 active probe via `/api/frame.jpeg` / A-72 `/api/preload` через go2rtc-research): все проверены runtime'ом на production-сервере, ни один не убрал видимое мигание видео. Hypothesis «ffmpeg cold-start race» оказалась неверной (нужна другая diagnostic-сессия). Закрыт без PR'а.

#### External RTSP after idle (A-82/A-84/A-96, ADR-0014)

- [x] **Revised automated implementation** — live run опроверг PATCH-only registration: пять lazy streams возвращали 404/EOF. Per-entry manager теперь выполняет initial mint→PATCH→preload, сохраняет non-disruptive 28:30 PATCH, проверяет stream/preload/active producer раз в минуту, снимает preload перед consumer-aware cleanup; option-off startup удаляет preload и idle stream, сохраняя active viewer. Diagnostic sensor требует preloaded+active+fresh; source writes остаются PATCH-only.
- [x] **Hidden publication pre-mint gate** — live options reload показал transient hidden names и более долгую initialization: setup-time `stream_source()` успевал сделать operator mint/PATCH до visibility sync. Background-excluded hidden cameras теперь делают zero mint/PATCH/preload; API-hidden startup hint не перекрывает persistent user-shown override. Explicit HA-open enabled hidden camera во время или после startup лениво делает mint/PATCH без preload и работает на время активного viewer.
- [x] **Policy update without producer churn** — publication checkboxes больше не вызывают full config-entry reload. Existing eligible preloads и HA consumers сохраняются; excluded cleanup и newly eligible scheduling делает текущий manager. Live follow-up убрал ошибочный cold-start jitter из ручного включения: первая missing camera запускается сразу, следующие через 0.5s; transport/auth changes сохраняют normal reload fallback.
- [x] **Independent review lifecycle triage** — stop ждёт running reconcile и снимает pending preload после cancellation ambiguity; entity proactive timer не превращает preload consumers в синхронный 28:30 burst. Теоретические per-camera locks/attach lease/main-off polling/removed-snapshot cleanup не приняты без production evidence и дополнительной фоновой сети.
- [x] **Startup-grid production follow-up** — live на `3a3ad02`: explicit hidden HA-open во время setup выполняет mint/PATCH вместо возврата незарегистрированного RTSP name; background gate сохранён. Proxied EOF recovery больше не вызывает `Stream.update_source()` с тем же URL и не оставляет worker через fast-restart/idle-stop race.
- [x] **A-82** ✅ resolved в PR #71 (`bf5ba9b`): `camera.py` больше не владеет go2rtc HTTP transport/writes.
- **A-84, полевая проверка.** Код PATCH-only в `master`. Сверить размер сохранённого конфига после повторных обновлений и рестарта go2rtc.
- [x] **A-96 repeat production acceptance (4.0.0 release gate)** — затронутые streams получают active preload и переживают idle без HA-open; active consumer переживает refresh; restart restore ≤60s; disabled/hidden cleanup; concurrent reasons dedup; option-off удаляет idle registrations, unload снимает background consumers; main/hidden toggle не reload-ит integration, не обнуляет existing eligible producers и никогда даже кратковременно не добавляет excluded hidden names фоновым path; explicit hidden HA-open во время и после setup работает без persistent preload и cleanup-ится после viewer; закрытие HA UI не оставляет orphan consumer после EOF recovery.
- [x] Live evidence записан в существующем feature design: владелец подтвердил восстановление после manual go2rtc restart, а обезличенный snapshot показал `3/3` active producer и preload consumer с растущим `bytes_recv`. Публикация 4.0.0 разблокирована. PR #71 merged, PR #61 закрыт как superseded.

#### Code quality

- [x] **A-30** `extra_state_attributes` — snake_case ключи с переводами; PR #92.
- [x] **A-31** UTC в `time.py` — метка входа была локальным временем с приписанным `Z` (у новосибирского абонента +7 часов к настоящему UTC). Приложение шлёт UTC, проверено по трём HAR-снимкам с устройств в разных зонах.
- [x] **A-32** Заменить f-string в `LOGGER.*` на `%`-форматирование во всех местах.
- [ ] **A-33** Magic strings → const.
- [ ] **A-39** Избавиться от reinvented `contains/append_unique` в helpers (`find` удалён).
- [ ] **A-40** Удалить мёртвый `ANDROID_DEVICES_CSV` или включить.

#### AIDD Full

- [x] **A-97** ✅ RESOLVED в PR #80 (`0c220a2`): один immutable candidate получил code/security/HA/QA/docs approvals, durable evidence и зелёный CI; merged-state reconciliation завершён (ADR-0015).
- [x] Роли, rules и operational commands имеют один нейтральный source of truth в `.agents/**`; Claude/Codex/Cursor/Copilot файлы — thin adapters.
- [x] Final review mode требует exact tuple, independence и Critical/Important closure в canonical role contracts.
- [x] Canonical hooks живут в `.agents/hooks/`; Claude/Codex hooks — wrappers без дублирования implementations.
- [x] Contract tests проверяют parity adapters, canonical paths, thin-file limits и отсутствие parent-relative path fences.
- [x] `docs/decisions/` содержит актуальные ADR; итоговый review/publication процесс консолидирован в ADR-0015.
- [x] `docs/features/<feature-id>/` templates созданы.
- [x] `docs/aidd/mcp-tools.md` описывает инструменты и permissions.
- [x] `docs/aidd/prompt-library.md` содержит portable prompt library.

#### Гэпы с приложением (на основе первого HAR-разбора)

- [ ] **A-48** Snapshot домофона: `GET /rest/v1/places/{p}/accesscontrols/{ac}/snapshots` — добавить отдельный snapshot для домофонов (не только для камер).
- [ ] **A-51** Bootstrap config: `POST .../device-installations` — динамические URLs вместо hardcoded `BASE_API_URL`.

**Quality gates passed:** `READY_FOR_RELEASE` + Silver IQS.

## Итерация 4 — Real-time events ✅ doorbell-вызов реализован (FCM)

**Результат research-фазы:** канал доставки события «вызов с домофона» определён **экспериментально** (`research/intercom-call-probe/FINDINGS.md` — live-проверка 3 каналов на прод-аккаунте) — это **FCM data-push**. Решение зафиксировано в **[ADR-0011](decisions/0011-doorbell-fcm-channel.md)** (заменил гипотетический ADR-0009-event-delivery для этого use-case). Реализовано: `event`-сущность `EventDeviceClass.DOORBELL` + `fcm.py` (`DoorbellFcmListener`)
+ push-регистрация в `api.py` (см. [audit A-54 / A-58](audit/project-audit.md), реализация находится в master). Известный риск «серой зоны» приватных API Google — [A-80](audit/project-audit.md), под graceful degradation.

**Принцип:** строго следуем [ADR-0006](decisions/0006-mirror-app-behavior.md) — никаких выводов без HAR/APK evidence. Канал вызова доказан экспериментом.

**Двусторонний звук (разговор по домофону)** — ✅ реализован: приём + downlink (A-81, ADR-0012) + uplink-микрофон (A-85, ADR-0013, HA WS-binary #1, live-прод 2026-06-24). Реализация находится в master после PR #69. PRD — `research/intercom-call-probe/PRD-two-way-audio.md`.

### Patch 4.0.1 — FCM reliability

- [x] Production root cause подтверждён: `Crypto-Key` стал списком `dh=…; p256ecdsa=…`, который `firebase-messaging` 0.4.5 читает как один Base64URL-ключ.
- [x] PR #78 merged: instance-scoped нормализация Web Push headers, конечный dependency fuse, per-entry circuit breaker и Repairs.
- [x] Полный backend suite и production-вызов подтверждают восстановленную доставку; состав и инварианты тестов — в [`testing/strategy.md`](testing/strategy.md).
- [x] Подготовлены CHANGELOG, RU/EN README, HACS info, сайт и [`releases/4.0.1.md`](releases/4.0.1.md).
- [x] Release candidate прошёл обязательные review/CI gates; candidate-bound evidence опубликован в PR #80.
- [x] Release PR #80 слит в `master`; A-97 переведён в `RESOLVED` с merge evidence.
- [x] 4.0.1 опубликован: Release workflow зелёный, `elektronny_gorod.zip` содержит manifest версии 4.0.1, auto-commit версии появился в `master`, Pages deployment зелёный; HACS `zip_release` contract указывает на проверенный asset с ожидаемым именем.

### Итоги FCM-research

**Real push** через FCM подтверждён и реализован; исследование дало следующие выводы:

- **`google-services.json`** внутри APK содержит Firebase config (`project_id`, `app_id`, `api_key`, `sender_id`). Декомпиляция APK (apktool/jadx) — стандартная процедура, не требует обфускации-bypass.
- **Mimicry**: технически возможно зарегистрировать HA-instance как «FCM client» приложения «Мой Дом», получая push **напрямую**. Реализация: Python библиотеки типа `firebase_messaging` / `aiohttp`
  + STOMP-emulation Google CCS protocol. Существуют open-source imp'ы для подобных задач (например, Eufy, Olarm, и другие HACS-интеграции делают именно так).
- **HA Companion bridge**: HA Companion уже регистрирует FCM-token, но в **другом** Firebase project (HA-вшем). Backend оператора шлёт push в **свой** project → routing невозможен без mimicry.
- **Sub-second latency** — если research подтвердит технически возможным — это **существенно** лучше polling (15-30s).

### Research tasks — ✅ выполнены экспериментом `intercom-call-probe`

- [x] **R-1 APK Firebase config extraction**: публичный Firebase-конфиг приложения извлечён (project / app_id / sender / api_key / package — значения в [`const.py`](../custom_components/elektronny_gorod/const.py) `FCM_*`). Это **не секреты** (одинаковы у всех пользователей, защита — package + SHA-1 restriction) → лежат в `const.py`, как `BASE_API_URL` (см. ADR-0011 §Decision).
- [x] **R-2 FCM mimicry feasibility**: подтверждено рабочим — `firebase-messaging` (checkin → register → MTalk-сокет) принимает push **без Android-устройства**.
- [x] **R-3 Test push delivery**: на прод-аккаунте — 3 реальных звонка приняты без сбоев, payload `CALL_INCOMING` / `CALL_END_ANSWERED_MOBILE` (sub-second).
- [x] **R-4 Legal review**: «серая зона» (приватные API Google + ToS) — принято как known risk с graceful degradation (A-80, ADR-0011 §Consequences).
- [x] **R-5 Backup plan (polling)**: `/rest/v1/events/search` остаётся возможным fallback/backfill, но для realtime-вызова **не нужен** — FCM sub-second лучше polling 15-30s.

### Реализовано

- [x] **ADR-0011** — Realtime-канал события вызова: приём FCM in-HA (accepted).
- [x] **A-58 / A-54** — `event`-сущность + `fcm.py` + push-регистрация в master.
- [x] **A-50** ✅ Camera motion event-stream реализован в `feat/durable-event-history` как disabled-by-default entity; archive playback остаётся Slice 2.

### Реализовано в master (A-81, ADR-0012)

- [x] **A-81 приём вызова по SIP** — `sip/` пакет (14 модулей), сервисы `answer`/`hangup`, модель **register-on-ring** (ADR-0012): mint → REGISTER → held-INVITE → 100 Trying → по «Ответить» `200 OK` → RTP-latching. Сброс с панели → SIP `CANCEL` → мгновенный dismiss.
- [x] **Downlink-аудио (слышать гостя)** — `sip/bridge.py` `AudioBridge`: G.711-кадры → ffmpeg → mpegts/aac → HTTP-сервер → go2rtc → HA-native WebRTC.
- [x] **Показ экрана вызова** — `call_camera.py` `ElektronnyGorodCallCamera`: camera-сущность `camera.intercom_call` с видео домофона + звуком гостя инлайн через HA-native WebRTC (4G ok, go2rtc в LAN). `stream_source()` собирает свежий `eg_intercom_call`.

### Реализовано в master (A-85 — uplink-микрофон, ADR-0013)

- [x] **A-85 Uplink (микрофон → домофон)** — механизм **#1 (HA WebSocket binary-audio, ADR-0013)**: своя Lovelace-карта `getUserMedia` → Int16 PCM по авторизованному HA-WebSocket (`elektronny_gorod/intercom_uplink`) → `DoorbellCallController.feed_uplink` → `UplinkSink` (resample 8к → G.711) → `SipManager.uplink_provider` → дрейф-компенсированный RTP-uplink в домофон. **Без go2rtc/TURN/новых зависимостей** (`audioop-lts` уже есть). Дрейф-фикс `sip/rtp.py:run_uplink` (наивный `asyncio.sleep(0.02)` копил ~12% дрейфа → drop-кадры). **Live-прод 2026-06-24** (микрофон браузера дошёл до домофона). Файлы: `uplink_ws.py`, `sip/uplink.py`, `www/eg-intercom-mic-card.js`.
- [x] **Варианты #2/#3/#4 эмпирически отвергнуты** (не догадки): #2 go2rtc WHIP-pull (нужен стрим-таргет/yaml + TURN на 4G), #3 go2rtc exec-backchannel (`exec:#backchannel=1` заблокирован через REST на Frigate-go2rtc + upstream-баги + TURN), #4 aiortc (конфликт `av<17` vs HA `av==17.0.1`, нет колёс armv7l). Подробности — [ADR-0013](decisions/0013-uplink-mic-transport.md) + research FINDINGS §D-audio-variants.

### Экран вызова: UI + видео-надёжность + мульти-вызов (PR #68 + PR #69 merged)

- [x] **feat/intercom-call-ui (merged PR #68):** карточка `eg-intercom-call-card` (UI + i18n ru/en по `hass.locale.language`), mic-фикс (auto-start every call + разный текст баннера), call-camera fixes — снапшот + `available`-only-during-call (2a), не отдавать мёртвый URL (2b), state-write на смену фазы (регресс 2a), cross-call guard (чужой `ended` не рвёт активный вызов), anti-delay warm-up стрима на answer, ring/idle watchdog (A-87). Три исходных UI-замечания закрыты (слайдер / микрофон / видео рендерится).

- [x] **Фаза A — видео anti-churn ([A-88](audit/project-audit.md), merged PR #69).** Видео вызова = copy с общей forpost-камеры (SIP несёт только аудио); при нескольких клиентах (ноут+телефон, ringing+вызов) пересборка одноразового operator-URL рвёт общий продюсер → у части клиентов видео пусто + задержка + вечные 404 после звонка. Фикс: сборка стрима **один раз на звонок**, все клиенты делят один продюсер, только PATCH (не PUT), teardown стрима+worker на завершении. Осталась эксплуатационная проверка двумя клиентами.
- [x] **Фаза B — мульти-вызов ([A-89](audit/project-audit.md), merged PR #69).** Смена **звонящего домофона**: новый `ring` во время held (не answered) снимает старый held и переключается на новый (не одновременные разговоры). Различать holding vs in_call в ring-guard.

### Будущие фичи (вне scope v1)

- [ ] **Slice 2b (uplink polish)** — явная `stop`-команда (slot-leak handler при многократном toggle, S-UP-02), hands-free (непрерывный поток, джиттер-буфер, UX mic-toggle).
- [ ] **Дом.ру-вариант** события вызова — Huawei Push / HMS (другой канал).
- [ ] **Разговор через Яндекс Станцию (идея, отложено 2026-10-26).** Микрофон Станции в HA не отдаётся, поэтому uplink через неё напрямую невозможен. Варианты на обдумывание: быстрые голосовые ответы гостю (сценарий Алисы → сервис интеграции → TTS → uplink → опционально открыть и `BYE`); звук со Станции через режим радионяни. Зависит от сброса вызова по [A-120](audit/project-audit.md).

### Не блокирующие основной scope

- **A-47** STOMP — остаётся **P3 / skip**. Backend feature-flag null для ЭГ абонентов. Реализация только если backend когда-нибудь включит STOMP для нашей аудитории — пересмотр.
- **A-49** SIP — остаётся **P3 future**. Только для full intercom-call feature (RTP audio в HA) — отдельная итерация.

### Ожидаемые исходы research

| Outcome | Latency | Сложность реализации | Зависимости |
|---|---|---|---|
| FCM mimicry работает | sub-second | средне-высоко | Python firebase lib, APK config |
| FCM mimicry не работает | — | — | fallback → polling |
| Polling-only | 15-30s | низко | aiohttp (уже есть) |

**Quality gates passed (итерация):** `READY_FOR_RELEASE` + Silver IQS + working real-time event entity (path TBD после ADR).

## Подъём минимальной HA до 2026.12.0 — в 5.0, отдельным PR

**Revised 2026-11-30 (решение владельца):** минимум поднимается сразу до финального HA 2026.12.0 в самом 5.0, чтобы в мажорный релиз не попал совместимый legacy; `ha-expert` рекомендовал оставить 2026.8.1, владелец решил иначе — 5.0 и так ломающий. Делается отдельным PR после этого, когда выйдут HA 2026.12.0 и PHC под него. До того совместимость с 2026.11 и 2026.12 закрыта правками, работающими на всех линиях ([A-147](audit/project-audit.md#a-147-deviceinfo-стал-dataclass-в-ha-202611-доступ-ключом-устарел-в-202612)..[A-149](audit/project-audit.md#a-149-имя-оператора-не-строкой-роняло-сущности-устройства)). В PR подъёма также: `hacs.json`, README, сайт и BREAKING-строка CHANGELOG; CI-матрица на PHC под 2026.12; удаление устаревшей ветки повторного добавления той же учётной записи в обход reauth (остаток S-14) и локального перевода `reauth_successful`. Миграции данных пользователей (`async_migrate_entry`, `entity_migration.py`) остаются — это путь апгрейда со старых версий интеграции, а не совместимость со старым ядром.

**Revised 2026-12-03 (HA 2026.12.0 вышел):** PHC под 2026.12 не вышел, и владелец решил не ждать его: CI ставит ядро 2026.12.0 поверх последней сборки PHC с двумя обходами импорта её плагина; с выходом PHC под 2026.12 обход удаляется ([`testing/strategy.md`](testing/strategy.md)). Минимум и проверяемая версия совпадают, поэтому матрицы в CI больше нет. Slice B — `hacs.json`, README, сайт, CHANGELOG, CI — в ревью вместе со slice A в ветке `feat/ha-2026-12-minimum-r2` (перебазирована на `master` после PR #118).

- [x] Переход на `import probatio` (slice A, `21de7fd`) и удаление CI-стаба `typings/voluptuous/__init__.pyi` (slice B, `85d1319`) — в 5.0.0 ([PR #122](https://github.com/gentslava/domru-elektronny-gorod/pull/122), merge `0348020`) ([A-140](audit/project-audit.md#a-140-current-плечо-ci-ставило-бету-ha-тесты-remux-пропускались)).
- [x] `config_entry_id` в `ir.async_create_issue` для FCM-issue — slice A (`a071a78`), в 5.0.0 ([A-150](audit/project-audit.md#a-150-изменения-ядра-202611-и-202612-отложенные-до-подъёма-минимума)).
- [x] Атрибуты `DeviceInfo` вместо конструктора-совместимости и фикстуры `device_info_fields` в тестах — slice A (`10e09c8`, включая камеры соседних подъездов из PR #118), в 5.0.0 (A-147).
- [x] Остальное из [A-150](audit/project-audit.md#a-150-изменения-ядра-202611-и-202612-отложенные-до-подъёма-минимума): `ConfigEntryError` на unload, `UpdateFailedUnreachable`, удаление ветки повторного добавления (S-14) — slice A, в 5.0.0.
- [x] `categories` и `connectivity` в manifest — в 5.0.0.
- [x] Предупреждения моков FCM в тестах — не воспроизводятся, [A-150](audit/project-audit.md#a-150-изменения-ядра-202611-и-202612-отложенные-до-подъёма-минимума) закрыт.
- [ ] Встроенная кнопка разговора ядра — в 5.1, см. ниже.
- [x] Slice B — минимум `2026.12.0` в `hacs.json`, README, сайте, AGENTS.md и BREAKING-строке CHANGELOG (`2851410`); CI на одном ядре HA 2026.12.0 поверх PHC (`85d1319`) — в 5.0.0 ([PR #122](https://github.com/gentslava/domru-elektronny-gorod/pull/122), merge `0348020`).
- [ ] Переход CI на PHC под 2026.12, когда он выйдет: удалить `HA_VERSION`, установку ядра поверх PHC и обход импорта в CI и runbook ([`testing/strategy.md`](testing/strategy.md)).

## Имя «Дом.ру и Электронный город» — в 5.0, репозиторий — после релиза

Решение владельца 2026-12-06, [ADR-0017](decisions/0017-project-name-domru-elektronny-gorod.md): интеграция везде называется «Дом.ру и Электронный город» — в HA, HACS, «Мультимедиа», README и на сайте; домен `elektronny_gorod` не меняется. Репозиторий владелец переименовывает в `domru-elektronny-gorod` после выхода 5.0 по чек-листу ADR.

- [x] Отображаемое имя в коде, переводах, README, на сайте и в blueprints.
- [x] Производитель устройств — оператор адреса по `place.operatorId`: «Дом.ру» или «Электронный город».
- [x] PR с именем влить непосредственно перед тегом 5.0 — [PR #125](https://github.com/gentslava/domru-elektronny-gorod/pull/125), merge `187d970`.
- [x] Репозиторий переименован в `domru-elektronny-gorod`; ссылки, адрес сайта и переадресации старых адресов — сделаны.
- [ ] После релиза — PR в `hacs/default` открыт ([#15842](https://github.com/hacs/default/pull/15842)), ждёт мейнтейнеров; `git remote set-url` в клонах сделан; осталось подтвердить корень хоста в Google Search Console (чек-лист ADR-0017).
- [ ] Bridge: имя образа и App по §4 ADR-0017 до первой публикации; GitHub Releases для Bridge в этом репозитории не выпускаются.

## 5.1 — «Работоспособность» без ложных проблем и встроенный two-way audio

Отдельного 5.0.1 не будет: всё ниже выходит одним релизом 5.1. Релиз ждёт выхода two-way audio ядра из Labs.

**Revised 2026-12-07 (решение владельца):** каждый пункт — отдельный PR. Владелец проверяет каждый на своей установке, PR вливаются по очереди, а релиз — отдельным шагом после всех. Встроенную кнопку разговора готовим заранее и проверяем с включённым Labs, но держим отдельными PR. Если ядро отложит выход из Labs или изменит контракт, остальное не ждёт: A-154 доделаем позже.

1. [ ] [PR #131](https://github.com/gentslava/domru-elektronny-gorod/pull/131): запись Дом.ру представляется «Умным Дом.ру», приглашение в дом для Дом.ру (A-156, A-93). Ревью закрыты, ждёт живой проверки владельца на договоре Дом.ру.
2. [ ] «Работоспособность», часть 1 — [A-155](audit/project-audit.md#a-155-работоспособность-интеграции-в-ha-202612-показывает-штатные-состояния-как-проблему). `days_to_block` со значением `unknown` вместо недоступности; WARNING без совета про учётные данные после `preload_timeout` и других сбоев источника.
3. [ ] «Работоспособность», часть 2 — A-155. Состояние камеры вызова вне звонка, которое не считается недоступностью и не запускает Stream worker; вместе с ним меняется признак карточки вызова. Сначала решение `ha-expert`.
4. [ ] Встроенная кнопка разговора ядра на `camera.intercom_call` — [A-154](audit/project-audit.md#a-154-встроенный-two-way-audio-камеры-ядра-как-замена-своего-микрофона). Сначала прототип: обратный канал WebRTC через go2rtc до SIP uplink и сравнение с каналом ADR-0013. Затем PR и правка ADR-0013. План утверждён 2026-12-08: [`2026-12-07-a154-native-talk.md`](plans/2026-12-07-a154-native-talk.md) — свой RTSP-backchannel приёмник, CI-проверка с настоящим go2rtc 1.9.15 и 1.10.0; одновременная передача с нескольких устройств не поддерживается, отдельного PR под арбитраж микрофона нет.
5. [ ] Релиз 5.1: `release-check`, CHANGELOG, заметки. Тег — только по команде владельца.

Вне 5.1: переход CI на PHC под 2026.12, когда он выйдет; A-21 (retry); полевые проверки A-120, A-124, A-118/A-84.

## Принципы

1. **Не «улучшать всё сразу».** Один PR — одна задача с конкретным acceptance.
2. **Каждая задача ссылается на находку.** Если не можешь найти A-NN в [`audit/project-audit.md`](audit/project-audit.md) — задача не готова к работе.
3. **ADR — для решений, которые сложно откатить.** Не для каждого фикса.
4. **Test-first** для нового кода. Реальные тесты, не stub-ы.
5. **Security gate всегда обязателен** для diff, который трогает `http.py`, `config_flow.py:logging`, `helpers.py`.

## Зависимости между задачами

```text
A-05 (shared ClientSession)
  └── требует hass прокинут через API/coordinator
       └── A-08 (update_interval) и A-09 (CoordinatorEntity) станут проще

A-09 (CoordinatorEntity)
  └── требует A-08 (update_interval) — иначе entity не получают тиков

A-22 (auto-refresh)
  └── требует A-05 (shared session) и A-19 (узкие exceptions)

A-25 (native reauth) и A-26 (reconfigure)
  └── требуют пересборку config_flow.py — параллельно не делать с A-08

Tests
  └── требуют A-07 (удаление stub) до начала
```

## Sequence: ADR хронология

| ADR # | Тема | Когда |
|---|---|---|
| 0001 | Принятие AIDD MVP | конец Итерации 1 |
| 0002 | Переход на CoordinatorEntity + update_interval | начало Итерации 2 |
| 0003 | Стратегия `iot_class` и polling | начало Итерации 2 |
| 0004 | Token redaction strategy | начало Итерации 1 (post-factum для уже сделанных правок) |
| 0005 | Lock vs Button для домофона | Итерация 3 |
| 0006 | Mirror application behavior | accepted |
| 0007 | Stateful emulator baseline | accepted |
| 0008 | Shared aiohttp ClientSession | Итерация 2 |
| 0009 | Camera stream auto-recovery (operator session TTL) | accepted (3.3.0) |
| 0010 | AIDD state-management + reconciliation findings↔git | accepted (3.3.0) |
| 0011 | Realtime-канал события вызова: приём FCM in-HA | accepted (Итерация 4) |
| 0012 | Register-on-ring (held-short-window) для приёма вызова | accepted (feat/intercom-two-way-audio) |
| 0013 | Транспорт uplink-микрофона — HA WebSocket binary-audio (#1) | accepted (feat/intercom-uplink-mic) |
| 0017 | Имя проекта «Дом.ру и Электронный город», репозиторий `domru-elektronny-gorod` | accepted (5.0) |

## Risks

| Риск | Mitigation |
|---|---|
| Серверное API оператора может молча сломаться | golden vectors в test_helpers; smoke-тест на dev-машине |
| `pytest-homeassistant-custom-component` несовместим с min HA | matrix в python-tests.yaml |
| Breaking changes в config-flow ломают существующие entries | миграции; reauth-flow покрывает большинство кейсов |
| Lock → Button breaking change | оставить старый lock.py через несколько релизов как deprecated |

## Next reading

- For findings: `audit/project-audit.md`
- For security details: `audit/security.md`
- For QS targets: `architecture/quality-scale.md`
- For test plan: `testing/strategy.md`
- For workflow: `../workflow.md`
- For gates: `aidd/quality-gates.md`
