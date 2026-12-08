# A-155, часть 2: состояние камеры вызова вне разговора — исследование ha-expert

**Рекомендация:** доступная камера в состоянии `idle`, локальный снимок-заглушка, `STREAM` только при готовом media активного вызова. На завершении нужны явная остановка и отсоединение HA Stream, снятие WebRTC-провайдера и прежний teardown `eg_intercom_call`. Это вариант **б**, дополненный обязательным lifecycle.

**Ограничение решения:** frontend **20261125.5** не перечитывает camera capabilities при смене `supported_features`, состояния `idle → streaming` или access token. Новое открытие камеры во время вызова получит WebRTC и `two_way_audio`; уже открытый вне вызова штатный more-info останется на MJPEG до пересоздания плеера. Изменениями только интеграции и её карточки нельзя честно гарантировать бесшовный переход уже открытого штатного more-info. Для такого acceptance необходима правка frontend HA; менять доступность на мгновение ради `becameAvailable` не рекомендую.

## Область и происхождение evidence

- Дата: 2026-12-08. Исследован checkout `f7b9d464892388469ac8f84c2aad704b76444443`, рабочее дерево чистое. Production-код, тесты и документация репозитория не менялись; коммитов и push нет.
- HA core **2026.12.1**, commit `75c9cebdc3bfc891520c653592443fd8d13ca88c`, tree `72cb59983b3ee38562486ace946d8c12a6bb309a`.
- HA frontend **20261125.5**, commit `da96e343e71a4b6eebcff664a3e6b1eedcc91d48`, tree `6f89474da7b8c99572e32977c3a6262a010b3046`.
- Context7 вызван, но точного индекса core 2026.12.1 у него нет; выводы ниже основаны на закреплённых исходниках.
- Прочитаны AGENTS, diagnose-before-fix, контракт роли и HA-правила, записи A-155/A-88, `call_camera.py` целиком, путь рендера карточки и «Решение 5» A-154.
- Выполнены пробы отдельных исходных методов в памяти из собственного worktree; это **не полный запуск HA, браузера или go2rtc**. Подробности и границы — в разделе 5.

## 1. Как считается «Работоспособность»

В `src/data/config_entry_health.ts:59–65` алгоритм сначала оставляет registry entries без `disabled_by`, затем считает проблемными только отсутствие объекта в `states` или точное состояние `unavailable`. На `unknown` проверки нет. Категория, видимость, домен сущности и `supported_features` в этом фильтре вообще не читаются. При наличии хотя бы одной такой сущности статус секции entities — `warning` (`:98–102`). [F1]

| Условие для переданной сущности | Входит в `entities.total` | Входит в unavailable | Статус entities при единственной сущности |
|---|---:|---:|---|
| `state = unavailable`, включена | Да | Да | `warning` |
| Объект state отсутствует, включена | Да | Да | `warning` |
| `state = unknown` | Да | Нет | `ok` |
| `state = idle` / `streaming` / `recording` | Да | Нет | `ok` |
| `state = off` — если такой state передан | Да | Нет | `ok`; но штатный Camera его здесь не выдаёт |
| `disabled_by = user` или `integration` | Нет | Нет | `ok` |
| `hidden_by` задан, state unavailable | Да | Да | `warning` |
| `entity_category = diagnostic` / `config`, state unavailable | Да | Да | `warning` |

**Что точно не считается недоступной сущностью:** отключённые registry entries, включённые сущности с существующим state и любым значением кроме `unavailable`, а также сущности, которых нет в переданном массиве registry entries. Сама функция не фильтрует этот массив по `config_entry_id`: это обязанность вызывающей стороны. Спрятать камеру или сделать её diagnostic — не решение. [F1]

При `entry.disabled_by` entities получает `ok`, даже если список unavailable непустой; состояние самой записи становится `info`, кроме `failed_unload`. Это отключает интеграцию, поэтому не подходит для работающего домофона. [F1, строки 90–102]

Общий статус — худший из state записи, entities, Repairs, logs и reauth/reconfigure flows. Поэтому исправление камеры убирает **её вклад** в warning, но не гарантирует зелёный общий статус при других проблемах или оставшихся ошибках журнала. Logs учитываются по logger/source домена интеграции и объявленным library loggers; суммируются `error`/`critical` и отдельно `warning`. Ошибка, которую пишет сам `homeassistant.components.camera`, обычно относится к домену `camera`, а не `elektronny_gorod`; в общем журнале она всё равно остаётся. [F1, строки 66–126](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/config_entry_health.ts#L66-L126); [F2, строки 36–64](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/system_log.ts#L36-L64)

Причинная цепочка A-155 подтверждается непосредственно: `call_camera.available` возвращает false при отсутствии media (`call_camera.py:140–149`) → state unavailable → фильтр F1 → warning. Нормальное отсутствие разговора попало в сигнал неисправности.

## 2. Общие контракты ядра, важные для всех вариантов

### `None` предотвращает создание нового worker, но не останавливает существующий

`Camera.async_create_stream()` берёт `_create_stream_lock`. Только если `self.stream` отсутствует, оно вызывает `stream_source()`; при пустом источнике возвращает `None` **до** `create_stream()`. Если `self.stream` уже есть, возвращается старый объект без нового вызова `stream_source()`. Ни `available`, ни `is_on`, ни текущие `supported_features` внутри этого метода не проверяются. [C1, строки 243–264](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L243-L264)

Следствия:

- При чистом старте и `None` источнике декодирующего worker нет.
- Снять `STREAM`, вернуть `None` или удалить только запись в go2rtc недостаточно для остановки ранее созданного HA Stream.
- `is_streaming=False` влияет на публикуемое состояние, а не на управление worker. Связи с `stream.stop()` у этого свойства нет. [C1, строки 199–202, 329–343](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L199-L202)
- `available=False` само по себе также не вызывает stop; frontend убирает плееры, но это не эквивалент явному завершению Stream, особенно при preload. Текущий `_teardown_call_stream()` очищает свой кэш и снимает go2rtc-стрим, но не вызывает `self.stream.stop()` и не обнуляет `self.stream` (`call_camera.py:106–118`).

### Preload — отдельный путь

На `HOMEASSISTANT_STARTED` ядро вызывает `camera.async_create_stream()` для камеры с включённым preload. Проверки `STREAM`, доступности и `is_on` перед этим нет. `None` корректно пропускается; существующий Stream будет использован. [C2, строки 277–287](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L277-L287)

У core go2rtc есть собственный preload: при регистрации камеры `_update_preload_stream()` читает preferences и при включённом preload сначала обновляет source, затем включает preload; снятие провайдера закрывает WebRTC sessions и выключает preload этой камеры. [C5, строки 493–543](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/go2rtc/__init__.py#L493-L543)

**Существенная деталь:** `Stream.stop()` при `dynamic_stream_settings.preload_stream=True` очищает outputs и token, но **не вызывает `_stop()` worker**. Для окончательной остановки одноразового call stream надо учесть keepalive, дождаться stop и отсоединить объект камеры. Простого `await stream.stop()` без обработки preload недостаточно. Не следует для этого молча переписывать сохранённые пользовательские настройки. [C6, строки 605–628](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/stream/__init__.py#L605-L628)

### Снимок — самостоятельный путь

`use_stream_for_stills` у Camera по умолчанию false. Тогда обычный snapshot идёт прямо в `async_camera_image()`, минуя Stream и WebRTC provider. Пустой результат в HTTP-пути становится ошибкой изображения; корректная локальная JPEG-заглушка делает этот путь успешным без обращения к оператору. При `use_stream_for_stills=True` используется отдельный путь provider/Stream, поэтому для этой камеры такое включать не следует. [C1, строки 183–186](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L183-L186); [C2, строки 176–218](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L176-L218); [C3, строки 37–53](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/helper.py#L37-L53)

Дашборд с `camera_view: auto` периодически обновляет видимую миниатюру. `camera_view: live` и more-info используют camera player. В режиме без объявленных stream types он выбирает **MJPEG из `async_camera_image()`**, а не «ничего»: один и тот же JPEG отдаётся через HTTP, PyAV worker для этого не нужен. Базовый цикл всё равно периодически вызывает image callback; заглушка должна быть готовыми локальными bytes, а не запросом к оператору. [F3, строки 378–411, 457–490](https://github.com/home-assistant/frontend/blob/20261125.5/src/panels/lovelace/components/hui-image.ts#L378-L411); [F4, строки 31–54](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/camera-streams.ts#L31-L54); [C1, строки 67–121, 311–327](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L67-L121)

## 3. Варианты

### а. Всегда доступна, `STREAM` постоянен, source вне вызова `None`, снимок-заглушка

**Health:** секция entities — `ok`, обычное состояние `idle`, если `is_recording=False` и `is_streaming=False`. Можно сохранить настоящую недоступность при реальном сбое во время вызова: безусловное переопределение `available=True` для этого нежелательно; базовый `Camera.available` учитывает ошибки Stream. [C1, строки 229–235, 329–338](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L229-L235)

**Stream и frontend:**

1. `async_create_stream()` на чистой камере возвращает `None`; новый worker не стартует.
2. `camera/stream` вызывает `async_stream_endpoint_url()`, получает отсутствие Stream, выдаёт `start_stream_failed` и пишет ERROR в logger камеры. Следовательно, тезис «`None` вне вызова вообще бесшумен» неверен. [C3, строки 56–72](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/helper.py#L56-L72); [C2, строки 444–478](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L444-L478)
3. При постоянном `STREAM` capability содержит как минимум HLS, даже без source и без WebRTC provider. More-info/live-дашборд поэтому сначала запрашивают HLS. Ошибка старта приводит к fallback на MJPEG: пользователь в итоге видит заглушку, но старт не является чистым. [C1, строки 513–535](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L513-L535); [F4, строки 43–54](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/camera-streams.ts#L43-L54); [F5, строки 216–258](https://github.com/home-assistant/frontend/blob/20261125.5/src/components/ha-hls-player.ts#L216-L258)
4. При первоначальном выборе провайдера `async_get_supported_provider()` с source `None` возвращает `None`. Если позже начался вызов, один только новый URL автоматического выбора провайдера не вызывает: нужно `async_refresh_providers()`. [C4, строки 360–372](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/webrtc.py#L360-L372); [C1, строки 431–475](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L431-L475)
5. Если провайдер остался от прошлого вызова и клиент шлёт offer при source `None`, core go2rtc закрывает camera sessions и поднимает `HomeAssistantError`; WS-обработчик пишет ERROR обработки offer. Если провайдера нет, offer отклоняется проверкой возможностей до go2rtc. Это разные пути, ни один не является штатным «плеером на паузе». [C5, строки 334–359, 418–422](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/go2rtc/__init__.py#L334-L359); [C4, строки 229–243, 294–303](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/webrtc.py#L229-L243)
6. Preload на холодном старте безопасно пропускает `None`; уже сохранённый Stream требует отдельного teardown, как описано выше.

**Снимки:** auto-дашборд, постер и MJPEG успешно получают локальную заглушку; без неё нынешний `return None` из `async_camera_image()` не обеспечивает корректный HTTP-снимок.

**A-154:** при открытии уже активного вызова после refresh provider WebRTC и two-way audio доступны по обычным gates. Если плеер был открыт вне вызова, он может остаться с HLS-only capability. Смена токена это не исправляет.

**Вывод:** работает как защита от нового worker при отсутствии source, но не выполняет требование тихого обычного открытия камеры и не устраняет сохранённый worker. Не рекомендован.

### б. Динамический `STREAM`: выключен без media, включён в вызове

**Health:** доступный `idle` вне вызова → `ok`; `streaming` во время готового вызова тоже → `ok`. При фактическом отказе базовый `Camera.available` может честно вернуть false.

**Поддержка ядром:** явная. `Camera._async_write_ha_state()` сравнивает бит `STREAM` и планирует `async_refresh_providers()` при его изменении. Refresh снимает старого провайдера и регистрирует нового. Сам `camera/capabilities` возвращает актуальное вычисленное значение на каждый запрос; это разовый WS-запрос, а не подписка. Есть и upstream tests изменения feature flags. [C1, строки 431–475, 513–550](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L431-L475); [C2, строки 426–441](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L426-L441); [C8, строки 1215–1258](https://github.com/home-assistant/core/blob/2026.12.1/tests/components/camera/test_init.py#L1215-L1258)

**Холодное открытие вне вызова:** `ha-camera-stream._getCapabilities()` видит отсутствие `STREAM`, не отправляет capability WS и локально ставит пустой список типов и `two_way_audio=false`. Выбор плеера ведёт сразу к MJPEG. HLS-запрос и WebRTC offer автоматически не отправляются. При корректной заглушке пользователь видит ожидание вызова; snapshot/auto-дашборд тоже работают. Ошибок декодера и start-stream в обычном холодном idle-пути нет. [F6, строки 442–458](https://github.com/home-assistant/frontend/blob/20261125.5/src/components/ha-camera-stream.ts#L442-L458); [F4, строки 31–54](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/camera-streams.ts#L31-L54)

**Preload:** одного feature flag недостаточно: startup preload ядра обходит флаг. Нужны одновременно source `None` вне вызова, отсутствие сохранённого Stream и завершение старого keepalive. Provider refresh без `STREAM` не вызывает поиск source и снимает WebRTC provider; это закрывает его sessions/preload. [C2, строки 277–287](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L277-L287); [C1, строки 468–475](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L468-L475); [C5, строки 534–543](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/go2rtc/__init__.py#L534-L543)

**Переходы открытого плеера — доказанное ограничение frontend:**

- Fetch capabilities происходит при другой entity, старте backend и `unavailable → available`.
- Изменение features, `idle → streaming`, обычный `async_write_ha_state()` и `async_update_token()` в эти условия не входят.
- Токен лишь сбрасывает признак ошибки MJPEG; `async_refresh_providers()` меняет backend, но не вызывает запрос из клиента.
- Поэтому уже открытый idle-плеер остаётся MJPEG при начале вызова: может показать свежие кадры, но без звука и native microphone. Обратно: уже открытый активный плеер сохраняет HLS/WebRTC возможности; после удаления stream возможны ошибки старого playback и повторные запросы.
- More-info не пересоздаёт `ha-camera-stream` по features/state/token; он передаёт новый `stateObj` тому же элементу. [F6, строки 148–203, 424–458](https://github.com/home-assistant/frontend/blob/20261125.5/src/components/ha-camera-stream.ts#L148-L203); [F7, строки 255–263, 343–361](https://github.com/home-assistant/frontend/blob/20261125.5/src/components/camera/ha-camera-player.ts#L255-L263)

**A-154:** новый плеер, созданный после подготовки source/provider/capability, получает HLS/WebRTC и `two_way_audio=true` при готовом backend и Labs on. В собственной карточке это можно гарантировать управлением mount/unmount. Штатный more-info, заранее открытый вне вызова, требует повторного открытия или исправления frontend HA. Утверждение A-154 про `becameAvailable` надо пересмотреть вместе с A-155: такого перехода в штатном idle больше не будет.

**Вывод:** наиболее узкая корректная модель backend. Не является полным решением автоматических переходов уже открытого стандартного плеера на frontend 20261125.5.

### в. `is_on=False` / `turn_off`, предполагаемое состояние `off`

У Camera действительно есть `is_on`, sync/async turn_on/turn_off. Базовые turn methods без реализации заканчиваются `NotImplementedError`. Однако Camera **не является ToggleEntity**, а её `state` помечен `final` и возвращает только `recording`, `streaming` или `idle`, не читая `is_on`. В `CameraState` нет `OFF`. При `is_on=False`, `is_recording=False`, `is_streaming=False` публикуется **`idle`**, а не `off`. [C1, строки 329–359](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L329-L359); [C7, строки 55–60](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/const.py#L55-L60)

**Health:** idle — `ok`, но лишь потому, что сущность не unavailable.

**Playback/snapshots:** HTTP camera views отклоняют выключенную камеру с 503; helper `get_camera_from_entity_id()` поднимает ошибку «camera off», влияя на stream, capabilities и WebRTC endpoints. Frontend не знает `is_on` как отдельного runtime поля и видит idle, поэтому может продолжать пытаться открыть плеер. В HLS WS-пути отказ логируется ERROR. И прямой `async_create_stream()`, и startup preload всё равно не проверяют `is_on`; сохранённый worker выключение не завершает. [C2, строки 338–364, 459–475](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L338-L364); [C3, строки 14–34](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/helper.py#L14-L34); [C1, строки 243–264](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L243-L264); [C2, строки 277–287](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L277-L287)

**Пользователь:** state выглядит как ожидание, а открытие даёт недоступное изображение/отказ playback; заглушка из `async_camera_image()` через HTTP не достигается. Это не штатная чистая idle-модель.

**A-154:** при обратном включении возможны обычные capabilities, но is_on не решает refetch frontend, остановку старого worker и отключённые snapshots. Добавлять фиктивный power control к камере разговора нет оснований.

**Вывод:** не использовать. Тест «is_on false → state off» закреплял бы несуществующий контракт этой версии ядра.

### г. Другие механизмы

| Механизм | Что действительно получается | Пригодность |
|---|---|---|
| Только явный stop/снятие provider | Завершает playback lifecycle при корректном учёте preload; сам по себе не убирает unavailable из health | Обязательное дополнение к б |
| `unknown` вместо unavailable | Health принимает unknown; но `Camera.state` — final, штатного признака «значение камеры неизвестно» здесь нет | Не переопределять final state ради health |
| Навсегда без `STREAM`, только снимки/MJPEG | Health ok, idle без RTSP worker, локальная заглушка; в вызове могут идти кадры | Не выполняет A-154: нет WebRTC/two-way audio |
| Постоянный живой idle-видеопоток | Можно сохранить постоянные stream capabilities и менять содержание | Потребляет ресурсы/стрим вне вызова; не минимален и противоречит требованию отсутствия worker |
| Скрыть/пометить diagnostic | Health продолжает считать unavailable | Не работает |
| Отключать registry entity / удалять её между вызовами | Disabled исключается из счёта; отсутствие state у enabled считается проблемой | Не сохраняет нормально доступную камеру и lifecycle карточки/A-154 |
| Временно объявить unavailable, затем available | Даёт `becameAvailable` и refetch | Повторяет ложную проблему, а UI может не увидеть краткий переход; не рекомендовано |
| Подменить final `camera_capabilities`, private provider flags либо патчить клиент из интеграции | Обход штатного контракта | Оснований для такого усложнения нет |

В изученном health API нет признака «эта unavailable ожидаема» и исключения для call-only camera. Исправление штатного frontend для динамических capabilities — корректное место для автоматического перехода more-info, если он входит в обязательное acceptance.

## 4. Предлагаемый минимальный объём решения

### `call_camera.py`

1. Убрать связь доступности с отсутствием разговора; сохранить базовую доступность Camera для реальных ошибок Stream. Обычное состояние вне разговора — `idle`. Не публиковать unavailable или unknown как код «нет вызова».
2. `STREAM` объявлять только при готовом media вызова. `stream_source()` вне вызова оставить `None`. При желании отражать media-фазу штатным `is_streaming`; он не должен подменять lifecycle.
3. Возвращать валидную локальную JPEG-заглушку при отсутствии активного media, включая первоначальное отсутствие controller. Не делать сетевой snapshot для idle и не включать `use_stream_for_stills`. Активный путь свежего снимка домофона сохранить.
4. На переходе в готовый разговор подготовить source и provider/capability **до публикации состояния, по которому карточка создаст плеер**. Обычный автоматический refresh ядра асинхронен; нельзя считать запись STREAM гарантией уже готового WebRTC. При явном refresh использовать публичный `async_refresh_providers`, не менять private cache поля ядра. Для A-154 выставить per-call `two_way_audio` до этого опубликования, включая false при отказе native endpoint.
5. На конце разговора снять STREAM, прекратить использование старого Stream, снять provider с ожиданием unregister, завершить HA worker с учётом preload и отсоединить `self.stream`; сохранить существующие anti-churn/dedup и teardown `eg_intercom_call`. Проверить unload и повторный звонок теми же lifecycle путями. `None` источника — не замена этим действиям.
6. Не добавлять fallback под вымышленные значения оператора и отдельные power/health сущности. Весь обсуждаемый сценарий уже достижим через обычный звонок и core API.

### `frontend/src/eg-intercom-call-card.ts`

1. В `_stageState` сохранить приоритет `ended`, затем `view.isError`, затем missing/unavailable; для выбранного **call video** дополнительно проверять готовность stream по согласованному признаку backend (например, опубликованному биту STREAM). Одна доступность больше не означает, что можно создавать call player. Превью обычной камеры домофона во время ringing не связывать с готовностью call camera.
2. Рендерить/передавать call camera в `eg-call-video` только в готовом состоянии и снимать её при выходе из него. Это обеспечивает новый `ha-camera-stream` после каждой подготовки вызова и свежий capability WS. Не вызывать private `_getCapabilities` чужого элемента.
3. Правило должно работать и для compact: сейчас `_renderCompact` создаёт `eg-call-video` при одном наличии `cam` (`:539–549`), независимо от stage state.
4. На ended прекратить живой playback. Сейчас `ended` превращается в `video-dimmed`, под которым остаётся настоящий `eg-call-video` (`call-stage.ts:24–35, 67–83`). Оставлять его подключённым после завершения нельзя, иначе старый player продолжит запросы. Это можно решить передачей отсутствующей entity/размонтированием из карточки; сохранять «последний кадр» отдельным live stream не нужно.
5. Семантику idle выводить как ожидание вызова. Признак «камера недоступна» оставить для настоящего отказа; если сохраняется отдельный текстовый idle-placeholder, синхронизировать строки ru/en.

**Граница изменения:** поправить только `_stageState` недостаточно: compact и ended тоже должны перестать монтировать call player без media. Дополнительная правка компонента video нужна только если выбранная реализация mount/unmount не помещается в саму карточку.

### Что остаётся за этим объёмом

Для собственной карточки модель б позволяет чистые переходы idle ↔ call и свежий A-154 capability. Для стандартного more-info/live-dashboard, непрерывно открытого до/после вызова, текущий frontend сохраняет cache. Нельзя записать эти сценарии как пройденные acceptance после одних изменений интеграции.

Если обязательное требование — автоматический переход штатного more-info без повторного открытия, нужно сначала воспроизвести и исправить frontend refetch при изменении stream support; для per-call изменений `two_way_audio` также нужен определённый сигнал инвалидации. Если допускается повторное открытие more-info, это должно быть явно зафиксировано как ограничение, а не потеряться в A-154 S0.9.

## 5. Выполненные пробы

Все запускались с cwd своего `a155p2-ha`, без изменений production-дерева и без реальных учётных данных. Точные source files скачаны отдельно. Найденный общий venv содержит HA 2026.9.0b6, поэтому **не использован как доказательство runtime 2026.12.1**; его Python 3.14 использован только для извлечённых методов.

**Python:** AST извлекает методы именно из скачанных 2026.12.1 файлов; внешние зависимости заменены простыми doubles. Для cached properties в узком harness использован обычный property; реальная метамодель Entity/cache и HA task lifecycle здесь не проверялись. Проверены ветвления исходного тела методов:

| Проба | Результат |
|---|---|
| source None, `self.stream=None` | Возвращён None, `create_stream` не вызван |
| source уже None, но `self.stream` сохранён | Возвращён старый Stream, `stream_source` не вызван |
| `is_on=False`, не recording/streaming | state `idle` |
| STREAM снят | types пусты, two_way_audio false |
| STREAM есть, provider есть, declaration true, Labs on | HLS + WebRTC, two_way_audio true |
| Изменился бит STREAM при state write | Запланирован refresh provider |
| `Stream.stop`, preload true / false | Вызов остановки worker: 0 / 1 |
| Реальное тело `ws_camera_stream`, source None без Stream | Один ERROR log и `start_stream_failed` |

**TypeScript:** исходная `computeConfigEntryHealth` транспилирована без изменения тела, с пустыми issues/log/flows; выполнена таблица из раздела 1. Отдельно из `HaCameraStream` взяты `willUpdate` и getter `_unavailable`; вызовы fetch заменены счётчиками:

| Переход того же entity_id | Смена token | Запрос capabilities |
|---|---|---:|
| idle → streaming, features 0 → STREAM | Нет | 0 |
| idle → streaming, features 0 → STREAM | Да | 0 |
| streaming → idle | Да | 0 |
| unavailable → streaming | Да | 1 |

Сырые результаты проб остались в рабочем каталоге исследователя и в репозиторий не входят. Это доказательства конкретных source boundaries; они не заменяют HTTP/WS интеграционные тесты, реальный браузер или go2rtc acceptance. Нового полного pytest/витест-прогона проекта не было, поскольку реализация не менялась.

## 6. Какие тесты закрепить в реализации

| Группа | Сценарий и наблюдаемый результат |
|---|---|
| Health | Настоящий setup entry без разговора: camera state существует, `idle`, не unavailable; точная frontend health-функция на этом state и registry даёт entities ok при пустых других источниках. Параметры hidden/category не должны менять результат. Отдельная контрольная проверка unavailable действительно даёт warning. |
| Idle без RTSP | Startup, отсутствующий controller, открытие snapshot HTTP, more-info, auto/live-dashboard: валидная заглушка; ноль operator stream pulls, ноль upsert call stream, ноль HA Stream worker starts и core go2rtc offer к call source. MJPEG HTTP с локальными кадрами допустим. |
| Preload | Повторить idle startup и окончание разговора при preload true и false. Проверять именно отсутствие живого worker/retry/consumer после teardown, а не только mock `stream.stop.assert_awaited()`. |
| Переход в разговор | Через публичный controller answer/lifecycle подготовить media; state с STREAM появляется после готовности provider; новый player получает свежий capability. С Labs on/готовым A-154 backend — WebRTC и two_way_audio; с Labs off — two_way_audio false. |
| Текущие A-88 гарантии | Warm-up + два первых запроса используют один in-flight build и один producer; снимок активной панели остаётся свежим. Новая модель состояния не должна разрушить существующие тесты anti-churn. |
| Конец разговора | После настоящего hangup и remote end state idle, STREAM снят, заглушка успешна, HA Stream отсоединён и worker завершён, WebRTC sessions/preload сняты, `eg_intercom_call` удалён. Повторный `camera/stream` не должен воскресить старый объект. Явный ручной WS-запрос без STREAM может законно вернуть отказ ядра; обычный UI не должен его генерировать. |
| Следующий разговор | После завершения первого вызова новый media/bridge даёт новый Stream; нет старого source/consumer и устаревшей two-way capability. |
| Карточка | Full и compact: idle/connecting без готового media не создают call player; готовый active создаёт его один раз; ended/error снимают. Missing/unavailable остаётся настоящим отказом. Ringing preview обычного домофона не ломается. |
| Frontend HA, ограничение | Сохранить red-reproduction: more-info открыт в idle, затем начинается разговор — на 20261125.5 capability WS не повторяется. Зелёным этот тест станет после frontend fix либо после явно выбранного повторного открытия. Проверить и обратный переход, иначе сохранённый плеер снова создаёт ошибочные запросы. |

Не следует требовать «вообще ноль вызовов `stream_source()`»: выбор провайдера сам законно читает source, а startup preload может проверить None. Существенны отсутствие сетевой сборки/producer и worker вне разговора, а в обычном UI — отсутствие HLS/WebRTC попыток idle. Также нельзя подменять последний тест искусственным unavailable → available: это уже другая семантика.

## 7. Нужен ли живой эксперимент

Для health, обработки None, отсутствия off-state и причины stale capabilities достаточно закреплённых исходников и выполненных boundary probes. Перед реализацией/закрытием A-155 остаётся полезен изолированный HA 2026.12.1 стенд с точным frontend 20261125.5:

1. Синтетический call controller без SIP/оператора и локальные media источники; сначала исходный вариант, затем кандидат. Не менять production HA.
2. Одновременно открыть more-info и live-dashboard до вызова, а свою карточку — full/compact; снять WS trace по типам сообщений без содержимого токенов/SDP и счётчики вызовов/worker starts.
3. Пройти idle → active → ended → следующий active, отдельно preload off/on и Labs off/on. Фиксировать capabilities до/после, число RTSP consumers, состояние HA Stream worker и ERROR/WARNING после завершения.
4. На неизменённом frontend отдельно зафиксировать застревание уже открытого more-info на MJPEG и восстановление после создания нового плеера. Это проверяет реальный DOM/lifecycle, которого нет в узких probes.
5. Для A-154 после подключения его backend проверить прохождение синтетического аудио по WebRTC backchannel и выключение микрофона на end. Одного наличия кнопки или `two_way_audio=true` недостаточно.

**Вердикт исследования:** рекомендовать вариант б с явным teardown и управлением временем жизни плеера карточки; вариант а и power-off не решают весь запрос. Полное acceptance автоматических переходов штатного more-info на неизменённом frontend 20261125.5 пока не обеспечено; это конкретное ограничение источников, а не предположительный edge case.

## Ссылки на исходники

| Обозначение | Версия и путь |
|---|---|
| F1 | [20261125.5/src/data/config_entry_health.ts#L48-L128](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/config_entry_health.ts#L48-L128) |
| F2 | [20261125.5/src/data/system_log.ts#L36-L64](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/system_log.ts#L36-L64) |
| F3 | [20261125.5/src/panels/lovelace/components/hui-image.ts#L378-L490](https://github.com/home-assistant/frontend/blob/20261125.5/src/panels/lovelace/components/hui-image.ts#L378-L490) |
| F4 | [20261125.5/src/data/camera-streams.ts#L31-L80](https://github.com/home-assistant/frontend/blob/20261125.5/src/data/camera-streams.ts#L31-L80) |
| F5 | [20261125.5/src/components/ha-hls-player.ts#L216-L258](https://github.com/home-assistant/frontend/blob/20261125.5/src/components/ha-hls-player.ts#L216-L258) |
| F6 | [20261125.5/src/components/ha-camera-stream.ts#L148-L203](https://github.com/home-assistant/frontend/blob/20261125.5/src/components/ha-camera-stream.ts#L148-L203) |
| F7 | [20261125.5/src/components/camera/ha-camera-player.ts#L255-L361](https://github.com/home-assistant/frontend/blob/20261125.5/src/components/camera/ha-camera-player.ts#L255-L361) |
| C1 | [2026.12.1/homeassistant/components/camera/entity.py#L183-L550](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L183-L550) |
| C2 | [2026.12.1/homeassistant/components/camera/__init__.py#L176-L478](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L176-L478) |
| C3 | [2026.12.1/homeassistant/components/camera/helper.py#L14-L73](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/helper.py#L14-L73) |
| C4 | [2026.12.1/homeassistant/components/camera/webrtc.py#L213-L372](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/webrtc.py#L213-L372) |
| C5 | [2026.12.1/homeassistant/components/go2rtc/__init__.py#L329-L543](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/go2rtc/__init__.py#L329-L543) |
| C6 | [2026.12.1/homeassistant/components/stream/__init__.py#L479-L628](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/stream/__init__.py#L479-L628) |
| C7 | [2026.12.1/homeassistant/components/camera/const.py#L55-L60](https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/const.py#L55-L60) |
| C8 | [2026.12.1/tests/components/camera/test_init.py#L1215-L1258](https://github.com/home-assistant/core/blob/2026.12.1/tests/components/camera/test_init.py#L1215-L1258) |

[F1]: https://github.com/home-assistant/frontend/blob/20261125.5/src/data/config_entry_health.ts#L48-L128

[F2]: https://github.com/home-assistant/frontend/blob/20261125.5/src/data/system_log.ts#L36-L64

[F3]: https://github.com/home-assistant/frontend/blob/20261125.5/src/panels/lovelace/components/hui-image.ts#L378-L490

[F4]: https://github.com/home-assistant/frontend/blob/20261125.5/src/data/camera-streams.ts#L31-L80

[F5]: https://github.com/home-assistant/frontend/blob/20261125.5/src/components/ha-hls-player.ts#L216-L258

[F6]: https://github.com/home-assistant/frontend/blob/20261125.5/src/components/ha-camera-stream.ts#L148-L203

[F7]: https://github.com/home-assistant/frontend/blob/20261125.5/src/components/camera/ha-camera-player.ts#L255-L361

[C1]: https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/entity.py#L183-L550

[C2]: https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/__init__.py#L176-L478

[C3]: https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/helper.py#L14-L73

[C4]: https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/webrtc.py#L213-L372

[C5]: https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/go2rtc/__init__.py#L329-L543

[C6]: https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/stream/__init__.py#L479-L628

[C7]: https://github.com/home-assistant/core/blob/2026.12.1/homeassistant/components/camera/const.py#L55-L60

[C8]: https://github.com/home-assistant/core/blob/2026.12.1/tests/components/camera/test_init.py#L1215-L1258
