# research/scripts/

Pipeline для сбора HAR-трафика мобильного приложения «Мой Дом» / «Умный Дом.ру». Реализация [ADR-0006](../../docs/decisions/0006-mirror-app-behavior.md) и [ADR-0007](../../docs/decisions/0007-stateful-emulator-baseline.md).

## Дизайн

```
┌────────────────────────────────────────────────────────────────┐
│  One-time setup                                                │
│  ─────────────                                                 │
│  00a-detect.sh             ← автодетект AVD + package          │
│                              → research/scripts/.env           │
│  00-patch-apk.sh           ← apk-mitm + sign. На каждую        │
│                              новую версию APK.                 │
│  01-baseline-setup.sh      ← полу-автомат: ставит cert,        │
│                              APK, помогает с login, сохраняет  │
│                              snapshot. На каждую новую версию  │
│                              приложения / истечение access.    │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  Per-capture (любой сценарий)                                  │
│  ───────────────────────────                                   │
│  02-snapshot-load.sh       ← восстановить baseline snapshot    │
│  03-app-start.sh           ← запустить приложение              │
│  04-capture-start.sh       ← mitmdump в фоне → research/api/   │
│  ─── human interaction (или агент через UI tools) ───          │
│  05-capture-stop.sh        ← остановить mitmdump, конвертация  │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  Дополнительно (для auth-сценариев класса B)                   │
│  ────────────────────────────────────────                      │
│  06-wipe-app-data.sh       ← разлогинить приложение (data +    │
│                              аккаунт AccountManager)           │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  Maintenance utilities                                         │
│  ────────────────────                                          │
│  check-app-version.sh      ← сравнить APP_VERSION в const.py   │
│                              с fresh original APK/APKS          │
│                              exit 0 = up-to-date, 1 = устарел  │
│  07-auth-flow.sh           ← ввод login/password/phone из      │
│                              gitignored auth.env; SMS manual    │
└────────────────────────────────────────────────────────────────┘
```

См. также детальный workflow в [`docs/aidd/runbooks/har-collection.md`](../../docs/aidd/runbooks/har-collection.md).

## Зависимости (для разработчика)

| Инструмент | Установка |
|---|---|
| Android SDK + AVD | https://developer.android.com/studio/ |
| `apk-mitm` | `npm install -g apk-mitm` |
| `mitmproxy` (mitmdump) | `brew install mitmproxy` |
| `adb` | в составе Android SDK |
| `apksigner` | в составе Android SDK build-tools |

Для AI-агента `reverse-engineer` все инструменты должны быть в `$PATH`.

## Конфигурация

`.env` создаётся **автоматически** скриптом `00a-detect.sh`. Вручную править не нужно.

```bash
# Запустить автодетект (один раз)
./research/scripts/00a-detect.sh
```

Скрипт обнаруживает:
- `AVD_NAME` — через `avdmanager list avd`. Если AVD один — берёт его; если несколько — спросит.
- `APP_PACKAGE` / `APP_MAIN_ACTIVITY` — через `aapt dump badging` из APK (требует, чтобы APK уже был на месте).
- Остальное — defaults из `lib.sh`.

Результат — `research/scripts/.env` (gitignored). Если уже существует — спросит подтверждение overwrite.

### Что внутри `.env`

| Параметр | Default / source | Когда менять |
|---|---|---|
| `AVD_NAME` | autodetect | если хотите конкретный AVD из нескольких |
| `BASELINE_SNAPSHOT` | `logged-in-baseline` | не нужно |
| `APP_PACKAGE` | autodetect из APK | если меняете оператора (Мой Дом ↔ Дом.ру) |
| `APP_MAIN_ACTIVITY` | autodetect из APK | вместе с APP_PACKAGE |
| `ORIGINAL_APK` / `PATCHED_APK` | `research/apk/myhome-{original,patched}.apk` | если используете другие пути |
| `MITM_PORT` | `8080` | если порт занят |
| `MITM_DUMP_DIR` | `research/api` | не нужно |
| `BASELINE_META` | `research/scripts/.baseline-meta` | не нужно |
| `ADB_SERIAL` | autodetect: единственный `emulator-*` в `adb devices`, иначе `emulator-5554` | если эмуляторов несколько или нужен другой порт |
| `ADB_TIMEOUT` | `60` | таймаут одного вызова adb, секунды |
| `APP_ACCOUNT_TYPE` | type authenticator-а пакета `APP_PACKAGE` из `dumpsys account` | если тип аккаунта не совпадает с authenticator-ом пакета |
| `EMULATOR_WRITABLE_SYSTEM` | `writable_system:` из `.baseline-meta`, иначе параметры запуска в `snapshot.pb` | принудительно задать режим `yes`/`no` для `02-snapshot-load.sh` |
| `EMULATOR_EXTRA_ARGS` | пусто | доп. флаги эмулятора в `02-snapshot-load.sh`, например `-no-window` |

Никаких секретов. Только локальные пути и выбор приложения.

Auth-данные хранятся отдельно в `research/scripts/auth.env` (gitignored, `chmod 600`), чтобы `00a-detect.sh` никогда их не показывал и не перезаписывал:

```bash
AUTH_LOGIN=
AUTH_PASSWORD=
AUTH_PHONE=
```

Автоввод в уже открытый AVD 1080×2400:

```bash
./research/scripts/07-auth-flow.sh password
./research/scripts/07-auth-flow.sh sms
```

SMS-код вводится напрямую в AVD и не сохраняется.

### Альтернатива — env vars

`.env` — не обязателен. Можно передать переменные через окружение:

```bash
AVD_NAME=Pixel_8_API_34 APP_PACKAGE=ru.inetra.intercom \
  ./research/scripts/02-snapshot-load.sh
```

Приоритет: env vars > `.env` > defaults в `lib.sh`.

### Несколько adb-устройств

К adb может быть подключено не только AVD (например, ТВ-приставка по сети), и `adb` без `-s` тогда падает с «more than one device». Поэтому скрипты зовут adb только через `adb_dev` из `lib.sh`: он подставляет `-s "$ADB_SERIAL"` и ограничивает вызов таймаутом `ADB_TIMEOUT`. `ADB_SERIAL` выбирается так: явное значение из env или `.env` → единственный `emulator-*` в `adb devices` → `emulator-5554`, если эмулятор ещё не запущен (`02-snapshot-load.sh` поднимет его на этом порту). Если эмуляторов несколько, скрипт останавливается и просит задать `ADB_SERIAL`. Python-скрипты в этом каталоге adb не вызывают.

## Загрузка baseline

Snapshot грузится только в эмулятор, запущенный с теми же флагами образа, что и при `snapshot save`: baseline, снятый без `-writable-system`, в эмулятор с этим флагом не грузится («Device 'vendor' does not have the requested snapshot»). `02-snapshot-load.sh` берёт режим из `EMULATOR_WRITABLE_SYSTEM`, затем из `writable_system:` в `.baseline-meta` (пишет `01-baseline-setup.sh`), затем из параметров запуска, которые эмулятор сохранил в `snapshots/<snapshot>/snapshot.pb`. Эмулятор, запущенный в другом режиме, перезапускается; `-writable-system` на Play-образе — ошибка. Автоматически сравнивается только `-writable-system`: остальные флаги, влияющие на образ и «железо» (`-gpu`, `-memory`, `-cores`, `-selinux`, `-feature` и т.п.), должны совпадать с параметрами запуска baseline, и их задают в `EMULATOR_EXTRA_ARGS`. Флаги окна (`-no-window`) на загрузку не влияют: baseline, снятый с `-no-window`, грузится в эмулятор с окном. `EMULATOR_EXTRA_ARGS` применяется, только когда эмулятор стартует сам скрипт. Успех проверяется дважды: консоль эмулятора должна ответить `OK`, а uptime гостя после загрузки — совпасть с VM clock snapshot-а из `adb emu avd snapshot list` (гость продолжает с момента save). Иначе скрипт падает и печатает параметры запуска baseline из `snapshot.pb` рядом с командной строкой текущего эмулятора. Для приложения с аккаунтом в AccountManager дополнительно печатается, на месте ли аккаунт.

## Шаблон сценария — класс A (logged-in)

```bash
# Загрузить baseline + запустить app + начать capture
./research/scripts/02-snapshot-load.sh
./research/scripts/03-app-start.sh
./research/scripts/04-capture-start.sh "home-screen-refresh"

# ... выполнить сценарий (вручную или через adb input) ...

# Остановить capture
./research/scripts/05-capture-stop.sh
# → research/api/2026-05-23-home-screen-refresh.har
# видео (video/*) — в research/api/streams/<дата>-<сценарий>/ (mitm-tee-stream.py)
```

## Шаблон сценария — класс B (auth)

```bash
./research/scripts/02-snapshot-load.sh     # baseline — дальше разлогиниваем
./research/scripts/06-wipe-app-data.sh     # -y — без подтверждения
./research/scripts/03-app-start.sh
./research/scripts/04-capture-start.sh "login-sms-flow"

# ... пройти login руками (SMS приходит на физ номер) ...

./research/scripts/05-capture-stop.sh
./research/scripts/02-snapshot-load.sh     # вернуть залогиненный baseline
```

С 9.11 приложение хранит токен в Android AccountManager (`type=ru.inetra.intercom`), а `pm clear` его не трогает: после одной очистки data приложение остаётся залогиненным. Root на Play-образе нет, `cmd account` удалять аккаунты не умеет, поэтому `06-wipe-app-data.sh` использует штатное поведение Android: при удалении пакета-аутентификатора система удаляет его аккаунты. Скрипт снимает установленные APK (base + split) с устройства, делает `adb uninstall` и ставит те же APK обратно через `install-multiple`: версия и подпись прежние, а data, runtime-разрешения и аккаунт сброшены. Если аккаунта нет, хватает `pm clear`. В конце скрипт проверяет по `dumpsys account`, что аккаунтов этого типа не осталось (имена не печатаются), иначе падает. Логаут через само приложение не используется: неизвестно, отзывает ли он токен на сервере, а это сломало бы baseline. Аккаунт и data возвращает `02-snapshot-load.sh`: snapshot восстанавливает их вместе со всем состоянием AVD.

## Anti-checklist

- 🔴 НЕ запускать на production-устройстве владельца — только AVD.
- 🔴 НЕ коммитить `.env` (содержит package + paths; не секреты, но шум).
- 🔴 НЕ коммитить `*.apk` (`.gitignore` это блокирует).
- 🔴 НЕ коммитить `*.har` (`.gitignore` это блокирует).
- 🔴 НЕ запускать MITM-capture на чужих аккаунтах без явного согласия.
- 🔴 НЕ использовать данные из захваченного HAR вне отладки и живых проб своим исследовательским аккаунтом (ADR-0006, «Область действия»).

## Живые пробы

`probe-hosts.py` — проверка, отвечают ли хосты «Мой Дом» и «Электронного города» на пути друг друга. HAR исследовательской сессии задаётся явно (`python3 research/scripts/probe-hosts.py research/api/<сессия>.har`), запросы только читающие, редиректы не выполняются, в вывод идут коды и форма ответа без значений (ADR-0006, «Область действия»). Результат — в [`research/apk/eg-3.7.2-analysis.md`](../apk/eg-3.7.2-analysis.md).

## Связь

- [ADR-0006](../../docs/decisions/0006-mirror-app-behavior.md) — почему вообще зеркалим приложение.
- [ADR-0007](../../docs/decisions/0007-stateful-emulator-baseline.md) — почему stateful baseline.
- [`runbooks/har-collection.md`](../../docs/aidd/runbooks/har-collection.md) — пошаговая инструкция.
- [`.claude/agents/reverse-engineer.md`](../../.claude/agents/reverse-engineer.md) — кто запускает это от лица AI.
- [`.claude/commands/capture-har.md`](../../.claude/commands/capture-har.md) — slash-команда оркестратор.

## Видеопотоки в захвате

`04-capture-start.sh` подключает `mitm-tee-stream.py`: ответы `video/*` (поток оператора `video/x-flv` с `forpost-N:18081`) идут насквозь — иначе mitmproxy копит бесконечный ответ и приложение показывает «Видео недоступно» — и параллельно пишутся в `research/api/streams/<дата>-<сценарий>/<хост>-<n>.flv`. В HAR у таких ответов остаются заголовки без тела. Каталог в `.gitignore`.

Эмулятор с образом Google Play (`ro.debuggable=0`) не даёт `adb root` и не поддерживает `-writable-system`, поэтому `01-baseline-setup.sh` на таком образе не ставит системный сертификат, а кладёт CA в `Download/` и просит установить его как пользовательский: приложение после `apk-mitm` доверяет пользовательским сертификатам. Путь — «Настройки → Шифрование и учётные данные → Установить сертификат → Сертификат ЦС». Режим (`writable_system: yes|no`) записывается в `.baseline-meta` для `02-snapshot-load.sh`. Разделённые сборки (`.apks`/`.xapk`) ставятся `adb install-multiple` распакованных `*.apk`; нужен вариант с `config.arm64_v8a.apk` для arm64-эмулятора.
