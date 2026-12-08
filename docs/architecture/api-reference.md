Status: Active Owner: Reverse Engineer Agent + HA Expert Agent Last reviewed: 2026-12-07 (бренд записи NTK/ERTH, A-156; HAR 9.11.0 `sms-wrong-code` и `screens-neighbors`; static APK diff 9.11.0 → 9.12.0 — 2026-11-27; static «Умный Дом.ру» 9.9.0 → 9.12.0 — 2026-12-01)

Source files:
- `custom_components/elektronny_gorod/api.py` (текущая реализация)
- `custom_components/elektronny_gorod/http.py` (headers, user-agent)
- `custom_components/elektronny_gorod/const.py` (BASE_API_URL, APP_VERSION)
- `custom_components/elektronny_gorod/user_agent.py` (формат UA)
- `custom_components/elektronny_gorod/helpers.py` (auth hashing)
- `custom_components/elektronny_gorod/fcm.py` (FCM-приём события вызова)

Related docs:
- `../decisions/0006-mirror-app-behavior.md`
- `../decisions/0007-stateful-emulator-baseline.md`
- `../aidd/runbooks/har-collection.md`
- `overview.md`
- `../audit/project-audit.md`

Used by agents:
- HA Expert, Architecture, Security, Reverse Engineer

Quality gates:
- AUDIT_DONE

---

# API Reference — `myhome.proptech.ru`

Reverse-engineered API reference для бэкенда `myhome.proptech.ru`, обслуживающего мобильные приложения «Мой Дом» (Электронный город / Новотелеком) и «Умный Дом.ру». Правила заполнения — [ADR-0006: Mirror application behavior](../decisions/0006-mirror-app-behavior.md).

🔴 **Конкретные значения (account_id, place_id, tokens, адреса, телефоны) — placeholders в этом документе.**

## Source captures

| Date | App | Scenario | Evidence |
|---|---|---|---|
| 2026-07-15 | Мой Дом 9.9.0 | password auth + bootstrap | decrypted HAR |
| 2026-07-15 | Мой Дом 9.9.0 | SMS auth + bootstrap | decrypted HAR |
| 2026-07-15 | Мой Дом 9.9.0 | main tabs, events, balance | decrypted HAR |
| 2026-07-15 | Мой Дом 9.9.0 | camera events + live stream | decrypted HAR |
| 2026-07-15 | Мой Дом 9.9.0 | events/archive and owner/guest screens | AVD runtime UI; network contracts are HAR/static-tier as marked below |
| 2026-07-15 | Умный Дом.ру 9.9.0 | password auth and current account surface | AVD runtime UI; gated key/private-camera screens were unavailable on this account |
| 2026-07-15 | Мой Дом 9.9.0 | full app network flow | PCAP: DNS/TLS/SIP/video transport; HTTP remains encrypted |
| 2026-10-26 | Мой Дом 9.11.0 | camera archive: live, event from list, timeline seek, ongoing event; main tabs | decrypted HAR (`event-in-progress-playback`) |
| 2026-10-26 | Мой Дом 9.11.0 | full app crawl: cold start, главная, камера подъезда (live, событие, «Скачать», скорость, пред./след., fullscreen), 3 камеры лифтов, 1 публичная городская камера без событий, вкладка «События» (фильтры, paging, вызов → камера на момент вызова), «Люди», «Кабинет», «Добавить гостя» | decrypted HAR (`full-app-crawl`) + mitmproxy `.flow` (STOMP-кадры); тела FLV (`research/api/streams/`, не коммитятся) — только проба контейнера/кодека |
| 2026-10-26 | Мой Дом 9.11.0 | camera archive, второй прогон: вкладки, DND, онбординг «добавить камеру» | mitmproxy `.flow` (`event-in-progress-playback-2`), включая STOMP-кадры |
| 2026-12-01 | Мой Дом 9.11.0 | вход по SMS с неверным кодом: 3 неверных кода, повторный запрос SMS, ещё 2 неверных кода; успешного входа нет | decrypted HAR (`sms-wrong-code`) |
| 2026-12-01 | Мой Дом 9.11.0 | cold start, pull-to-refresh главного экрана, «Настроить экран» с сохранением без изменений, вкладки «События», «Люди», «Кабинет» | decrypted HAR (`screens-neighbors`) |

Static diffs for both 9.9.0 flavours are summarized in [`research/apk/9.9.0-analysis.md`](../../research/apk/9.9.0-analysis.md). Signed APK 9.12.0 was compared against 9.11.0 on 2026-11-27: no endpoint path changes; temporary-access DTO gained optional `openCount` (static-only), see [`9.12.0-analysis.md`](../../research/apk/9.12.0-analysis.md). Signed «Умный Дом.ру» 9.12.0 (`91200000`) was compared on 2026-12-01 against its 9.9.0 and against «Мой Дом» 9.12.0: the same build of the shared code, identical endpoint paths and Moshi DTO tables; behaviour differs only where the code branches on the brand (UA brand, `appId`, start-screen auth choice). Every «Мой Дом» 9.12.0 static-only contract below therefore holds statically for «Умный Дом.ру» 9.12.0 too, see [`umnydom-9.12.0-analysis.md`](../../research/apk/umnydom-9.12.0-analysis.md).

Evidence labels in this reference:

- **HAR-confirmed** — method/path and payload were observed on the wire.
- **Runtime UI** — the screen/behaviour was exercised on the AVD, but its request may not have been captured.
- **Static-only** — Retrofit/DTO contract was extracted from the signed APK. It is implementation input, not a promise that the current account or backend enables the feature. Implementing it is allowed per [ADR-0006](../decisions/0006-mirror-app-behavior.md): the label stays until a HAR or a live probe confirms the call, and whatever was observed becomes a sanitized fixture.

## Изменения 9.9.0 → 9.11.0 (HAR 9.11.0, 2026-10-26)

Сводка по двум захватам 9.11.0 («Мой Дом», Android AVD, mitmproxy) против HAR 9.9.0 от 2026-07-15. Операторские хосты в 9.11.0: `myhome.proptech.ru`, `static.proptech.ru`, `forpost-<N>.novotelecom.ru:18081` (`N` = 07/15/20), `myhome-savevideo.ertelecom.ru`. Остальное (Firebase/Crashlytics/`connectivitycheck`/`play.googleapis.com`) — шум, не документируется.

- **Контракт запуска не менялся.** Cold start 9.11.0 — тот же набор, что и в 9.9.0: `POST device-installations`, `GET subscriber-places`, `GET places/{place_id}/cameras`, `GET places/{place_id}/accesscontrols`, `GET places/{place_id}/screen-sections`, `GET v2/places/{place_id}/public/cameras`, `GET stomp/available-features`, `POST subscriberNotifications`, `POST communications`, `GET settings/screens`, WS `/events`. Сравнение структур ответов с HAR 9.9.0 показало идентичную форму для `subscriber-places`, `cameras`, `screen-sections`, `settings/screens`, `available-features`, `communications`, `device-installations`, `events/search`, `v2/forpost/cameras/{id}/events`, `video`.
- **Новые поля.** `recordType` в элементах `GET .../accesscontrols` (на уровне access control; в `entrances[]` его нет) и `GET v2/places/{place_id}/public/cameras`; в HAR 9.9.0 его не было. Наблюдённые значения — `MOTION_WITH_BUFFERING` (3 из 3 SIP-домофонов) и `CONTINUOUS` (19 из 19 публичных камер). Остальные значения enum не подтверждены.
- **Nullable.** `GET .../finance` → `data.amountSum` в 9.11.0 равен `null` (в 9.9.0 был числом); потребитель не должен предполагать `float`.
- **Новые endpoints относительно HAR 9.9.0.** `GET /rest/v1/places/{place_id}/cameras/models`, `GET /api/mh-camera-personal/mobile/v1/accountId/{account_id}/check` (оба — только `.flow` второго прогона), `GET static.proptech.ru/assets/cameras/<model>-wo-back.png` и STOMP-кадры (подписка `/user/queue`). Остальное, что выглядит «новым» относительно HAR 9.9.0 (`video?TS=`, `events/{id}/downloads`, `guests/link`), в документе уже было из более ранних снимков и AVD; здесь оно подтверждено HAR 9.11.0.
- **Документированные endpoints, которых нет в этих сценариях:** `GET /public/v1/operators` и auth-цепочка (в 9.11.0 залогиненный cold start без повторного входа), `GET subscribers/profiles`, `POST .../sipdevices` (в crawl вызов не принимали), `DELETE subscriberNotifications`, `GET .../cameras/features/info`, `GET mh-camera-personal/.../cameras/{id}/events`, `mh-temp-pass`, private-camera settings. Это не признак удаления: сценарии их не вызывают (`profiles` и `features/info` нет и в HAR 9.9.0 от 2026-07-15).
- **Экраны без собственного трафика.** Вкладки «Люди» (карточка гостя), «Кабинет» (уведомления, разрешения, помощь, о приложении, оплата), фильтры «События» (дата, устройства, люди) и fullscreen камеры не породили в crawl ни одного нового запроса к операторским хостам: данные берутся из уже загруженных `subscriber-places?placeId=`, `finance`, `events/search`. `do_not_disturb` в crawl вообще не запрашивался; он есть только во втором прогоне.
- **Стенд, а не контракт.** В `device-installations` и `subscriberNotifications` из 9.11.0 нет `pushToken`: AVD `sdk_gphone64_arm64` не выдал FCM-токен. Ответы `myhome.proptech.ru` несут `set-cookie: spid=...` и `x-sp-crid`; приложение `Cookie` не возвращает.
- **Bearer уходит и на `static.proptech.ru`.** Запросы картинок моделей камер несут `Authorization`, `operator` и `traceparent` так же, как REST. Нужен ли токен серверу статики — не проверено; в логах/diagnostics такой URL всё равно нельзя печатать вместе с headers.

## Backends — separate ecosystems

Бэкенд `myhome.proptech.ru` обслуживает **три разных мобильных приложения** (один backend, три фронтенда), плюс существует отдельный legacy-бэкенд `my.2090000.ru` старого приложения «Электронный город»:

| Приложение | Package | Brand-code (UA) | Backend | Auth |
|---|---|---|---|---|
| **«Мой Дом»** (записи «Электронного города») | `ru.inetra.intercom` | `ntk` | `myhome.proptech.ru` | Signed-request (sha1+md5 hashes) → `MHAT<uuid>` token |
| **«Умный Дом.ру»** (записи Дом.ру, A-156) | `com.ertelecom.smarthome` | `erth` | `myhome.proptech.ru` (+ `api-mobile.dom.ru` для biller в старых HAR) | вход по `AUTH_PROVIDER`: `myhome` — тот же mh-auth (SMS/пароль) → `MHAT`; `erid` — Keycloak OAuth2 PKCE (`id.dom.ru/realms/b2c`, `proptech-client`) → JWT |
| «Электронный город» (старое) | `com.electronnijgorod.novosibirsk` | — | `my.2090000.ru` (`api.novotelecom.ru` для OAuth) | Keycloak OAuth2 (`client_id=mlk:android`) |

🎯 **`myhome.proptech.ru` принимает оба формата** Bearer-токенов:
- `MHAT<uuid>` (issued endpoint'ами `/auth/v[23]/auth/...`) — для «Мой Дом».
- Standard **JWT RS256** от Keycloak Дом.ру (`iss: https://id.dom.ru/realms/b2c`, `azp: proptech-client`) — для «Умный дом» Дом.ру.

UA-поле `brand-code` (3-е по счёту) — `ntk` для «Мой Дом», `erth` для «Умный Дом.ру». Это бренд **сборки приложения**, а не оператора договора: оператор — отдельное поле UA и заголовок `operator`, и «Умный Дом.ру» на аккаунте Новотелекома шлёт `erth` с оператором 1.

**Интеграция эмулирует «Мой Дом» для договоров «Электронного города» и «Умный Дом.ру» для договоров Дом.ру** (`myhome.proptech.ru`, оба через mh-auth; A-156, полная карта брендовых полей — [`research/apk/9.12.0-domru-invite-temp-pass.md`](../../research/apk/9.12.0-domru-invite-temp-pass.md#7-карта-бренда-ntk--erth-и-профиль-записи-a-156)). Брендовые поля — UA, `appId` push-регистрации, `app` приглашения, SIP `app-id` и Firebase-проект — меняются только набором (`brand.py`). Старое приложение использует совсем другой DTO (`{id, type, category, objectId, title, isMain, address, model, mac, ip}` через `/api/ntk-video-equipment/rest/v1/devices`) и Keycloak — реализация параллельного backend-клиента — отдельная задача.

⚠️ **Capture HAR от ЭГ через MITM-proxy не работает.** Сервер `my.2090000.ru` имеет anti-MITM WAF: 403 на первый же `GET /api/appVersionCheck` с response header `x-sp-crid` (correlation id WAF). Patched через apk-mitm APK НЕ помогает — header `ntk-user-agent: MLK/3.6.6 (...)` приложение шлёт правильно (interceptor работает), но WAF блокирует по **TLS fingerprint (JA3)**: handshake Charles/mitmproxy ≠ handshake OkHttp Android. Решение существует только через **in-process Frida** (frida-gadget injected в APK, hook OkHttp до encryption — TLS handshake делает приложение само, свой JA3 сохраняется). Для нашей integration ЭГ не нужен, в scope не входит.

**Важное общее знание из reverse engineering обоих приложений:**
- Ни один из бэкендов **не различает на API-уровне** «домовая камера» vs «городская». Оба возвращают плоский список.
- Оба используют **user-side preferences** для UX-фильтрации:
  - «Мой Дом» — `/settings/screens` (`entities` vs `hidden`)
  - «Электронный город» — `PUT /rest/v1/devices/{id}` с `isMain: bool`
- Оба show «only domovaya cameras» решают через юзерский выбор в приложении, не через server categorization. Это значит интеграция не должна изобретать heuristic-категории — только уважать user preferences (что мы делаем через `hidden_by=INTEGRATION` в реестре сущностей).

## Общие свойства

- **Base URL:** `https://myhome.proptech.ru`.
- **WebSocket:** `wss://myhome.proptech.ru:443/events` (STOMP-over-WebSocket).
- **Транспорт:** HTTPS (HTTP/2 для REST, HTTP/1.1 для WebSocket upgrade).
- **Формат:** JSON.
- **Кодировка:** UTF-8.
- **Аутентификация:** `Authorization: Bearer <access_token>` (формат токена: `MHAT<uuid>`).

## Стандартные headers (для всех аутентифицированных запросов)

```
accept-encoding: gzip
authorization: Bearer <access_token>
content-type: application/json; charset=UTF-8   ← для JSON body (POST/PUT/DELETE)
operator: <operator_id>                          ← обычно "1"
traceparent: 00-<32hex>-<16hex>-01               ← W3C distributed tracing
user-agent: <UA-pattern>
```

### User-Agent формат

```
<Manufacturer> <Model> | Android <ver> | <brand-code> | <app_version> (<app_version_code>) | <account_id> | <operator_id> | <uuid> | <place_id>
```

Поле `<brand-code>` — бренд приложения (`zyc.name().lowercase()`), а не оператор:
- `ntk` — «Мой Дом»; интеграция шлёт его для договоров «Электронного города» (`operatorId` 1).
- `erth` — «Умный Дом.ру»; интеграция шлёт его для договоров Дом.ру (A-156).

Примеры:

```
Nothing A065 | Android 16 | ntk  | 9.9.0 (90900020)  | <account_id> | 1 | <uuid> | <place_id>
Nothing A065 | Android 16 | erth | 9.9.0 (90900020)  | <account_id> | 1 | <uuid> | <place_id>
```

Замечания:
- Наш `user_agent.py` использует пул Pixel — backend принимает любой Android-формат.
- Для **WebSocket handshake** user-agent содержит `null` в полях account_id и place_id (поля пустые до выбора place).
- Для **pre-auth** запросов (`device-installations`, `subscriberNotifications`-DELETE, public endpoints) — account_id пустой, place_id может быть пустым или текущим, operator_id может быть `null`.
- UUID стабилен per-install (один на одно устройство).
- Runtime `APP_VERSION`: **9.12.0 (91200000)** — подтверждено манифестом подписанного APK ([static-only разбор](../../research/apk/9.12.0-analysis.md), 2026-11-27). Последний HAR — **9.11.0**, 2026-10-26: UA `... | ntk | 9.11.0 (91100000) | ...`, `appVersion: "9.11.0"`, `appVersionCode: 91100000`; формат UA и набор стандартных headers в нём не изменились. HAR 9.12.0 не снимался. «Умный Дом.ру» (`erth`) после 9.9.0 (90900020) не снимался. **Static-only, «Умный Дом.ру» 9.12.0:** формат UA тот же класс, что у «Мой Дом» 9.12.0 — `… | erth | 9.12.0 (91200000) | …`; бренд — константа сборки (`ntk` / `erth`), от оператора не зависит. Тот же бренд задаёт `appId` (`2` / `4`) в `device-installations`, `subscriberNotifications`, `communications` и `guests/link?app=` ([`umnydom-9.12.0-analysis.md`](../../research/apk/umnydom-9.12.0-analysis.md)).

### `traceparent` header

Приложение **отправляет** W3C trace context: `traceparent: 00-<32hex traceid>-<16hex spanid>-01`. Наш [`http.py`](../../custom_components/elektronny_gorod/http.py) этот header не отправляет. Гэп: [audit A-52](../audit/project-audit.md).

## Auth flow

### Phone → contracts

```
GET /auth/v2/login/{phone}
```

Возможные ответы:
- **200** — password-flow требуется.
- **300** — список контрактов в теле: `[{accountId, subscriberId, operatorId, placeId, address}, ...]`.
- Договор (300 и 307) — модель приложения `ContractAddressRaw`: обязательны только `operatorId` (число) и `address` (строка), `accountId`, `profileId`, `subscriberId` и `placeId` допускают null (static 9.12.0, `ContractAddressRawJsonAdapter`). Без обязательного поля приложение считает весь ответ неизвестной ошибкой; интеграция так же отвечает `unknown_status`.
- **307** — один договор в теле: `{accountId, subscriberId, operatorId, placeId, address}` (static-only, «Мой Дом» 9.12.0, разбор ответа `yv6`: тело — один `ContractAddressRaw`, действие `InsertSMSCodeAction` без экрана выбора адреса; SMS запрашивается тем же `POST /auth/v2/confirmation/{phone}`, что после выбора). Как редирект не следуется: interceptor приложения (`lid`) — application interceptor OkHttp без `followRedirects(false)`, а OkHttp идёт по 307 только при `Location`, значит, приложение видит 307 без `Location`; aiohttp без `Location` тоже отдаёт ответ как есть. Заголовок `login` ответа приложение сохраняет, но не использует. В HAR не наблюдался (8 ответов `login`, 3 логина).
- **204** — `unregistered`.
- **400** — `invalid_login`.

### Password auth

```
POST /auth/v2/auth/{phone}/password
Body: {"login": "<phone>", "timestamp": "<ISO>", "hash1": "<sha1-b64>", "hash2": "<md5>"}
```

Crypto — см. `hash_password` и `hash_password_timestamp` в [`helpers.py`](../../custom_components/elektronny_gorod/helpers.py).

Response shape:
```json
{
  "operatorId": 1,
  "operatorName": "string",            // "Новосибирск"
  "tokenType": "Bearer",
  "accessToken": "MHAT<uuid>",
  "expiresIn": null,                   // schema-поле присутствует, значение null
  "refreshToken": null,                // для password-flow refreshToken = null
  "refreshExpiresIn": null
}
```

На 400 — `invalid_password`.

### SMS auth

```
POST /auth/v2/confirmation/{phone}
Body: {operatorId, accountId, address, profileId?, subscriberId, placeId}
```

Тело — модель приложения `ContractAddressRaw{operatorId, accountId, address, profileId, subscriberId, placeId}` (static «Мой Дом» и «Умный Дом.ру» 9.12.0: `gj2`, значения из договора ответа `auth/v2/login` через `o6e.T`). Приложение сериализует её Moshi, а он поля со значением null не пишет: `profileId` уходит, только если в договоре он есть; во всех HAR входа `profileId: null`, поэтому в HAR его в теле нет. Интеграция повторяет это: поля в порядке модели, null и отсутствующие поля не отправляются.

Возможные ответы: 200 (SMS отправлен), 429 (`limit_exceeded`).

HAR 9.11.0, 2026-12-01 (`sms-wrong-code`): первый запрос и повторный по кнопке «Отправить код» после таймера (около 2 минут) — оба `200` с пустым телом, тело запроса одинаковое: `{operatorId:int, accountId:str, address:str, subscriberId:str, placeId:int}`. Два запроса за 2,5 минуты лимит не вызвали; ответ 429 и его тело в HAR не наблюдались, `limit_exceeded` остаётся непроверенным. `{phone}` в пути — 10 цифр без префикса страны.

```
POST /auth/v3/auth/{phone}/confirmation
Body: {operatorId, login, accountId, profileId?, confirm1, confirm2 (оба = code), subscriberId}
```

Тело — модель приложения `LoginPhoneRaw{operatorId, login, accountId, profileId, confirm1, confirm2, subscriberId}` (static 9.12.0: `sf0`); `profileId` — тот же, что в запросе SMS, null не пишется.

Справочник `operatorId`: 1 — Новотелеком («Электронный город»), 2–74 — филиалы Дом.ру с биллингом RIAS. Во всех HAR входа `operatorId = 1`. На ответ 300 (и 307) `GET /auth/v2/login/{phone}` интеграция пишет в журнал одну строку WARNING о форме договоров: `operatorId`, набор ключей, какие из них null, тип и длина `profileId` — без номеров счёта, абонента, места, адреса и телефона.

Response shape:
```json
{
  "operatorId": 1,
  "operatorName": "Новосибирск",
  "tokenType": "Bearer",
  "accessToken": "MHAT<uuid>",
  "expiresIn": null,
  "refreshToken": "MHAT<uuid>",        // refreshToken == accessToken (одинаковое значение)
  "refreshExpiresIn": null
}
```

⚠️ **`refreshToken == accessToken`** в SMS-flow — это не баг парсинга, а реальный response. Бэкенд отдаёт один и тот же opaque token и в качестве access, и в качестве refresh — поэтому «refresh» сводится к переиспользованию того же токена. В password-flow `refreshToken = null` вообще.

#### Ошибки подтверждения кода

**Неверный код — HTTP 406** (found in HAR 2026-12-01-sms-wrong-code). Пять неверных кодов подряд — три к первой SMS, два после повторной отправки — дали один и тот же ответ, без блокировки по числу попыток:

```http
HTTP/2.0 406
Content-Type: application/json

{"errorCode": "3001", "errorMessage": null}
```

- Ключ `errorTitle` в теле отсутствует, `errorMessage` — JSON `null`. Заголовка `Retry-After` нет.
- Код, устаревший после повторной отправки SMS, отдельно не проверен: настоящий код из SMS агенту неизвестен, поэтому все пять попыток были просто неверными. Отличается ли ответ на старый код от ответа на неверный — **не проверено**.
- В UI приложение показывает под полем «Неправильный код» (runtime UI, тот же прогон).
- Тело запроса: `{operatorId:int, login:str, accountId:str, confirm1:str, confirm2:str, subscriberId:str}`; `login` совпадает с `{phone}` в пути (10 цифр), `confirm1 == confirm2`, код из SMS — 4 цифры.

**Разбор ошибок в приложении** (static-only, «Мой Дом» 9.12.0, обработчик ответа `confirmation`): тело читается как `ApiResponseErrorRaw{errorCode: String (обязателен), errorTitle: String?, errorMessage: String?}`. Порядок проверок:

| Условие (в порядке проверки) | Тип действия приложения | Текст сервера | В HAR |
|---|---|---|---|
| `200` | разбор токенов | — | 2026-07-15 `login-sms-flow` |
| `502`–`504` | `SERVER_PLANNED_WORK` | нет | не наблюдалось |
| `errorCode == "3002"` при любом статусе | `ERROR_WRONG_CODE` (`ErrorWrongSmsCodeAction`) | `errorMessage` | не наблюдалось |
| `400` | `ERROR_LOGIN` | нет | не наблюдалось |
| `401` | `UNAUTHORIZED_ACTION` | `errorMessage` | не наблюдалось |
| `403` | `ERROR_RIAS` | `errorMessage` | не наблюдалось |
| `406` | `ERROR_ENTER` | `errorMessage`, при `null` — текст из ресурсов клиента | **да**: `errorCode "3001"` на неверный код |
| `409` | `ERROR_CONTRACT` | `errorMessage` | не наблюдалось |
| `429` | `ERROR_LIMIT` (`ErrorLimitAction`) | `errorMessage` | не наблюдалось |
| иначе | `UNKNOWN_ERROR` | нет | — |

`errorTitle` разбирается в DTO, но этим обработчиком не используется. Если тело не JSON или пустое, `errorCode` становится `"unknown"`, а текст берётся из ресурсов клиента.

Строка `"3001"` в dex приложения 9.12.0 не встречается: приложение распознаёт неверный код по статусу 406, а не по `errorCode`. Код `3002` проверяется до статуса; на этом аккаунте сервер его ни разу не вернул, при каких условиях он приходит — **не проверено**. У «Умный Дом.ру» 9.12.0 этот обработчик и нормализация номера (`[^0-9]`) те же самые, static-only ([`umnydom-9.12.0-analysis.md`](../../research/apk/umnydom-9.12.0-analysis.md)).

🟡 **Отклонение интеграции ([A-151](../audit/project-audit.md#a-151-вход-по-sms-отказ-оператора-показывался-как-неизвестный-ответ-неверный-код--как-некорректный-формат), исправление в PR #119):** `api.py:verify_sms_code` отображал 406 в `invalid_format` («Некорректный формат данных»), хотя по HAR 406 + `3001` — неверный код. В ветке отказы всех шагов входа разбираются по этой таблице: 406 и 3002 на подтверждении — `invalid_code`.

### Refresh access_token

**Status: unknown.** Существует ли refresh-flow и когда приложение его вызывает, не подтверждено (подтверждают HAR или код приложения). См. [ADR-0006](../decisions/0006-mirror-app-behavior.md), [audit A-22](../audit/project-audit.md).

### Альтернатива: Keycloak OAuth2 (брендинг Дом.ру)

Приложение «Умный дом» Дом.ру (`com.ertelecom.smarthome`) использует **Keycloak OAuth2 Authorization Code + PKCE** flow:

```
GET  https://id.dom.ru/realms/b2c/.well-known/openid-configuration
GET  https://id.dom.ru/realms/b2c/protocol/openid-connect/auth?...
POST https://id.dom.ru/realms/b2c/login-actions/authenticate    ← username/password form
POST https://id.dom.ru/realms/b2c/protocol/openid-connect/token
     Body: code=<>&grant_type=authorization_code&redirect_uri=smarthome://com.ertelecom.smarthome/success-auth&code_verifier=<>
```

Token response: standard OIDC `{access_token: <JWT RS256>, ...}`. JWT содержит `iss: https://id.dom.ru/realms/b2c`, `azp: proptech-client`. Этот JWT **принимается напрямую** `myhome.proptech.ru` как Bearer-токен — то есть backend поддерживает **bridge** между MHAT-токенами и Keycloak-JWT.

После получения JWT приложение делает:

1. **`GET /api/mh-customer-device/mobile/public/v1/customers/device-installations`** — bootstrap (см. ниже).
2. **`GET /api/mh-auth/mobile/v1/address`** — получить список адресов/контрактов, привязанных к Keycloak-юзеру (см. ниже).
3. **`POST /api/mh-auth/mobile/v1/customers/{customer_id}`** — select customer (см. ниже).
4. После этого — обычные `/rest/v3/subscriber-places`, `/rest/v1/places/...` запросы.

**Static-only, обе сборки 9.12.0:** URL Keycloak в клиенте не зашит — его дают `AUTH_PROVIDER.erid{url, clientId, showInWebView}` из ответа `device-installations`. Discovery — `<url>/.well-known/openid-configuration`, PKCE через AppAuth, redirect `smarthome://com.ertelecom.smarthome/success-auth`. Новое против «Умный Дом.ру» 9.9.0 — `showInWebView`: при `true` вход и выход идут во встроенном WebView (`ErIdWebAuthActivity`), иначе в браузере. «Мой Дом» (`ntk`) этот выбор игнорирует и всегда ведёт во вход по телефону. «Умный Дом.ру» (`erth`) выбирает стартовый экран по `AUTH_PROVIDER`: `myhome` и полный `erid` → выбор способа, только `erid` → Keycloak, только `myhome` → вход «Мой Дом»; без ответа — экран ошибки. Ветвление восстановлено JADX с ошибками. Что сервер отдаёт для `appId: 4` — **не проверено** ([`umnydom-9.12.0-analysis.md`](../../research/apk/umnydom-9.12.0-analysis.md)).

🔵 **Для нашей integration этот путь не реализуем** — но факт того, что backend принимает JWT, оставляет дверь открытой на случай, если Электронный город когда-нибудь перейдёт на тот же Keycloak.

🟢 **Cross-brand identity:** пользователь со своим **ЭГ-аккаунтом** (логин / телефон, выданные Электронным городом) **успешно логинится в приложение Дом.ру «Умный дом»** через Keycloak `id.dom.ru/realms/b2c`. Это означает:

- Keycloak `id.dom.ru/realms/b2c` — **общий identity provider для всех абонентов proptech-платформы**, включая ЭГ, Дом.ру, и других операторов на ЭР-Телеком-стеке. Пользователи биллингов разных брендов «перетекают» в один Keycloak-realm.
- Это подтверждает hint `AUTH_PROVIDER.erid` в bootstrap `device-installations` (см. ниже): даже клиент «Мой Дом» получает указание на Keycloak Дом.ру, потому что бекенд готов к **единому identity** через Keycloak.
- Гипотеза: миграция «Мой Дом» с MHAT-flow на Keycloak — вопрос времени, а не наличия инфраструктуры. После миграции наш auth-код может тоже перейти на OAuth2/PKCE, как у `com.ertelecom.smarthome` сегодня.

### `GET /api/mh-auth/mobile/v1/address`

🎯 **Только Keycloak-flow.** Список адресов для текущей сессии (Keycloak JWT в Bearer). Используется ВМЕСТО `/auth/v2/login/{phone}` (которая работает только для MHAT-flow).

Response shape:
```json
{
  "availableOperation": {
    "SHOW_ADDRESS_LIST": true,
    "ADD_ADDRESS": true,
    "SEARCH_ACCOUNT_IDS": true
  },
  "address": [
    {
      "subscriberId": "number",
      "accountId": "string",
      "placeId": "number",
      "address": "string",                // полный, не замаскированный
      "defaultLogin": "null|string",
      "operatorId": "number",
      "subscriberType": "number"          // observed: 1 = owner
    }
  ]
}
```

🔵 Для «Мой Дом» MHAT-flow эта функциональность реализована через 300-ответ на `/auth/v2/login/{phone}` — содержимое то же, формат немного другой.

### `POST /api/mh-auth/mobile/v1/customers/{customer_id}`

🎯 **Только Keycloak-flow.** Body: пустой. Response: пустой (200). Скорее всего «select active customer in session» — bind Keycloak-сессии к конкретному subscriberId, после чего place-scoped endpoints начинают работать.

## Bootstrap / startup endpoints

### `GET /public/v1/operators`

Список доступных операторов (Электронный город, Дом.ру и т.д.).

Response shape:
```json
{
  "data": [
    {
      "id":              1,
      "dispName":        "Новосибирск",
      "location":        null,                                         // null для оператора 1 — определяется явно
      "authUrl":         "https://billing.novotelecom.ru/user/v1/",
      "infoUrl":         "https://2090000.ru",
      "mobileFeatures":  []
    },
    {
      "id":              2,
      "dispName":        "Санкт-Петербург",
      "location": {
        "coordinates": {
          "minPoint": { "longitude": 30.0896894, "latitude": 59.7761714 },
          "maxPoint": { "longitude": 30.5677067, "latitude": 60.0921253 }
        },
        "accountIdPrefix":   "780",
        "accountIdPrefixes": []
      },
      "authUrl":         "https://spb.db.ertelecom.ru/cgi-bin/ppo/es_webface/open_auth.authorize_password",
      "infoUrl":         "https://domru.ru",
      "mobileFeatures":  ["ALLOW_NEW_ADDRESS"]
    }
    // ... ещё N городов Дом.ру
  ]
}
```

🎯 **Открытия:**
- Оператор `id=1` («Новосибирск» / Электронный город) использует **billing.novotelecom.ru** для auth, остальные — **db.ertelecom.ru** (Дом.ру).
- `location.coordinates` — bounding box города (для auto-detect города по GPS).
- `accountIdPrefix` — первые цифры account_id (помогает в SEARCH_ACCOUNT_IDS).
- `mobileFeatures` — feature flags для UI (`ALLOW_NEW_ADDRESS` — можно добавить новый адрес из приложения).

Используется приложением при первом запуске. **У нас не реализован** — см. [audit A-53](../audit/project-audit.md).

### `POST /api/mh-customer-device/mobile/public/v1/customers/device-installations`

🎯 **Bootstrap endpoint** — конфигурация клиента после установки/каждого запуска.

Request body shape:
```json
{
  "appVersionCode": 90900020,
  "installationId": "<uuid>",          // тот же UUID, что и в UA
  "appId": 2,                          // 2 для «Мой Дом»
  "appVersion": "9.9.0",
  "platform": "google",                // именно "google", не "android"
  "isDevelop": false,
  "deviceManufacturer": "Nothing",
  "deviceModelName": "A065",
  "osVersion": "16",
  "deviceId": "<android_id 16hex>"
}
```

Response shape (с реальными значениями оператора Дом.ру):
```json
{
  "data": {
    "AUTH_PROVIDER": {
      "erid": {
        "url": "https://id.dom.ru/realms/b2c/",   // ← Keycloak Дом.ру (см. backends section)
        "clientId": "proptech-client"
      }
    },
    "MOBILE_URL": {
      "domain": {
        "backend": "myhome.proptech.ru",
        "genesys": "genesys.domru.ru",            // Genesys CCaaS (Дом.ру customer support)
        "stomp": "myhome.proptech.ru",            // 🎯 STOMP URL = тот же хост, что REST
        "expiredAt": 1780300042665                // unix-ms — когда обновить config
      },
      "policy": "https://static.proptech.ru/files/documents/politika-moydom.html"
    }
  }
}
```

🎯 **Ключевые открытия:**
- `stomp == backend` — STOMP server и REST backend на одном хосте; динамический discovery не даст другого URL.
- `AUTH_PROVIDER.erid` указывает **на Keycloak Дом.ру** даже для приложения «Мой Дом» — это hint, что backend готов к миграции на единый Keycloak (но пока «Мой Дом» использует свой MHAT-flow).
- Имя поля `erid` — вероятно, отсылка к российскому требованию рекламной маркировки (ERID), но используется здесь как identifier provider config.
- `appId: 2` для «Мой Дом»; у «Умный Дом.ру» — `4` (static-only, константа бренда `ERTH(4)` в 9.12.0).
- `AUTH_PROVIDER.erid` в клиенте 9.12.0 — `{url, clientId, showInWebView}`; `showInWebView` появился после «Умный Дом.ру» 9.9.0 (static-only).
- Живая проба 2026-12-01 (pre-auth, без токена, случайный `installationId`, User-Agent 9.12.0): и `appId: 4` (`erth`), и `appId: 2` (`ntk`) получили `AUTH_PROVIDER: {"myhome": {}}` без `erid`, ключи `data` — `AUTH_PROVIDER`, `MOBILE_URL`. По `f70`/`ke6` это `MYHOME_AUTH`: «Умный Дом.ру» сейчас ведёт на тот же вход по SMS/паролю через `myhome.proptech.ru`, что и «Мой Дом». В HAR «Умного Дом.ру» 9.3.0 (2026-05) было только `erid` — выбор способа входа сервер меняет без обновления приложения.

**Частично используется:** интеграция шлёт этот POST в рамках привязки push-токена (см. [Push-регистрация (FCM)](#push-регистрация-fcm), ADR-0011), но **не** для динамического discovery URLs из ответа — `BASE_API_URL` пока hardcoded. Динамический discovery поможет при миграции бэкенда. См. [audit A-51](../audit/project-audit.md).

### `POST /api/mh-customer-communication/mobile/v1/communications`

Stories/banner bootstrap, добавленный в 9.9.0. Наблюдался после обоих auth-flow.

Request:

```json
{
  "appId": 2,
  "appVersion": "9.9.0",
  "appVersionCode": 90900020,
  "platform": "google"
}
```

Response top-level shape: `{banners: [...], stories: [...]}`. Это UI-контент мобильного приложения; текущей HA entity-модели не требуется.

### `GET /rest/v1/subscribers/profiles`

Профиль владельца аккаунта.

Response shape:
```json
{ "data": { "subscriber": { "id, accountId, name, ... } } }
```

Интеграция до 5.0 вызывала его после каждого входа. С [A-151](../audit/project-audit.md#a-151-вход-по-sms-отказ-оператора-показывался-как-неизвестный-ответ-неверный-код--как-некорректный-формат) абонент берётся из выбранного договора или из записи, имя — из `subscriber-places` без фильтра (`api.py:query_login_subscriber`), как у приложения; профиль не запрашивается. Токен выдаётся на одного абонента (static «Мой Дом» 9.12.0, в «Умный Дом.ру» так же): SMS-подтверждение `auth/v3/auth/{login}/confirmation` несёт `LoginPhoneRaw{operatorId, login, accountId, profileId, confirm1, confirm2, subscriberId}` выбранного договора, вход ER ID — `POST api/mh-auth/mobile/v1/customers/{customerId}`, пароль — по одному договору; мульти-аккаунта в сессии нет. В HAR ответ `subscriber-places` без фильтра — всегда места одного абонента (25 из 25); несколько абонентов (владелец и гость) приходят только на `subscriber-places?placeId=…` — это участники одного места, а не места токена (8 из 33 ответов). Больше одного абонента в ответе без фильтра интеграция считает дрейфом формы: одна строка WARNING и отказ `unknown_account`. Эндпоинта нет и в коде приложений: GET не объявлен ни в «Умный Дом.ру» 9.9.0 и 9.12.0, ни в «Мой Дом» 9.12.0 — есть только `PUT rest/v1/subscribers/profiles/places/{subscriberPlaceId}/nickname` (`research/apk/umnydom-9.12.0-analysis.md`). У гостя (`subscriberType: "guest"`, HAR гостевой сессии) `subscriber.accountId` в `subscriber-places` — `null`, номер счёта есть только в ответе `/auth/v2/login`.

🔴 **Приложение этот запрос не делает.** Ни в одном HAR в `research/api/` (9.9.0 и 9.11.0, включая вход по SMS `2026-07-15-login-sms-flow` и `2026-12-01-sms-wrong-code`, cold start и crawl) вызова `subscribers/profiles` нет. После успешного `confirmation` приложение 9.9.0 вызывает `POST /api/mh-customer-communication/mobile/v1/communications`, `GET /rest/v3/subscriber-places` и `POST /rest/v1/subscriberNotifications`, затем запросы места. Те же данные абонента приложение получает из:

- `GET /auth/v2/login/{phone}` (ответ `300`, до SMS): массив договоров `[{operatorId:int, subscriberId:int, accountId:str, placeId:int, address:str, profileId:null}]` (HAR 2026-12-01-sms-wrong-code);
- `GET /rest/v3/subscriber-places`: в каждом элементе `data[]` есть `subscriber: {id:int, name:str, accountId:str, nickName:null}` (HAR 2026-12-01-screens-neighbors).

Static-only: в Retrofit-интерфейсах «Умный Дом.ру» 9.9.0 и 9.12.0 и «Мой Дом» 9.12.0 `GET rest/v1/subscribers/profiles` **не объявлен вовсе** — есть только `PUT rest/v1/subscribers/profiles/places/{subscriberPlaceId}/nickname`. Клиент этот GET сделать не может, а не просто не сделал его в снятых сценариях ([`umnydom-9.12.0-analysis.md`](../../research/apk/umnydom-9.12.0-analysis.md)).

### `GET /rest/v1/stomp/available-features`

🎯 **STOMP feature probe**. Приложение вызывает **перед** открытием WebSocket и периодически во время работы.

Response:
```json
{ "data": null }
```

🟡 **`data: null`** для абонентов «Электронного города» — STOMP-фичи **системно выключены** на уровне оператора (подтверждено: в личном кабинете <https://2090000.ru/> у ЭГ-абонента **нет** UI-опции, связанной со STOMP / real-time push / расширенными уведомлениями). Backend `proptech.ru` мультитенантный — STOMP может быть включён для других операторов на той же платформе (Дом.ру «Умный домофон+» и др.), но **не** для ЭГ. Это **не значит, что STOMP не нужен** — поведение при включённых фичах требует отдельной проверки (юзер другого оператора либо приёмочное тестирование вслепую).

⚠️ **Уточнение HAR 9.11.0 (2026-10-26):** REST по-прежнему отдаёт `{"data": null}` для аккаунта «Электронного города», но тот же аккаунт получает список feature codes **по STOMP** сразу после подписки `/user/queue` (см. [WebSocket (STOMP)](#1-websocket-stomp--wssmyhomeproptechru443events)). Значит, `data: null` в REST не доказывает, что фичи выключены на уровне оператора; утверждение выше про «системно выключены» опирается только на отсутствие UI в кабинете оператора. В 9.11.0 REST-проба идёт **после** открытия WebSocket (Date 101-ответа на секунду раньше), а не перед ним.

**У нас не реализован** — необходим для подключения к [`wss://.../events`](../audit/project-audit.md).

## Places / subscriber

### `GET /rest/v3/subscriber-places[?placeId={id}]`

Список квартир/мест подписчика.

Response shape:
```json
{
  "data": [
    {
      "id": "number",                    // subscriberId
      "subscriberType": "string",
      "subscriberState": "string",
      "place": {
        "id": "number",                  // 🎯 place_id
        "address": {
          "index", "region", "district", "city", "locality", "street",
          "house", "building", "apartment",
          "visibleAddress", "groupName": "string"
          // ⚠️ это dict, не строка. Для UI используй visibleAddress.
          // index/district/locality часто = null.
        },
        "location": { "longitude", "latitude": "number" },
        "operatorId": "number",
        "autoArmingState": "boolean",
        "autoArmingRadius": "number"
      },
      "subscriber": { "id", "name", "accountId", "nickName" },
      "guardCallOut": { "active": "boolean", "phoneNumber": "string" },
      "payment": { "useLink": "boolean" },
      "provider": "string",                 // observed: "NTK" для оператора 1
      "blocked": "boolean"
    }
  ]
}
```

**У нас:** [`api.py:query_places`](../../custom_components/elektronny_gorod/api.py#L191) — используем только базовое. Не используем `address`, `location`, `payment`, `blocked`, `guardCallOut`.

🟡 **`subscriberState`** принимает значения вида `"out"` (вне дома). Это **runtime-состояние юзера** (auto-arming зависит от него), не статус контракта.

#### People / residents view

**Runtime UI + existing HAR contract.** Вызов того же endpoint с `?placeId={id}` используется как список людей конкретного места. Каждый элемент — связь subscriber↔place; полезные поля:

```json
{
  "id": "<subscriber_place_id>",
  "subscriberType": "<owner_or_guest_enum>",
  "subscriberState": "<state_enum>",
  "subscriber": {
    "id": "<subscriber_id>",
    "accountId": "<account_id>",
    "name": "<person_name>",
    "nickName": "<optional_nickname>"
  },
  "place": {"id": "<place_id>"}
}
```

На AVD экран «Люди» показывал владельца и гостей. Интеграция уже умеет делать `query_places(place_id)`, поэтому нового transport-метода для чтения не требуется. Однако `name`, `nickName`, `accountId` и сам состав жильцов — PII: не переносить их в entity state/attributes, recorder, diagnostics или логи. Безопасный HA-MVP для guest-фичи — action создания приглашения, а не постоянная people entity.

### Home invitations — `guests/link` (runtime UI + decrypted NTK contract)

На AVD «Мой Дом» 9.9.0 кнопка добавления гостя открыла QR и share-link. Сам QR/link является действующим credential доступа; его значение не сохранялось и здесь заменено placeholder.

Создать приглашение:

```http
POST /api/mh-auth/mobile/v1/guests/link?placeId=<place_id>&app=<app_id>
```

Body отсутствует, и `Content-Type` не объявляется: в HAR `Content-Length: 0` без типа — так Retrofit шлёт POST без `@Body`. Brand enum из APK:

| App | `app_id` |
|---|---:|
| Мой Дом / NTK | `2` |
| Умный Дом.ру / ERTH | `4` |

Static-only, 9.12.0: `app` берётся из константы бренда сборки, а не из оператора договора — «Мой Дом» шлёт `2` для любого оператора, «Умный Дом.ру» — `4` ([разбор](../../research/apk/9.12.0-domru-invite-temp-pass.md)). Интеграция шлёт `app` бренда, которым представляется запись: `2` для «Электронного города», `4` для Дом.ру (`brand.py`, A-93/A-156). Ответ сервера на `app=4` живьём пока не наблюдался.

Runtime response (`Мой Дом` 9.9.0, `app=2`, HTTP 200):

```json
{
  "data": {
    "link": "<secret_invite_link>",
    "message": "<localized_share_message>"
  }
}
```

**HAR 9.11.0, 2026-10-26 (экран «Добавить гостя» → «Приглашение в дом»):** приложение **создаёт приглашение запросом `POST`**, а не показывает заранее выданное. `POST /api/mh-auth/mobile/v1/guests/link?placeId=<place_id>&app=2` — ровно один запрос на открытие экрана (QR и ссылка строятся из одного ответа; повторных `POST`, запросов списка приглашений или отмены до конца захвата не было). Заголовки как у остальных REST (`Authorization`, `operator`, `traceparent`, UA), `Content-Length: 0`, без `Content-Type`; `200 application/json`, ответ в форме выше. Эффект на сервере — выпуск нового `invite` (UUID в ссылке) со сроком действия 30 минут; других побочных эффектов в захвате нет (ни `subscriberinvites`, ни обновления `subscriber-places` после POST). Ссылка в 9.11.0 — AppMetrica-редирект на deep link: `https://<id>.redirect.appmetrica.yandex.com/myhome.proptech.ru/guest-invite?invite=<invite_uuid>&appmetrica_tracking_id=<n>`; `message` — шаблон `Приглашение в "Мой дом" действительно 30 мин. <link> Убедитесь, что у вас установлена актуальная версия (для Android: 8.28.0 и выше, для iOS: 8.7.1 и выше)`. Реальные значения в документе не приводятся.

Повтор того же POST без `Authorization` возвращает **HTTP 401** с коротким `text/plain` body, а не JSON error envelope. Клиент не должен безусловно вызывать JSON parser на auth failure. Commit-safe fixtures: [`tests/fixtures/mobile_app_9_9_0`](../../tests/fixtures/mobile_app_9_9_0/README.md).

Для `Умный Дом.ру` значение `app=4` подтверждено APK DTO/enum; runtime POST с `app=4` не получен. Интеграция шлёт его только в профиле «Умного Дом.ру» целиком (UA `erth`, `appId: 4`, Firebase ERTH, SIP `app-id=erth`), а не подставляет в «Мой Дом»-профиль.

Поле `message` — готовый текст для пересылки, и оно **содержит ту же ссылку дословно** (важно для redaction: маска по ключу `link` его не закрывает, см. S-27). В наблюдённом тексте оператор сам сообщает гостю, что приглашение действительно 30 минут; это единственный известный нам источник срока — отдельного поля с TTL в ответе нет, и подтверждения живым замером у нас тоже нет.

Принимающая сторона открывает deep link `/guest-invite?invite=<secret_token>`. После auth приложение использует:

```http
PUT /rest/v1/subscriberinvites
Content-Type: application/json

{"uuid": "<secret_invite_uuid>", "placeId": "<optional_place_id>"}
```

Acceptance-flow относится к аккаунту гостя и не входит в HA-MVP. Реализовано в `feat/guest-invite` (A-93): owner-side action `create_home_invite` с `SupportsResponse.ONLY`: вернуть `link`/`message` вызывающему клиенту, не создавая entity и не сохраняя ответ. Admin permission реализован; security review закрывается аттестацией кандидата. Про redaction есть оговорка: ключ `link` внесён в `SENSITIVE_KEYS`, но маска закрывает одноимённый ключ, а не весь payload — `message` несёт ту же ссылку (S-27). В exception text, наши логи и diagnostics ссылка не попадает; два стока вне контроля интеграции названы в S-26.

### Temporary access — `mh-temp-pass` (static-only + live-probed reads, A-118)

Временный доступ по ссылке к выбранным дверям. Контракт снят из кода «Мой Дом» (static-only, ADR-0006); чтение и маршрут отзыва подтверждены живой пробой 2026-10-05 (`research/scripts/probe-temp-pass.py`), создание (`POST`) ждёт подключения услуги `TEMP_PASS` на адрес — до этого 404. Эндпоинты возвращают **голые JSON-массивы**, без обёртки `data`.

```http
GET    /api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/time-to-life?placeId=<id>
       → [int]   сроки в секундах. live: [3600, 14400, 43200, 86400] (1/4/12/24 ч)
GET    /api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/access-controls?placeId=<id>
       → [{id, name, roleName, externalId}]   live: поля roleName/externalId сверх статики {id,name}
GET    /api/mh-temp-pass/mobile/v1/rest/v1/temp-passes?placeId=<id>
       → [TempPassRaw]   выданные ссылки
POST   /api/mh-temp-pass/mobile/v1/rest/v1/temp-passes
       body {placeId:int, ttl:int, accessControlIds:[int]} → TempPassRaw   (static-only; 404 пока услуга не подключена)
DELETE /api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/{id}
       body {placeId:int} → void   (DELETE с телом; маршрут подтверждён пробой)
```

`TempPassRaw {id, sharedLinkMessage, status, expiredAt, availableAccessControl:[{id,name,roleName}]}`. Ссылку несёт `sharedLinkMessage`.

**9.12.0, static-only:** GET списка и POST создания используют общий `shared.sync.data.api.temppass.TempPassRaw`, в котором добавлено необязательное `openCount: null | {left:int, max:int}`. В клиентском Moshi-парсере отсутствие `openCount` и JSON `null` допустимы; внутри непустого объекта `left` / `max` обязательны и не допускают `null`. Ресурсы клиента показывают счётчик как «Осталось открытий» / «%1$d из %2$d». Это не подтверждение серверных значений, диапазонов или доступности услуги. Пути, query и тела пяти вызовов не изменились, нового поля лимита в POST нет. Интеграция принимает дополнительные поля ответа и не возвращает счётчик в действиях; runtime evidence и отдельный срез — T-044 / A-118. Источник: [`9.12.0-analysis.md`](../../research/apk/9.12.0-analysis.md).

Реализовано в `feat/temporary-access` (A-118): действия `create_temporary_access` (`SupportsResponse.ONLY`, вернуть `message`/`expires_at`/`status`), `list_temporary_access` (состав без ссылки плюс объекты адреса с id для выдачи) и `revoke_temporary_access` (неизвестный id — ошибка ввода до DELETE, затем отзыв с подтверждением по повторному чтению). Все три — admin-only (выдача физического доступа), `ttl` валидируется против `time-to-life`, объекты — против `access-controls`, на 404 внятный отказ «услуга не подключена». Ссылка (`sharedLinkMessage`) в `SENSITIVE_KEYS`, в логи/состояние/список не попадает; остаётся сток `response_variable` → трассировка скрипта (S-26).

### `GET /api/mh-customer/mobile/v1/customers/places/{place_id}/settings/screens`

🎯 **Пользовательские настройки видимости** для экрана камер/домофонов в приложении оператора. Используется в [`api.py:query_screens_settings`](../../custom_components/elektronny_gorod/api.py).

Response shape:
```json
{
  "screens": [
    {
      "type": "ACCESS_CONTROLS",
      "entities": [                          // видимые
        {"id": <ENTRANCE_ID_1>, "type": "ACCESS_CONTROL_ENTRANCE", "order": 0},
        ...
      ],
      "hidden": [                            // скрытые пользователем
        {"id": <ENTRANCE_ID_2>, "type": "ACCESS_CONTROL_ENTRANCE"}
      ]
    },
    {
      "type": "PUBLIC_CAMERAS",
      "entities": [{"id": <CAMERA_ID_1>, "type": "PUBLIC_CAMERA", "order": 0}, ...],
      "hidden":   [{"id": <CAMERA_ID_2>, "type": "PUBLIC_CAMERA"}, ...]
    },
    {
      "type": "FAVORITES",
      "entities": [
        {"id": <CAMERA_ID_3>, "type": "PUBLIC_CAMERA", "order": 0},
        {"id": <ENTRANCE_ID_1>,    "type": "ACCESS_CONTROL_ENTRANCE", "order": 4}
      ],
      "hidden": []
    }
  ]
}
```

🎯 **Три секции** возможны на главном экране: `ACCESS_CONTROLS`, `PUBLIC_CAMERAS`, `FAVORITES`. Последняя — пользовательское «избранное» со смешанным содержимым (и подъезды, и камеры в одной секции). Детали shape и поведения POST-варианта — см. ниже.

Если пользователь не настраивал — возвращается `{}` (пустой объект).

HAR 9.11.0, 2026-12-01 (`screens-neighbors`): на аккаунте с одним местом GET вернул две секции, `ACCESS_CONTROLS` (`entities` из `{id:int, type:"ACCESS_CONTROL_ENTRANCE", order:int}`, `hidden: []`) и `PUBLIC_CAMERAS` (`entities` из `{id:int, type:"PUBLIC_CAMERA", order:int}`, `hidden` из `{id:int, type:"PUBLIC_CAMERA"}` без `order`). Секции `FAVORITES` и элементов соседних подъездов в ответе нет. Приложение запрашивает GET на cold start (вместе с остальными запросами места, примерно через 2 с после `screen-sections`) и при каждом pull-to-refresh; открытие редактора «Настроить экран» новых запросов не делает и показывает уже загруженные данные. Тип элемента `NEIGHBORING_ENTRANCE` для соседей есть только в строках APK (static-only), в HAR не наблюдался.

Ответ может ссылаться на камеры, которых уже нет в `GET /rest/v2/places/{place_id}/public/cameras`, и не содержать новых камер из этого списка: в этом HAR один `id` из `hidden` отсутствовал в списке камер, а одна камера из списка не упоминалась ни в `entities`, ни в `hidden`. Приложение показывает такую камеру на главном экране как видимую.

**Использование в интеграции:** `hidden` IDs прокидываются в camera/lock dicts через флаг `hidden`. Скрытие выставляет `_sync_visibility` через `hidden_by=INTEGRATION`: сущность существует и работает, скрыт только показ. Скрытие, выставленное человеком вручную (`hidden_by=USER`), не трогаем — снимаем только своё.

Камеры соседних подъездов (#117) скрываются по элементам `hidden` с `type == "NEIGHBORING_ENTRANCE"` и `id == accessControlId` соседа. Раздел с такими элементами известен только из APK 9.12.0 (`NEIGHBOR_CAMERAS`), поэтому элемент этого типа ищется в любом разделе; элемент другого или неизвестного типа соседа не скрывает, и по умолчанию сосед видим. `hidden` не списком в разделе `NEIGHBOR_CAMERAS` — дрейф, как у `PUBLIC_CAMERAS`/`ACCESS_CONTROLS`: место помечается непригодным, и скрытие не снимается; отсутствующий `hidden` — «ничего не скрыто». Элемент `NEIGHBORING_ENTRANCE` внутри `PUBLIC_CAMERAS` или `ACCESS_CONTROLS` при разборе этих разделов пропускается: номер чужого домофона не должен скрыть камеру или подъезд с тем же номером.

### `POST /api/mh-customer/mobile/v1/customers/places/{place_id}/settings/screens`

🎯 **Запись** настроек экрана (drag-and-drop / hide/show / favorites). Body — массив объектов секций, **каждый POST = full replace** конфигурации включённых секций (не diff). Backend перезаписывает целиком только те секции, чьи `type` упомянуты в payload; не упомянутые не трогает.

**Enum типов секций** (`type` верхнего уровня):
- `ACCESS_CONTROLS` — раздел домофонов / подъездов.
- `PUBLIC_CAMERAS` — раздел камер (лифт + общедомовые + придомовые — все они классифицируются backend как `PUBLIC_CAMERA`, см. retention-таблицу выше).
- `FAVORITES` — отдельная секция «избранное» на главном экране, **может содержать смешанные типы** entity (и `ACCESS_CONTROL_ENTRANCE`, и `PUBLIC_CAMERA` одновременно).

**Enum типов entity** (`type` внутри `entities`/`hidden`):
- `ACCESS_CONTROL_ENTRANCE` — подъезд/entrance (НЕ accesscontrol_id, а именно entrance_id внутри AC).
- `PUBLIC_CAMERA` — все типы forpost-камер.

Request body shape:
```json
[
  {
    "type": "ACCESS_CONTROLS",
    "entities": [
      {"id": <ENTRANCE_ID_1>, "order": 0, "type": "ACCESS_CONTROL_ENTRANCE"},
      {"id": <ENTRANCE_ID_3>, "order": 1, "type": "ACCESS_CONTROL_ENTRANCE"},
      {"id": <ENTRANCE_ID_4>, "order": 2, "type": "ACCESS_CONTROL_ENTRANCE"}
    ],
    "hidden": []
  },
  {
    "type": "PUBLIC_CAMERAS",
    "entities": [
      {"id": <CAMERA_ID_5>, "order": 11, "type": "PUBLIC_CAMERA"},
      {"id": <CAMERA_ID_6>, "order": 12, "type": "PUBLIC_CAMERA"}
    ],
    "hidden": [
      {"id": <CAMERA_ID_2>, "type": "PUBLIC_CAMERA"}
    ]
  },
  {
    "type": "FAVORITES",
    "entities": [
      {"id": <CAMERA_ID_3>, "order": 0, "type": "PUBLIC_CAMERA"},
      {"id": <CAMERA_ID_4>, "order": 1, "type": "PUBLIC_CAMERA"},
      {"id": <ENTRANCE_ID_1>,    "order": 4, "type": "ACCESS_CONTROL_ENTRANCE"}
    ],
    "hidden": []
  }
]
```

**Поведенческие нюансы:**
- `order` — **глобально нумерованный**, не индекс-в-секции. В FAVORITES приложение использует `order: 0..2` для камер и `order: 3..5` для entrances — визуальная группировка внутри FAVORITES (сначала камеры, потом домофоны).
- Допустимы **gaps в order** между видимыми элементами (например, `11, 12, 13` без `0..10`) — backend gaps принимает.
- Удаление из FAVORITES = пропуск элемента в `entities` без добавления в `hidden`. Если секция целиком пропущена в POST — backend трактует как «не трогай».
- Hidden элементы из `PUBLIC_CAMERAS` могут сохранять `id` без `order` (`order` обязателен только для `entities`).

Response: пустое тело (HTTP 200).

HAR 9.11.0, 2026-12-01 (`screens-neighbors`): метод — `POST`, PUT не наблюдался; `Content-Type: application/json; charset=UTF-8`; ответ `200` с пустым телом; после сохранения приложение GET не повторяет. Сохранение без изменений (видимость переключена и сразу возвращена) отправило обе секции — `ACCESS_CONTROLS` и `PUBLIC_CAMERAS` — не повторяя GET дословно: приложение **нормализует** конфигурацию под текущий `public/cameras`. `id`, которого нет в списке камер, выброшен из `hidden`; камера, не упомянутая в GET, добавлена в `entities` первой; `order` видимых камер перенумерован подряд при сохранении относительного порядка. Набор `id` в POST совпал со списком `public/cameras`. Видимость на главном экране после сохранения не изменилась.

🔵 **Применение для нашей integration:** **не используем для записи** (HA имеет свой entity registry — дублировать UI оператора анти-паттерн). GET-вариант (см. выше) используется для **чтения `hidden` IDs** → `hidden_by=INTEGRATION`. Также: FAVORITES-секция из GET (если присутствует) могла бы быть мапнута на HA labels/areas как hint от пользователя — но это далеко не приоритет.

### `GET|POST /api/mh-customer/mobile/v1/customers/places/{place_id}/settings/do_not_disturb`

🎯 **Do Not Disturb** настройки уведомлений (звонки с домофона, новости от УК).

GET response:
```json
{
  "do_not_disturb": [
    {"type": "DO_NOT_DISTURB_ROOT",       "name": "Не беспокоить",                          "status": false, "hint": "",                                                "editable": true},
    {"type": "INTERCOM_CALLS",            "name": "Звонки с домофона",                      "status": false, "hint": "",                                                "editable": true},
    {"type": "MANAGEMENT_COMPANY_CALLS",  "name": "Информирование от Управляющей компании", "status": false, "hint": "Звонки от Управляющей компании с новостями",     "editable": true}
  ]
}
```

POST body — массив объектов того же shape (без обёртки `{do_not_disturb: ...}`), с обновлённым `status`. Response: пустое тело (200).

HAR 9.11.0, 2026-10-26 (`.flow` второго прогона; GET `200`): форма ответа та же. Наблюдённый срез — `DO_NOT_DISTURB_ROOT.status=true`, `INTERCOM_CALLS.status=false`, `MANAGEMENT_COMPANY_CALLS.status=true`, у всех `editable: true`. Зависимые пункты приходят в GET и при включённом master, т. е. «скрытие» зависимых — только UI. В crawl-HAR этот GET отсутствует (экран уведомлений кабинета в нём не породил запроса).

#### Семантика: master + 2 dependent

Структура **иерархическая** — один root-флаг управляет двумя зависимыми:

```
DO_NOT_DISTURB_ROOT         ← мастер (по умолчанию OFF, скрыт «collapsed»)
├── INTERCOM_CALLS            ← зависимый (виден в UI только когда root=ON)
└── MANAGEMENT_COMPANY_CALLS  ← зависимый (виден в UI только когда root=ON)
```

В UI приложения «Мой Дом» это работает так:
- По умолчанию `DO_NOT_DISTURB_ROOT.status = false` — на экране настроек виден **только** master-switch «Не беспокоить».
- При включении master (POST `[{type: DO_NOT_DISTURB_ROOT, status: true}]`) в UI **появляются** два дополнительных switch — `INTERCOM_CALLS` и `MANAGEMENT_COMPANY_CALLS`, изначально оба `false`.
- При выключении master зависимые switch скрываются из UI; их сохранённый status в backend, **похоже**, при этом сбрасывается (требует отдельной проверки сценарием toggle off→on→off).

🔵 **Дизайн для HA-интеграции** (это **уточнение semantics, не код**):

Лучший mapping в HA — **3 switch entity**:
- `switch.dnd_root` (master, всегда available).
- `switch.dnd_intercom_calls` (`_attr_available = root.status`).
- `switch.dnd_management_company_calls` (`_attr_available = root.status`).

Альтернативы:
- 1 master switch + 2 select entity внутри — более «компактно», но плохо ложится на automation.
- 3 независимых switch без зависимости — нарушает mirror-pattern, см. [ADR-0006](../decisions/0006-mirror-app-behavior.md): приложение это именно как master + dependent рисует.

Реальный effect — на канале входящих звонков: когда `INTERCOM_CALLS.status=true` **и** `DO_NOT_DISTURB_ROOT.status=true`, серверный SIP-INVITE / push не приходит. Это **полностью server-side feature** — клиент только переключает флаг, всё применение на бэкенде.

## Access controls (домофоны)

### `GET /rest/v1/places/{place_id}/accesscontrols`

Response shape:
```json
{
  "data": [
    {
      "id": "number",                       // access_control_id
      "operatorId": "number",
      "name": "string",
      "forpostGroupId": "string",
      "forpostAccountId": "null|string",    // типично null
      "type": "string",                     // observed: "SIP"
      "allowOpen": "boolean",
      "openMethod": "string",               // observed: "ACCESS_CONTROL"
      "allowVideo": "boolean",              // ← мы не используем
      "allowCallMobile": "boolean",         // 🎯 ← связано с SIP
      "allowSlideshow": "boolean",
      "previewAvailable": "boolean",        // ← мы не используем
      "videoDownloadAvailable": "boolean",
      "timeZone": "number",
      "quota": "number",
      "externalCameraId": "string",         // см. ⚠️ ниже
      "externalDeviceId": "null|string",
      "entrances": [
        {
          "id": "number",                   // entrance_id
          "name": "string",
          "forpostGroupId": "string",
          "allowOpen, openMethod, allowVideo, allowCallMobile,
           allowSlideshow, previewAvailable, videoDownloadAvailable": "...",
          "timeZone, quota": "number",
          "externalCameraId": "string",     // 🎯 ПЕРВИЧНЫЙ — см. ⚠️ ниже
          "externalDeviceId": "null|string" // типично null
        }
      ]
    }
  ]
}
```

⚠️ **`externalCameraId` существует на двух уровнях** (ac.* и entrances[*].*). В типичной single-entrance конфигурации значения совпадают, но schema допускает их различие. Multi-entrance bug (camera показывает другую entrance) подтверждает, что **приоритет должен быть entrance-level**: маппить camera→entrance, не camera→ac. AC-level `externalCameraId` следует трактовать как shortcut для случая ac-без-entrances, либо вообще игнорировать.

HAR 9.11.0, 2026-10-26: подтверждено для камеры, которую приложение реально открывает. У access control с одним entrance AC-level `externalCameraId` совпал с `externalCameraId` **другого** AC, а entrance-level — нет; live-поток, архив и камера «на момент вызова» из вкладки «События» открывались именно по entrance-level id (`event.source.id` → `accesscontrols[id].entrances[].externalCameraId`, и этот же id стоит в `forpost/cameras/{id}/video` и `.../events`). Entrance-level id — единственный надёжный ключ камеры домофона.

Новое поле 9.11.0 (HAR 9.11.0, 2026-10-26): `recordType` на уровне access control (в `entrances[]` его нет). Наблюдалось `"MOTION_WITH_BUFFERING"` у всех трёх SIP-домофонов аккаунта; полный enum и семантика не подтверждены. Тот же ключ есть у публичных камер (`CONTINUOUS`).

**У нас:** [`api.py:query_access_controls`](../../custom_components/elektronny_gorod/api.py#L204) — используем только id/name/allowOpen/entrances. Не используем `previewAvailable`, `allowVideo`, `allowCallMobile` — это потенциал для дополнительной функциональности (см. audit).

### `POST /rest/v1/places/{place_id}/accesscontrols/{ac_id}[/entrances/{e_id}]/actions`

Открыть домофон. Body: `{"name": "accessControlOpen"}`. У нас реализован — [`api.py:open_lock`](../../custom_components/elektronny_gorod/api.py#L392).

### `POST /rest/v1/places/{place_id}/accesscontrols/{ac_id}/sipdevices`

🎯 **SIP devices** — минт SIP-кред для приёма входящих звонков от домофона.

**У нас:** [`api.py:mint_sip_device`](../../custom_components/elektronny_gorod/api.py#L402) — реализован (A-81). Зеркало приложения: запрос несёт `installationId` (та же device-identity, что у FCM-привязки — `user_agent.uuid`).

Request body:
```json
{ "installationId": "<UA.uuid>" }
```

Response shape:
```json
{
  "data": {
    "id":       "32hex",                              // SIP user ID (hex-string)
    "realm":    "<ac_id>.intercom.2090000.ru",        // 🎯 SIP server по доменной схеме
    "login":    "12hex",                              // SIP login (12-char hex)
    "password": "12hex"                               // SIP password (12-char hex)
  }
}
```

🎯 **Ключевые открытия:**
- **`realm` — на домене `2090000.ru`**, не на `proptech.ru`. SIP infrastructure привязана к бренду оператора (Электронный город / 2090000), а не к бэкенду «Мой Дом». Это совпадает с `infoUrl` оператора 1 в `/public/v1/operators` (`"infoUrl": "https://2090000.ru"`).
- **`realm` детерминированно зависит от ac_id**: `{ac_id}.intercom.2090000.ru`. Это даёт нам формулу для SIP endpoint **без** запроса `sipdevices` (но credentials всё равно нужно получать).
- Каждый вызов `POST .../sipdevices` возвращает **одинаковые** credentials для одного и того же `ac_id` (idempotent — повторный POST не ротирует пароль). Это значит credentials можно кэшировать.

Это реализовано в SIP-стеке `sip/` (A-81): по модели **register-on-ring (ADR-0012)** интеграция минтит эти credentials при FCM `CALL_INCOMING`, регистрируется `sip:<login>@<realm>` и принимает форкнутый сервером INVITE (100 Trying → held до нажатия «Ответить» → 200 OK). Полная картина SIP-флоу (FCM → REGISTER → INVITE → 200 OK → RTP-latching, доказано pcap) — в [`call-answer-model.md`](../features/intercom-two-way-audio/call-answer-model.md). SIP-трафик идёт вне HTTPS (UDP-транспорт), `realm` содержит acId → в `SENSITIVE_KEYS`. См. [audit A-49](../audit/project-audit.md) (исходный research) и [A-81](../audit/project-audit.md) (реализация).

### `GET /rest/v1/places/{place_id}/accesscontrols/{ac_id}/snapshots`

🎯 **Snapshot домофона** (отдельно от forpost-камер). Возвращает JPEG bytes.

Query parameters:
- `entranceId={entrance_id}` — обязателен (multi-entrance AC: каждая entrance имеет свою preview).
- `width={px}` — типично `320`.
- `height={px}` — типично `180`.

Полный URL: `/rest/v1/places/{p}/accesscontrols/{ac}/snapshots?entranceId={e}&width=320&height=180`.

**У нас не реализован.** В коде есть только snapshot для forpost-камер ([`api.py:query_camera_snapshot`](../../custom_components/elektronny_gorod/api.py#L373)). См. [audit A-48](../audit/project-audit.md).

## Access keys (static-only contracts)

Обе APK 9.9.0 содержат одинаковый `mh-access-key` API и локальную sync-модель. На исследуемом аккаунте соответствующий экран/тариф был недоступен, поэтому все контракты раздела — static-only: реализуются по ADR-0006 с подтверждением HAR или живой пробой.

### Inventory and lookup

```http
GET /api/mh-access-key/mobile/v1/rest/v1/access-keys?placeId=<place_id>
GET /api/mh-access-key/mobile/v1/rest/v1/access-keys/<key_code>?placeId=<place_id>
```

Первый endpoint возвращает JSON-массив `AccessKeyServiceRaw`; второй — один такой объект. Static DTO:

```json
{
  "id": "<key_service_id>",
  "placeId": "<place_id>",
  "accessKey": {
    "accessKeyCode": "<secret_key_code>",
    "name": "<display_name>",
    "type": "<type_or_null>",
    "actions": ["<action>"],
    "accessKeyBind": {
      "sourceBinding": "<binding_or_null>",
      "status": "<status>"
    },
    "notificationStatus": true,
    "accessControls": [
      {"id": "<access_control_id>", "name": "<name>", "status": "<status>"}
    ]
  }
}
```

`accessKeyCode` — физический credential/идентификатор ключа. Его нельзя использовать в `unique_id`, state, attributes, service response, log или diagnostics. Стабильный HA identifier — серверный `key_service_id` (`id`).

### Mutations

```http
POST   /api/mh-access-key/mobile/v1/rest/v1/access-keys
DELETE /api/mh-access-key/mobile/v1/rest/v1/access-keys
PUT    /api/mh-access-key/mobile/v1/rest/v1/access-keys/<key_service_id>/rename
POST   /api/mh-access-key/mobile/v1/rest/v1/access-keys/<key_service_id>/reactivate
PUT    /api/mh-access-key/mobile/v1/rest/v1/access-keys/<key_id>/notification-status
```

Static request bodies:

```jsonc
// register / reactivate
{"accessKeyCode": "<secret_key_code>", "placeId": "<place_id>"}

// delete
{
  "customerServiceId": "<key_service_id>",
  "placeId": "<place_id>",
  "accessKeyCode": "<secret_key_code>"
}

// rename
{"name": "<new_display_name>"}
```

`notification-status` не имеет request body в Retrofit interface; response DTO содержит `{"accessKey":{"notificationStatus":<bool|null>}}`. Это нужно проверить HAR-ом или живой пробой: возможен toggle server-side без явного desired-state или обфускация скрыла interceptor/body.

Дополнительные статические endpoints тарифной активации:

```http
GET  /rest/v1/places/<place_id>/confirmation/by-key?keyCode=<secret_key_code>
POST /rest/v1/places/<place_id>/accesscontrols/activations
```

Они не входят в HA-MVP. APK-текст про «историю использования ключей» явно помечен «Скоро», поэтому текущую поддержку key-history заявлять нельзя.

Рекомендуемый HA-порядок: после HAR или живой пробы (иначе static-only по ADR-0006) сначала read-only inventory (disabled by default), затем отдельным slice notification switch. Register/delete/rename/ reactivate — admin-only actions с явным подтверждением и отдельным security review. См. [feature package](../features/mobile-app-parity/README.md) и [audit A-94](../audit/project-audit.md).

## Cameras (forpost — стандартные камеры)

### `GET /rest/v1/places/{place_id}/cameras`

Базовый список камер. Response: `{"data": [...]}`. Используется в [`api.py:query_cameras`](../../custom_components/elektronny_gorod/api.py#L231).

### `GET /rest/v2/places/{place_id}/public/cameras`

Публичные камеры (двор / подъезд). Используется в [`api.py:query_public_cameras`](../../custom_components/elektronny_gorod/api.py#L246).

Элемент `data[]` (HAR 9.11.0, 2026-10-26): `id`, `name`, `previewAvailable`, `videoDownloadAvailable`, `quota`, `timeZone`, **`recordType`**. Поле `recordType` добавилось после HAR 9.9.0; на аккаунте с 19 камерами у всех `"CONTINUOUS"`. Лифтовые и общедомовые камеры приходят именно отсюда (на экране `settings/screens` они `PUBLIC_CAMERA`), а не из `places/{place_id}/cameras` — последний на этом аккаунте вернул `{"data": []}`.

### `GET /rest/v1/places/{place_id}/screen-sections`

Структура экрана с группами камер. Response: `{"sections": [...]}`. Запрашивается в [`api.py:query_sections`](../../custom_components/elektronny_gorod/api.py) в каждом опросе места и даёт камеры соседних подъездов (#117) — см. «Использование в интеграции» ниже, [audit A-18](../audit/project-audit.md) (Revised) и [A-152](../audit/project-audit.md).

**Секция «Соседние подъезды»** (found in HAR 2026-12-01-screens-neighbors). Запрос без query; на аккаунте с одним подъездом все четыре ответа сессии одинаковые, секция есть, но пустая:

```json
{
  "sections": [
    {"order": 1, "title": "Соседние подъезды", "type": "ACCESS_CONTROL_CAMERA", "entities": []}
  ]
}
```

На главном экране и в редакторе «Настроить экран» пустая секция не показывается.

Форма непустого `entities[]` — **static-only** («Мой Дом» 9.12.0, `shared.sync.data.api.camera.neighbor.entity`): секция — `SectionRaw{title:String, type:String, entities:List<NeighborCameraRaw>}` (`order` в DTO не читается), элемент — `NeighborCameraRaw`:

| Поле | Тип в DTO |
|---|---|
| `accessControlId` | long |
| `name` | String |
| `previewAvailable` | boolean |
| `videoDownloadAvailable` | boolean |
| `allowSlideshow` | boolean |
| `allowVideo` | boolean |
| `quota` | Integer, nullable |
| `timeZone` | long |
| `externalCameraId` | String, nullable |
| `serviceActivated` | boolean |
| `recordType` | enum, nullable |

Живой непустой ответ (адрес с несколькими подъездами) HAR-ом не снят; на пререлизе `pr-118` автор #117 подтвердил секцию `ACCESS_CONTROL_CAMERA` из 6 элементов и скрытие соседа через `settings/screens`. Тип раздела соседей в `settings/screens` автор назвал `NEIGHBORING_ENTRANCES` (в APK при сохранении — `NEIGHBOR_CAMERAS`); не сверено до файла диагностики.

Поведение клиента — static-only, одинаково у «Мой Дом» и «Умный Дом.ру» 9.12.0 ([`umnydom-9.12.0-analysis.md`](../../research/apk/umnydom-9.12.0-analysis.md)):

- обязательные поля — все, кроме `quota`, `externalCameraId`, `recordType`; без обязательного поля парсер отклоняет ответ; в «Умный Дом.ру» 9.9.0 `recordType` не было;
- берутся только секции `type == "ACCESS_CONTROL_CAMERA"`, заголовок раздела — `title` первой из них;
- снимок соседа — `GET /rest/v1/forpost/cameras/{externalCameraId}/snapshots?width=320&height=180`, `quota: null` → 0, `recordType: null` → `CONTINUOUS`;
- плитка соседа на главном экране есть всегда: при `serviceActivated == false` она помечена как требующая тариф, при `externalCameraId == null` — как недоступная камера;
- видимость — элемент `settings/screens` с `type: NEIGHBORING_ENTRANCE` и `id == accessControlId`; без элемента сосед видим. Редактор экрана собирает раздел `NEIGHBOR_CAMERAS`.

Значения enum `recordType` в клиенте: `CONTINUOUS`, `CONTINUOUS_WITH_SERVER_DETECTION`, `MOTION_ONLY`, `MOTION_WITH_BUFFERING`, `MOTION_WITH_SERVER_DETECTION`, `OFF`.

**Использование в интеграции** (#117, [A-152](../audit/project-audit.md)). Координатор запрашивает `screen-sections` в тике места отдельным шагом «Соседние подъезды»: отказ или ответ не-список — одна жалоба в журнале и одна строка о возврате, остальные камеры места не теряются. Из ответа берутся только секции `type == "ACCESS_CONTROL_CAMERA"`. Элемент без `externalCameraId` пропускается («камера недоступна» в приложении), элемент без `allowVideo: true` или `serviceActivated: true` тоже не становится камерой (экран тарифа в приложении). Камера соседа — `id = str(externalCameraId)`, `source = "neighbor"`, `accessControlId` под отдельным ключом `neighbor_access_control_id`: это чужой домофон, без замка и вызова, и с нашим `access_control_id` его смешивать нельзя. При совпадении `id` с камерой из другого источника побеждает ранг intercom > place > public > neighbor: свой подъезд, попавший в секцию, остаётся камерой домофона, а общедомовая — общедомовой (public-список содержит и камеры подъездов аккаунта), так что секция только добавляет камеры, которых нет в других источниках. Устройство — своё, под устройством адреса (`Neighbor Entrance Camera`). Скрытие — элемент `NEIGHBORING_ENTRANCE` в `settings/screens` (см. ниже), архив media source — только при `videoDownloadAvailable: true`, фоновый опрос истории движения соседей не включает. Конверт `{"sections": [...]}` снимает координатор, а не `api.query_sections`: в выгрузке диагностики — счётчики секций и обезличенная схема всего ответа вместе с конвертом и его ключами верхнего уровня по каждому месту (ключи вида имени поля, типы, длины и признак совпадения со своими id, без значений; открыты только перечисления `type` и подпись секции соседей), чтобы владелец многоподъездного адреса мог подтвердить форму непустой секции.

**Порядок запросов места** (HAR 2026-12-01-screens-neighbors). Cold start залогиненного приложения: `POST device-installations` → `GET /rest/v3/subscriber-places` → `POST communications` → `GET places/{place_id}/cameras` → `GET places/{place_id}/screen-sections` → `GET places/{place_id}/accesscontrols` → `GET /rest/v2/places/{place_id}/public/cameras` → `GET stomp/available-features` → `POST subscriberNotifications` и `GET settings/screens` (примерно через 2 с после `screen-sections`), затем снимки. Pull-to-refresh: `GET subscriber-places`, потом пять запросов места (`cameras`, `accesscontrols`, `settings/screens`, `screen-sections`, `public/cameras`) параллельно в пределах ~25 мс, после них `POST communications`.

**Список `GET /rest/v1/forpost/cameras`** (без `{id}`) приложение не вызывает: его нет ни в одном HAR в `research/api/`, включая обход главного экрана, редактора экрана и вкладок «События», «Люди», «Кабинет» 2026-12-01. Из `forpost/cameras` наблюдаются только запросы конкретной камеры: `{id}/snapshots`, `{id}/video`, события.

### `GET /rest/v1/forpost/cameras/{id}/snapshots?width=&height=`

JPEG snapshot камеры. Используется в [`api.py:query_camera_snapshot`](../../custom_components/elektronny_gorod/api.py#L373).

Query: `width={px}&height={px}` (observed: 320x180).

🎯 **HTTP 500 error shape:**
```json
{
  "errorCode": "-1",
  "errorMessage": "Произошла техническая ошибка"
}
```

Это **общий формат для forpost-endpoints**: `{errorCode: string, errorMessage: string}`. Может быть transient (одна и та же камера иногда 200, иногда 500). **Наш `api.py:query_camera_snapshot` сейчас на 500 возвращает что попало через `e.args[0]`** — нужно парсить JSON-тело явно.

### `GET /rest/v1/forpost/cameras/{id}/video`

Stream URL.

**Live stream (9.9.0 HAR)** — `?LightStream=0&Format=H264` (зеркалируется нашим кодом).

**Video archive playback:**
```
?TS=<unix>&TZ=<tz_seconds>&LightStream=0&Format=H264&Speed=-1.0
```

Параметры:
- `TS` — unix timestamp (seconds, точка возобновления записи).
- `TZ` — смещение TZ в секундах (например `25200` = UTC+7 / Новосибирск).
- `LightStream=0` — то же что для live (битрейт).
- `Format=H264` — codec.
- `Speed=-1.0` — при перемотке назад.

Приложение использует тот же endpoint и для live, и для playback — разница только в параметрах. Это **функциональность видеоархива** (просмотр прошлых записей).

**Воспроизведение событий (HAR 9.11.0, 2026-10-26):**

- Нажатие на событие в списке камеры — это **поток архива** `video?TS=<начало события>&TZ=<смещение, с>&LightStream=0&Format=H264&Speed=-1.0`, а не `events/{id}/downloads`. `TS` равен `Time` события (unix-секунды, UTC); прыжок по таймлайну — тот же запрос с другим `TS`; кнопка Live — тот же эндпоинт без `TS`.
- Для **идущего** события (окончание `Time + Duration` ещё не наступило) запрос тот же: поток с начала события, который догоняет эфир. Пункт «Скачать» у идущего события приложение не показывает — `downloads` используется только для скачивания завершённого.
- Ответ — `data.URL` на `https://forpost-<N>.<operator-host>:18081/rtsp/<stream-id>/<token>/d=1`; несмотря на `/rtsp/` в пути, это **HTTPS-поток `Content-Type: video/x-flv`** (бесконечный ответ). Тип и хост у эфира и архива одинаковые; новая ссылка выдаётся на каждый запрос.
- Список событий камеры приложение запрашивает тем же `v2/forpost/cameras/{id}/events`; соседние события для перехода «предыдущее/следующее» — с `Count=1` и `orderByTime=ASC/DESC` вокруг текущего момента.

**Контейнер и кодек потока (ffprobe по телам, снятым HAR 9.11.0, 2026-10-26; сами файлы не хранятся в репозитории):** контейнер **FLV** (заголовок `FLV\x01`, `format_name=flv`), видео **H.264** (`h264`; профили `Baseline` и `Main`, `yuv420p`/`yuvj420p`; 1280x720 или 1920x1080; 25 fps, у одной камеры 30 fps). Звук есть не у всех потоков: у камеры подъезда (`forpost-15`) — **MP3 mono 44100 Hz** (кодек `mp3`, не AAC), у лифтовых (`forpost-20`) и городской (`forpost-07`) камер аудиодорожки нет. Длительность в FLV-метаданных бессмысленна (поток бесконечный, `duration` — мусор), поэтому `ffprobe`/HA stream должны работать без неё. Клиент (ExoPlayer, `User-Agent: Dalvik/...`) шлёт `GET` без `Range`, `Icy-MetaData: 1`, `Accept-Encoding: identity`, а не headers REST (`Authorization`, `operator` в запросе потока нет) — токен лежит в path. Один запрос на ссылку; соединение живёт, пока экран открыт. Хост зависит от камеры (`forpost-15`/`-20`/`-07`), а не от режима live/архив.

**Окна запросов `v2/forpost/cameras/{id}/events` при открытии камеры (HAR 9.11.0, 2026-10-26; `now` — часы клиента, совпадали с серверными):**
- «Последнее событие в retention»: `orderByTime=DESC&Count=1`, `UpperDate=now-60s`, `LowerDate=now-retention+60s`; retention 14 суток (`1209540 s` назад) у камеры домофона и 7 суток (`604740 s`) у лифтовых и городской. Совпадает с таблицей retention выше.
- Лента событий: `DESC&Count=100`, первая страница `UpperDate=now`, `LowerDate≈now-94 мин` (минута округлена вниз, `5585–5682 s` назад); вторая — `UpperDate=<LowerDate первой>`, `LowerDate=<локальная полночь камеры в UTC>` (например `T17:00:00Z` для `TZ=25200`). Т. е. «сегодня» догружается двумя окнами, а не одним запросом.
- Проба «что дальше»: `ASC&Count=1`, `LowerDate=<позиция воспроизведения>+30s`, `UpperDate=now+60s`; позиция — `now` в live (окно целиком в будущем, повторяется при каждом открытии) и `TS` открываемого события в архиве (разница ровно `+30 s` при длительностях события 30, 34 и 193 с, т. е. это не `Time+Duration`). Запрос уходит в ту же секунду, что и `video?TS=`. Ответ `{"data": []}`, если следующего события нет.
- Камера «на момент вызова» (клик по событию вызова на вкладке «События»): `video?TS=<timestamp события вызова>&TZ=<смещение>&LightStream=0&Format=H264&Speed=-1.0` и `events` `DESC&Count=100` с окном `≈TS-93 мин … TS+95 мин` (обе границы округлены до минуты). Камера — entrance-level `externalCameraId` источника события (см. `accesscontrols` выше); `downloads` не вызывается.
- В каждом из 5 запросов архива `Speed` равнялся `-1.0` (`TZ=25200`, `LightStream=0`, `Format=H264`); переключение скорости воспроизведения, fullscreen и кнопки пред./след. не породили запросов с другими значениями `Speed` — скорость в наблюдённых сценариях меняется на стороне плеера либо не использовалась. Фича-код `VIDEO_ARCHIVE_SPEED` приходит по STOMP.
- У публичной городской камеры (`forpost-07`) события пусты (`{"data": []}`) и в retention-пробе, и в окне «сегодня»; поток при этом открывается — события не обязаны существовать для live/архива.
- Во всех записях ответов crawl (455 с повторами): `EventSubjectID=126`, `IsGotoEnabled=1`, `isAvailable=true`, `Duration` 30–287 с. `Message` форматируется в локальном времени камеры (`► HH:MM:SS - HH:MM:SS` по `TZ`), а не в UTC.

Response shape (success):
```json
{
  "data": {
    "URL":       "string",       // FLV/RTSP URL
    "Error":     "null|string",  // ← бизнес-ошибка даже при HTTP 200
    "ErrorCode": "null|number",
    "Status":    "null|string"
  }
}
```

🎯 **HTTP 500 — business error** (playback):
```json
{
  "errorCode": "11005",
  "errorMessage": "Архив доступен с <DD.MM.YYYY HH:MM:SS>"
}
```

Это **бизнес-ошибка с HTTP 500** (не technical 500): когда юзер просит архив за пределами retention окна. `errorCode 11005` = «archive out of range», `errorMessage` содержит локализованную дату начала retention.

🟢 **Video retention зависит от типа камеры** (НЕ от тарифа). Дефолты оператора:

| Тип камеры | Retention |
|---|---|
| Домофоны (`accessControl`) | **14 дней** |
| Камеры лифтов / общедомовые / публичные | **7 дней** |

⚠️ **Различие «лифт» vs «публичная/придомовая»** по retention отсутствует — у обеих категорий окно 7 дней. В `/cameras` listing'е тип камеры указывается отдельным полем (см. ниже), но retention зависит **только** от двух классов: `accessControl source` vs всё остальное.

Дополнительные тарифы / опции расширения retention для абонентов ЭГ не доступны.

🟡 **Rolling-window**: граница retention выражается в `errorMessage` как абсолютный timestamp начала окна и **«ползёт» по wall-clock в реальном времени**. Запрос на `TS = граница + ΔT` сначала проходит, через ΔT времени тот же `TS` уже возвращает 11005 со сдвинутой вперёд границей. **Близко к границе окна запросы могут случайно проваливаться** — клиентский код должен либо отступать на 1-2 минуты от теоретической границы, либо повторять с увеличенным TS на 11005.

Для нашей интеграции это значит: при выборе типа камеры в HA UI или валидации timestamp range — учитывать тип источника (домофон vs forpost camera типа лифт/общедомовая), чтобы не плодить ложные 500-ошибки.

⚠️ Даже **HTTP 200** может содержать `Error != null` (top-level json поле). Наш [`api.py:query_camera_stream`](../../custom_components/elektronny_gorod/api.py#L355) проглатывает через `except Exception → None`, что прячет бизнес-ошибки.

### `GET /rest/v1/forpost/events/{event_id}/downloads?container=mp4`

🎯 **Скачивание видеозаписи события** (motion event с одной из camera). Используется приложением после клика на конкретный event в истории.

Response:
```json
{
  "data": "https://myhome-savevideo.ertelecom.ru/?<32hex>=<hex>.mp4"
}
```

🎯 **Особенности:**
- `data` — **строка-URL**, не объект (в отличие от других endpoint'ов).
- Хост `myhome-savevideo.ertelecom.ru` — отдельный сервер видеохранилища («ertelecom» = ЭР-Телеком, материнская компания Дом.ру). URL содержит hex-токены. Ссылка **переживает неуспешные обращения**: в снимке `session_MyHome_25-05.chlz` приложение получает по одной и той же ссылке 4× `423`, затем `200` — байтово идентичный query. Про повторный GET **после успешного** есть только runtime-наблюдение 2026-09-01 (404); снимками это не подтверждено и не опровергнуто.
- Query `container=mp4` — формат контейнера; возможны и другие форматы (не подтверждено).

⚠️ **Runtime-verified (2026-08-30): подготовка файла по требованию.** Первый запрос для события возвращает **HTTP 423** с телом PascalCase-формы (отличается от camelCase `errorCode` у 11005):
```json
{ "Error": "Файл не готов для загрузки", "ErrorCode": 102, "status": 423 }
```
Сервер готовит mp4 асинхронно (секунды); мобильное приложение повторяет запрос со spinner'ом.

⚠️ **Runtime (2026-09-01): prepare-гейт ДВА слоя.** 423/102 возвращают и mint-endpoint (выше), и **сам storage-хост** на GET подписанной ссылки — линк минтится раньше, чем файл отрендерен. Каждый **минт запускает подготовку заново**: в снимке за минтом следуют 4 отказа `423` и ~11 с ожидания. Отсюда и наблюдение production 2026-09-01, что re-mint в цикле держал storage-гейт непроходимым.

⚠️ **Byte-range оператор не поддерживает.** В успешном `200` нет ни `Accept-Ranges`, ни `ETag`, ни `Last-Modified`; `Content-Type: application/octet-stream` + `Content-Disposition: attachment`. Приложение **не отправляет `Range` ни разу** — качает файл целиком одним GET и играет локально. Перемотку по архиву приложение делает совсем другим путём: `cameras/{id}/video?TS=<unix>&Speed=-1.0` → отдельный FLV-поток.

Контракт `clip_proxy` (runtime-подтверждён 2026-09-02): минт **ОДИН раз** на событие; poll той же ссылки с нарастающей паузой 1/2/3/4 с и бюджетом 30 с (`_ERROR_PREPARING` / `_HTTP_LOCKED` / `_DOWNLOAD_PREPARE_*`); готовый файл **скачивается целиком и кешируется** на время жизни токена. Диапазоны нарезаются **на нашей стороне** — прокси сам отдаёт `Accept-Ranges: bytes`, `206` + `Content-Range` и `416` на неудовлетворимый диапазон, а `Range` наверх не передаёт вовсе. Без этого Chromium помечает источник потоковым и **гасит перемотку** — воспроизведение работало, seek нет (production 2026-09-02). После бюджета — 503 «Recording is being prepared, try again shortly».

📊 **Наблюдаемые тайминги (production 2026-09-02):** от первого обращения до готовности 4.2–6.4 с (2–3 отказа `423`), размер клипов 4.2–14.7 МБ, само скачивание — доли секунды. Приложение на том же пути ждало ~11 с.

**HAR 9.11.0, 2026-10-26 («Скачать» на завершённом событии камеры подъезда):** контракт не изменился. `GET .../events/{event_id}/downloads?container=mp4` → 200 `{"data": "https://myhome-savevideo.ertelecom.ru/?<32hex>=<hex>.mp4"}`; затем `GET` по ссылке — два `423` (`{"Error": "Файл не готов для загрузки", "ErrorCode": 102, "status": 423}`) и `200` примерно через 4 с после первого обращения (≈7 с от минта). Запросы к storage-хосту несут только `User-Agent: Dalvik/...`, `Accept-Encoding: gzip` — без `Authorization`; токен — в query. Успех: `Content-Type: application/octet-stream`, `Content-Disposition: attachment`, `Content-Length` ≈ 4.4 МБ для клипа 30 с, `Access-Control-Allow-Origin: *`. Значение query-параметра — hex от ASCII-строки `video-<camera_id>-<yyyymmddHHMMSS>_<yyyymmddHHMMSS>` (начало и конец клипа в **локальном времени камеры**, `TZ`), и то же имя стоит в `filename` заголовка; имя ключа (32 hex) в этом захвате одно. Для идущего события пункта «Скачать» нет (см. выше).

🔵 Реализован в [`api.py:query_event_download`](../../custom_components/elektronny_gorod/api.py); browsing — `media_source.py` (spec: `docs/specs/2026-08-29-media-source-design.md`).

### `GET /api/mh-camera/mobile/v1/places/{place_id}/cameras/features/info`

Список поддерживаемых фич камер места. Response: `{"data": [strings]}`. **У нас не реализован.** Можно использовать для feature-detection (включать ли определённые entity).

### `GET /rest/v1/places/{place_id}/cameras/models`

Каталог поддерживаемых моделей камер для онбординга «добавить камеру» (HAR 9.11.0, 2026-10-26, `.flow` второго прогона; экран-инициатор выведен по порядку запросов, не подтверждён). Требует `Authorization`. Response (`200 application/json`, `Cache-Control: no-cache, no-store`):

```json
{
  "data": [
    {
      "modelId": 13,
      "modelName": "<vendor model>",
      "marketUrl": null,
      "imageUrl": "https://static.proptech.ru/assets/cameras/<model>-wo-back.png",
      "capabilities": ["CAMERA_MIRROR", "MOTION", "MIC", "SPEAKER", "..."]
    }
  ]
}
```

На аккаунте вернулось 16 моделей (бренды IMOU, OMNY, Tiandy, QVC). Объединение `capabilities` по каталогу: `CAMERA_MIRROR`, `CAMERA_ROTATION`, `ETHERNET_CONNECTION`, `MIC`, `MOTION`, `MOTION_SENSITIVITY`, `PIR`, `PUSH_TO_TALK`, `QR_ETHERNET_CONNECTION`, `QR_WIFI_CONNECTION`, `SET_SPEAKER_VOLUME`, `SPEAKER`, `WIFI_2`, `WIFI_5`, `WIFI_CONNECTION`, `WIFI_DIRECT`. Это словарь тех же capability-кодов, что у private-camera настроек ниже; `marketUrl` у всех наблюдённых `null`. Для HA не нужен: каталог к уже подключённым камерам аккаунта не привязан.

Сразу за ним приложение скачивает по одной PNG на модель: `GET https://static.proptech.ru/assets/cameras/<model>-wo-back.png` (`200 image/png`, ≈110 КБ на файл) — с теми же `Authorization`/`operator`/`traceparent`.

### `GET /api/mh-camera-personal/mobile/v1/accountId/{account_id}/check`

Проверка соглашения для личных камер (HAR 9.11.0, 2026-10-26, `.flow` второго прогона; вызывается перед `cameras/models`). Response (`200 application/json`):

```json
{ "validAgreements": [], "validAgreement": true }
```

Смысл `validAgreements` (пустой массив при `validAgreement: true`) не выяснен. `{account_id}` в path — PII, в логах и diagnostics маскировать.

### Private camera settings (static-only contracts)

Эти endpoints присутствуют в обеих APK 9.9.0, но на исследуемом аккаунте не было подходящей личной камеры. До HAR или живой пробы нельзя считать enum values, диапазоны и availability стабильными. Первым запросом должен быть `cameras/features/info`; entity создаются только для объявленных backend capabilities.

Personal-camera DTO in the existing place camera sync also carries `id`, `name`, `type`, `status`, `recording`, `recordType`, `eventRecordMode`, `motionDetectorMode`, `softwareCapabilities`, `capabilities`, `blocked`, `previewAvailable`, `videoDownloadAvailable`, `isSound` and `softwareUpdateAvailable`. It can provide authoritative state for `eventRecordMode`; `mac` and `serialNumber` are also present but are device identifiers and should not be exposed by default.

Motion detection:

```http
GET /rest/v1/places/<place_id>/cameras/<camera_id>/motionDetectionParameters
PUT /rest/v1/places/<place_id>/cameras/<camera_id>/sensitivity/<integer>
```

Static GET response:

```json
{
  "data": {
    "active": 1,
    "resolution": "<resolution>",
    "sensitivity": 5,
    "minSensitivityValue": 1,
    "maxSensitivityValue": 10,
    "rects": ["<serialized_region>"]
  }
}
```

Recording and identity:

```http
PUT /api/mh-camera-personal/mobile/v1/cameras/<camera_id>/event-record-mode/<boolean>
PUT /rest/v1/places/<place_id>/cameras/<camera_id>/recordmode/<record_mode>
PUT /rest/v1/places/<place_id>/cameras/<camera_id>
```

Последний endpoint принимает exact static DTO `{"name":"<new_name>"}`. `record_mode` — static string; current DTO exposes `recordType`/`recording`, but допустимые mutation enum values всё равно нужно закрепить runtime HAR или живой пробой.

Audio volume:

```http
GET /api/mh-camera-personal/mobile/v1/rest/v1/places/<place_id>/cameras/<camera_id>/audioVolumes
PUT /api/mh-camera-personal/mobile/v1/rest/v1/places/<place_id>/cameras/<camera_id>/microphoneVolumes/<integer>
PUT /api/mh-camera-personal/mobile/v1/rest/v1/places/<place_id>/cameras/<camera_id>/speakerVolumes/<integer>
```

Static payload под стандартной `{"data": ...}` wrapper:

```json
{
  "microphoneVolume": 50,
  "speakerVolume": 50,
  "microphoneVolumeRange": [0, 100],
  "speakerVolumeRange": [0, 100]
}
```

Использовать фактические range arrays, а не hardcoded `0..100`: это могут быть перечни допустимых значений, а не только `[min,max]`.

Mirror/PTZ:

```http
PUT  /rest/v1/places/<place_id>/cameras/<camera_id>/mirror/<mirror_value>
POST /rest/v1/places/<place_id>/cameras/<camera_id>/ptz/rotate?direction=<value>&action=<value>
```

Значения `mirror_value`, `direction`, `action` нужно снять с runtime. Wi-Fi provisioning, firmware update, network interfaces и тарифный onboarding тоже есть в APK, но намеренно исключены из HA: это редкие destructive/setup операции с большим риском потерять доступ к камере.

Предварительный HA mapping: sensitivity и volumes → `number`; event-record → `switch` (authoritative state есть в personal-camera DTO); `active` из motion parameters пока только read-only, потому что toggle endpoint не найден; mirror → `select` до подтверждения enum; PTZ → camera capability/action. Все write-paths требуют optimistic=false, refresh после mutation и `ServiceValidationError`/ `HomeAssistantError` вместо молчаливого fallback. См. [audit A-95](../audit/project-audit.md).

### `GET /api/mh-camera-personal/mobile/v1/cameras/{camera_id}/events`

🎯 **История событий камеры** (записи, motion-events).

Response shape:
```json
{
  "externalEvents": [
    {
      "ID": "number",
      "Time": "number",         // unix timestamp
      "Duration": "number",     // seconds
      "isAvailable": "boolean"
    }
  ],
  "recordingDisabledEvents": []
}
```

**У нас не реализован.** Можно использовать для HA `event` entity (история движений). См. [audit A-50](../audit/project-audit.md).

### `GET /rest/v2/forpost/cameras/{id}/events`

Альтернативный (v2) endpoint для событий камер. **Основной** в современном клиенте «Мой Дом» (приложение часто и активно его поллит).

Query parameters:
- `UpperDate=<ISO Z>` — верхняя граница времени (формат: `YYYY-MM-DDTHH:MM:SSZ`).
- `LowerDate=<ISO Z>` — нижняя граница.
- `Count=100` — лимит записей.
- `orderByTime=DESC` — сортировка.

Response shape (отличается от `mh-camera-personal/.../events` !):
```json
{
  "data": [
    {
      "isAvailable":    true,
      "ID":             10000000001,    // event_id (для downloads endpoint)
      "Time":           1767225600,     // unix timestamp
      "Duration":       44,             // seconds
      "EventSubjectID": 126,            // event type code (126 = motion observed)
      "Message":        "► 07:00:00 - 07:00:44",  // forматированная строка
      "IsGotoEnabled":  1,              // 1 = есть запись для скачивания
      "CameraID":       3000003         // 🟡 внутренний forpost-id, отличается от {id} в URL
    }
  ]
}
```

🟡 **Важное расхождение**: response содержит `CameraID: 3000003`, но запрос делается к `/cameras/<CAMERA_ID_1>/events` — внутренний forpost-id отличается от camera-id из `/rest/v2/places/.../public/cameras`. Это два разных идентификатора одной физической камеры в разных подсистемах forpost.

⚠️ **HTTP 200 + IsGotoEnabled=0** — записи нет (она не сохранилась / истекло retention). На `IsGotoEnabled=1` можно идти за video URL через `/rest/v1/forpost/events/{ID}/downloads`.

🟢 **Реализовано в `feat/durable-event-history`:** [`api.py:query_camera_events`](../../custom_components/elektronny_gorod/api.py) возвращает sanitized `CameraHistoryEvent`; `Message` отбрасывается на parser boundary, а entity маршрутизируется по ID из request, не по внутреннему `CameraID`. Polling охватывает только intercom/public cameras и verified `EventSubjectID=126`; archive/download остаётся Slice 2.

## Финансы / баланс

### `GET /api/mh-payment/mobile/v1/finance?placeId={place_id}`

Баланс лицевого счёта.

Response shape:
```json
{
  "data": {
    "balance":        1234.0001,                       // 🎯 текущий баланс (rubles, float, до 4 знаков)
    "blockType":      "NOT_BLOCKED",                  // строка enum (observed: "NOT_BLOCKED")
    "amountSum":      500.1,                          // 🟡 сумма очередного платежа? («рекомендуемый платёж»)
    "targetDate":     "2026-01-31T00:00:00.000000000Z",  // 🟡 дата следующего списания
    "paymentLink":    "https://2090000.ru/oplata/",   // ссылка на оплату через биллинг
    "daysToBlock":    null,                           // дней до блокировки (null когда NOT_BLOCKED)
    "daysToWarning":  null,                           // дней до предупреждения
    "company":        null,                           // вероятно: УК / провайдер
    "blocked":        false                           // bool-shortcut для blockType
  }
}
```

**Текущее использование в интеграции:** `balance` — state денежного sensor; `blocked` — `binary_sensor` с `device_class=problem`; `daysToBlock` — duration sensor. `amountSum`, `targetDate`, `paymentLink` и `blocked` также доступны как атрибуты balance sensor, `daysToWarning`/`company` сохраняются coordinator-ом. Отдельного `button.pay` намеренно нет: HA Button — server-side trigger и не может надёжно открыть URL в браузере пользователя. Для оплаты используются Lovelace `tap_action: url` или mobile notification `OPEN_URL` по атрибуту. См. [audit A-57](../audit/project-audit.md).

HAR 9.11.0, 2026-10-26: `data.amountSum` может быть `null` (в HAR 9.9.0 приходило число), при `blocked: false`, `blockType: "NOT_BLOCKED"`, `daysToBlock: null`, `daysToWarning: null`, `company: null`. Остальные ключи без изменений.

## Event log (история действий)

### `POST /rest/v1/events/search?page={n}&sort=occurredAt,DESC`

🎯 **История событий** (вызовы домофона, motion-события и т.д.) — **поиск с фильтром**. Используется приложением для экрана «История».

Request body:
```json
{ "placeIds": [<PLACE_ID_1>, <PLACE_ID_2>] }
```

Endpoint не привязан к одному домофону: он возвращает общую ленту выбранных мест, а конкретный источник каждой строки задаётся парой `placeId + source.type + source.id`. Place-history entity передаёт свой `placeId`; per-device представление дополнительно фильтруется локально по access control.

Query: `page=<0..N>` (pagination), `sort=occurredAt,DESC` (URL-encoded запятая, `sort=occurredAt%2CDESC`).

HAR 9.11.0, 2026-10-26: тело и форма ответа без изменений — `{"placeIds":[<place_id>]}`, страницы `0` и `1`, `size=20`. Фильтры вкладки «События» (дата, устройства, люди) **не породили новых запросов** (в теле нет ни дат, ни источников) — они применяются к уже загруженным страницам на клиенте. В этих захватах встретились только `accessControlCallMissed` и `accessControlCallAccepted`, источник — `source.type="accessControl"`; `totalElements` рос так же постранично (`21 → 41`). Клик по строке вызова не дёргает `events/search`: он открывает камеру домофона на момент `timestamp` события (см. «Воспроизведение событий»).

Response shape (Spring Pageable):
```json
{
  "content": [
    {
      "id":              "<EVENT_ID>",                                     // event_id
      "placeId":         <PLACE_ID>,
      "eventTypeName":   "accessControlCallAccepted",                      // 🎯 тип события
      "timestamp":       "<UNIX_TS>",                                      // unix seconds (string)
      "message":         "Вызов с домофона <gate name>",                   // локализованный
      "source": {
        "type": "accessControl",                                           // 🎯 тип источника
        "id":   <AC_ID>                                                      // ac_id / camera_id и т.д.
      },
      "header":           null,
      "value": {
        "type":  "boolean",
        "value": true
      },
      "eventStatusValue": null,
      "actions":          []
    }
  ],
  "pageable": { "sort": {"empty": false, "sorted": true, "unsorted": false},
                "offset": 0, "pageNumber": 0, "pageSize": 20,
                "paged": true, "unpaged": false },
  "last":            false,
  "totalPages":      2,
  "totalElements":   21,
  "size":            20,
  "number":          0,
  "sort":            { "empty": false, "sorted": true, "unsorted": false },
  "first":           true,
  "numberOfElements": 20,
  "empty":           false
}
```

Runtime capture 9.9.0 подтвердил последовательность страниц `0 → 1 → 2 → 0`:

| Page | `numberOfElements` | `totalElements` | `totalPages` | `last` |
|---:|---:|---:|---:|---:|
| 0 | 20 | 21 | 2 | `false` |
| 1 | 20 | 41 | 3 | `false` |
| 2 | 20 | 61 | 4 | `false` |
| 0 (новый poll) | 20 | 21 | 2 | `false` |

Между соседними страницами overlap был 0, а повторный page 0 совпал с первым по всем 20 server IDs. Наблюдавшиеся `eventTypeName` — только `accessControlCallAccepted` и `accessControlCallMissed`; остальные типы нельзя эмитить без отдельного runtime fixture. Санитизированные DTO и capture metadata: [`tests/fixtures/mobile_app_9_9_0`](../../tests/fixtures/mobile_app_9_9_0/README.md).

Static-only, обе сборки 9.12.0: маппер типов событий клиента знает 37 значений `eventTypeName`; относительно «Умный Дом.ру» 9.9.0 добавились `openDoorNotification`, `belatedOpenDoorNotification`, `tempPassOpenDoorNotification`, `paymentSuccess`, `paymentError`, `autoPaymentSuccess`, `autoPaymentError`. Присылает ли их сервер и в каком канале (FCM, STOMP, `events/search`) — **не проверено**; список — повод для HAR, а не для эмиссии в HA ([`umnydom-9.12.0-analysis.md`](../../research/apk/umnydom-9.12.0-analysis.md)).

#### Pagination behaviour

- **Page size = 20** (фиксированный — `size`, `pageSize` всегда 20). Параметр `size=` в запросах **не передаётся** — backend применяет default.
- **`totalElements` и `totalPages` растут постранично** — backend не знает точное количество элементов заранее, увеличивает счётчик «найдено вплоть до текущей страницы + 1 запас». Это **anti-pattern для polling**: чтобы узнать реальный размер log, придётся читать все страницы.
- **`last=true` означает реальное исчерпание данных**, а не лимит UI. Неполная последняя страница (`numberOfElements < 20`) сопровождается `last: true` — больше данных нет.
- **Лимита 10 страниц в API нет.** Клиент сам не ставит лимит на скролл, он останавливается, когда сервер вернул `last: true`.
- **Retention окно: ~6 месяцев истории событий.** Старее — backend возвращает `last: true` на соответствующей странице.

🎯 **Применение для интеграции:**
- Универсальный event log — потенциально может содержать **больше типов событий**, чем только `accessControlCallAccepted`. Каждый тип события требует отдельной проверки (motion, дверь открыта вручную, баланс пополнен и т.д.).
- Это **durable history/backfill**, не primary realtime path: вызов домофона уже доставляется FCM и реализован с sub-second latency (ADR-0011).
- При первом запуске безопасно прочитать page 0 и установить watermark без `_trigger_event`: импорт шести месяцев в event entity засорит recorder и породит ложные automation. После baseline можно polling-ом публиковать только новые whitelisted event types, с дедупом по `id`.
- Полный старый журнал лучше показывать через browse/media-source слой, а не повторно эмитить как новые HA events. Не доверять `totalElements`; пагинация заканчивается только по `last=true`.

🟢 **Реализовано в `feat/durable-event-history`:** [`history.py`](../../custom_components/elektronny_gorod/history.py) использует page 0 для silent baseline и bounded per-stream dedup в `Store`. В HA эмитятся только новые `accessControlCallAccepted`/`accessControlCallMissed`. [`history_ws.py`](../../custom_components/elektronny_gorod/history_ws.py) отдельно читает запрошенные страницы `0..100` для `custom:eg-event-history-card`: команда проверяет HA `POLICY_READ` на выбранную history EventEntity, жёстко связывает её с одним place/access-control и возвращает только `event_id`, mapped type и timestamp. Browse не вызывает dispatcher и поэтому не воспроизводит старые строки как новые automation events. Backend `message` не входит в DTO, state, storage, logs или WebSocket response. Archive playback/media остаётся Slice 2.

## Real-time каналы (несколько одновременно)

WebSocket handshake пойман, но feature-probe для исследуемых ЭГ-аккаунтов возвращает `data:null`; эксперимент с реальным звонком доказал, что doorbell сигнал приходит по FCM, а SIP несёт INVITE/media. STOMP остаётся P3-кандидатом только для других, пока неизвестных, event types.

Идентифицировано **минимум три** потенциальных канала real-time доставки:

### 1. WebSocket (STOMP) — `wss://myhome.proptech.ru:443/events`

Handshake headers:

```
Connection: Upgrade
Upgrade: websocket
Sec-WebSocket-Version: 13
Sec-WebSocket-Key: <generated>
Sec-WebSocket-Protocol: v12.stomp, v11.stomp, v10.stomp
Sec-WebSocket-Extensions: permessage-deflate
User-Agent: <UA с null account_id, null place_id>
Accept-Encoding: gzip
Host: myhome.proptech.ru
```

Response: `101 Switching Protocols`. Дальше — STOMP frames over WebSocket.

**Кадры STOMP (`.flow` 9.11.0, 2026-10-26, два независимых прогона; HAR WebSocket-кадры не содержит):**

```
> CONNECT        accept-version:1.2,1.1,1.0  host:myhome.proptech.ru  heart-beat:0,0
< CONNECTED      version:1.2  heart-beat:10000,10000  user-name:<subscriber_id>
> SUBSCRIBE      id:<uuid>  destination:/user/queue  content-length:0
< MESSAGE        destination:/user/queue  content-type:application/json  subscription:<uuid>  message-id:<uuid>-<n>
                 {"type":"availableFeatures","payload":{"placeId":<place_id>,"featuresCodes":[...],"featuresParams":[{"version":1,"marketUrl":"<url>","featureCode":"CAMERA_ROTATION"}]}}
```

- Авторизация — только в HTTP-заголовках handshake; в кадре `CONNECT` нет `login`/`passcode`/`Authorization`. `user-name` в `CONNECTED` — `subscriber.id` аккаунта.
- Единственная подписка — `/user/queue`; единственное полученное сообщение — `availableFeatures` (≈470 байт) сразу после `SUBSCRIBE`. В обоих прогонах за время сессии других сообщений не было (события вызова по STOMP не приходят — подтверждает FCM-вывод ниже). Сессии короткие (3–4 кадра), `heart-beat` сервер объявляет 10 с, клиент `0,0`.
- `featuresCodes` у наблюдённого аккаунта ЭГ: `PRIVATE_CAMERA`, `PAYMENT_LINK`, `VIDEO_SNAPSHOT`, `CAMERA_ROTATION`, `EDIT_PROFILE_INFO`, `SET_CAMERA_MIRROR`, `PUSH_TO_TALK`, `VIDEO_ARCHIVE_SPEED`, `CAMERA_SOFTWARE_UPDATE_IMOU`, `ADD_METRICS`, `CHAT_NTK`, `TIANDY_CAMERA_FOR_SALE`, `FAVORITES`, `DO_NOT_DISTURB_CUSTOMER`, `DO_NOT_DISTURB`. Это feature-flags приложения, а не события.

**Что остаётся неизвестным:**
- Какие ещё типы сообщений (`type`) бывают в `/user/queue`, кроме `availableFeatures` (в наших захватах — ни одного).
- Поведение reconnect и серверный push обновления фич.

См. [audit A-47](../audit/project-audit.md) — research-фаза перед реализацией.

### 2. SIP (через `sipdevices` endpoint)

`POST /rest/v1/places/{p}/accesscontrols/{ac}/sipdevices` возвращает SIP credentials. PCAP и production подтвердили `REGISTER → INVITE → 100 Trying → 200 OK → RTP`; канал реализован моделью register-on-ring для разговора по домофону (ADR-0012/0013). SIP-трафик идёт по UDP вне HTTP.

### 3. FCM push (через `subscriberNotifications`) — ✅ подтверждён как канал вызова

🟢 **Разрешено экспериментом** (`research/intercom-call-probe/FINDINGS.md`, ADR-0011): событие «вызов с домофона» приходит **именно по FCM** (`CALL_INCOMING` / `CALL_END_ANSWERED_MOBILE`), латентность ~0.5–1 c, богатый payload (gate / place / apartment / call-id / allow_open). `pushToken` регистрируется через `subscriberNotifications` + `device-installations`, сам data-message идёт через серверы Google. Структура payload и таксономия — [Push-регистрация (FCM)](#push-регистрация-fcm). Реализовано в интеграции ([`fcm.py`](../../custom_components/elektronny_gorod/fcm.py) + `event` entity).

### Резюме

| Канал | Несёт событие вызова | Уровень | Латентность | Статус |
|---|---|---|---|---|
| **FCM** | ✅ да (`CALL_INCOMING` / `CALL_END_…`) | аккаунт (все домофоны разом) | ~0.5–1 c | **реализован** (ADR-0011) |
| SIP | ✅ да (`INVITE`) | per-домофон | ~0.5 c | **реализован** как call/media channel (ADR-0012/0013) |
| WebSocket / STOMP | ❌ нет (только `availableFeatures`) | аккаунт | — | не несёт вызов; backend feature-flag null для ЭГ ([A-47](../audit/project-audit.md)) |

**Вывод:** FCM — основной канал сигнала вызова; SIP — реализованный call/media channel. STOMP `/events` не нужен для doorbell use-case. REST `/events/search` остаётся отдельной фичей durable history/backfill.

## Post-push pattern (что приложение делает после FCM-push о звонке)

🟡 **Сам FCM-push идёт вне HTTPS** (через Google Play Services / GCM-сокет), поэтому не доступен через стандартные MITM-инструменты. Но паттерн восстанавливается **по тому, что приложение делает сразу после wake-up**, до того как пользователь нажмёт «открыть дверь».

### Canonical post-push sequence (~ 8 секунд)

```
T+0.0s   POST /api/mh-customer-device/mobile/public/v1/customers/device-installations
         → re-register FCM token (приложение проснулось)
T+0.2s   WSS  /events                                  → 101 Switching Protocols (re-open STOMP)
T+0.4s   GET  /rest/v3/subscriber-places               → refresh places list
T+0.5s   POST /rest/v1/subscriberNotifications         → notify backend о live-session
T+0.5s   GET  /rest/v1/places/{p}/accesscontrols/{ac1}/snapshots  ┐
T+0.5s   GET  /rest/v1/places/{p}/accesscontrols/{ac2}/snapshots  ├ parallel
T+0.5s   GET  /rest/v1/places/{p}/accesscontrols/{ac3}/snapshots  ┘
T+0.5s   GET  /rest/v1/forpost/cameras/{cam1}/snapshots           ┐
T+0.5s   GET  /rest/v1/forpost/cameras/{cam2}/snapshots           ┤ parallel — все
T+0.5s   GET  /rest/v1/forpost/cameras/{cam3}/snapshots           ┤ camera previews
T+0.5s   GET  /rest/v1/forpost/cameras/{cam4}/snapshots           ┘
T+0.7s   GET  /rest/v1/stomp/available-features        → STOMP probe (всегда null)
T+0.8s   GET  /rest/v1/places/{p}/accesscontrols       → refresh AC list
T+0.8s   GET  /rest/v1/places/{p}/screen-sections      → UI layout
T+0.8s   GET  /rest/v1/places/{p}/cameras              → refresh cameras list
T+1.0s   GET  /api/mh-customer/.../settings/screens    → UI customisation
T+1.0s   GET  /rest/v2/places/{p}/public/cameras       → forpost-camera details
T+3-5s   GET  /rest/v1/places/{p}/accesscontrols/{active_ac}/snapshots
         → повторный snapshot АКТИВНОГО домофона (того, с которого звонок)
T+8s     POST /rest/v1/places/{p}/accesscontrols/{ac}/entrances/{e}/actions
         → пользователь нажал «открыть»
```

### Стабильные маркеры post-push wake-up

| Маркер | Описание |
|---|---|
| POST `device-installations` | re-register FCM token при wake-up |
| WSS `/events` 101 | re-open STOMP (даже если STOMP-фичи `data:null`) |
| GET `subscriber-places` | refresh places |
| POST `subscriberNotifications` | server-side notify |
| GET всех `accesscontrols/{ac}/snapshots` parallel | preview каждой двери в списке |
| GET всех `forpost/cameras/{id}/snapshots` parallel | preview всех камер |
| Повторный GET snapshot активного `ac` через 3-5s | UI обновляет картинку звонка |

### Что это даёт для нашей HA-интеграции

Этот sequence использован как evidence при проектировании уже реализованного FCM/SIP-флоу. Для новой history-фичи его не нужно имитировать целиком:

1. FCM остаётся источником realtime doorbell `ring`/`ended`.
2. `/events/search?page=0` устанавливает baseline, затем даёт только новые durable events с дедупом по server `id`.
3. Camera-event endpoints и archive URLs используются on-demand через media-source; signed URLs не попадают в entity attributes/recorder.

Не повторять POST `subscriberNotifications` или `device-installations` на каждом history poll: эти вызовы принадлежат lifecycle FCM-регистрации. Не поднимать отдельный STOMP-клиент ради doorbell — feature-probe это не обосновывает. План реализации — [`mobile-app-parity`](../features/mobile-app-parity/plan.md).

## Push-регистрация (FCM)

Канал доставки события «вызов с домофона» — **FCM data-push**, а не эти REST-эндпоинты. REST лишь **регистрирует** push-токен у оператора; сам пуш приходит через серверы Google (вне HTTPS, см. ниже). Реализовано в интеграции — [`api.py:register_push_device` / `unregister_push_device`](../../custom_components/elektronny_gorod/api.py), приём FCM — [`fcm.py`](../../custom_components/elektronny_gorod/fcm.py). Решение зафиксировано в [ADR-0011](../decisions/0011-doorbell-fcm-channel.md).

🔴 **Все значения (`pushToken`, `installationId`, `deviceId`, `appId`, `apiKey`/`senderId` Firebase, account/place) — placeholders.**

### `POST /api/mh-customer-device/mobile/public/v1/customers/device-installations`

🎯 **Регистрация device-installation** (тот же эндпоинт, что и bootstrap, см. выше — приложение шлёт его и для bind push-токена). При регистрации push тело включает `pushToken`.

### `POST /rest/v1/subscriberNotifications`

Привязка push-токена у оператора. Основные identity-поля совпадают с `device-installations`, но HAR 9.9.0 подтвердил одно различие: `deviceType: MOBILE_APPLICATION` есть только здесь.

Common request body shape (оба POST):
```json
{
  "appVersionCode": "number",
  "installationId": "string",       // тот же UUID, что и в UA (per-install)
  "appId": "number",                // бренд: 2 — «Мой Дом», 4 — «Умный Дом.ру»
  "appVersion": "string",
  "platform": "string",             // "google" (не "android")
  "isDevelop": "boolean",
  "deviceManufacturer": "string",
  "deviceModelName": "string",
  "osVersion": "string",
  "deviceId": "string",             // стабильный hex, производный от installationId
  "pushToken": "string"             // 🎯 FCM push token (<sender>:<opaque>)
}
```

Дополнительно только для `POST /rest/v1/subscriberNotifications`:

```json
{"deviceType": "MOBILE_APPLICATION"}
```

`device-installations` вызывается pre-auth без `Authorization`; bind `subscriberNotifications` — после auth с Bearer.

HAR 9.11.0, 2026-10-26: на cold start уже залогиненного приложения `device-installations` идёт **с** `Authorization` (то же в HAR 9.9.0 `events-history-pagination`); pre-auth без токена он идёт только в login-сценариях. Ответ для «Мой Дом» (`operatorId` 1) — `AUTH_PROVIDER: {"myhome": {}}` и `MOBILE_URL.{domain,policy}`, без блока `erid` (он относится к Дом.ру).

Responses:

- `device-installations`: 200 + bootstrap `{data: ...}` (тот же config response, что описан выше);
- `subscriberNotifications`: 200, тело отсутствует.

### `DELETE /rest/v1/subscriberNotifications`

Request body — **тот же shape, что POST, но без `pushToken`** (наблюдалось в HAR: приложение шлёт DELETE с телом device-регистрации без поля токена). `appId` — бренд записи, как в POST. Static 9.12.0: DELETE строится тем же `ze3.a`, что POST, и поле токена в нём nullable, а не вырезано явно.

Response: 200.

🎯 **Назначение:** unregister push token. Приложение вызывает при **logout / uninstall**. Интеграция вызывает при **unload / disabling config_entry** — чтобы корректно отписать токен и не получать уведомления от мёртвой HA-сессии.

### FCM data-push: событие вызова (вне HTTPS)

Само событие вызова приходит **по FCM** (Firebase data-message), не через REST выше. Чтобы принять его без Android-устройства, интеграция эмулирует регистрацию FCM-клиента приложения (`firebase-messaging`: checkin → register → MTalk-сокет) с публичным Firebase-конфигом приложения (`project_id`, `app_id`, `sender_id`, `api_key`, `bundle_id` — общие для всех пользователей, не секреты; см. [ADR-0011](../decisions/0011-doorbell-fcm-channel.md)). Конфиг — бренда записи: `ntk-myhome` / `ru.inetra.intercom` у «Мой Дом», `myhome-3b9cc` / `com.ertelecom.smarthome` у «Умного Дом.ру» (`res/values/strings.xml` сборок 9.12.0; полные значения — `brand.py`). Пару «`appId` бренда + токен чужого проекта» приложение не строит, поэтому при смене бренда интеграция регистрирует токен заново (A-156); проба `firebase-messaging` 0.4.5 регистрируется в обоих проектах. Per-device FCM-токен и FCM-creds генерятся в рантайме, в этом документе — placeholders.

🟢 Эмпирически (`research/intercom-call-probe/FINDINGS.md`) подтверждено, что вызов несёт **именно FCM**, а не STOMP `/events` (только `availableFeatures`) и не SIP (медиа-канал самого разговора).

Data-payload (структура, плейсхолдеры):
```jsonc
{
  "from": "<senderId>",
  "fcmOptions": { "analyticsLabel": "<PushType>" },
  "data": {
    "PushType":         "<CALL_INCOMING | CALL_END_ANSWERED_MOBILE>",
    "PushTitle":        "<локализованный заголовок>",
    "PlaceId":          "<place_id>",
    "AccessControlId":  "<ac_id>",            // какой домофон
    "GateName":         "<имя двери>",
    "Apartment":        "<квартира>",
    "Sender":           "<apartment>@<ac_id>.intercom.<...>",
    "Call-ID":          "<call_id>",          // связывает start ↔ end
    "CallStarted":      "<ISO8601>",
    "CallInvalidated":  "<ISO8601>",          // окно ~30 c; авто-сброс по нему
    "AllowOpen":        "<true|false>",       // можно открыть дверь из события
    "IsSystem":         "<true|false>"
  }
}
```

⚠️ `Apartment` / `Sender` у **калиток** (общих на комплекс) приходят **gate-кодированными** с префиксом корпуса/секции (подтверждено сырым FCM-захватом в `research/intercom-call-probe/`); у подъездов — уже чистый номер. Канонический номер квартиры жильца берётся из `place.address.apartment` (subscriber-places), **не** из `Apartment`/`Sender` пуша.

Таксономия `PushType` (наблюдалось):

| `PushType` | Когда | event-тип в HA |
|---|---|---|
| `CALL_INCOMING` | начало вызова | `ring` |
| `CALL_END_ANSWERED_MOBILE` | вызов **отвечен на другом устройстве** пользователя (тот же `Call-ID`) | `ended` (`reason: answered_elsewhere`) |

⚠️ `CALL_END_ANSWERED_MOBILE` означает ровно **«ответили на другом устройстве»** — это **не** отказ/отклонение со стороны оператора и **не** фантомное событие. Других end-пушей оператор не шлёт: сброс с панели / истечение времени ответа / открытие двери **отдельного пуша не дают** — вызов завершается молча по `CallInvalidated` (окно ~30 c).

**Один вызов на квартиру.** Пока идёт разговор с одним домофоном, второй домофон этой же квартиры не дозванивается: панель показывает «занято», и `CALL_INCOMING` от него не приходит. Проверено вживую владельцем, 2026-12. По наблюдению владельца, «занято» бывает уже во время звонка с первого домофона, ещё до ответа. Поэтому интеграции не нужно обрабатывать параллельные вызовы с двух домофонов: окно «Алиса, открой» (вызов + 2 минуты) всегда относится к единственному текущему вызову.

Поэтому event-сущность сама закрывает «зависший» вызов по таймеру. Атрибут `reason` у `ended` различает три случая:

| `reason` | Что значит | Источник |
|---|---|---|
| `answered_elsewhere` | ответили на другом устройстве | реальный пуш `CALL_END_ANSWERED_MOBILE` |
| `timeout` | никто не ответил, окно истекло | синтетический — таймер по `CallInvalidated` ([`event.py`](../../custom_components/elektronny_gorod/event.py)) |
| _(отсутствует)_ | нет активного вызова, idle | стартовый baseline при первом запуске |

**Открытие двери из события:** `AllowOpen: "true"` → существующий `POST /rest/v1/places/{place_id}/accesscontrols/{ac_id}/actions` с телом `{"name": "accessControlOpen"}` (см. раздел Access controls). Видео — go2rtc по `externalCameraId`. Полный цикл «звонок → FCM-пуш → программное открытие» проверен вживую.

## Next reading

- [ADR-0006: Mirror application behavior](../decisions/0006-mirror-app-behavior.md)
- [ADR-0007: Stateful emulator baseline](../decisions/0007-stateful-emulator-baseline.md)
- [`overview.md`](overview.md) — current implementation
- [`../audit/project-audit.md`](../audit/project-audit.md) — A-47..A-54 (gaps)
- [`../roadmap.md`](../roadmap.md) — план интеграции новых endpoints
