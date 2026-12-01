# Умный Дом.ру 9.12.0 — APK diff против 9.9.0 и сверка с «Мой Дом» 9.12.0

Status: Completed (static-only; runtime capture «Умный Дом.ру» 9.12.0 не снимался)

Date: 2026-12-01. Scope: «Умный Дом.ру» (`com.ertelecom.smarthome`), Play-линия APKPure. Сверка — с «Мой Дом» 9.12.0 из [`9.12.0-analysis.md`](9.12.0-analysis.md). Предыдущий разбор этого приложения — 9.9.0 в [`9.9.0-analysis.md`](9.9.0-analysis.md).

Процедура — [`.agents/commands/analyze-apk.md`](../../.agents/commands/analyze-apk.md), скрипты — [`research/scripts/apk/`](../scripts/apk/).

## Artifact verification

| Что | Значение | Evidence |
|---|---|---|
| `versionName` | `9.12.0` | подписанный base APK, `apktool d -f -s`; совпало с карточкой RuStore |
| `versionCode` | `91200000` | тот же манифест; RuStore `verCode` то же; совпадает с «Мой Дом» 9.12.0 |
| `package` | `com.ertelecom.smarthome` | манифест base APK |
| `targetSdk` | `37` | манифест; в 9.9.0 было `36` |
| `minSdk` варианта | `32` | свойство скачанного набора (в 9.9.0 был цельный APK с `23`); минимум приложения на устройстве не проверен — ловушка шага 5 процедуры |
| Сплиты | `config.arm64_v8a.apk`, `config.ru.apk`, `config.xxhdpi.apk` | состав XAPK |
| XAPK bytes | `51823528` | скачанный оригинал; совпал с `Content-Range` ответа зеркала |
| XAPK SHA-256 | `aa7b30d3e3406786016ad24bd3fc0e67d540af462a71106856ff7cf358e799e7` | локальный `shasum -a 256` |
| Base APK SHA-256 | `7bc557fed3ab224be3d260222862ea32724a8508e94c2871c29812bb56fb2248` | локальный `shasum -a 256` |
| Подписант SHA-256 | `3cadb6065430b94ec436dfac6b13b0f2714019354f7015439cb5d814f430980d` | `apk-cert.py`; совпал с 9.9.0 (и с эталоном 9.3.0) |

Карточка [RuStore](https://www.rustore.ru/catalog/app/com.ertelecom.smarthome): `packageName com.ertelecom.smarthome`, `versionName 9.12.0`, `verCode 91200000`, издатель «ЭР-Телеком Холдинг», `appVerUpdatedAt 2026-11-08` — дата публикации в RuStore, а не релиза. Размер файла RuStore (`65567221`) к XAPK зеркала не относится: это другая упаковка.

Источник файла: APKPure, `https://d-ru.apkpure.net/b/XAPK/com.ertelecom.smarthome?version=latest` (HTTP 200 без CAPTCHA). Ссылка `latest` изменчива: идентичность файла задают хеши и подписанный манифест выше. Оригинал сохранён в `research/apk/umnydom-9.12.0-original.xapk` (gitignored). Декомпиляция — в отдельный каталог вне репозитория; из пакета ничего не исполнялось.

```text
✅ research/apk/umnydom-9.9.0-original.apk
   подпись v2 сходится, дайджест содержимого сходится
   SHA-256 сертификата 3cadb6065430b94ec436dfac6b13b0f2714019354f7015439cb5d814f430980d
✅ <scratch>/com.ertelecom.smarthome.apk
   подпись v2 сходится, дайджест содержимого сходится
   SHA-256 сертификата 3cadb6065430b94ec436dfac6b13b0f2714019354f7015439cb5d814f430980d
✅ подписант один и тот же
```

У всех трёх сплитов также сошлись подпись v2, дайджест содержимого и тот же отпечаток. `manifest.json` XAPK как доказательство не использовался.

## Главный вывод: та же сборка общего кода, что у «Мой Дом» 9.12.0

`apk-endpoints.py` между base APK «Мой Дом» 9.12.0 и «Умный Дом.ру» 9.12.0: по 98 путей, добавлено 0, удалено 0.

Оба base APK декомпилированы `jadx -j 6 --no-res` (261 ошибка декомпиляции у каждого, exit 3). Деревья исходников совпадают по составу (18843 файла; различается только `R.java` пакета). Обфусцированные имена классов одинаковые. После нормализации того, что различается по построению — id ресурсов, импорт `R`, суффикс модуля `_ntkRelease` / `_erthRelease`, идентификатор карты R8, — содержательно различаются 40 файлов, и ни один не относится к sync, auth, камерам, событиям, FCM или SIP:

- бренд: `w31.a = zyc.NTK` у «Мой Дом» и `zyc.ERTH` у «Умный Дом.ру»; `zyc` — `ERTH(4, "erth")`, `NTK(2, "com.novotelecom.domophone")`;
- `applicationId` и authority провайдера, тип аккаунта Android, ключ AppMetrica;
- канал чата Genesys (`smartntk_chat` / `smartdom_chat`, `SmartNTK_chat` / `SmartDom_chat`, `notificationProvider` `mh_ntk` / `mh_erth`);
- цвета темы;
- остальное — недетерминированность JADX (тот же метод восстановлен в разной форме).

Таблицы имён полей Moshi (`JsonReader.Options` всех 316 сгенерированных адаптеров) у двух приложений 9.12.0 совпадают полностью. Поэтому всё, что [`9.12.0-analysis.md`](9.12.0-analysis.md) и таблицы `api-reference.md` с пометкой «Мой Дом» 9.12.0 говорят о контрактах, в той же мере static-доказано и для «Умный Дом.ру» 9.12.0. Поведение у них расходится только там, где код ветвится по бренду (см. «Вход»).

Firebase-проект у приложений разный (ресурсы `res/values/strings.xml`): у «Умный Дом.ру» `project_id` `myhome-3b9cc`, у «Мой Дом» — `ntk-myhome` (как в `const.py`).

## Diff 9.9.0 → 9.12.0

### Эндпоинты

`apk-endpoints.py umnydom-9.9.0-original.apk <base 9.12.0>`: 93 → 98.

```text
── добавлено (6) ──
  + api/mh-customer-communication/mobile/v1/communications/metrics/batch
  + api/mh-temp-pass/mobile/v1/rest/v1/temp-passes
  + api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/access-controls
  + api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/time-to-life
  + api/mh-temp-pass/mobile/v1/rest/v1/temp-passes/{id}
  + rest/v1/forpost/cameras/{accessDeviceId}/devices/{deviceId}/open
── удалено (1) ──
  - rest/v1/forpost/cameras/{cameraId}/devices/{deviceId}/open
```

Это те же изменения, что «Мой Дом» прошёл за 9.10.0 и 9.11.0: временный доступ `mh-temp-pass` ([`9.10.0-analysis.md`](9.10.0-analysis.md)), пакетная телеметрия сторис и смысл первого сегмента forpost-открытия ([`9.11.0-analysis.md`](9.11.0-analysis.md)).

### DTO (таблицы Moshi, 313 → 316)

| DTO | Изменение |
|---|---|
| `AccessDeviceRaw` (`places/{id}/accesscontrols`) | `+ recordType` |
| `GeneralCameraRaw` (`v2/places/{id}/public/cameras`) | `+ recordType` |
| `NeighborCameraRaw` (`screen-sections`) | `+ recordType` |
| `ErIdInfoRaw` (`device-installations` → `AUTH_PROVIDER.erid`) | `+ showInWebView` |
| `AuthTypeRaw` (локальная настройка) | `+ showInWebView` |
| `RouteScriptInfo` (уведомление) | переехал из `feature/events` в `shared/events`, `+ storyId` |
| `OpenDoorRequestWear` (часы) | `+ openMethod` |
| `TempPassRaw`, `TempPassAccessControlRaw`, `OpenCountRaw`, `CreateTempPassRequestRaw`, `DeleteTempPassRequestRaw`, `AccessControlOptionRaw`, `TempPassPromoStatusRaw` | новые (временный доступ, включая `openCount` из 9.12.0) |
| `StoryEventsRaw` | переехал в `shared/stories`, поля те же |
| `IntercomEntranceLocal` | новый, локальная модель (`id`, `name`, `type`) |
| `PersonalCameraSyncCallback$PayloadRaw {placeId, eventTypeName}`, `CameraChangeRecordModeEventsRepositoryImpl` / `CameraRemovedEventsRepositoryImpl` `$PayloadRaw {placeId, eventTypeName, source}` и `$SourceRaw {id}` | удалены. В `core/socket` появился kotlinx-сериализатор `PlaceEventRaw {placeId, eventTypeName, value?, source?}`; что он заменяет именно их — по коду не прослежено |

`PayloadRaw` уведомления (`message, timestamp, id, source, placeId, eventTypeName, …`) и все DTO auth, `sipdevices`, событий, архива и видео не изменились.

Значения `recordType` в клиенте: `CONTINUOUS`, `CONTINUOUS_WITH_SERVER_DETECTION`, `MOTION_ONLY`, `MOTION_WITH_BUFFERING`, `MOTION_WITH_SERVER_DETECTION`, `OFF`; при `null` у соседа приложение подставляет `CONTINUOUS`.

### Типы событий и уведомлений

Маппер иконок/типов (`za4`) знает 37 значений `eventTypeName`. Новые относительно 9.9.0: `openDoorNotification`, `belatedOpenDoorNotification`, `tempPassOpenDoorNotification`, `paymentSuccess`, `paymentError`, `autoPaymentSuccess`, `autoPaymentError`. Строки `CALL_INCOMING`, `accessControlCallAccepted`, `accessControlCallMissed` на месте; аналитическая метка `call_missed` из 9.9.0 удалена. Когда сервер шлёт новые типы и в каком канале (FCM, STOMP, `events/search`) — не проверено.

### Вход — что поменялось в ErID (Keycloak)

- `AUTH_PROVIDER.erid` получил `showInWebView`. При `true` вход и выход ErID идут во встроенном WebView (новый `ErIdWebAuthActivity`, чистит cookies домена), иначе — как раньше, через AppAuth в браузере.
- Механизм прежний: discovery `<erid.url>/.well-known/openid-configuration`, `client_id` из того же ответа, PKCE (`code_challenge`, `code_verifier`), redirect `smarthome://com.ertelecom.smarthome/success-auth`; эти строки есть и в 9.9.0. URL Keycloak в клиенте не зашит — его даёт сервер.

## Ответы по фокусам

### Соседние подъезды (#117)

Совпадает с «Мой Дом» 9.12.0 дословно (файлы sync и экрана в нормализованном диффе не отличаются).

- `SectionsRaw{sections: List<SectionRaw>}` — обязателен. `SectionRaw{title: String, type: String, entities: List<NeighborCameraRaw>}` — все три обязательны; `order` не читается.
- `NeighborCameraRaw` — 11 полей: `accessControlId:long`, `name:String`, `previewAvailable`, `videoDownloadAvailable`, `allowSlideshow`, `allowVideo` (boolean), `timeZone:long`, `serviceActivated:boolean` обязательны и не допускают `null`; `quota:Integer`, `externalCameraId:String`, `recordType:enum` — nullable. В 9.9.0 было 10 полей, без `recordType`.
- Синхронизация (`ws7`): из `sections` берутся только `type == "ACCESS_CONTROL_CAMERA"`; заголовок раздела — `title` первой такой секции. Камера соседа: `accessDeviceId = accessControlId`, id камеры — `externalCameraId` как число, снимок — `rest/v1/forpost/cameras/{externalCameraId}/snapshots?width=320&height=180`, `quota null → 0`.
- Главный экран (`ef3`): элемент соседа показывается всегда; `isTariffProRequired = !serviceActivated`, `isCameraUnavailable = externalCameraId == null`. То есть при `serviceActivated == false` приложение камеру не прячет, а рисует как требующую тариф.
- Видимость (`ef3`, `eh4`, `naa`): элемент `settings/screens` с `type == "NEIGHBORING_ENTRANCE"` и `id == accessControlId`; без элемента — видима, не в избранном. Редактор экрана собирает раздел `NEIGHBOR_CAMERAS`.
- Признак тарифа: `serviceActivated` — единственный; рядом в аналитике — `tariff_pro_type_cache` (`erth` / `cs` / `none`) и новый тип события `tariffProErthState`.

### Вход и ошибки (#116)

Совпадает с «Мой Дом» 9.12.0 дословно (`zf0`, `r67`, Retrofit-интерфейс `ce0` одинаковы).

- `POST /auth/v3/auth/{login}/confirmation`: `200` → разбор токенов; `502`–`504` → плановые работы; затем `errorCode == "3002"` при любом статусе → неверный код с `errorMessage`; затем `400`, `401`, `403`, `406`, `409`, `429`; иначе — неизвестная ошибка. Строки `"3001"` в коде нет.
- Нормализация: `r67.d` вырезает всё, кроме цифр; маска поля ввода приводит номер к `7…` (`8` → `7`, `789` → `79`).
- `GET /rest/v1/subscribers/profiles` в Retrofit-интерфейсах **не объявлен** ни в «Умный Дом.ру» 9.9.0, ни в 9.12.0, ни в «Мой Дом» 9.12.0. Есть только `PUT rest/v1/subscribers/profiles/places/{subscriberPlaceId}/nickname`. Значит, этот GET клиент сделать не может в принципе, а не просто не попал в HAR. Данные абонента — из `GET /auth/v2/login/{login}` и `GET /rest/v3/subscriber-places`.
- Хеш пароля тот же (`DigitalHomeNTK` + `789sdgHJs678wertv34712376`), то есть одинаков у двух приложений.
- Различие по бренду есть только на стартовом экране (`ke6`). «Мой Дом» (`NTK`) всегда ведёт в свой вход по телефону/паролю/SMS. «Умный Дом.ру» выбирает экран по `auth_type_info`, сохранённому из ответа `device-installations`: `AUTH_PROVIDER.myhome` и полный `erid{url, clientId}` → `CHOICE_AUTH` (выбор), только `erid` → `ERID_AUTH` (Keycloak), только `myhome` → `MYHOME_AUTH` (тот же вход, что у «Мой Дом»); без записи — экран ошибки. Ветвление восстановлено JADX с ошибками; разбор по `simple`-режиму JADX, static-only. Что сервер отдаёт для `appId: 4` — не проверено.

### User-Agent

`qu7.toString()` одинаков у обоих приложений:

```text
<Manufacturer> <Model> | Android <ver> | <brand> | 9.12.0 (91200000) | <account_id> | <operator_id> | <uuid> | <place_id>
```

`<brand>` — `name().toLowerCase()` бренда: `ntk` у «Мой Дом», `erth` у «Умный Дом.ру». Версия и `versionCode` у двух приложений 9.12.0 одинаковы. Тот же бренд задаёт `appId` (`2` / `4`) в `device-installations`, `subscriberNotifications`, `communications`, `guests/link?app=` и запросе предложения камеры. Код бренда постоянен для сборки и от оператора не зависит.

## Для интеграции

- `APP_VERSION` `9.12.0` / `91200000` верен для обоих приложений; менять не нужно.
- #117: реализация в ветке `feat/117-neighbor-cameras` сходится с клиентом по полям, фильтру `ACCESS_CONTROL_CAMERA`, id `externalCameraId`, видимости `NEIGHBORING_ENTRANCE` / `accessControlId` и архиву по `videoDownloadAvailable`. Отличие осознанное: при `serviceActivated == false` или без `externalCameraId` приложение показывает плитку-заглушку, а интеграция камеру не создаёт. Изменений по 9.12.0 «Умный Дом.ру» не требуется.
- #116: разбор ошибок и нормализация в ветке `fix/116-sms-auth-errors` повторяют общий обработчик. Запасной `query_profile` (A-151) зовёт эндпоинт, которого нет ни в одном из разобранных клиентов; это отклонение от ADR-0006 по коду приложения, а не только по HAR.
- Идентичность «Мой Дом» (`ntk`, `appId 2`, FCM `ntk-myhome`) для абонентов Дом.ру — согласованный профиль существующего клиента: «Мой Дом» не меняет бренд по оператору. Переход на `erth` имеет смысл только целиком (UA, `appId 4` во всех телах, Firebase-проект «Умный Дом.ру», вход по `AUTH_PROVIDER`); частичная замена дала бы профиль, которого нет ни у одного приложения. Принимает ли сервер «Мой Дом»-профиль для договора Дом.ру — подтверждается HAR или отчётом пользователя Дом.ру.
- `HOME_INVITE_APP_BY_OPERATOR` выбирает `app` по оператору, а клиент — по сборке: «Мой Дом» шлёт `app=2` для любого оператора (static-only). Ответ сервера на `app=2` для договора Дом.ру не проверен.

Новые эндпоинты относительно 9.9.0 интеграции уже известны по разборам «Мой Дом» (A-118 и др.); новых findings для аудита по путям нет.
