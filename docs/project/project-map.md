Status: Active Owner: Project Cartographer Agent Last reviewed: 2026-12-08 (ADR-0018: downlink_ws.py, test_downlink_ws.py; 2026-12-01: #117: response_schema.py, neighbor camera tests; 2026-11-26: A-92 HTTP, diagnostics and tests)

Source files:
- `custom_components/elektronny_gorod/**`
- `tests/**`
- `frontend/**`, `website/**`
- `.github/workflows/**`
- `.agents/**`, `.claude/**`, `.codex/**`, `.cursor/**`
- `manifest.json`, `hacs.json`, `info.md`

Related docs:
- `source-of-truth.md`
- `architecture/overview.md`
- `ha-compatibility.md`
- `project-audit.md`

Used by agents:
- Все агенты — обязательное чтение

Quality gates:
- PROJECT_MAP_READY

---

# Project Map

Карта всех ключевых файлов проекта, их назначения и evidence.

## Тип проекта

**Home Assistant custom integration** (`integration_type: hub` — зафиксирован в manifest и соответствует модели «одна config entry → несколько устройств»).

- Distribution: **HACS** (см. [`../../hacs.json`](../../hacs.json)).
- Установка: HACS Repository → restart HA → UI config flow.
- Domain: `elektronny_gorod`.
- Версия — в [`manifest.json`](../../custom_components/elektronny_gorod/manifest.json) (поле `version`). В этом документе не фиксируется.

## Структура

```
elektronny-gorod/
├── AGENTS.md                      ← cross-tool agent contract
├── CLAUDE.md                      ← Claude Code adapter
├── conventions.md                 ← code conventions
├── workflow.md                    ← процесс
├── LICENSE                        ← MIT
├── README.md                      ← пользовательская документация (RU)
├── README.en_EN.md                ← пользовательская документация (EN)
├── info.md                        ← краткий английский обзор (HACS его не показывает)
├── hacs.json                      ← HACS manifest
├── pyrightconfig.json             ← статический анализ: scope, подавления, интерпретатор
│
├── custom_components/elektronny_gorod/
│   ├── manifest.json              ← HA integration manifest
│   ├── __init__.py                ← entry points + миграции
│   ├── config_flow.py             ← ConfigFlow + OptionsFlow
│   ├── coordinator.py             ← DataUpdateCoordinator
│   ├── api.py                     ← REST API клиент
│   ├── http.py                    ← низкоуровневый HTTP
│   ├── _logging.py                ← redact() + SENSITIVE_KEYS (ADR-0004)
│   ├── camera.py                  ← Camera platform + A-71 recovery triggers
│   ├── stream_manager.py          ← owner eg_<id>: refresh/preload/reconcile
│   ├── lock.py                    ← Lock platform
│   ├── sensor.py                  ← financial/call-state + RTSP diagnostics
│   ├── binary_sensor.py           ← account_blocked platform
│   ├── switch.py                  ← DND switches platform
│   ├── event.py                   ← doorbell call event platform (ADR-0011)
│   ├── history.py                 ← durable REST history: baseline, dedup, Store lifecycle
│   ├── history_ws.py              ← read-only account/per-device browse старых call events
│   ├── fcm.py                     ← FCM listener для события вызова (ADR-0011)
│   ├── sip/                       ← SIP-стек two-way audio, 14 модулей (A-81 + A-85 uplink; ADR-0012/0013)
│   │   ├── __init__.py
│   │   ├── audio.py               ← G.711 ↔ PCM
│   │   ├── stun.py                ← STUN parse / keepalive
│   │   ├── digest.py              ← Digest MD5 (RFC 2617)
│   │   ├── sdp.py                 ← parse offer + build G.711 answer
│   │   ├── message.py             ← SIP parse (multi-Via / Record-Route)
│   │   ├── dialog.py              ← DialogState + 200 OK + BYE
│   │   ├── register.py            ← REGISTER + проприетарные push-params
│   │   ├── rtp.py                 ← RTP G.711 latching
│   │   ├── protocol.py            ← asyncio SIP-транспорт
│   │   ├── manager.py             ← SipManager (фасад)
│   │   ├── bridge.py              ← AudioBridge: G.711 → ffmpeg → mpegts/aac → HTTP
│   │   ├── uplink.py              ← UplinkSink: микрофон-PCM → G.711-кадры (ADR-0013)
│   │   ├── test_call_peer.py      ← TestCallPeer: учебный «домофон» внутри HA (голос гостя ↔ downlink/uplink контроллера)
│   │   └── call_controller.py     ← DoorbellCallController: трекинг FCM-вызова + answer/hangup + UplinkSink
│   ├── uplink_ws.py               ← WS-команда intercom_uplink: микрофон → SIP-uplink (ADR-0013)
│   ├── downlink_ws.py             ← WS-команда intercom_downlink: голос гостя → карточка вызова (ADR-0018)
│   ├── test_call_ws.py            ← 5 WS-команд гостя учебного вызова (только админ)
│   ├── call_stream_barrier.py     ← CallStreamCleanup: учёт операций, способных удалить общий стрим вызова go2rtc
│   ├── www/                       ← static Lovelace-ресурсы (зарегистрированы из uplink_ws.py)
│   │   ├── eg-intercom-mic-card.js ← карта микрофона домофона: getUserMedia → HA-WS (ADR-0013)
│   │   └── eg-intercom-call-card.js ← общий bundle экрана вызова и history card
│   ├── services.yaml              ← сервисы answer / hangup (A-81)
│   ├── go2rtc.py                  ← validation/audio + stream/preload client
│   ├── device.py                  ← иерархия устройств: адрес как родитель (via_device_id)
│   ├── entity_migration.py        ← стабильные unique_id + registry migration
│   ├── diagnostics.py             ← redact-нутая diagnostics-выгрузка (S-08)
│   ├── response_schema.py         ← обезличенная схема ответа оператора для diagnostics (#117)
│   ├── helpers.py                 ← utils + auth crypto
│   ├── user_agent.py              ← эмуляция Android-клиента
│   ├── time.py                    ← timestamp helpers
│   ├── const.py                   ← константы
│   ├── strings.json               ← UI-строки
│   └── translations/
│       ├── ru.json
│       └── en.json
│
├── tests/                          ← pytest suite (PHC-based, зелёный)
│   ├── conftest.py
│   └── …                          ← см. таблицу тестов ниже
│
├── frontend/                       ← исходники и Vitest production Lovelace bundle
├── website/                        ← продуктовый сайт: Vite, Vitest, GitHub Pages
│   ├── index.html                  ← SEO/контент и JSON-LD version
│   ├── src/data/project.ts         ← ссылки, версия, entity/service constants
│   ├── test/                       ← compat/wizard/scenario/automation tests
│   └── docs/                       ← concept/sync/deploy/design audit
│
├── .github/workflows/
│   ├── hassfest.yaml              ← manifest validation
│   ├── hacs.yaml                  ← HACS validation
│   ├── python-tests.yaml           ← pytest matrix min/current HA + job pyright
│   ├── release.yaml               ← release zip + auto-commit (на event release)
│   ├── prerelease.yaml            ← PR pre-release: сборка zip в артефакт (pull_request)
│   ├── prerelease-publish.yaml    ← публикация pre-release `pr-N` (workflow_run)
│   ├── prerelease-cleanup.yaml    ← удаление pre-release при закрытии PR
│   ├── website.yml                ← build + деплой сайта в корень gh-pages
│   └── website-preview.yml        ← предпросмотр сайта PR в gh-pages/pr-preview/pr-N/
│
├── .agents/                       ← canonical cross-tool contracts
│   ├── roles/                     ← полные role contracts
│   ├── rules/                     ← полные engineering/process rules
│   ├── commands/                  ← полные operational procedures
│   └── hooks/                     ← реализации executable gates
│
├── .claude/                       ← Claude discovery/settings adapters
├── .codex/                        ← Codex agent/hook adapters
├── .cursor/rules/                 ← Cursor scope adapters
├── .github/copilot-instructions.md ← Copilot adapter
│
└── docs/                          ← AIDD-документация (см. ниже)
```

## Ключевые файлы

### Метаданные и публикация

| Файл | Назначение | Evidence |
|---|---|---|
| [`manifest.json`](../../custom_components/elektronny_gorod/manifest.json) | HA integration manifest: domain, version, iot_class, config_flow | поля JSON; версия обновляется release workflow |
| [`hacs.json`](../../hacs.json) | HACS publishing: min HA version, zip release, country=RU | строки 1-7 |
| [`info.md`](../../info.md) | краткий английский обзор возможностей и настройки со ссылками на README и release notes; текущий HACS его не показывает, карточка репозитория в HACS рендерит `README.md` | — |
| [`README.md`](../../README.md) / [`README.en_EN.md`](../../README.en_EN.md) | полная пользовательская документация RU/EN | — |
| [`website/`](../../website/) | статический продуктовый сайт; версия/release links синхронизируются по `website/docs/sync.md` | `index.html`, `src/data/project.ts` |
| [`LICENSE`](../../LICENSE) | MIT | — |

### Entry points

| Файл | Назначение | Evidence |
|---|---|---|
| [`__init__.py`](../../custom_components/elektronny_gorod/__init__.py) | `async_setup_entry` (включая lifecycle `HistoryManager` и старт `DoorbellFcmListener` — ADR-0011), `async_unload_entry`, `async_migrate_entry` (v1→2→3) | — |
| [`PLATFORMS`](../../custom_components/elektronny_gorod/__init__.py) | BINARY_SENSOR, CAMERA, EVENT, LOCK, SENSOR, SWITCH | — |

### Config flow

| Файл | Назначение | Evidence |
|---|---|---|
| [`config_flow.py`](../../custom_components/elektronny_gorod/config_flow.py) | ConfigFlow v3: user → (password \| contract → sms) → go2rtc_menu → CREATE_ENTRY. Optional credentials + default-off external RTSP flags. | — |
| [`config_flow.py`](../../custom_components/elektronny_gorod/config_flow.py) | OptionsFlow: go2rtc, credentials, `go2rtc_keep_warm` + dependent `go2rtc_keep_warm_hidden` | `OptionsFlowHandler.async_step_init` |

### Бизнес-логика

| Файл | Назначение | Особенности |
|---|---|---|
| [`coordinator.py`](../../custom_components/elektronny_gorod/coordinator.py) | `DataUpdateCoordinator` | `update_interval=5min`, `_async_update_data` → `{places, balances, cameras, locks}` (ADR-0002); камеры из домофонов, соседних подъездов (`screen-sections`, #117), `cameras` и `public/cameras` с рангом дублей intercom > place > public > neighbor |
| [`api.py`](../../custom_components/elektronny_gorod/api.py) | REST endpoints: auth, profile, places, access controls, cameras, locks, balance, screens, finance, sanitized history DTO (`query_events`, `query_camera_events`), push-registration, SIP credentials, home invite (`create_home_invite`), temporary access `mh-temp-pass` (`query_temp_access_ttls`/`_controls`, `query_temp_passes`, `create_temp_pass`, `delete_temp_pass`, A-118) | использует shared `HTTP` (ADR-0008); history parsers не сохраняют backend `message`; ссылка временного доступа (`sharedLinkMessage`) под редакцией |
| [`http.py`](../../custom_components/elektronny_gorod/http.py) | низкоуровневый HTTP | shared `async_get_clientsession(hass)` (ADR-0008); per-request copy headers; Bearer не шлётся на `/auth/*`; `redact_path()` в error log; распознавание ServicePipe/WAF block (`ServicePipeBlockError`, bounded read ≤64 KiB, `redact_request_id`, A-92) |
| [`device.py`](../../custom_components/elektronny_gorod/device.py) | иерархия устройств | адрес регистрируется до forward-а платформ; `place_device_id` читает id из реестра со scope по entry; связь с адресом передаётся в конструктор `DeviceInfo` и пропускается вместо `None`, иначе связь стёрлась бы; производитель — оператор адреса по `place.operatorId` (`place_manufacturer`, ADR-0017) |
| [`history.py`](../../custom_components/elektronny_gorod/history.py) | отдельный polling durable history | silent page-0 baseline per source; bounded ID dedup в HA `Store`; entry-scoped dispatcher; 5-minute interval; camera polling только для enabled motion-history entities; partial failure isolation |
| [`history_ws.py`](../../custom_components/elektronny_gorod/history_ws.py) | read-only WebSocket browse старых вызовов | `elektronny_gorod/history`; проверка `POLICY_READ`; place entity охватывает access controls одного места, per-device entity — один access control; page `0..100`; безопасные source metadata |

### Платформы (entity)

| Файл | Платформа | Особенности |
|---|---|---|
| [`camera.py`](../../custom_components/elektronny_gorod/camera.py) | `camera` | `CoordinatorEntity`, stable `unique_id=elektronny_gorod_camera_{id}`, STREAM; HA-open и A-71 recovery делегируют operator-camera writes в per-entry manager |
| [`lock.py`](../../custom_components/elektronny_gorod/lock.py) | `lock` | `CoordinatorEntity`, stable `unique_id=elektronny_gorod_lock_{place}_{ac}_{eid\|main}`, synthetic state через `async_call_later` (без блокировки event loop); успешный `unlock` шлёт `SIGNAL_DOOR_OPENED` — контроллер вызова гасит звонок той же панели (A-120) |
| [`sensor.py`](../../custom_components/elektronny_gorod/sensor.py) | `sensor` | balance, days-to-block, call-state и diagnostic `go2rtc_rtsp_urls`: eligible/present/preloaded/active/fresh count и credential-free URL |
| [`switch.py`](../../custom_components/elektronny_gorod/switch.py) | `switch` | Do Not Disturb (mirror «Мой Дом» → Настройки → Уведомления). 3 entity per place: master `dnd_root` + 2 dependent (`dnd_intercom_calls`, `dnd_management_company_calls`). Dependent `_attr_available = root.status` — HA нативно красит серым при master OFF |
| [`binary_sensor.py`](../../custom_components/elektronny_gorod/binary_sensor.py) | `binary_sensor` | `blocked` (A-57): `device_class=PROBLEM`, `True` когда `blocked=True` в `/finance`. Реюзает balance device через identifier `(DOMAIN, place_{id})` |
| [`event.py`](../../custom_components/elektronny_gorod/event.py) | `event` | Realtime doorbell `ring`/`ended` (ADR-0011) плюс durable `call_accepted`/`call_missed` per place и per access control, а также disabled-by-default `motion` per intercom/public camera. Place-history привязана к устройству адреса; default entity ID содержит account/place IDs. History dispatcher изолирован по config entry и маршрутизируется по place/source ID; state attributes заданы allowlist без backend message |

### Внешние интеграции

| Файл | Назначение |
|---|---|
| [`go2rtc.py`](../../custom_components/elektronny_gorod/go2rtc.py) | `Go2RtcClient`: sanitized stream list/get/PATCH/DELETE, preload list/enable/disable, producer health, transport-config identity + credential-aware RTSP URL; raw producer source отбрасывается; validation/audio helpers — отдельные границы |
| [`stream_manager.py`](../../custom_components/elektronny_gorod/stream_manager.py) | Один `CameraStreamManager` per entry: background/on-demand gates, per-camera refresh dedup, in-place policy update, 28:30 PATCH, retry, one-minute stream/preload/producer reconcile и unload quiescence ([ADR-0014](../decisions/0014-go2rtc-stream-manager.md)) |
| [`fcm.py`](../../custom_components/elektronny_gorod/fcm.py) | `DoorbellFcmListener` (ADR-0011): FCM register/bind/MTalk → `CALL_INCOMING` / `CALL_END_ANSWERED_MOBILE` → `SIGNAL_DOORBELL`. Весь флоу под graceful degradation; per-entry circuit breaker ограничивает fatal reconnect-loop, делает capped probes 15m/1h/6h/24h и ведёт persistent Repairs issue. Startup/watchdog/unload сериализованы; используется shared HA session; pre-start client не получает несовместимый `stop()`, а failed stop started-client сохраняет ссылку и блокирует replacement при unload. Owner claim/start выполняются после последнего fallible setup-await; surviving owner не заменяется, а entry загружается без realtime FCM и без setup-retry loop. Removal после failed unload повторяет stop; repeated failure сохраняет owner и требует restart. FCM-creds персистятся в `entry.data`, recovery-state — только in-memory |

### SIP / two-way audio (приём вызова + показ экрана)

Пакет `sip/` — двусторонняя связь (A-81 приём + downlink, A-85 uplink-микрофон, [call-answer-model](../features/intercom-two-way-audio/call-answer-model.md)). Модель **register-on-ring (held-short-window, ADR-0012)**: на FCM `CALL_INCOMING` — сразу `mint → REGISTER → 100 Trying` (hold), по «Ответить» — `200 OK` на held-INVITE + RTP-latching. Сброс с панели приходит как SIP `CANCEL` → мгновенный dismiss экрана. Отбой (`hangup`) и успешное открытие двери той же панели гасят вызов на панели через `SipManager.async_end`: держимый — `200 OK` → `ACK` → `BYE`, активный — `BYE` (A-120); выгрузка, FCM `ended`, hold-таймаут и смена звонящего отпускают вызов тихо. `DoorbellCallController` в `hass.data`, сервисы `answer` / `hangup`. Микрофон (говорить гостю) — `uplink_ws.py` WS-команда `intercom_uplink` → `UplinkSink` → uplink-RTP (ADR-0013). Экран вызова `/doorbell-call/call` собирается из blueprints `doorbell_call_notify` (на дверь) + `doorbell_screen_controller` (на систему) + хелперов + dashboard-примера — гайд [call-screen-setup](../features/intercom-two-way-audio/call-screen-setup.md).

Показ экрана вызова — `call_camera.py`: camera-сущность `camera.intercom_call` показывает активный вызов **видео + звук гостя** через HA-native WebRTC (go2rtc в LAN, 4G без экспозиции). `eg_intercom_call` собирается один раз на вызов, конкурентные первые открытия дедуплицируются, видео переиспользует живой общий producer `eg_<camera_id>`, а на terminal-state стрим удаляется. Вне вызова → `None`.

| Файл | Назначение |
|---|---|
| [`sip/call_controller.py`](../../custom_components/elektronny_gorod/sip/call_controller.py) | `DoorbellCallController` — HA-glue: трекинг FCM-вызова по `Call-ID`, register/hold/answer/hangup, смена нового звонящего во время held, FCM-ended guard для живого разговора; `handle_door_opened` (`SIGNAL_DOOR_OPENED`) гасит вызов своей панели и не трогает вызов, сменившийся за время ожидания лока; дубль `ring` снимаемого вызова игнорируется (A-120); lifecycle `AudioBridge` + `UplinkSink`; `active_call_media()` → camera_id + bridge |
| [`sip/uplink.py`](../../custom_components/elektronny_gorod/sip/uplink.py) | `UplinkSink` — микрофон-PCM → resample 8к → G.711-кадры + джиттер-буфер; `next_frame()` для `SipManager.uplink_provider` (ADR-0013) |
| [`sip/manager.py`](../../custom_components/elektronny_gorod/sip/manager.py) | `SipManager` — фасад: stock-profile `register_and_hold`, `accept`, fallback register-on-answer с тем же `Call-ID`/FCM profile, `async_hangup` (тихий release), `async_end` (держимый: `200 OK` → ожидание `ACK` с повтором `200 OK` T1/удвоение до `ACK_TIMEOUT` → `BYE`; активный: `BYE`), `detach`, `on_downlink` |
| [`sip/protocol.py`](../../custom_components/elektronny_gorod/sip/protocol.py) | asyncio SIP-транспорт (UDP); на held-INVITE немедленно шлёт `100 Trying`; разделяет `CANCEL` → `487` + dismiss (после нашего `200 OK` — без `487`) / `BYE` → on_bye; `ACK` с Call-ID нашего диалога подтверждает `200 OK`, `resend_answer` повторяет его до `ACK` |
| [`sip/register.py`](../../custom_components/elektronny_gorod/sip/register.py) | REGISTER штатного профиля: Expires=30, `Call-Id` из FCM, `Accept: application/sdp`, проприетарные push-params в Contact URI без лишнего `transport` parameter |
| [`sip/dialog.py`](../../custom_components/elektronny_gorod/sip/dialog.py) | `DialogState` + build 200 OK (эхо Via/Record-Route) + BYE |
| [`sip/message.py`](../../custom_components/elektronny_gorod/sip/message.py) | SIP message parse (multi-Via / Record-Route) |
| [`sip/sdp.py`](../../custom_components/elektronny_gorod/sip/sdp.py) | parse INVITE-offer + build G.711 answer (локальный адрес, без STUN/ICE) |
| [`sip/rtp.py`](../../custom_components/elektronny_gorod/sip/rtp.py) | RTP G.711 latching (uplink-first → downlink) |
| [`sip/digest.py`](../../custom_components/elektronny_gorod/sip/digest.py) | Digest MD5 non-qop (RFC 2617) |
| [`sip/stun.py`](../../custom_components/elektronny_gorod/sip/stun.py) | STUN parse / keepalive (20B бинарь) |
| [`sip/audio.py`](../../custom_components/elektronny_gorod/sip/audio.py) | G.711 PCMU/PCMA ↔ PCM |
| [`sip/bridge.py`](../../custom_components/elektronny_gorod/sip/bridge.py) | `AudioBridge` — downlink G.711-кадры → ffmpeg → mpegts/aac → персистентный HTTP-сервер на порту от ОС (A-160), рассылка только целыми TS-пакетами → go2rtc читает `http://` нативно (A-157); keepalive-тишина; `detect_lan_ip()` |
| [`call_camera.py`](../../custom_components/elektronny_gorod/call_camera.py) | `ElektronnyGorodCallCamera` — camera-сущность `camera.intercom_call`; one-build-per-call + in-flight dedup, reuse живого `eg_<id>` producer, teardown `eg_intercom_call` на terminal-state; вне вызова → `None` |
| [`uplink_ws.py`](../../custom_components/elektronny_gorod/uplink_ws.py) | WS-команда `elektronny_gorod/intercom_uplink` (`async_register_binary_handler`): микрофон из Lovelace-карты → `DoorbellCallController.feed_uplink`; static-регистрация JS-карты (`async_register_uplink_ws_command` / `async_register_uplink_card`, зовутся из `__init__.py`) (ADR-0013) |
| [`test_call_ws.py`](../../custom_components/elektronny_gorod/test_call_ws.py) | WS-команды гостя учебного вызова `elektronny_gorod/test_call/{start,resume,hangup,guest_mic,guest_audio}`, все `require_admin`: `start` — единственный способ создать вызов, допуск атомарен по всем записям; разрыв сокета снимает подписки, но не вызов; `resume` не создаёт новый. Дизайн — [`intercom-test-call/design.md`](../features/intercom-test-call/design.md), инструкция — [`test-call.md`](../features/intercom-two-way-audio/test-call.md) |
| [`sip/test_call_peer.py`](../../custom_components/elektronny_gorod/sip/test_call_peer.py) | `TestCallPeer` — учебный собеседник контроллера вместо `SipManager`: голос гостя через `UplinkSink` → G.711 в downlink, голос жителя из uplink раздаётся гостю кадрами 20 мс; панели и сети нет, голос не логируется |
| [`call_stream_barrier.py`](../../custom_components/elektronny_gorod/call_stream_barrier.py) | `CallStreamCleanup` — незавершённые операции, способные удалить общий стрим вызова `CALL_STREAM_NAME`: настоящий вызов перед публикацией стрима ждёт уборку учебного, учебный не стартует при занятом стриме |
| [`www/eg-intercom-mic-card.js`](../../custom_components/elektronny_gorod/www/eg-intercom-mic-card.js) | Lovelace-карта микрофона домофона: `getUserMedia` + AudioWorklet → Int16 PCM по авторизованному HA-WebSocket (ADR-0013) |
| [`downlink_ws.py`](../../custom_components/elektronny_gorod/downlink_ws.py) | WS-команда `elektronny_gorod/intercom_downlink`: подписчик — приёмник downlink `DoorbellCallController.add_downlink_sink`, пакеты по 2 кадра PCMU JSON-событием с base64, `ended` на конце разговора (`async_register_downlink_ws_command`, зовётся из `__init__.py`) (ADR-0018) |
| [`www/eg-intercom-call-card.js`](../../custom_components/elektronny_gorod/www/eg-intercom-call-card.js) | Общий собранный бандл `custom:eg-intercom-call-card` и `custom:eg-event-history-card` из `frontend/` (Lit+TS). Не редактировать вручную |
| [`frontend/`](../../frontend/) | Исходники карточек вызова и истории (Lit+TS, esbuild→`www/`, vitest). History UI объединяет несколько place feeds разных config entry, независимо листает их, фильтрует по составному device key, строго нормализует WS response и группирует строки по локальной дате |
| [`services.yaml`](../../custom_components/elektronny_gorod/services.yaml) | сервисы `answer` / `hangup` |

### Diagnostics / безопасность

| Файл | Назначение |
|---|---|
| [`_logging.py`](../../custom_components/elektronny_gorod/_logging.py) | `redact()` + `SENSITIVE_KEYS` + `redact_path()` (ADR-0004) |
| [`diagnostics.py`](../../custom_components/elektronny_gorod/diagnostics.py) | `async_get_config_entry_diagnostics` + `TO_REDACT` (S-08/S-16); coordinator-снимок = только счётчики, redacted `last_waf_block` и `screen_sections` (#117) |
| [`response_schema.py`](../../custom_components/elektronny_gorod/response_schema.py) | обезличенная схема `screen-sections` и `settings/screens` по местам для diagnostics и debug-лога (#117): ключи, типы, длины, признак совпадения со своими id; значений нет, кроме `bool`/`null` и перечислений оператора |

### Утилиты

| Файл | Назначение | Особенности |
|---|---|---|
| [`helpers.py`](../../custom_components/elektronny_gorod/helpers.py) | `dedupe_by_id`, `hash_password` (SHA1+base64), `hash_password_timestamp` (MD5 с reverse-engineered prefix/secret) | ⚠️ hardcoded «соль» |
| [`user_agent.py`](../../custom_components/elektronny_gorod/user_agent.py) | эмуляция Android (Pixel 6-10) — выбирается случайно | ⚠️ ToS-зона серого |
| [`time.py`](../../custom_components/elektronny_gorod/time.py) | timestamp для auth | UTC (A-31/A-117) |
| [`const.py`](../../custom_components/elektronny_gorod/const.py) | константы, APP_VERSION, ANDROID_DEVICES | — |

### Локализация

| Файл | Назначение |
|---|---|
| [`strings.json`](../../custom_components/elektronny_gorod/strings.json) | source UI-строк |
| [`translations/ru.json`](../../custom_components/elektronny_gorod/translations/ru.json) | RU |
| [`translations/en.json`](../../custom_components/elektronny_gorod/translations/en.json) | EN |

### Тесты

| Файл | Статус |
|---|---|
| [`tests/conftest.py`](../../tests/conftest.py) | fixtures + `enable_custom_integrations` auto-applied |
| [`tests/test_device_hierarchy.py`](../../tests/test_device_hierarchy.py) | адрес как родитель домофонов: привязка к своему месту при нескольких адресах, точка входа без камеры, перепривязка плоского устройства, entry-scoping и пропуск ключа при неизвестном адресе |
| [`tests/test_camera_discovery.py`](../../tests/test_camera_discovery.py) | позднее появление camera ID: добавление без reload, привязка к Intercom, дедупликация обновлений, hidden/disabled policy и снятие listener при unload |
| [`tests/test_entity_migration.py`](../../tests/test_entity_migration.py) | unit-тесты `_camera_new_uid`/`_lock_new_uid` + golden vector для `lock_unique_id` |
| [`tests/test_logging_redact.py`](../../tests/test_logging_redact.py) | unit-тесты `_logging.redact()` + `redact_path()` |
| [`tests/test_neighbor_cameras.py`](../../tests/test_neighbor_cameras.py) | камеры соседних подъездов (#117): сборка из `screen-sections`, фронт отказа, ранг дублей, скрытие, фоновая история, диагностика и сторож утечки значений |
| [`tests/test_neighbor_camera_entities.py`](../../tests/test_neighbor_camera_entities.py) | устройство соседа под адресом без замка и событий, позднее появление, `hidden_by`, архив и resolve клипа |
| [`tests/test_response_schema.py`](../../tests/test_response_schema.py) | края обезличенной схемы: дробные, ключи-номера, длинные перечисления, усечение списков, двойное совпадение id |
| [`tests/test_diagnostics.py`](../../tests/test_diagnostics.py) | redaction secrets/options, non-sensitive preserved, coordinator counts-only, TO_REDACT ⊇ SENSITIVE_KEYS |
| [`tests/test_http.py`](../../tests/test_http.py) | Bearer skip на auth + public device bootstrap, no-leak между запросами, PII redact в error log |
| [`tests/test_visibility.py`](../../tests/test_visibility.py) | hidden_by sync (first_add, USER override, un-hide, re-add) |
| [`tests/test_visibility_real.py`](../../tests/test_visibility_real.py) | production-replica (реальные HAR-данные) + migration v2 |
| [`tests/test_event.py`](../../tests/test_event.py) | doorbell `event`-сущность (ADR-0011): дедуп по AC, фильтр SIGNAL по `(place_id, ac_id)`, `_trigger_event` на `ring`/`ended`, игнор чужого/неизвестного event_type |
| [`tests/test_api_history.py`](../../tests/test_api_history.py) | точные wire contracts и sanitized typed DTO для general/camera history |
| [`tests/test_history.py`](../../tests/test_history.py) | per-source silent baseline, bounded dedup/restart, opt-in camera polling, event routing, partial failures, Store/timer lifecycle и backpressure |
| [`tests/test_history_ws.py`](../../tests/test_history_ws.py) | entity permission, exact source routing, sanitized previous-page response, page bounds и idempotent registration |
| [`tests/test_history_translations.py`](../../tests/test_history_translations.py) | parity history event types в source/en/ru translations |
| [`tests/test_sensor_call_state.py`](../../tests/test_sensor_call_state.py) | `sensor.*_call_state` (Slice 3a): создание, дефолт `idle`, отражение `EVENT_CALL_STATE` (ringing/active + `started_at`/`call_id`), сброс `started_at` на `ended`, игнор чужого AC |
| [`tests/test_api_push.py`](../../tests/test_api_push.py) | `register_push_device` / `unregister_push_device`: HAR 9.9 body split (`deviceType` только subscriberNotifications), DELETE без `pushToken`, graceful False |
| [`tests/test_api_camera.py`](../../tests/test_api_camera.py) | HAR 9.9 live-stream contract: `LightStream=0&Format=H264` |
| [`tests/test_fcm.py`](../../tests/test_fcm.py) | `DoorbellFcmListener`: push parsing, graceful pre-start failure, watchdog state machine, capped backoff, quiet OPEN, named Repairs lifecycle, multi-entry isolation, startup/unload races, failed-stop retention/due probe и no-secret recovery output |
| [`tests/test_sip_audio.py`](../../tests/test_sip_audio.py) | G.711 PCMU/PCMA ↔ PCM (A-81) |
| [`tests/test_sip_stun.py`](../../tests/test_sip_stun.py) | STUN parse / keepalive (A-81) |
| [`tests/test_sip_digest.py`](../../tests/test_sip_digest.py) | Digest MD5 non-qop golden vectors (A-81) |
| [`tests/test_sip_sdp.py`](../../tests/test_sip_sdp.py) | parse INVITE-offer + build G.711 answer (A-81) |
| [`tests/test_sip_message.py`](../../tests/test_sip_message.py) | SIP parse с multi-Via / Record-Route (A-81) |
| [`tests/test_sip_dialog.py`](../../tests/test_sip_dialog.py) | DialogState + 200 OK + BYE (A-81) |
| [`tests/test_sip_register.py`](../../tests/test_sip_register.py) | Stock REGISTER profile: FCM `Call-Id`, `Accept: application/sdp`, Contact push-params без `transport`, digest/re-register (A-81/A-91) |
| [`tests/test_sip_protocol.py`](../../tests/test_sip_protocol.py) | Held-INVITE получает `100 Trying` до пользовательского `200 OK`; точный provisional SIP-контракт (A-91) |
| [`tests/test_sip_rtp.py`](../../tests/test_sip_rtp.py) | RTP G.711 latching (A-81) |
| [`tests/test_sip_bridge.py`](../../tests/test_sip_bridge.py) | `AudioBridge`: RTP-packetize, go2rtc src-формат (нативный `http://`), рассылка целыми TS-пакетами, keepalive-логика (A-81, A-157) |
| [`tests/test_api_sip.py`](../../tests/test_api_sip.py) | `api.mint_sip_device` — тело-зеркало (`installationId`) → `{login, password, realm}` (A-81) |
| [`tests/test_sip_call_controller.py`](../../tests/test_sip_call_controller.py) | `DoorbellCallController`: Call-ID lifecycle, stock-profile hold/fallback, answer/hangup, held caller switching, FCM-ended guard, media/uplink lifecycle, отбой на панели и открытие двери без порчи чужого вызова (A-81/A-89/A-90/A-91/A-120, ADR-0013) |
| [`tests/test_sip_manager.py`](../../tests/test_sip_manager.py) | `SipManager`: stock registration profile в hold/fallback, detach/release и degrade malformed SDP без утечки ресурсов; `async_end`: порядок `200 OK` → `ACK` → `BYE`, повтор `200 OK` с удвоением, release при отмене и сбое (A-81/A-91/A-120) |
| [`tests/test_sip_uplink.py`](../../tests/test_sip_uplink.py) | `UplinkSink`: микрофон-PCM → resample 8к → G.711-кадры + джиттер-буфер (ADR-0013) |
| [`tests/test_uplink_ws.py`](../../tests/test_uplink_ws.py) | WS-команда `intercom_uplink`: выбор контроллера, binary-handler → `feed_uplink`, no-active-call error, unsub-cleanup, sample_rate range (ADR-0013) |
| [`tests/test_downlink_ws.py`](../../tests/test_downlink_ws.py) | WS-команда `intercom_downlink` на настоящем контроллере: no-active-call, пакеты и base64, unsubscribe/разрыв, `ended` на отбое и BYE, degrade без моста, несколько подписчиков (ADR-0018) |
| [`tests/test_test_call_ws.py`](../../tests/test_test_call_ws.py), [`tests/test_sip_test_call*.py`](../../tests), [`tests/test_call_camera_test_call.py`](../../tests/test_call_camera_test_call.py), [`tests/test_call_services.py`](../../tests/test_call_services.py) | Учебный вызов: WS-команды гостя и допуск админа, собеседник, контроллер («тихо», вытеснение настоящим `ring`), барьер стрима, `call_id` в сервисах |
| [`tests/test_call_camera.py`](../../tests/test_call_camera.py) | `ElektronnyGorodCallCamera`: one-build-per-call, concurrent first-open dedup, rebuild/teardown и terminal lifecycle (A-81/A-88) |
| [`tests/test_call_camera_lifecycle.py`](../../tests/test_call_camera_lifecycle.py) | камера вызова на настоящих `Camera`/`Stream` ядра: `idle` вне звонка, `STREAM` и WebRTC-провайдер при готовом media, остановка HA Stream после звонка с preload и без (A-155) |
| [`tests/test_go2rtc_audio.py`](../../tests/test_go2rtc_audio.py) | `put_call_stream` (только PUT со всеми `src`, без PATCH — A-157) / `remove_audio_stream` — контракт с go2rtc REST (A-81/A-88) |
| [`tests/test_config_flow_keep_warm.py`](../../tests/test_config_flow_keep_warm.py) | default-off main/hidden flags, dependency и initial/options persistence |
| [`tests/test_go2rtc_client.py`](../../tests/test_go2rtc_client.py) | PATCH-only stream verb, preload list/PUT/DELETE, active-producer parsing, auth URL и no-secret errors |
| [`tests/test_stream_manager.py`](../../tests/test_stream_manager.py) | mint→PATCH→preload ordering, active-preload PATCH, failure retry, cross-reason dedup и sanitized subscribers |
| [`tests/test_stream_manager_reconcile.py`](../../tests/test_stream_manager_reconcile.py) | registry eligibility, pre/post-visibility hidden zero-write gate + user-shown override, stream/preload/restart restore, inactive-producer re-arm и preload-first consumer-aware cleanup |
| [`tests/test_stream_manager_scheduler.py`](../../tests/test_stream_manager_scheduler.py) | 28:30 cadence, cold-start jitter, 0.5s interactive policy ramp, retry cap, prompt reconcile, in-place main/hidden transitions, no preload churn, late-mint guard и idempotent stop cleanup |
| [`tests/test_stream_manager_lifecycle.py`](../../tests/test_stream_manager_lifecycle.py) | config-entry setup/unload, visibility ordering, conditional options reload, camera delegation и preload removal |
| [`tests/test_sensor_rtsp_urls.py`](../../tests/test_sensor_rtsp_urls.py) | truthful preloaded/active/fresh count, manager notifications и credential/operator-token exclusion |
| [`pytest.ini`](../../pytest.ini) | `asyncio_mode = auto`, `testpaths = tests` |

### CI / CD

| Workflow | Триггер | Назначение |
|---|---|---|
| [`hassfest.yaml`](../../.github/workflows/hassfest.yaml) | push / PR | manifest validation |
| [`hacs.yaml`](../../.github/workflows/hacs.yaml) | push / PR / dispatch | HACS validation |
| [`python-tests.yaml`](../../.github/workflows/python-tests.yaml) | push / PR | pytest на минимальной и текущей HA, покрытие строк и ветвей, Pyright и узкий Ruff |
| [`prerelease.yaml`](../../.github/workflows/prerelease.yaml) | PR opened / sync | сборка pre-release ZIP в артефакт; релиз не создаёт (для форка токен read-only) |
| [`prerelease-publish.yaml`](../../.github/workflows/prerelease-publish.yaml) | завершение `PR Pre-Release` | публикует pre-release `pr-N`; запуск для внешнего fork-PR требует одобрения |
| [`prerelease-cleanup.yaml`](../../.github/workflows/prerelease-cleanup.yaml) | PR closed (не из форка) | удаляет pre-release и тег `pr-N`; пререлиз форка — вручную |
| [`release.yaml`](../../.github/workflows/release.yaml) | release published | zip + GH release + автокоммит версии |
| [`website.yml`](../../.github/workflows/website.yml) | push `master` с `website/**` / релиз / dispatch | typecheck + Vitest + Vite build → корень ветки `gh-pages` (GitHub Pages), `pr-preview/` не трогает |
| [`website-preview.yml`](../../.github/workflows/website-preview.yml) | PR с `website/**` (включая draft; не из форка) | typecheck + Vitest + сборка с `noindex` → `gh-pages/pr-preview/pr-N/`, ссылка в комментарии PR; удаление при закрытии PR |

Backend, integration frontend и website checks настроены; состав suite и инварианты ведутся в [`testing/strategy.md`](../testing/strategy.md), текущие числа даёт CI.

## Внешние API и зависимости

| Внешний ресурс | Назначение |
|---|---|
| `https://myhome.proptech.ru` | основной API («Мой дом») |
| `go2rtc HTTP API` | camera proxy/audio; external RTSP publishing отдельно opt-in |
| FCM / Firebase (конфиг приложения в `const.py:FCM_*`) | realtime-канал события вызова домофона (ADR-0011); приём через приватные API Google под graceful degradation |

**Python-зависимости:**
- из HA core (`aiohttp`, `voluptuous`, `yarl`);
- `manifest.json:requirements` — `firebase-messaging>=0.4.5` (FCM-приём события вызова, ADR-0011; проверенный minimum для shared `aiohttp` session; новые версии разрешены при следующей установке или повторном разрешении зависимости, но существующая `0.4.5` проактивно не обновляется; тянет protobuf / http_ece / cryptography);
- HA core предоставляет `audioop-lts` уже в минимальной HA 2026.12.0; `sip/audio.py` использует его для G.711-транскода (A-81). В manifest интеграции он не повторяется: hassfest запрещает дублировать зависимости ядра (PR #99 / A-125).

## Maintenance rules

Две оси (ADR-0010). **Ось A** — «изменён код-файл → обнови docs». **Ось B** — «изменилось состояние (finding/CI/quality_scale) → обнови docs». Раньше была только ось A — поэтому `summary.md`/`AGENTS.md`/state-таблицы гнили (D-04).

### Ось A — код-файл → docs

| Если изменён | Обновить |
|---|---|
| `manifest.json` | `project-map.md`, `ha-compatibility.md`, `source-of-truth.md` |
| `hacs.json` / `info.md` | `project-map.md`, `source-of-truth.md` |
| `config_flow.py` | `architecture/overview.md`, `testing/strategy.md`, `ha-compatibility.md` |
| `coordinator.py` | `architecture/overview.md`, `testing/strategy.md`, `project-audit.md` |
| `camera.py` / `lock.py` / `sensor.py` | `architecture/overview.md`, `testing/strategy.md`, `quality-scale.md` |
| `api.py` / `http.py` | `architecture/overview.md`, `security.md`, `project-audit.md` |
| `helpers.py` (crypto) | `security.md` |
| `strings.json` / `translations/*` | `ha-compatibility.md` |
| `tests/**` | `testing/strategy.md`; `quality-gates.md` только при изменении определения gate |
| `.github/workflows/**` | `contributing.md`, `quality-gates.md`; `roadmap.md` только при изменении плана |
| новый/удалённый файл в `custom_components/` | `project-map.md`, `AGENTS.md` (`Project structure`) |
| `README.md` | `summary.md`, `index.md` |
| `AGENTS.md` / `CLAUDE.md` (self-описание: стек, hooks, setup) | взаимная сверка обоих + `contributing.md` |

### Ось B — событие состояния → docs

| Событие | Обновить |
|---|---|
| finding → `✅ RESOLVED` (merged в master) | `summary.md` (риски), `CHANGELOG.md`, снять `🔴` в `AGENTS.md` `Project structure` если упоминался |
| finding → `🟢 resolved-in-branch` | `project-audit.md` (статус + `pending merge <ref>`), **не** трогать `summary.md` риски до merge |
| finding → `🟡 REMEDIATION-IN-REVIEW` | `project-audit.md`; candidate/review/CI ещё не дают merged-state |
| новый finding (A-NN / S-NN) | `project-audit.md` (+ `security.md` если security), `summary.md` риски если P0/P1 |
| разрешён known-антипаттерн в коде | `AGENTS.md` `Project structure` (снять метку), `summary.md` |
| изменился состав suite, инвариант CI или gap | `testing/strategy.md`; живые числа не записываются никуда, audit может хранить только historical candidate evidence |
| изменился CI-контракт | `contributing.md`, `quality-gates.md`; `summary.md` только при изменении capability/risk |
| изменён `manifest:quality_scale` | сверить с гейтом (D-05); при несоответствии — finding в `project-audit.md` |

🔴 **Запрет (ADR-0010/0015):** дублировать live-состояние. Findings/status принадлежат `project-audit.md`, состав suite и инварианты тестов — `testing/strategy.md` (без живых чисел), а `summary.md` хранит только качественную сводку.

## Next reading

- For source of truth: `source-of-truth.md`
- For architecture: `architecture/overview.md`
- For HA-checklist: `ha-compatibility.md`
- For audit findings: `project-audit.md`
