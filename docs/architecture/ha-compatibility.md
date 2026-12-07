Status: Active Owner: Home Assistant Expert Agent Last reviewed: 2026-12-03 (HA 2026.12 minimum slice B: `hacs.json` 2026.12.0, CI on one core 2026.12.0 over PHC, `typings/` stub removed, 2026.12.0b3 → 2026.12.0 core diff checked; 2026-11-30: pre-5.0 hardening: reauth account check, deprecated core APIs, CI matrix 2026.8/2026.10, archive memory budget; checked on HA 2026.11.3 and 2026.12.0b2; HA 2026.12 minimum slice A: legacy compatibility removed, checked on 2026.12.0b2)

Source files:
- `custom_components/elektronny_gorod/manifest.json`
- `custom_components/elektronny_gorod/config_flow.py`
- `custom_components/elektronny_gorod/coordinator.py`
- `custom_components/elektronny_gorod/__init__.py`
- `custom_components/elektronny_gorod/camera.py`
- `custom_components/elektronny_gorod/stream_manager.py`
- `custom_components/elektronny_gorod/lock.py`
- `custom_components/elektronny_gorod/sensor.py`
- `custom_components/elektronny_gorod/event.py`
- `custom_components/elektronny_gorod/history.py`
- `custom_components/elektronny_gorod/strings.json`
- `custom_components/elektronny_gorod/translations/*`
- `hacs.json`

Related docs:
- `quality-scale.md`
- `architecture/overview.md`
- `project-audit.md`
- `security.md`
- `testing/strategy.md`

Used by agents:
- HA Expert, Architecture, QA

Quality gates:
- AUDIT_DONE

---

# Home Assistant Compatibility Audit

Проверка соответствия проекта официальным требованиям Home Assistant.

## Manifest checklist

| Поле | Текущее | Ожидаемое | Статус |
|---|---|---|---|
| `domain` | `elektronny_gorod` | snake_case, уникален | ✅ |
| `name` | `Электронный город` | человекочитаемое | ✅ |
| `codeowners` | `["@gentslava"]` | хотя бы один | ✅ |
| `version` | см. `manifest.json` | semver, обновляется release workflow | ✅ |
| `documentation` | wiki URL | действующая ссылка | ⚠️ контент wiki не подтверждён |
| `issue_tracker` | issues URL | действующая ссылка | ✅ |
| `requirements` | `firebase-messaging>=0.4.5` | только зависимости вне HA core, объявлены в manifest | ✅ — `0.4.5` является проверенным минимумом для FCM-вызова и shared HA session; более новые исправления зависимости разрешены осознанно (ADR-0011, A-80). `audioop-lts` для G.711-транскода SIP уже предоставляет HA core на минимальной HA 2026.12.0; дублировать его в manifest запрещает hassfest (A-125) |
| `dependencies` | `["http"]` | HA-интеграции, нужные при старте | ✅ — `clip_proxy.py` регистрирует `HomeAssistantView` и импортирует `homeassistant.components.http` на уровне модуля |
| `iot_class` | `cloud_polling` | соответствие реальности | ✅ coordinator polling каждые 5 минут |
| `config_flow` | `true` | если есть UI flow | ✅ |
| `integration_type` | `hub` | одна entry → несколько устройств | ✅ |
| `categories` | `security_safety.doorbells_intercoms`, `security_safety.cameras`, `security_safety.locks_access` | до трёх, основная первой; слаги из `homeassistant/generated/integration_categories.json` (HA 2026.11+) | ✅ домофон — основная; неизвестный слаг у custom-интеграции hassfest только предупреждает |
| `connectivity` | `cloud` | как интеграция достаёт устройства | ✅ всё через облако оператора; go2rtc — необязательный локальный прокси, не канал к устройствам |
| `quality_scale` | `silver` | не выше подтверждённого gate | ✅ — каждый модуль выше 95% покрытия, порог закреплён в CI |
| `after_dependencies` | `["media_source"]` | при необходимости | ✅ — интеграция предоставляет integration platform `media_source` (`media_source.py`) |

## HACS / hacs.json

| Поле | Текущее | Замечание |
|---|---|---|
| `name` | `Дом.ру и Электронный город` | ✅ — имя карточки репозитория в HACS; имя интеграции в HA задаёт `manifest.json` |
| `homeassistant` | `2026.12.0` | ✅ — интеграция пишет под API 2026.12 без совместимых обходов: `import probatio`, `DeviceInfo` как dataclass, `ir.async_create_issue(config_entry_id=…)`, `UpdateFailedUnreachable`, `None` из `async_setup_entry`/`async_unload_entry`/`async_migrate_entry` (A-150) |
| `zip_release` | `true` | ✅ |
| `filename` | `elektronny_gorod.zip` | ✅ |
| `country` | `RU` | ✅ |
| `render_readme` | ❌ | не нужно: текущий HACS ни на что его не использует и в карточке репозитория всегда показывает `README.md` (`async_get_info_file_contents` ищет только README) |

## Config Flow

### Структура

```
async_step_reauth (ConfigEntryAuthFailed на 401)
  └── restore user_agent + operator_id из entry.data → async_step_reauth_confirm
        └── та же форма входа → async_step_user
async_step_user
  ├── (свёрнутая секция «advanced») access_token → get_account
  ├── phone → query_contracts
  │     ├── password=True → async_step_password
  │     └── password=False → async_step_contract
  ├── async_step_password → verify_password → get_account
  ├── async_step_contract → request_sms_code → async_step_sms
  ├── async_step_sms → verify_sms_code → get_account
  ├── get_account:
  │     ├── SOURCE_REAUTH: другой account_id/subscriber_id → abort wrong_account
  │     ├── SOURCE_REAUTH: тот же аккаунт → async_update_and_abort (перезагружает слушатель или flow — A-148)
  │     ├── duplicate by access_token или account+subscriber → abort already_configured (запись не меняется)
  │     └── store _entry_data → async_step_go2rtc_menu
  ├── async_step_go2rtc_menu (menu)
  │     ├── go2rtc → async_step_go2rtc → validate_go2rtc → create_entry
  │     └── skip_go2rtc → async_step_skip_go2rtc → create_entry
  └── OptionsFlow
        └── async_step_init → validate_go2rtc → update options
            (`go2rtc_keep_warm`; hidden sub-option depends on main)
```

### Critique

| Критерий | Статус | Файл:строка |
|---|---|---|
| `config_flow: true` в manifest | ✅ | `manifest.json` |
| UI-настройка | ✅ | `config_flow.py:ElektronnyGorodConfigFlow` |
| `VERSION` | `=3` | `config_flow.py:ElektronnyGorodConfigFlow.VERSION` |
| Миграции | ✅ v1→2→3 | `__init__.py:async_migrate_entry` |
| Проверка соединения до сохранения | ⚠️ Частично: `query_profile` ходит до create_entry; `validate_go2rtc` отдельно | `config_flow.py:get_account`, `async_step_go2rtc` |
| Защита от дубликатов | ✅ `_async_abort_entries_match`: тот же `access_token` или тот же `account_id`+`subscriber_id` → abort `already_configured`, запись не меняется; чинят её только нативным reauth ([S-14](../audit/security.md#s-14-uuid-не-привязан-к-ha-install_id), ветка `feat/ha-2026-12-minimum`) | `config_flow.py:get_account` |
| Обработка ошибок | ⚠️ есть `errors`-словарь, но широкие `except Exception` | `api.py` (A-19) |
| Translations всех steps | ✅ ru/en | `translations/*.json` |
| **Native reauth step** (`async_step_reauth`) | ✅ — при 401 координатор поднимает `ConfigEntryAuthFailed`, HA запускает `async_step_reauth` → `async_step_reauth_confirm`. Успешный вход перезагружает запись ровно один раз ([A-148](../audit/project-audit.md#a-148-повторный-вход-перезагружал-запись-дважды-и-вызывал-предупреждение-ядра)). Reauth входит от имени устройства записи (User-Agent и `operator_id` восстанавливаются из `entry.data`) и сверяет `account_id`/`subscriber_id`: вход в другой аккаунт → abort `wrong_account`, запись не меняется ([S-31](../audit/security.md#s-31-повторный-вход-молча-перепривязывал-запись-к-другому-аккаунту)). Ошибки формы пока рисуются шагом `user` без описания аккаунта ([A-142](../audit/project-audit.md#a-142-ошибки-повторного-входа-показываются-на-шаге-user-без-описания-аккаунта)) | `coordinator.py`, `config_flow.py`; тесты `test_operator_failures.py`, `test_config_flow.py` |
| **Reconfigure flow** | ❌ | требуется `async_step_reconfigure` |
| Tests | ✅ реальные config-flow/migration tests | `tests/test_config_flow.py`, `tests/test_init.py` |
| External RTSP options | ✅ default-off + dependency + initial/options tests | `tests/test_config_flow_keep_warm.py` |
| Поле access-токена | ✅ в свёрнутой секции формы (`data_entry_flow.section`), не зависит от устаревшего `show_advanced_options` (A-107) | `config_flow.py:_credentials_schema` |

## Coordinator / Data Fetching

| Критерий | Статус | Файл:строка |
|---|---|---|
| Использование `DataUpdateCoordinator` | ✅ | `coordinator.py:ElektronnyGorodUpdateCoordinator` |
| `name` задано | ✅ `name=DOMAIN` | `coordinator.py:ElektronnyGorodUpdateCoordinator.__init__` |
| `update_interval` задан | ✅ 5 минут | `coordinator.py:UPDATE_INTERVAL` |
| `_async_update_data` реализован | ✅ единый snapshot places/balances/cameras/locks/dnd | `coordinator.py:_async_update_data` |
| Возвращаемое `data` используется entity | ✅ через `CoordinatorEntity` | `camera.py`, `lock.py`, `sensor.py`, `switch.py` |
| `UpdateFailed` при ошибке | ✅ fatal places; per-place partial data. Таймаут и обрыв сети на списке адресов — `UpdateFailedUnreachable` (переход в журнале на `info`), ответ оператора с ошибкой — `UpdateFailed` (A-150) | `coordinator.py:_fetch_places` |
| Timeout per request | ✅ REST 30с / binary 60с / connect 10с; DELETE стрима go2rtc — 10с (A-132) | `http.py:_REST_TIMEOUT`, `_BINARY_TIMEOUT`; `go2rtc.py:_STREAM_API_TIMEOUT` |
| Битые строки ответа оператора | ✅ одна граница нормализации: от списков камер, домофонов и подъездов остаются только объекты, не-список считается пустым (A-128) | `coordinator.py:_dict_rows`, `_access_control_rows` |
| Retry / backoff | 🟡 нет; history error изолируется до следующего poll/UI refresh | `api.py`, `history.py`, `history_ws.py`, A-21 |
| Rate limiting | 🔴 нет | — |
| Caching | 🔴 нет | — |
| Никаких blocking ops в loop | ✅ async I/O; blocking subprocess не используется | integration code |
| `async_unsubscribe` вызывается при unload | ✅ через `entry.async_on_unload` | `__init__.py:async_setup_entry` |
| History interval cleanup | ✅ `HistoryManager.async_stop` через config-entry unload; overlapping tick пропускается | `history.py`, `__init__.py` |
| Camera-history request bound | ✅ motion entities disabled-by-default; API poll выполняется только для enabled registry entries | `__init__.py`, `event.py`, `history.py` |
| Использование `async_get_clientsession(hass)` | ✅ shared HA session; ответы без тела освобождаются (`request_sms_code` — A-55; `delete_temp_pass` — открыт, A-141) | `http.py:HTTP.__init__`, `api.py` |
| External RTSP lifecycle | ✅ HA-managed tasks/timers/listeners; manager stopped on unload | `stream_manager.py`, `__init__.py`, `test_stream_manager_lifecycle.py` |

## Entities

| Критерий | Camera | Lock | Sensor (balance) |
|---|---|---|---|
| Наследует `CoordinatorEntity` | ✅ | ✅ | ✅ |
| `_attr_has_entity_name` | ✅ | ✅ | ✅ |
| `_attr_translation_key` | device-level name | device-level name | ✅ `balance` |
| `unique_id` стабилен | ✅ camera id | ✅ place/access-control/entrance | ✅ place id + balance |
| `device_info` | ✅ | ✅ shared entrance device | ✅ place device |
| `device_class` | n/a | lock native | ✅ `MONETARY` |
| `state_class` | n/a | n/a | ✅ `TOTAL` |
| `native_unit_of_measurement` | n/a | n/a | ✅ `RUB` |
| `available` | default | ⚠️ `self._openable` (может быть None) | default |
| `entity_category` | n/a | n/a | ✅ `diagnostic` для RTSP readiness sensor |
| Корректное обновление через coordinator | ✅ | ✅ (+ локальный synthetic unlock timer) | ✅ |
| Хардкод русского имени | нет | нет | нет — translation key ru/en |

Исключение из строки про русское имя — устройство камеры вызова `camera.*_intercom_call`: `call_camera.py` задаёт `DeviceInfo(name="Вызов домофона")`, и имя остаётся русским в английском интерфейсе ([A-144](../audit/project-audit.md#a-144-имя-устройства-вызова-захардкожено-по-русски)).

History `EventEntity` additive и не требует config-entry migration: stable unique IDs строятся из place/access-control или camera ID, device identity совпадает с существующим intercom/camera device. `_trigger_event` получает только allowlisted attributes; backend message не копируется. Durable accepted/missed streams не объявляют `device_class=doorbell`, потому что этот HA-класс требует поддержку `ring`; doorbell-класс остаётся только у realtime сущности вызова. Dispatcher signal включает config-entry ID, baseline хранится по source, а camera-motion history по умолчанию отключена и не создаёт API нагрузку до явного включения entity.

## Diagnostics / Repairs / Services

| Артефакт | Наличие | Приоритет |
|---|---|---|
| `diagnostics.py` | ✅ redacted | `TO_REDACT ⊇ SENSITIVE_KEYS`, counters-only snapshot |
| `repairs.py` | ❌ | P2 |
| FCM degraded Repairs issue | ✅ persistent error per config entry, linked by `config_entry_id` | non-fixable; title identifies the affected entry; auto-delete after confirmed recovery or deliberate disable; on entry removal core deletes linked issues (`IssueRegistry.async_clear_config_entry`), unload/reload keeps them (A-150) |
| `services.yaml` (свои сервисы) | ✅ `answer` / `hangup`; `create_home_invite`; `create_temporary_access` / `list_temporary_access` / `revoke_temporary_access` | SIP-вызов; приглашение в дом (A-93); временный доступ (A-118). `answer` отказывает переведённой причиной и тогда, когда связь не поднялась (`answer_failed` — `HomeAssistantError`; `no_active_call`, `call_already_active`, `call_ended_during_answer` — `ServiceValidationError`, A-129). Отказ не-администратору сейчас `ServiceValidationError`, а не `Unauthorized` (A-143) |
| Поддержка `system_health` | ❌ | P3 |

## Translations

| Файл | Статус |
|---|---|
| `strings.json` | ✅ source |
| `translations/ru.json` | ✅ соответствует |
| `translations/en.json` | ✅ соответствует |
| **Entity translations** (раздел `strings.json:entity`) | ✅ ru/en |
| FCM Repairs issue | ✅ source/ru/en, placeholder содержит только entry title; persistent PII duplication принято без расширения authenticated HA audience, а diagnostics redacts `title` перед export (S-23) |
| History event types | ✅ `call_accepted`, `call_missed`, `motion` в source/ru/en |
| External RTSP | ✅ options + `go2rtc_rtsp_urls` sensor name в source/ru/en |
| ServicePipe / WAF (`waf_blocked`) | ✅ `config.error.waf_blocked` в source/ru/en |

## Платформы и manifest dependencies

PLATFORMS: `[BINARY_SENSOR, CAMERA, EVENT, LOCK, SENSOR, SWITCH]` (`__init__.py:PLATFORMS`).

Помимо entity-платформ интеграция предоставляет integration platform `media_source` (`media_source.py`) и регистрирует `HomeAssistantView` (`clip_proxy.py`), поэтому manifest объявляет `dependencies: ["http"]` и `after_dependencies: ["media_source"]`.

Формально discovery работает и без этого: `async_process_integration_platforms` обрабатывает как уже загруженные компоненты, так и `EVENT_COMPONENT_LOADED`, поэтому порядок setup не важен ни в одну сторону. Объявление нужно по двум причинам — оно соответствует конвенции core-интеграций (все, кто регистрирует view, объявляют `http`) и снимает краевой случай конфигурации без `default_config` и без `media_source:`, где архив молча не появился бы. Импортированный helper `persistent_notification` и стандартные entity-платформы отдельного порядка setup по-прежнему не требуют.

## CI / Validation

| Workflow | Назначение | Статус |
|---|---|---|
| `hassfest.yaml` | manifest validation | ✅ есть |
| `hacs.yaml` | HACS validation | ✅ есть |
| `python-tests.yaml` | pytest + coverage на одном ядре HA 2026.12.0 (минимум = проверяемая версия), PyAV по пину `stream` + job pyright против того же ядра | ✅ есть |
| `prerelease.yaml` | PR pre-release zip в артефакт (filtered: paths + draft) | ✅ есть |
| `prerelease-publish.yaml` | публикация pre-release `pr-N` (workflow_run) | ✅ есть |
| `prerelease-cleanup.yaml` | удаление pre-release при закрытии PR | ✅ есть |
| `release.yaml` | release zip + autocommit | ✅ есть |

CI проверяет одно ядро — финальный HA 2026.12.0, он же минимум из `hacs.json`; бета ядра gate не закрывает (A-140). PHC под 2026.12 ещё нет, поэтому ядро ставится поверх последней сборки PHC (под 2026.10.4), а pytest запускается с двумя обходами импорта плагина PHC — их обоснование в комментариях шага «Run pytest». С выходом PHC под 2026.12 обход и установка ядра поверх удаляются ([`testing/strategy.md`](../testing/strategy.md)). Точные пины — только в `python-tests.yaml` (`env`).

## Устаревшие API ядра

| API ядра | Срок | Состояние в интеграции |
|---|---|---|
| `show_advanced_options` во flow | удаление в 2027.6 | ✅ не используется: поле токена в свёрнутой секции (A-107) |
| `DeviceInfo.via_device` | убран в 2026.9 | ✅ `via_device_id`, иерархия адресов в `device.py` (A-100) |
| `DeviceEntry.config_entries` | `WARNING` с 2026.10, удаление в 2027.10 | ✅ запись-владелец берётся из `config_entry_id`; составной id устройства до разделения разбирается `async_get_devices_for_composite_device_id` (A-134) |
| `voluptuous` → `probatio` | ядро подменяет модуль с 2026.10; с 2026.12 probatio — прямая зависимость ядра | ✅ интеграция и тесты пишут `import probatio as vol`; CI-стаб `typings/voluptuous/__init__.pyi` и его запись в `.gitignore` удалены, pyright на 2026.12.0 зелёный без него (A-140, A-150) |
| `DeviceInfo` как словарь | dataclass с 2026.11; чтение и запись ключом устарели в 2026.12 (`LOG`, вне фрейма интеграции — `RuntimeError`), перестанут работать в 2027.12 | ✅ поля задаются в конструкторе, связь с адресом — `via_device_id=... or Undefined`; тесты читают атрибуты, фикстура `device_info_fields` удалена ([A-147](../audit/project-audit.md#a-147-deviceinfo-стал-dataclass-в-ha-202611-доступ-ключом-устарел-в-202612), ветка `feat/ha-2026-12-minimum`) |
| `async_update_reload_and_abort` при update listener | `LOG` с 2026.8 (`breaks_in_ha_version` 2026.12); на 2026.12 для custom-интеграции остаётся `LOG`, для core — ошибка | ✅ reauth только дописывает данные (`async_update_and_abort`), ветки повторного добавления больше нет; загруженную запись перезагружает слушатель, а flow — только запись без слушателя или с неизменными данными. Ровно одна перезагрузка ([A-148](../audit/project-audit.md#a-148-повторный-вход-перезагружал-запись-дважды-и-вызывал-предупреждение-ядра)) |
| Строгие типы полей устройства | 2026.11 — `LOG` и `str()`, 2026.12 — `TypeError` для `manufacturer`, `model`, `model_id`, `serial_number`, `sw_version`, `hw_version`, `configuration_url` | ✅ эти поля интеграция задаёт строковыми константами; `manufacturer` — одна из двух по оператору адреса (`place_manufacturer`, ADR-0017). Имя устройства проверка не покрывает, но нестроковое имя и раньше роняло сущности на сборке `entity_id` — имя приводится к тексту в координаторе ([A-149](../audit/project-audit.md#a-149-имя-оператора-не-строкой-роняло-сущности-устройства)) |
| `bool` из `async_setup_entry` / `async_unload_entry` / `async_migrate_entry` | с 2026.11 контракт — `None` и исключение при отказе; `False` ядро превращает в `ConfigEntryError` с общим текстом, `bool` терпится только у custom-интеграций | ✅ все три возвращают `None`; неподтверждённая остановка FCM-приёмника — `ConfigEntryError` с ключом `fcm_listener_not_stopped`, платформы — `async_unload_platforms_or_raise` (A-150) |
| `ir.async_create_issue(config_entry_id=…)` | привязка issue к записи; ядро снимает связанные issue при удалении записи | ✅ FCM-issue привязан, ручной уборки при удалении нет (A-150) |
| `UpdateFailedUnreachable` | 2026.12: недоступный источник, переход пишется на `info` | ✅ таймаут и обрыв сети на списке адресов (A-150) |
| Центральный перевод общих отказов flow | с 2026.10 `reauth_successful`, `reconfigure_successful` и др. переводит `homeassistant` (`config.abort`) | ✅ локальный `reauth_successful` удалён; `already_configured` центрально не переводится и остаётся своим |
| `DeviceEntry` / `ChildDeviceEntry` | общий базовый класс `dr.BaseDeviceEntry` | ✅ `device.py:device_place_id` принимает `BaseDeviceEntry`, а не голые `identifiers` |

Проверено на HA 2026.11.3 и 2026.12.0b2 запуском полного suite (2026-11-30). Slice A подъёма минимума снял совместимость со старыми ядрами и проверялся на бетах 2026.12; slice B (2026-12-03) прогнал suite на финальном HA 2026.12.0 тем же харнессом, что в CI: полный suite и помодульный гейт покрытия зелёные, ноль отчётов ядра о коде интеграции (`Detected that custom integration …`), pyright против 2026.12.0 без стаба `typings/`. Сверка исходников ядра 2026.12.0b3 → 2026.12.0: из core-модулей изменились только `const.py` (версия), `helpers/deprecation.py` (устаревшая константа отчитывается один раз на вызывающего), `helpers/typing.py` (`isinstance` против устаревшего `UndefinedType` снова работает), `helpers/selector.py`, `helpers/intent.py`, `helpers/automation.py`, `helpers/trigger`, а из интеграций, которыми пользуется интеграция, — только закрытие WebSocket при остановке HA в `websocket_api/http.py`; `config_entries`, `update_coordinator`, `device_registry`, `issue_registry`, `data_entry_flow`, `camera`, `stream`, `media_source`, `http` не менялись. На код интеграции ничего из этого не влияет: она импортирует `Undefined`, а не `UndefinedType`. На 2026.8.1 и 2026.10.4 suite больше не обязан проходить. Отложенные до подъёма минимума изменения ядра — [A-150](../audit/project-audit.md#a-150-изменения-ядра-202611-и-202612-отложенные-до-подъёма-минимума) и [`roadmap.md`](../roadmap.md#подъём-минимальной-ha-до-2026120--в-50-отдельным-pr).

## Ограничения ресурсов архива

Каждый буфер архива и прокси клипов ограничен, но лимиты складываются: до 4 архивных сессий по 64 MiB плюс 2 MiB pipe, кэш клипов до 128 MiB и до двух загрузок клипов по 32 MiB одновременно. В худшем случае это около 0,5 GiB резидентной памяти HA — заметно на одноплатниках с 1–2 GiB. Общего бюджета на оба механизма нет ([A-145](../audit/project-audit.md#a-145-худший-бюджет-памяти-архива-и-прокси-клипов--около-05-gib)). Архивная сессия живёт, пока её опрашивают, но не дольше 2 ч от создания, и гаснет через 60 с простоя; ссылка на неё действует ровно столько же ([S-21](../audit/security.md#s-21-mobile-app-parity-credential-surfaces)).

## Brand assets

- `README.md` ссылается на `https://brands.home-assistant.io/elektronny_gorod/icon.png` — brand опубликован в `home-assistant/brands` (проверено 2026-09-07) в [home-assistant/brands](https://github.com/home-assistant/brands) репозиторий.

## Сводный план соответствия

| Категория | Bronze blocker | Silver blocker | Gold blocker |
|---|---|---|---|
| Тесты | ✅ config-flow/migration suite | расширять покрытие core paths | покрытие edge cases |
| Diagnostics | — | redacted diagnostics | — |
| Entity model | стабильный unique_id, device_info, translations | reauth flow | расширенные категории |
| Coordinator | реальный coordinator pattern | parallel_updates | — |
| Manifest | ✅ quality_scale + integration_type | — | — |

Подробности — в [`quality-scale.md`](../architecture/quality-scale.md).

## Next reading

- For QS-by-level breakdown: `quality-scale.md`
- For architecture details: `architecture/overview.md`
- For security findings: `security.md`
- For testing plan: `testing/strategy.md`
- For prioritized fixes: `project-audit.md`
