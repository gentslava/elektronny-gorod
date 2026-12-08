Status: Active Owner: Security & Privacy Agent Last reviewed: 2026-12-08 (S-36: call stream sources in go2rtc YAML, remediation-in-review on `fix/call-stream-put`; S-37: go2rtc credentials in camera stream_source via HA core provider, accepted; 2026-12-07: release 5.0.0: S-14 remainder resolved via PR #122, S-31 profile-type wording; 2026-11-30: pre-release review 4.1.0..2d065a9: S-31..S-35, S-14 text corrected, archive link boundary and absolute session lifetime in S-21, S-25 method revised; CodeRabbit on PR #115: S-32 shape-1 request id)

Source files:
- `custom_components/elektronny_gorod/config_flow.py`
- `custom_components/elektronny_gorod/http.py`
- `custom_components/elektronny_gorod/api.py`
- `custom_components/elektronny_gorod/helpers.py`
- `custom_components/elektronny_gorod/user_agent.py`
- `custom_components/elektronny_gorod/fcm.py`
- `custom_components/elektronny_gorod/clip_proxy.py`
- `custom_components/elektronny_gorod/archive_hls.py`
- `.agents/hooks/check-secret-logs.py`
- `.agents/hooks/check-secret-logs.sh`

Related docs:
- `project-audit.md`
- `ha-compatibility.md`
- `architecture/overview.md`
- `roadmap.md`

Used by agents:
- Security & Privacy Agent, Lead Architect, Validator

Quality gates:
- SECURITY_OK

---

# Security & Privacy Audit

## Threat model в одну строку

> **(Исторический — закрыт.)** До hotfix `hotfix/p0-security` любой пользователь
> HA с уровнем `debug`/`info` для `custom_components.elektronny_gorod.*` видел
> чужой access_token в логах. **По состоянию на 2026-05-30 утечки нет** —
> верифицировано по коду независимым security-аудитом (см. статусы S-01..S-06).

## Сводка

Проверка по текущему `master`: grep всех `LOGGER.*` в чувствительных файлах, построчный разбор `_logging.py`/`http.py`/`config_flow.py`/`api.py`/ `camera.py`/`go2rtc.py`/`diagnostics.py`, а также поиск credential-like значений в документации перед релизом.

| ID | Статус | Кратко |
|---|---|---|
| S-01..S-04 | ✅ RESOLVED | token/headers/body/entry.data — redaction через `_logging.py` |
| S-05 | ✅ RESOLVED | shared `async_get_clientsession` |
| S-06 | ✅ RESOLVED | логируется только `subscriberId`, не contract object |
| S-A71-01 | ✅ RESOLVED (new) | operator-токен в traceback при go2rtc PUT — оборван `from None` |
| S-08 | ✅ RESOLVED | `diagnostics.py` redacts secrets/PII; coordinator snapshot — counters-only |
| S-09 | ✅ RESOLVED | REST/binary `ClientTimeout` на GET/POST/DELETE operator API |
| S-10 | 🟡 OPEN | ограниченные повторы идемпотентных GET (A-21) |
| S-30 | ✅ RESOLVED | `CONF_GO2RTC_BASE_URL` внесён в `TO_REDACT` для `diagnostics` (`c146870`, PR #109) |
| S-16 | 🟡 MITIGATED P3 | отдельные поля логина и пароля go2rtc маскируются; секреты в URL см. S-30 |
| S-17/S-18 | 🟡 OPEN P3 | сырое логирование body/err в go2rtc.py (не активная утечка) |
| S-19 | 🟢 ACCEPTED-by-design | uplink AuthZ (любой auth HA-юзер) + AudioBridge `0.0.0.0:<порт от ОС>` LAN-exposure (ADR-0013/A-85) |
| S-20 | ✅ RESOLVED | production credential-like literal удалён из audit evidence; текущие production credentials не совпадают |
| S-21 | 🟡 DESIGN GATE | access-key code and private-camera writes; archive URL и guest link — контроли реализованы |
| S-23 | 🟢 ACCEPTED P3 | persistent FCM Repairs дублирует config-entry title для идентификации проблемного аккаунта |
| S-26 | 🟢 ACCEPTED P2 | ответ response-only действия уходит в `home-assistant.log` через `websocket_api` на debug — вне контроля интеграции |
| S-27 | ✅ RESOLVED | заявление о редакции `link` было сильнее факта: соседнее `message` несёт ту же ссылку |
| S-14 | ✅ RESOLVED (PR #115, PR #122) | reauth-часть (`36566ef`); ручное повторное добавление — abort `already_configured` без записи нового User-Agent (`75a9e09`) |
| S-31 | ✅ RESOLVED (PR #115) | reauth молча перепривязывал запись к другому аккаунту → abort `wrong_account` (`abc98b4`) |
| S-32 | ✅ RESOLVED (PR #115) | квадратичные регэкспы ServicePipe блокировали event loop (`d778fcb`) |
| S-33 | ✅ RESOLVED (PR #115) | настоящий идентификатор запроса WAF из публичного issue в тестах → синтетический (`84246b5`) |
| S-34 | 🔴 OPEN P3 | sentinel ссылки временного доступа не проходит через настоящий `http.py` |
| S-35 | ✅ RESOLVED (PR #115) | настоящие accountId/subscriberId абонента из HAR в тестах и комментарии production-кода, forpost-идентификаторы и время события в `api-reference.md` → синтетические (`0dae1b0` и коммит переаттестации) |
| S-36 | 🟡 REMEDIATION-IN-REVIEW | источники стрима вызова в YAML go2rtc без токена оператора и пароля go2rtc (`fix/call-stream-put`, A-157) |
| S-37 | 🟢 ACCEPTED P2 | пароль go2rtc в `stream_source()` камер → go2rtc-провайдер ядра пишет его в свой YAML, ошибка регистрации — в журнал; вне контроля интеграции |

## P0 — критичные утечки (все RESOLVED)

### S-01. Утечка access_token в логи

- **Status:** ✅ **RESOLVED**. `config_flow.py:ElektronnyGorodConfigFlow.async_step_user` теперь `LOGGER.debug("Credentials captured (length=%d)", len(self.access_token))` — логируется только длина.
- **Original Severity:** P0 — при `debug` токен попадал в `home-assistant.log`.

### S-02. Утечка headers (Authorization: Bearer) и payload в логи

- **Status:** ✅ **RESOLVED**. `HTTP._log_request` использует `_logging.redact(headers)`; body не логируется (только размер / `<auth-path-redacted>`).
- **9.9.0 cross-check:** Bearer также не отправляется на pre-auth public `device-installations`; regression покрыта `tests/test_http.py`. Allowlist намеренно не совпадает с post-auth `/public/cameras`.
- **Original Severity:** P0 — `headers` содержал `Authorization: Bearer`, `data` auth-POST содержал пароль/SMS-код.

### S-03. Утечка response body на DEBUG

- **Status:** ✅ **RESOLVED**. `http.py:HTTP._log_response` логирует только status + Content-Length; body не читается; для auth-path размер пропущен.
- **Original Severity:** P0 — debug-логи содержали `accessToken`/`refreshToken`.

### S-04. Утечка `entry.data` в логи

- **Status:** ✅ **RESOLVED**. `config_flow.py:ElektronnyGorodConfigFlow.get_account` теперь использует `entry.entry_id`. Grep `LOGGER.*entry\.(data|options)` по компоненту → 0 совпадений.
- **Original Severity:** P0 — `entry.data` содержал токены/user_agent/operator_id.

### S-05. Per-request `ClientSession` без `async_get_clientsession`

- **Status:** ✅ **RESOLVED** в ветке `feat/shared-client-session` (ADR-0008). `HTTP.__init__(hass, ...)` + `async_get_clientsession(hass)` в `__request`. См. [audit A-05](project-audit.md).
- **Severity:** P0 (Reliability / Performance)
- **Original Impact:** каждый запрос — новый TLS handshake, отсутствовал общий pool HA, рост сокетов в TIME_WAIT, медленные ответы.

## P1 — важные

### S-06. Утечка `contract` объекта

- **Status:** ✅ **RESOLVED**. `config_flow.py:ElektronnyGorodConfigFlow.async_step_contract` теперь `LOGGER.debug("Selected contract subscriberId=%s", selected_id)` — только ID, не contract object.
- **Original Impact:** `contract` содержал accountId, subscriberId, address, operatorId (PII).

### S-A71-01. Operator-токен в traceback при go2rtc PUT (NEW, RESOLVED)

- **Status:** ✅ **RESOLVED** (ветка `fix/a71-camera-stream-auto-recovery`).
- **Файл:** `go2rtc.py:Go2RtcClient.async_patch_stream` и `stream_manager.py:CameraStreamManager` refresh/reconcile paths.
- **Impact (предотвращённый):** forpost RTSP-URL с токеном (`https://forpost-N. novotelecom.ru:18081/rtsp/a<NNNNNN>/<token>/...`) передаётся в go2rtc PUT; при `ClientError` он мог попасть в traceback/RuntimeError.
- **Fix:** `except ClientError as exc: raise RuntimeError(f"...{type(exc).__name__}") from None` — цепочка оборвана `from None`, в RuntimeError только имя класса исключения и `resp.status` (без body). PATCH-ошибки swallowed.

### S-07. Отсутствие auto-refresh на 401

- **Файл:** `api.py:ElektronnyGorodAPI.query_profile`.
- **Impact:** при истечении access_token координатор поднимает `ConfigEntryAuthFailed`, и пользователь проходит native reauth-flow, хотя `refresh_token` есть в `entry.data`.
- **Fix:** только по A-22 и ADR-0006 п. 6: сначала подтвердить, когда приложение вызывает refresh (HAR со сценарием истечения или код приложения); живая проба уточняет лишь контракт эндпоинта и ротирует токены. После этого — `_refresh_access_token()` точно как в приложении.

### S-08. Отсутствие diagnostics.py с redaction

- **Status:** ✅ **RESOLVED** — добавлен `diagnostics.py` (3.3.0). `async_get_config_entry_diagnostics` → `async_redact_data(entry.as_dict(), TO_REDACT)`. `TO_REDACT = SENSITIVE_KEYS ∪ {phone, contract, operator_id, account_id, subscriber_id, title, name, address}` (синхронизирован с `_logging.py`; есть тест `test_to_redact_covers_sensitive_keys`). Coordinator-снимок — только счётчики и безопасная сводка `last_waf_block` (`at` в UTC и `redact_request_id(request_id)`, без IP/HTML/секретов; сам `ServicePipeBlockError` в `http.py` читает не более 64 KiB и не пишет IP, datetime, тело или auth-путь в логи и `str`/`repr`). Тесты в `tests/test_diagnostics.py` и `tests/test_http.py`. Разблокирует `SECURITY_OK`.
- **Файл:** [`diagnostics.py`](../../custom_components/elektronny_gorod/diagnostics.py)
- **Original Impact:** когда пользователь экспортирует diagnostics через UI — HA по умолчанию пытается дампить `entry.data` целиком (через `async_get_config_entry_diagnostics`). Без нашего `diagnostics.py` пользователь не может безопасно поделиться диагностикой.
- **Fix:** создать `diagnostics.py`:
  ```python
  TO_REDACT = {
      "access_token", "refresh_token", "user_agent", "title", "name",
      "account_id", "subscriber_id",
      "go2rtc_username", "go2rtc_password",  # S-16
  }

  async def async_get_config_entry_diagnostics(hass, entry):
      return async_redact_data(entry.as_dict(), TO_REDACT)
  ```

### S-16. go2rtc credentials в `entry.data` plaintext

- **Status:** 🟡 **MITIGATED** — `go2rtc_username`/`go2rtc_password` в `TO_REDACT` → больше **не утекают** в diagnostics-выгрузку (S-08 RESOLVED). Остаётся plaintext в `.storage`/backup (HA-storage limitation) — полное шифрование (`Store`/pin) в backlog, не блокер.
- **Файлы:** `config_flow.py:ElektronnyGorodConfigFlow.async_step_go2rtc`, `ElektronnyGorodOptionsFlowHandler.async_step_init`, `go2rtc.py:read_go2rtc_entry_settings`, `go2rtc.py:read_go2rtc_call_settings`
- **Severity:** P1 → P3 (после mitigation)
- **Impact:** `go2rtc_password` (Basic Auth) хранится в `entry.data` без шифрования. ~~Попадёт в diagnostics-выгрузку (S-08)~~ — закрыто redaction.
- **Fix:** ✅ ключи в `TO_REDACT`. Долгосрочно — рассмотреть HA `Store` с pin-кодом.
- **Дополнительно:** camera setup передаёт credentials только в `go2rtc_auth_headers`; raw auth-header не логируется и не попадает в diagnostics.

### S-09. Нет timeout на HTTP-запросы

- **Status:** ✅ **RESOLVED**. `http.py` использует `_REST_TIMEOUT` (`total=30`, `connect=10`) и `_BINARY_TIMEOUT` (`total=60`, `connect=10`) и передаёт выбранный timeout во все GET/POST/DELETE запросы.
- **Файл:** `http.py:_REST_TIMEOUT`, `_BINARY_TIMEOUT`, `HTTP.__request`
- **Original Impact:** один зависший запрос к `myhome.proptech.ru` мог надолго задержать setup/coordinator tick.
- **Остаток:** retry/backoff вынесен в S-10/A-21 и применяется только к потенциально идемпотентным операциям; POST/login/open_lock автоматически ретраить нельзя.

### S-10. Нет retry / backoff на 5xx / network errors

- **Status:** 🟡 **OPEN** — timeout уже закрыт в S-09; это отдельный остаток.
- **Файл:** `http.py`, `api.py`
- **Impact:** временные сбои API → entry не загружается, требуется reload.
- **Fix:** обернуть critical-запросы в `tenacity`-подобный retry (или ручной exponential backoff).

### S-20. Production credential-like literal в публичном audit evidence

- **Status:** ✅ **RESOLVED** в текущем дереве 2026-07-13: фактическое значение заменено на `[REDACTED]` в `project-audit.md`.
- **Original Severity:** P0, если credential активен; публичный репозиторий содержит историю файла с production snapshot.
- **Verification:** SHA-256 отпечаток исторического значения безопасно сравнен с настроенными `go2rtc_password` двух production config entries — совпадений нет (`active_match=false`), само значение не выводилось.
- **Residual:** старое неактивное значение остаётся в git history. Историю `master` не переписываем; credential нельзя повторно использовать.

### S-21. Mobile-app parity credential surfaces

- **Status:** 🟡 **DESIGN GATE** для будущих ключей доступа и личных камер. История, архив (включая EVENT HLS), приглашения и временный доступ уже в `master`.
- **Scope:** [mobile-app-parity](../features/mobile-app-parity/README.md): archive/media, guest invitations, access keys and private-camera controls.
- **Credential classes:**
  - guest `link`/invite UUID grants household access;
  - `accessKeyCode` identifies a physical access credential;
  - forpost playback/download URL contains a short-lived signed token.
- **Forbidden sinks:** entity state/attributes, recorder, config-entry data, `Store`, diagnostics, logs, exception text and persistent notifications.
- **Required controls:** guest link only as response-only action result; `accessKeyCode` discarded at parser boundary and never used as unique ID; signed media URL resolved on demand and preferably hidden behind an authenticated/short-lived HA proxy; sentinel propagation tests for all three.
- **PII note:** resident names, nicknames and account IDs from place-scoped `subscriber-places` are excluded from entity attributes by default.
- **History control implemented:** API dataclasses намеренно не содержат backend `message`; entity attrs заданы allowlist, а HA `Store` schema v1 сохраняет только максимум 200 opaque event IDs на stream. Camera response `Message` и general event `message` не доходят до dispatcher/state/storage. On-demand browse дополнительно проверяет `POLICY_READ` выбранной EventEntity, резолвит её config entry и exact place/access-control через registry, принимает только page `0..100` и возвращает allowlist `{event_id,event_type,occurred_at}`. Frontend повторно нормализует response и отклоняет cross-entity ответ.
- **Guest control implemented (`feat/guest-invite`):** приглашение живёт только как response-only действие — ни сущности, ни состояния, ни `Store`, ни diagnostics. Отказ оператора не подменяется пустотой, а 200 без `link` отклоняется, чтобы ссылка-пустышка не выглядела выданной. Ключ `link` внесён в `SENSITIVE_KEYS` (ADR-0004) как upfront-защита, но заявлять по ней больше нельзя (S-27): маска закрывает одноимённый ключ, а не invite-payload — поле `message` несёт ту же ссылку дословно, и `redact()` над ответом оператора выдал бы рабочее приглашение. Вносить `message` в общий список нельзя (он есть в истории событий и в трансляциях исключений); отдельный набор заводится, если такой лог однажды появится (S-27). Sentinel-тесты идут двумя слоями — через настоящий `http.py` (там логируются запрос и ответ) и через действие целиком; маркер ASCII, потому что кириллический экранировался бы в `\uXXXX` и проверка «нет в тексте» прошла бы над самой утечкой.
- **Guest residual — websocket_api на debug:** `homeassistant/components/websocket_api/http.py` пишет на DEBUG весь исходящий кадр целиком, а ответ действия лежит внутри кадра `call_service`. Человек, включивший `logger: default: debug` (или адресно `websocket_api: debug`) и создавший приглашение из «Инструментов разработчика», получает действующую ссылку в `home-assistant.log`. Интеграция на это повлиять не может: response-only действие обязано вернуть значение, а writer принадлежит ядру. Найдено `security-auditor`-ом при аттестации кандидата и воспроизведено через настоящий WS-клиент; наши sentinel-тесты этот сток увидеть не могут — они зовут `hass.services.async_call` и слой WS не проходят.
- **Guest residual — трассировки HA:** ответ действия покидает интеграцию и попадает в трассировку скрипта, если вызывающий положил его в `response_variable`; трассировки HA хранит на диске. Интеграция на это повлиять не может, поэтому формулировка в `strings.json` ограничена интеграцией, а не HA целиком, и наружу отдаются только `link` и `message` — всё прочее, что прислал оператор (например `uuid` приглашения), отбрасывается до возврата.
- **Archive / clip link control implemented:** подписанная ссылка оператора не покидает сервер — клип отдаёт `clip_proxy.py`, идущую запись — `archive_hls.py`, а клиенту уходит только собственная ссылка HA с HMAC-токеном на per-boot секрете (рестарт HA гасит все ссылки). Токены `clip` и `archive` разведены по scope и не взаимозаменяемы. Токен клипа живёт 10 минут от выдачи, столько же живёт его кэш. Токен архивной сессии подписан над `(session_id, entry_id, camera_id, event_id)` со 128-битным непрозрачным `session_id` и принимается только для живой зарегистрированной сессии активной записи: чужая подпись → `403`, остановленная, вытесненная, выгруженная или неизвестная сессия → `404`; идентификатор остановленной сессии повторно не выдаётся. Обе ссылки открываются без входа в HA — тот же приём, что у штатных camera/tts прокси.
- **Revised 2026-11-30 (`ad68bf4`, `fix/pre-5.0-hardening`, [A-136](project-audit.md#a-136-ссылка-архивного-просмотра-истекает-раньше-сессии)):** у архивного токена убран срок. Прежний 10-минутный TTL от выдачи обрывал воспроизведение живой сессии, потому что плеер перечитывает плейлист по исходному адресу. Граница доступа теперь — жизнь сессии: неиспользованная ссылка умирает с ней по idle-таймеру через 60 с. **Остаточный риск (принят):** держатель ссылки, опрашивающий плейлист чаще раза в 60 с, держит сессию — и доступ к этой одной записи — живой без предела по времени; память ограничена лимитом сессий (4 × 64 MiB, вытеснение LRU), а доступ не расширяется за пределы одной записи одной камеры. Пересылать ссылку посторонним не стоит, как и ссылку клипа.
- **Revised 2026-11-30 (`1f64973`, `fix/pre-5.0-hardening`):** у архивной сессии появился абсолютный предел жизни — 2 ч от создания по монотонным часам (`_SESSION_MAX_LIFETIME_SEC`), с запасом больше любого просмотра одного события. Опрос плейлиста продлевает только idle-таймер: по истечении предела view останавливает сессию и отвечает тем же `404`, что у остановленной, а медиаисточник такую сессию не переиспользует. Остаточный риск выше сужен: держатель утёкшей ссылки удерживает сессию и доступ к одной записи не дольше двух часов.
- **Merge gate:** static-only write paths реализуются по ADR-0006 — с пометкой «static-only», внятным отказом оператора и приёмкой по первому живому подтверждению. Пути, выдающие физический доступ, — временный доступ (A-118, `mh-temp-pass`) и ключи (A-94), — проходят каждый отдельную аттестацию `security-auditor`; записи в настройки камеры (A-95) — общую матрицу ревью.

### S-30. Учётные данные в URL go2rtc попадают в diagnostics

- **Status:** ✅ **RESOLVED** — в `master` (`c146870`, [PR #109](https://github.com/gentslava/elektronny-gorod/pull/109)). Исходно P1. Условие — секрет введён в URL go2rtc и пользователь выгружает диагностику. В проверке использовались только синтетические данные.
- **Evidence:** `normalize_base_url()` сохраняет userinfo/path/query в URL. Config Flow и OptionsFlow записывают URL; ранее `async_get_config_entry_diagnostics()` маскировала отдельные поля логина и пароля, а URL оставляла целиком.
- **Как исправлено (`c146870`):** `CONF_GO2RTC_BASE_URL` добавлен в `TO_REDACT` в `diagnostics.py`, поэтому `async_redact_data()` полностью редактирует `go2rtc_base_url` в `entry.data` и `entry.options` (включая inline userinfo, токены в reverse-proxy path, query/fragment и malformed punycode `xn--`) без изменения сохранённых настроек подключения и config flow. Подтверждено синтетическими регрессиями в `tests/test_diagnostics.py` и изолированными пробами.
- **Acceptance:** sentinel в userinfo или query не встречается в выгрузке из обоих хранилищ. Покрыть существующие записи, сохранив рабочий URL подключения. См. [A-126](project-audit.md#a-126-diagnostics-выгружает-учётные-данные-из-url-go2rtc).

### S-31. Повторный вход молча перепривязывал запись к другому аккаунту

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `abc98b4`). Исходно Important (пред-релизное ревью 2026-11-30, `security-auditor`).
- **Файл:** `config_flow.py:get_account`, `_is_same_account`.
- **Что было:** нативный reauth знает, какую запись чинить, но не знает, вошёл ли человек в тот же аккаунт. `get_account` безусловно делал `async_update_reload_and_abort(reauth_entry, data_updates=data)`: вход по другому номеру или токену другого лицевого счёта переписывал в запись чужие `account_id`, `subscriber_id` и токены. Запись под прежним именем начинала показывать камеры и замки другого аккаунта, автоматизации на её сущностях — открывать чужие двери, а исходный аккаунт молча пропадал из HA.
- **Как исправлено (`abc98b4`):** перед обновлением записи сверяются `account_id` и `subscriber_id`; при расхождении — abort `wrong_account` с именем записи в тексте, `entry.data` не меняется. Имя аккаунта не сверяется — оператор вправе его сменить. Номер, которого в записи нет, не сверяется: самые первые версии их не сохраняли, и отказ оставил бы такую запись без способа починки.
- **Revised 2026-12-06 (`followup/ha-2026-12-minimum`, [A-151](project-audit.md#a-151-вход-по-sms-отказ-оператора-показывался-как-неизвестный-ответ-неверный-код--как-некорректный-формат)):** номера сверяются прямым сравнением, без строковой нормализации из `abc98b4`. Запись и вход хранят их одного типа — `account_id` строкой, `subscriber_id` числом: так их отдают `auth/v2/login` и `subscriber-places`. Прежние версии писали их из профиля, ответа которого в снимках нет, — там типы прямо не наблюдались, опора та же: поля абонента в этих ответах и модель приложения. Миграции эти поля не трогают (evidence — в A-151 Revised 2026-12-06). Записи с переставленными типами не бывает, поэтому тест `test_reauth_matches_account_across_stored_types`, подставлявший её вручную, удалён.
- **Остаток:** для старых записей без сохранённых `account_id`/`subscriber_id` сверка пропускается до первого успешного повторного входа — этот вход может привязать запись к любому аккаунту. Успешный вход сохраняет оба номера, и со следующего повторного входа сверка работает.
- **Проверка:** `test_reauth_into_another_account_leaves_entry_untouched`, `test_reauth_of_entry_without_account_ids_still_works`, `test_reauth_fixes_entry_even_if_operator_renamed_account` (`tests/test_config_flow.py`); перевод abort-причины — в трёх файлах переводов.

## P2 — желательно

### S-26. Ответ response-only действия попадает в журнал через `websocket_api`

- **Status:** 🟢 **ACCEPTED** — вне контроля интеграции.
- **Что происходит:** `homeassistant/components/websocket_api/http.py` пишет на DEBUG весь исходящий кадр целиком, а ответ действия лежит внутри кадра `call_service`. Человек, включивший `logger: default: debug` (или адресно `websocket_api: debug`) и создавший приглашение из «Инструментов разработчика», получает действующую ссылку в `home-assistant.log`.
- **Почему не чинится кодом:** response-only действие обязано вернуть значение, а writer принадлежит ядру.
- **Что сделано:** сток назван в README (ru/en) рядом с оговоркой про трассировки скриптов, в докстринге обработчика и здесь. Заявление в `strings.json` ограничено интеграцией, а не HA целиком.
- **Найдено:** `security-auditor` при аттестации кандидата `feat/guest-invite`; воспроизведено через настоящий WS-клиент. Наши sentinel-тесты этот сток не видят — они зовут `hass.services.async_call` и слой WS не проходят.

### S-27. Редакция `link` закрывает ключ, а не invite-payload

- **Status:** ✅ **RESOLVED** — исправлены утверждения, не код.
- **Что было заявлено:** комментарий в `_logging.py`, ADR-0004 и запись S-21 говорили, что ключ `link` в `SENSITIVE_KEYS` не даст «первой же попытке залогировать ответ оператора» выдать действующее приглашение.
- **Почему неверно:** соседнее поле `message` — готовый текст для пересылки, и та же ссылка лежит в нём дословно. `redact()` над ответом оператора маскирует `link` и оставляет `message`.
- **Почему не расширили список:** `message` встречается в payload-ах истории событий и в трансляциях исключений; глобальная маска зарезала бы диагностику там, где она нужна, то есть породила бы новый дефект вместо закрытия старого. Отдельный набор ключей под invite-payload заводится тогда, когда такой лог появится.
- **Найдено:** `security-auditor` при аттестации кандидата `feat/guest-invite`, воспроизведено прогоном `redact()` по закоммиченной фикстуре.

### S-29. `apk-cert.py` не проверял подпись, а документация утверждала обратное

- **Status:** ✅ **RESOLVED** — проверка подписи APK в `master` (PR #100, `05bc922`).
- **Что было:** скрипт сверял отпечаток сертификата, а плейбук и разбор называли это проверкой подписи. Отпечаток не меняется, если у подлинного APK перевернуть байт в середине, не тронув блок подписи, — то есть подменённый пакет с зеркала проходил как подлинный.
- **Fix:** скрипт стал верификатором схемы v2: подпись над `signed data` открытым ключом подписанта, соответствие сертификата ключу, пересчёт дайджеста содержимого. Блок подписи ищется по якорю спецификации — вплотную перед central directory, — а не поиском по файлу: иначе у XAPK находился блок вложенного APK, а вставка байтов между блоком и central directory проходила.
- **Найдено:** `security-auditor` при аттестации кандидата `feat/guest-invite`; второй круг (якорь блока) — `security-auditor` и `code-reviewer`.

### S-22. Frontend dev-toolchain advisories

- **Status:** 🟡 **OPEN** (pre-existing; not shipped in the HACS runtime).
- **Severity:** P2 for developers using local development servers.
- **Area:** Development dependencies.
- **Evidence:** The frontend lockfile has direct `esbuild@0.28.1`. `vitest@2.1.9` and `vite@5.4.21` still pull advisories (`GHSA-5xrq-8626-4rwp`, `GHSA-fx2h-pf6j-xcff`), including nested `esbuild@0.21.5` (`GHSA-67mh-4wv8-2f99`).
- **Impact:** production/HACS receives only the prebuilt static JS bundle and none of these packages. Repository scripts use `vitest run`, not the Vitest UI server, so the critical server path is not exposed by the documented workflow. A developer who exposes a Vite/Vitest dev server to an untrusted network remains at risk.
- **Recommended fix:** separate dependency-only change to supported `vitest@4` and current esbuild, followed by the full frontend test suite, TypeScript check, production build and bundle diff review. Do not use `npm audit fix --force` without reviewing the major-version migration.
- **First step:** approve the dependency upgrade as its own focused task/commit.

### S-11. Логирование `Failed to fetch balance: %s` f-string

- **Status:** ✅ **RESOLVED** — прежнего exception-log в `sensor.py` больше нет; balance читается из coordinator snapshot. Secret-log scanner дополнительно блокирует f-string и unsafe exception values в `LOGGER.*`.
- **Original Impact:** `e` мог содержать ClientResponse с URL → утечка через `repr()`.

### S-12. SHA1 для пароля

- **Файл:** `helpers.py:hash_password`.
- **Impact:** SHA1 — устаревший алгоритм. Но это формат серверного API; не наша уязвимость. Документировать.

### S-13. Hardcoded crypto «соль» (reverse-engineered)

- **Файл:** `helpers.py:hash_password_timestamp`.
- **Impact:** юридический риск (использование reverse-engineered протокола в нарушение ToS оператора). Не уязвимость, но требует понимания.
- **Mitigation:** документировать ограничения в README; рекомендовать пользователям предоставлять access_token напрямую (advanced mode) как альтернативу.

### S-14. UUID не привязан к HA install_id

- **Status:** ✅ **RESOLVED** — reauth-часть в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `36566ef`); повторное добавление — через [PR #122](https://github.com/gentslava/domru-elektronny-gorod/pull/122) (merge `0348020`, `75a9e09`), `SECURITY_OK` на финальном candidate `a4a7190`. Подтверждено владельцем на пререлизе `pr-122`: повторное добавление того же аккаунта останавливается, запись не меняется.
- **Файл:** `user_agent.py:UserAgent.__init__`, `config_flow.py:async_step_reauth`, `get_account`.
- **Impact:** каждый раз новый UUID при создании UserAgent — это нарушает «привязку» сессии на стороне оператора. От `uuid` зависит идентификатор устройства для push, и новый `uuid` выглядит у оператора как вход с другого телефона.
- **Mitigation:** uuid сохраняется в `entry.data` и переживает перезагрузку ([A-119](project-audit.md#a-119-поднятие-app_version-не-доходило-до-уже-настроенных-записей)); reauth входит от имени устройства записи: `async_step_reauth` восстанавливает User-Agent из `entry.data` (uuid и модель телефона) и `operator_id`, а вход паролем или по SMS переписывает из ответа только `operator_id` и `account_id`.
- **Revised 2026-11-30:** прежний текст утверждал, что uuid не пересоздаётся при reauth, — это было неверно: флоу заводил свежий `UserAgent()` и записывал новые uuid и модель телефона поверх сохранённых. Найдено `security-auditor` на пред-релизном ревью; исправлено `36566ef`, регрессии `test_reauth_keeps_the_stored_device` и `test_reauth_by_sms_keeps_device_and_takes_new_operator` (`tests/test_config_flow.py`).
- **Остаток (✅ RESOLVED в PR #122, P3, `75a9e09`):** повторное добавление уже настроенной учётной записи через «Добавить интеграцию» (`SOURCE_USER`, прежнее совпадение по имени, счёту и абоненту в `get_account`) обновляло запись с новым User-Agent — для оператора тот же «вход с нового телефона». Теперь тот же токен или тот же счёт и абонент дают abort `already_configured` (`_async_abort_entries_match`), и запись не меняется; чинят её только нативным reauth от имени устройства записи. Регрессии `test_adding_the_same_account_again_aborts` (`tests/test_config_flow.py`, в том числе при сменённом оператором имени) и `test_adding_the_same_account_again_leaves_the_entry_alone` (`tests/test_reauth_reload.py`: данные записи и число её загрузок не меняются).

## P3 — низкий

### S-23. Config-entry title в persistent FCM Repairs

- **Status:** 🟢 **ACCEPTED** (owner confirmation 2026-08-11).
- **Data:** автоматически созданный title интеграции содержит resident name и operator `accountId`; FCM Repairs не читает токены/credentials из `entry.data`, но пользовательский переименованный title копируется verbatim.
- **Persistence:** `is_persistent=True` дублирует title из `.storage/core.config_entries` в `.storage/repairs.issue_registry`.
- **Audience / required control:** новой категории доступа внутри HA не появляется: и `repairs/list_issues`, и `config_entries/get` доступны authenticated HA users, причём второй endpoint уже возвращает `entry.title`. Event обновления Repairs содержит только action/domain/issue ID; новые логи title не выводят. Diagnostics обязательно redacts every `title` key, поэтому user-shared export не переносит resident name/account ID за пределы HA. Release documentation должна отдельно говорить, что Repairs намеренно показывает локальный config- entry title; без этой оговорки или diagnostics redaction S-23 больше не считается принятым.
- **Accepted trade-off:** небольшое дублирование PII принято ради понятного UX при нескольких аккаунтах — пользователь сразу видит, у какого entry отключён realtime FCM, вместо последовательной перезагрузки всех аккаунтов.
- **Revisit:** если HA сузит доступ к config-entry titles или entry title начнёт содержать дополнительные чувствительные данные, placeholder нужно удалить либо заменить privacy-safe идентификатором. Пользователям не следует помещать credentials в произвольно переименованный title.

### S-15. Случайный Pixel device fingerprint

- **Файл:** `user_agent.py:UserAgent.__init__`.
- **Impact:** ToS-вопрос; не уязвимость безопасности.

### S-17. go2rtc.py — сырой ClientError в логе (NEW)

- **Файл:** `go2rtc.py:cleanup_go2rtc_stream`.
- **Код:** `LOGGER.debug("go2rtc cleanup request failed: %s", err)`
- **Impact:** `str(ClientError)` может содержать URL. В **текущем** flow URL = `{base_url}/api/streams?src=ha_check_<uuid>` (validation cleanup, synthetic stream name, креды в Authorization header а не в URL) → реальной утечки нет. Паттерн фрагильный, противоречит defense-in-depth из `camera.py` (`from None`).
- **Fix:** логировать `type(err).__name__` вместо `err`. НЕ блокер.

### S-18. go2rtc.py — сырой response body в логе (NEW)

- **Файл:** `go2rtc.py:validate_go2rtc`, `cleanup_go2rtc_stream`.
- **Код:** `LOGGER.debug("...failed: %s %s", resp.status, body)`
- **Impact:** body от go2rtc в validation/cleanup flow = echo dummy src (`rtsp://127.0.0.1...` / `ha_check_<uuid>`) без operator-токена → безопасно в текущем использовании. Unbounded body-логирование — фрагильно.
- **Fix:** логировать только `resp.status`. НЕ блокер.

### S-19. Uplink-микрофон: AuthZ + AudioBridge LAN-exposure (ADR-0013, A-85)

- **Status:** 🟢 **ACCEPTED-by-design** (решение пользователя — accept-risk + документировать; guard **не** добавляется). Связано с [audit A-85](project-audit.md) + [ADR-0013](../decisions/0013-uplink-mic-transport.md).
- **Severity:** low/medium.
- **Файлы:** `uplink_ws.py` (WS-команда `elektronny_gorod/intercom_uplink`), `sip/call_controller.py` (`feed_uplink`), `sip/bridge.py` (`AudioBridge`).

**S-UP-01 — uplink AuthZ (accept-risk).** WS-команда `intercom_uplink` доверяет **любому authenticated HA-юзеру**: любой авторизованный пользователь HA может «говорить» (стримить микрофон) в активный вызов домофона.

- **Обоснование принятия:** паттерн **зеркалит штатный HA voice-assistant** (`connection.async_register_binary_handler` — тот же авторизованный WebSocket, через который проходит весь UI). HA-модель доверия: authenticated = trusted. Per-call AuthZ-разграничение поверх этого было бы **отклонением** от платформы, не митигацией реальной угрозы.
- **Окно атаки эфемерно:** uplink работает только при активном вызове (~120с), вне вызова команда возвращает error (нет активного контроллера/sink).
- **Mitigation:** ничего не добавляем (by-design). Документировано как known-limitation в A-85. Если в будущем появится multi-tenant сценарий — тогда пересмотр через новый ADR.

**S-DL-01 — downlink AuthZ и диагностика звонка (на ревью security-auditor, [ADR-0018](../decisions/0018-guest-audio-ws-downlink.md), A-162).** WS-команда `elektronny_gorod/intercom_downlink` отдаёт голос гостя активного вызова любому авторизованному пользователю HA — та же граница доверия, что у S-UP-01 и у видео `camera.intercom_call`; подписка возможна только во время отвеченного вызова и снимается на его конце. Интеграция аудио не логирует; ядро HA пишет содержимое исходящих WS-сообщений при debug-логе `homeassistant.components.websocket_api` и последнее сообщение очереди в ошибке «Client unable to keep up» (не больше одного пакета 40 мс). Диагностика звонка карточки пишет в журнал HA через `system_log.write` только состояния и счётчики: адреса, порты, URL кандидатов, сущности и идентификаторы не собираются, `scrub()` выбрасывает запрещённые ключи и строки-адреса; подкласс `RTCPeerConnection` только запоминает соединения страницы для `getStats`. Решение о принятии — за security-auditor и владельцем.

**AudioBridge LAN-exposure (downlink-аудио).** `AudioBridge` (`sip/bridge.py`) поднимает HTTP-сервер на `0.0.0.0` на порту, который выбирает ОС (mpegts/aac-аудио гостя; фиксированный порт убран в A-160) для доступа go2rtc по LAN.

- **Severity:** low — bind на все интерфейсы, но: (1) **эфемерно** на время вызова (teardown на hangup/BYE); (2) контент = аудио гостя у двери, не секрет/токен; (3) bind `0.0.0.0` нужен, чтобы go2rtc (отдельный процесс/контейнер) дотянулся по LAN-адресу хоста (`detect_lan_ip()`).
- **Status:** accepted-by-design. Возможное hardening (bind на конкретный LAN-IP вместо `0.0.0.0`) — polish-backlog, не блокер.

### S-24. `_sync_visibility` пишет раскладку видимости в журнал (KNOWN, accepted)

- **Status:** 🟢 **ACCEPTED** — не дефект, зафиксировано, чтобы не считалось пропущенным.
- **Файлы:** `__init__.py:_sync_visibility` — `LOGGER.debug` на скрытие и на показ, по строке на сущность; `LOGGER.info` на сохранение пользовательского override.
- **Что в журнале:** `entity_id` и `unique_id` каждой сущности, чью видимость меняем. `unique_id` собирается из `place_id` / `access_control_id` / `entrance_id` / camera id. По совокупности строк восстанавливается раскладка видимости, которую человек настроил в приложении оператора.
- **Почему принято:** ADR-0004 и [`no-secret-logs.md`](../../.agents/rules/no-secret-logs.md) относят эти идентификаторы к internal references, а не к PII — они же стоят в обычных REST-URL и не маскируются там. Секретов, токенов и заголовков в этих строках нет. Основной объём на `debug`, то есть без явного включения в журнал не попадает.
- **Найдено:** `security-auditor` при аттестации PR #96 (S-51 в отчёте круга). Строки присутствуют в коде до этой ветки дословно и ею не менялись.
- **Оговорка для будущих ревью:** инвариант «разобранные идентификаторы не уходят в журнал», закреплённый тестом `test_partial_settings_keep_what_parsed`, покрывает цикл обновления координатора — но не `_sync_visibility`, который живёт вне его. Понимать инвариант шире не следует.

### S-25. Класс, который проходит мимо шаблонного сканирования (для будущих ревью)

- **Status:** 🟢 **ACCEPTED** — не находка, а поправка к методу проверки.
- **Что это:** точные моменты пользовательских событий — входов, звонков, открытий двери, — вынесенные руками из игнорируемых снимков в отслеживаемый файл.
- **Почему проходит мимо:** сканирование ищет формы токенов, идентификаторов, адресов и телефонов. Посекундная временная метка не подходит ни под одну, поэтому проходит чистой — при том что это поведенческие данные: когда именно человек был дома и аутентифицировался, с точностью до миллисекунды, привязанное к названному устройству.
- **Откуда взялось:** при аттестации A-117 в запись аудита попали три момента входа из живых сессий. `security-auditor` их не отметил (шаблоны не совпали), нашёл `qa-engineer` по смыслу. Вычищено до публикации.
- **Правило:** `.gitignore` на снимках держится ровно до тех пор, пока значения из них не переносят в отслеживаемый файл. Доказательство, снятое со снимка, формулируется отношением и именами полей — не значениями. Имена самих снимков тоже указатели: они раскрывают даты съёмки.
- **Revised 2026-11-30 ([S-35](#s-35-настоящие-accountid-и-subscriberid-абонента-из-har-в-тестах)):** сверки по формам мало — настоящий семизначный номер счёта неотличим по форме от синтетического. Метод: собрать числовые литералы из 6–12 цифр во всех отслеживаемых файлах и сверить с числовыми значениями под **любым** ключом JSON в локальных снимках, без учёта регистра ключа (forpost отдаёт PascalCase: `ID`, `CameraID`, `Time`); совпадение — находка, кроме заведомо публичных значений (номера сборок приложения, публичные константы из APK), которые перечисляются явно. Список ключей идентификаторов как метод недостаточен — он пропустил forpost-идентификаторы в `api-reference.md`. Целых литералов тоже мало: сверять нужно и дробные числа, и ISO-даты (третья переаттестация нашла так настоящие баланс и дату списания); совпадения с общими для всех абонентов значениями — границы региона оператора, зарезервированные адреса вроде `198.18.0.0/15`, короткие тайминги — перечисляются явно как не-PII. Скрипт сверки печатает только файлы, строки и количество, сами значения — нет.

### S-32. Квадратичные регэкспы распознавания ServicePipe блокировали event loop

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `d778fcb`, `5de4343`). Исходно Minor (пред-релизное ревью 2026-11-30, `security-auditor`).
- **Файл:** `http.py` (`_SP_SHAPE1_RE`, `_SP_SHAPE1_ID_RE` — теперь `_shape1_request_id` с `_SP_P_TAG_RE`, `_SP_REQUEST_ID_ATTR_RE` и `_SP_SHAPE1_ID_TEXT_RE`, `_SP_SHAPE2_ID_RE`).
- **Что было:** распознавание HTML-заглушки WAF ([A-92](project-audit.md#a-92-html-service-pipevpn-block-маскируется-под-обычную-api-ошибку)) идёт синхронно в event loop по телу до 64 KiB. Атрибуты тега матчились `[^>]*`, и с каждого `<p` перебор уходил до конца тела; между переводом строки и `id:` стоял `\s*`, захватывавший все следующие переводы строки с каждого стартового. Патологическое тело в 64 KiB держало loop до 173 с — весь HA не отвечал. Подложить такое тело может только тот, кто отвечает вместо оператора (сам оператор, его WAF или посредник при сломанном TLS), поэтому вероятность низкая, а последствие — отказ в обслуживании всего HA.
- **Как исправлено (`d778fcb`):** атрибуты ограничены `[^<>]*`, между переводом строки и `id:` — только `[ \t]*`; выражения линейны на любом теле до 64 KiB. Регрессия на патологическом теле — в `tests/test_http.py`.
- **Revised 2026-11-30 (`5de4343`, ревью CodeRabbit на PR #115):** утверждение о линейности было неверным для `_SP_SHAPE1_ID_RE`. При одном незакрытом `<p` с повторами атрибута `id="REQUEST-ID"` выражение «тег с атрибутом и `>`» откатывалось к каждому вхождению атрибута и с каждого снова доходило до конца тела: 64 KiB держали loop 0,8–1,3 с, рост ×4 на удвоение тела. Исправлено поиском целого тега: `_SP_P_TAG_RE` проходит каждый тег `<p …>` один раз, атрибут проверяется внутри найденного тега, текст после тега — прежним выражением; классификация незакрытого тела как блокировки и откат номера на заголовок не менялись. Все выражения `_SP_*` проверены на враждебных телах до 64 KiB — худшее около 2 мс. Тело из отчёта добавлено в параметризацию `test_servicepipe_detection_is_linear_on_hostile_body`, порог теста снижен с 1 до 0,25 с: прежний пропускал этот перебор на быстрой машине.

### S-33. Настоящий идентификатор запроса WAF из публичного issue в тестах

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `84246b5`). Исходно Minor, класс [S-25](#s-25-класс-который-проходит-мимо-шаблонного-сканирования-для-будущих-ревью).
- **Что было:** настоящий `X-SP-CRID` из публичного issue #102 был перенесён в фикстуры тестов. Значение — идентификатор конкретного запроса конкретного абонента к WAF оператора; по нему оператор связывает блокировку с сессией человека. Шаблонное сканирование его не видит: под формы токенов, телефонов и адресов он не подходит.
- **Как исправлено (`84246b5`):** значение заменено синтетическим той же формы; само значение в документах не приводится. В истории git оно остаётся — историю `master` не переписываем, а в публичном issue оно опубликовано автором.
- **Правило (дополняет S-25):** идентификаторы из чужих логов и issue в фикстуры не переносятся — только синтетические значения той же формы.

### S-34. Sentinel-тест ссылки временного доступа не проходит через транспорт

- **Status:** 🔴 **OPEN** — QA-пробел, найден на пред-релизном ревью 2026-11-30; поведение кода не затронуто.
- **Severity:** P3.
- **Файлы:** `tests/test_temporary_access.py`, `http.py`.
- **Что не так:** sentinel `sharedLinkMessage` для временного доступа ([A-118](project-audit.md#a-118-временный-доступ-по-выбранным-объектам)) проверяется с замоканным API, то есть мимо настоящего `http.py`, который и пишет запрос и ответ в журнал. У приглашения в дом sentinel идёт двумя слоями — через транспорт и через действие (S-21); у временного доступа транспортного слоя нет, и регрессия, начавшая логировать тело ответа `mh-temp-pass`, этим тестом не поймается.
- **Recommended fix:** добавить sentinel через настоящий `http.py` по образцу приглашения в дом, с ASCII-маркером.

### S-35. Настоящие accountId и subscriberId абонента из HAR в тестах

- **Status:** ✅ **RESOLVED** — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) (merge `3b90d4f`; `0dae1b0`). Исходно Important, класс [S-25](#s-25-класс-который-проходит-мимо-шаблонного-сканирования-для-будущих-ревью) / [S-33](#s-33-настоящий-идентификатор-запроса-waf-из-публичного-issue-в-тестах); найдено `security-auditor` при аттестации кандидата.
- **Что было:** с 2026-05-25 настоящие номер лицевого счёта и идентификатор абонента из локальных HAR-снимков лежали в отслеживаемых файлах — в фикстурах тестов config flow, diagnostics, http и маскирования, а номер счёта ещё и в примере комментария `_logging.py`. По этой паре оператор однозначно находит абонента. Шаблонное сканирование их не видит: семизначное число неотличимо по форме от синтетического.
- **Как исправлено (`0dae1b0`):** значения заменены синтетическими той же формы (7 цифр); тесты по-прежнему сверяют строковое и числовое представление, маскирование auth-путей и заголовок записи «Имя (accountId)». Сверка со значениями из фиксированного списка ключей идентификаторов других совпадений не дала, но этот метод оказался неполным (см. ниже). В истории git они остаются — историю `master` не переписываем.
- **Revised 2026-11-30 (переаттестация кандидата):** повторная сверка по значениям под **любым** ключом нашла ещё одно место того же класса: пример ответа forpost-событий в `docs/architecture/api-reference.md` содержал настоящие идентификатор события, внутренний forpost-id камеры и посекундное время события из локального снимка. Forpost отдаёт ключи в PascalCase (`ID`, `CameraID`, `Time`), поэтому сверка по списку camelCase-ключей их не видела. Значения заменены синтетическими той же формы, время в строке `Message` приведено к синтетическому `Time`. После этого сверка по любому ключу даёт совпадения только с публичными номерами сборок приложения и публичной константой FCM из APK. Сами значения в документах не приводятся.
- **Revised 2026-11-30 (третья переаттестация, Minor):** сверка дробных чисел и ISO-дат нашла в примере ответа finance того же документа настоящие баланс и дату следующего списания из снимка (`amountSum` — из того же ответа). Значения заменены синтетическими той же формы. Отдельно опознать абонента по ним нельзя — номер счёта из дерева убран выше, — но это финансовые данные абонента из того же источника.

### S-36. Источники стрима вызова в YAML go2rtc: токен оператора и учётные данные go2rtc

- **Status:** 🟡 **REMEDIATION-IN-REVIEW** — исправлено в ветке `fix/call-stream-put` ([A-157](project-audit.md#a-157-patch-превращает-eg_intercom_call-в-alias-видеопотока)); найдено `code-reviewer`, `ha-expert`, `qa-engineer` (раунд 1) и `security-auditor` (раунд 2, S-A157-01) при ревью кандидата.
- **Severity:** P2.
- **Файлы:** `call_camera.py` (`_build_call_stream`, `_is_go2rtc_camera_stream`), `go2rtc.py` (`put_call_stream`).
- **Что было:** A-157 перевёл стрим вызова с PATCH на PUT, а PUT go2rtc записывает все `src` в свой YAML-конфиг (`app.PatchConfig`), откуда их отдаёт и `GET /api/config`. Первым `src` шёл URL видео камеры как есть: (1) при отказе go2rtc в PATCH — прямой URL оператора с токеном (fallback менеджера); (2) в штатном пути — RTSP-URL go2rtc с логином и паролем go2rtc (`include_credentials=True`). Если в конфиге go2rtc `rtsp.username/password` заданы ссылками `${ENV}` или через credentials directory, после PUT пароль лежал в YAML открытым текстом — до teardown и во всех копиях файла, снятых за время звонка.
- **Как исправлено:** видео идёт в стрим вызова, только если URL камеры — RTSP go2rtc-стрима `eg_<camera>` на `rtsp_host:8554`; иначе стрим вызова собирается из одного моста. Сам источник собирается заново, без userinfo: `rtsp://127.0.0.1:8554/eg_<camera>#media=video`. RTSP-сервер go2rtc 1.9.15 и 1.10.0 не спрашивает авторизацию у loopback-подключений (`internal/rtsp/rtsp.go`: «skip check auth for localhost»); на этом же построен штатный `ffmpeg:<имя стрима>` go2rtc.
- **Evidence:** проба на настоящих go2rtc 1.9.15 и 1.10.0 с RTSP-авторизацией через `${ENV}` и RTSP на всех интерфейсах: пароля нет ни в `src` PUT, ни в YAML, ни в `/api/config`; с LAN-адреса без учётных данных — 401, то есть авторизация действует; видео H264 приходит, звук — из моста. Регрессия — `test_call_stream_never_carries_the_operator_url` (настоящие камера и менеджер, синтетические токен и пароль) и `test_call_stream_video_comes_over_loopback_without_go2rtc_credentials`.
- **Граница:** RTSP go2rtc должен слушать loopback на 8554 — так по умолчанию (`:8554`), и тот же порт интеграция уже требует от `rtsp_host`.
- **URL для HA:** `stream_source()` камеры вызова отдаёт HA `rtsp://<логин>:<пароль>@<rtsp_host>:8554/eg_intercom_call`, если учётные данные go2rtc заданы, — тем же `Go2RtcClient.rtsp_url(..., include_credentials=True)`, что обычные камеры. Сама интеграция держит этот URL только в памяти (кэш звонка A-88), в журнал и в источники своего PUT его не пишет. Дальше им распоряжается ядро так же, как источником любой камеры с RTSP-паролем, — см. [S-37](#s-37-учётные-данные-go2rtc-в-stream_source-камер-уходят-в-go2rtc-и-журнал-ядра).

### S-37. Учётные данные go2rtc в `stream_source()` камер уходят в go2rtc и журнал ядра

- **Status:** 🟢 **ACCEPTED** — контракт ядра, вне контроля интеграции (решение координатора 2026-12-08 по раунду 4 ревью A-157).
- **Что происходит:** если в настройках интеграции заданы логин и пароль go2rtc, камеры домофона (`stream_manager.py`, `include_credentials=True`) и, после A-157, камера вызова отдают ядру `rtsp://<логин>:<пароль>@<rtsp_host>:8554/eg_…`. WebRTC-провайдер go2rtc ядра передаёт этот URL своему go2rtc через `streams.add` (PUT), и тот записывает его в свой YAML и отдаёт в `GET /api/config` под идентификатором камеры HA; запись остаётся и после конца звонка. Если регистрация провайдера с preload падает (например, YAML go2rtc недоступен на запись), `camera.webrtc.async_call_webrtc_provider` пишет ERROR traceback, и текст ошибки `go2rtc-client` содержит этот URL.
- **Почему не чинится кодом:** у ядра нет другого канала передать RTSP-пароль, кроме URL из `stream_source()`; без него подключение не с loopback получает 401 и камера не показывает ни видео, ни звук (A-157, F-QA-R3-1). Так ядро обращается с источником любой камеры с RTSP-паролем. Запись провайдера и логирование принадлежат ядру и `go2rtc-client`.
- **Граница:** встроенный go2rtc HA слушает loopback, и при `rtsp_host` на loopback пароль не нужен вовсе; сток возникает только при RTSP-авторизации go2rtc, заданной в интеграции. Источники стрима вызова, которые пишет сама интеграция, учётных данных не содержат (S-36).
- **Найдено:** `ha-expert`, `qa-engineer`, `security-auditor` в раунде 4 ревью A-157; воспроизведено настоящим `WebRTCProvider` ядра на go2rtc 1.9.15 и 1.10.0 с синтетическими учётными данными. Для камер домофона сток существовал и раньше.

## CI / Secrets

| Аспект | Статус |
|---|---|
| `release.yaml` использует `secrets.GITHUB_TOKEN` | ✅ стандартно |
| Нет hardcoded API keys в коде | ✅ |
| Нет `.env` в репозитории | ✅ |
| Pre-commit hook на проверку секретов | 🔴 нет |

## MCP / Tools

Репозиторий содержит `.claude/`, `.cursor/` и `.github/copilot-instructions.md`; модель прав и запрещённые операции описаны в [`aidd/mcp-tools.md`](../aidd/mcp-tools.md). Agent/tool contracts не должны читать или выводить ignored `research/scripts/auth.env` и capture artifacts. Pre-commit secret hook всё ещё backlog; до него обязательны diff-scoped secret scan и review перед коммитом.

## Dependency vulnerabilities

`manifest.json:requirements` содержит `firebase-messaging>=0.4.5` (FCM-вызов, ADR-0011 — `0.4.5` является проверенным минимумом, а обновления выше него разрешены; тянет protobuf / http_ece / cryptography; «серая зона» приватных API Google задокументирована в [A-80](project-audit.md)). `audioop-lts` для G.711-транскода SIP (A-81), как и `aiohttp`/`voluptuous`/`yarl`, поставляется HA core; минимальная поддерживаемая HA 2026.8.1 уже закрепляет `audioop-lts==0.2.2`. CVE-risk core-зависимостей управляется HA core; внешние pip-deps обновляются по линии поддержки upstream (см. A-80 §Watch).

## Сводный план

| ID | Что | Приоритет | Trade-off | Owner |
|---|---|---|---|---|
| S-01 | Удалить лог токена | P0 | none | Security |
| S-02 | Redact headers / data в логах | P0 | потеря удобства отладки → компенсируется feature flag | Security |
| S-03 | Redact auth response body | P0 | то же | Security |
| S-04 | Логировать `entry_id` вместо `entry.data` | P0 | none | Security |
| S-05 | Shared `ClientSession` | P0 | требует прокинуть `hass` глубже | Architecture |
| S-06 | Не логировать contract | P1 | none | Security |
| S-07 | Auto-refresh на 401 | P1 | требует код | Architecture |
| S-08 | `diagnostics.py` с redaction | P1 | мелкая работа | HA Expert |
| S-09 | `ClientTimeout` | P1 | none | Architecture |
| S-10 | Retry/backoff | P1 | требует код | Architecture |

## Definition of done для SECURITY_OK gate

- [x] **S-01..S-04, S-06 исправлены** (ветка `hotfix/p0-security`; верифицировано по коду 2026-05-30).
- [x] Добавлен helper `_logging.py` с `SENSITIVE_KEYS` + `redact()` (ADR-0004).
- [x] `bash .agents/hooks/check-secret-logs.sh` проходит: прямые sensitive values в `LOGGER.*` не найдены; безопасные `len(value)`/`redact(value)` не считаются утечками.
- [x] S-05 (shared ClientSession) — RESOLVED (ADR-0008).
- [x] S-A71-01 (operator-токен в traceback go2rtc PUT) — RESOLVED (`from None`).
- [x] **S-08 — `diagnostics.py` с redaction** (RESOLVED в 3.3.0).
- [x] **S-09 — `ClientTimeout` на основном API** (RESOLVED; retry отдельно S-10).
- [x] **S-16 diagnostics mitigation** — go2rtc credentials входят в `TO_REDACT`; plaintext HA storage остаётся accepted backlog.
- [ ] **S-21** — применить credential constraints и sentinel tests при реализации оставшихся mobile-app-parity slices (key, private camera); archive и guest закрыты.
- [ ] S-07 (auto-refresh на 401) — Итерация 3 после подтверждения, когда приложение вызывает refresh (HAR или код приложения, см. A-22).
- [ ] S-17/S-18 (go2rtc.py raw logging) — P3, defense-in-depth, по мере touch.
- [x] S-31, S-32, S-33, S-35 и reauth-часть S-14 — в `master` через [PR #115](https://github.com/gentslava/elektronny-gorod/pull/115) после аттестации `security-auditor` на финальном candidate.
- [ ] S-34 (транспортный sentinel временного доступа) — P3, по мере touch.
- [x] Остаток S-14 (ручное повторное добавление) — в `master` через [PR #122](https://github.com/gentslava/domru-elektronny-gorod/pull/122) после аттестации `security-auditor` на candidate `a4a7190`.

S-21 — частично gate будущего кода: archive и guest реализованы вместе с контролями, key и private camera ещё нет. Текущий `SECURITY_OK` не отменяется, но остаточные риски guest-ссылки (websocket_api на debug, трассировки скриптов) названы выше и лежат вне контроля интеграции.

## Next reading

- For all findings: `project-audit.md`
- For HA-checklist: `ha-compatibility.md`
- For roadmap: `roadmap.md`
- For testing of fixes: `testing/strategy.md`
