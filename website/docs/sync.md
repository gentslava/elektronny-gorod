# Синхронизация данных сайта с репозиторием

Сайт не дублирует репозиторий автоматически — этот документ фиксирует, **что** и **когда** нужно синхронизировать вручную (или заскриптовать позже).

## При каждом релизе интеграции

| Что | Где на сайте | Источник правды |
|---|---|---|
| Версия интеграции | ничего — `project.ts` читает `manifest.json`, разметку заполняет Vite при сборке | `custom_components/elektronny_gorod/manifest.json` |
| Release notes | ничего — ссылка собирается из версии манифеста; нужно лишь написать сам `docs/releases/X.Y.Z.md` | последний файл `docs/releases/X.Y.Z.md` |
| Мин. версия HA | ничего — `project.ts` читает `hacs.json`, тексты compat выводятся из него | `hacs.json: homeassistant` |
| Вопросы FAQ про конкретный релиз | на сайт не добавляются: такой вопрос устаревает со следующим релизом, а FAQ попадает в разметку `FAQPage` и в поисковую выдачу. Что нового — ссылкой на release notes | `docs/releases/X.Y.Z.md` |
| Бандл карточки | пересборка сайта (`npm run build`) — бандл импортируется по пути | `custom_components/elektronny_gorod/www/eg-intercom-call-card.js` |

## При изменении функциональности

| Что | Где на сайте | Источник правды |
|---|---|---|
| Имена сервисов | `src/data/project.ts: services`, YAML в `src/data/automations.ts` | `services.yaml` |
| Имена/паттерны сущностей | `src/data/project.ts: entities`, `automations.ts`, advanced-таблица в `index.html` | `event.py`, `sensor.py`, `switch.py`, `strings.json` |
| Возможности / ограничения | `src/data/compatibility.ts` (вердикты и ноты), секция features всех трёх страниц, FAQ главной и страниц операторов, `featureList` в `seo/config.ts`, `seo/llms.txt` | `README.md`, `docs/releases/*` |
| Сценарий Яндекс Станции (YAML, фразы, что понадобится) | `src/data/automations.ts` (`yandex-station`), плитка «Алиса объявит звонок» и FAQ страниц операторов, `seo/llms.txt` | `README.md`, «Пример 3. Яндекс Станция» |
| Сценарий: текст, YAML, сущности, что понадобится | `src/data/automations.ts` — единственная копия: из неё остров, страница `scenarios/<id>/`, хаб, статичный список и строка `llms.txt` (поле `seo` — заголовок страницы) | `README.md`, `services.yaml`, сущности интеграции |
| Короткие адреса сценариев (`#alice`) | `RECIPE_ALIASES` в `src/lib/recipe-link.ts`, ссылки «Как настроить» в features | id сценариев в `src/data/automations.ts` |
| Различия операторов (например, приглашение в дом пока только для Электронного города) | FAQ главной, `domru/index.html`, `elektronny-gorod/index.html` | `README.md` |
| Шаги установки | `src/data/wizard.ts` | `README.md`, `docs/features/**/call-screen-setup.md` |
| Deep links | `src/data/project.ts` и CTA во всех `index.html` (главная и страницы операторов) | `README.md` (my.home-assistant.io) |

## При смене домена публикации

Адрес — одна константа `SITE_URL` в `seo/config.ts` (сейчас `https://gentslava.github.io/domru-elektronny-gorod/`, со слешем на конце). В разметке он записан плейсхолдером `%SITE_URL%`, и при сборке из неё же строятся:

- `canonical`, `og:url`, `og:image`, `twitter:image` всех страниц: `/`, `/domru/`, `/elektronny-gorod/`, `/scenarios/` и `/scenarios/<id>/`;
- JSON-LD: `url`, `image`, `screenshot` у `SoftwareApplication`, `item` в `BreadcrumbList`, адреса в `TechArticle` и `ItemList` страниц сценариев;
- `sitemap.xml` и ссылки на страницы в `llms.txt`.

Править разметку при этом не нужно. После смены домена: заново подтвердить права в Google Search Console и Яндекс.Вебмастере для нового адреса и отправить новый `sitemap.xml`, обновить `robots.txt` и ссылки в корневом репозитории `gentslava.github.io` (см. [`seo.md`](seo.md#кабинеты-поисковиков)).

## Демо-контент

- Фото гостя: `public/assets/guest.jpg` ← `pencil/images/generated-*.png` (сгенерировано, PII нет). Название дома/адрес в демо — «Подъезд 2, ул. Примерная, 1» (как в `frontend/demo`). Реальные адреса и договоры в демо запрещены (см. memory: api-docs-universal-tone).
- Скриншоты карточек — по паре на тему, 1280×704: `wall-panel.jpg` / `wall-panel-light.jpg` (экран звонка, фаза разговора) и `history.png` / `history-light.png` (история событий). Сайт показывает вариант под свою тему классами `shot-d` / `shot-l`. Снимаются с production-бандла через `frontend/demo` headless-браузером: `python3 -m http.server 8777` из корня репозитория, затем `index.html?state=active&mic=granted&w=1280&h=704` (окно 1280×704) и `history.html?w=880&bg=card` (окно 880×484, масштаб 2, затем уменьшение до 1280×704), для светлой темы — `&theme=light`. `mic=granted` убирает баннер разрешения микрофона, реальный микрофон не запрашивается. Переснимать при изменении интерфейса карточек.

## Проверка после синхронизации

```bash
npm run typecheck && npm test && npm run build
```

Тест `seo.test.ts` упадёт, если у страницы пропал или задвоился title/description/H1/canonical, title длиннее 70 символов или description длиннее 180, JSON-LD FAQ разошёлся с видимыми вопросами, страница сборки не попала в `sitemap.xml` или в тексте появились телефон, адрес или номер договора. Тест `automations.test.ts` упадёт, если в строке `action: <домен>.<сервис>` рецепта стоит домен не из списка известных (core-домены, которые используют рецепты, и `elektronny_gorod`; другие формы вызова сервиса тест не разбирает), сущность записана не плейсхолдером, зависимый «Не беспокоить» включается раньше общего, окно «Алиса, открой» перестало отсчитываться от конца звонка или стало переживать перезапуск Home Assistant, или YAML Станции разошёлся с «Примером 3» README; `recipe-link.test.ts` — если короткий адрес вроде `#alice` перестал вести на существующий сценарий или страница оператора потеряла сценарии; `islands-dom.test.ts` — если остров перестал открывать или прокручивать к сценарию по адресу, не заменил статичный список или склеил «Понадобится» в строку, если блок кода потерял панель над кодом или кнопку копирования с aria-label, свёрнутое превью в карточке и «Показать целиком», галочку и скрытое «Скопировано» на две секунды или стал копировать не исходный текст байт в байт (в том числе с маркером переноса); `scenario-pages.test.ts` — если у сценария нет страницы в сборке или `sitemap.xml`, JSON-LD страницы разошёлся с видимым, YAML пропал из HTML, хаб или статичный список потеряли сценарий, страница сценария потянула остров или бандл карточки; `wizard`/`compat` — если сломалась логика ветвления; `sync.test.ts` — если версию или минимальную HA снова захардкодят вместо чтения из репозитория, а также если файл release notes для текущей версии не написан.
