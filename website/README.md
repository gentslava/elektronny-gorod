# website/ — продуктовый сайт интеграции

Продуктовый хаб «Дом.ру и Электронный город для Home Assistant». Главная — живая демонстрация настоящей карточки вызова, интерактивный сценарий звонка, playground, библиотека автоматизаций, мастер установки, проверка совместимости, FAQ и блок доверия. Рядом — лёгкие страницы операторов `/domru/` и `/elektronny-gorod/`: аккаунт и вход, что можно делать, готовые сценарии, установка в три шага, свой FAQ. Адрес `#alice` любой страницы открывает сценарий Яндекс Станции.

Сайт **изолирован от runtime-интеграции**: не меняет `custom_components/`, manifest или HACS-конфигурацию. Он импортирует production-бандл карточки `custom_components/elektronny_gorod/www/eg-intercom-call-card.js` (демонстрирует shipped-артефакт, а не копию интерфейса) и публикуется отдельным GitHub Pages workflow `.github/workflows/website.yml`; каждый PR с правками сайта получает предпросмотр через `.github/workflows/website-preview.yml`.

Концепция и арт-дирекшн — [`docs/concept.md`](docs/concept.md). Синхронизация данных с репозиторием — [`docs/sync.md`](docs/sync.md). Поисковая видимость — [`docs/seo.md`](docs/seo.md). Публикация — [`docs/deploy.md`](docs/deploy.md).

## Локальный запуск

```bash
cd website
npm install
npm run dev        # http://localhost:5173, страницы операторов — /domru/ и /elektronny-gorod/
```

## Проверки

```bash
npm run typecheck  # tsc --noEmit
npm test           # vitest: compat / wizard / scenario / automations / recipe-link / islands-dom / sync / seo / scenario-pages
npm run build      # прод-сборка в dist/
npm run preview    # http://localhost:4173 — сборка как в проде
```

Тесты покрывают критическую интерактивную логику: движок совместимости, ветвление мастера установки, timeline hero-сценария валидацию библиотеки автоматизаций (реальные сервисы, плейсхолдеры без PII) и прямые ссылки на сценарий (`#alice`). `islands-dom.test.ts` запускает острова сценариев и мастера в DOM happy-dom: открытие и выбор сценария по адресу, прокрутку, смену адреса, блок кода (превью и «Показать целиком», копирование исходного текста без маркера переноса, галочка и скрытое «Скопировано»), событие кнопки Marketplace в плане. `seo.test.ts` стережёт поисковую разметку: уникальные title/description/H1/canonical, JSON-LD и его совпадение с видимым FAQ, состав `sitemap.xml`, теги верификации и отсутствие PII в тексте страниц. `scenario-pages.test.ts` собирает сайт во временный каталог и проверяет страницы сценариев: каждая в `dist/` и `sitemap.xml`, JSON-LD совпадает с видимым, YAML есть в HTML без JS целиком (без свёрнутости и с кнопками, скрытыми до скрипта), хаб и статичные списки ссылаются на все сценарии, страница не тянет остров и карточку вызова.

## Структура

```
website/
├── index.html            # главная: статичный контент (SEO) + разметка секций
├── domru/index.html      # страница Дом.ру (сценарии, без живой карточки)
├── elektronny-gorod/index.html  # страница Электронного города (сценарии, без живой карточки)
│                         # scenarios/ и scenarios/<id>/ — без файлов: собираются из src/data/automations.ts
├── public/               # шрифты, favicon, og.jpg, изображения демо, файл верификации Google
├── seo/
│   ├── config.ts         #   SITE_URL, список страниц, коды верификации, JSON-LD приложения
│   ├── plugin.ts         #   Vite-плагин: JSON-LD, FAQPage из видимого FAQ, sitemap.xml, llms.txt
│   ├── scenarios.ts      #   Vite-плагин страниц сценариев: хаб, страница на сценарий, статичный список
│   └── llms.txt          #   шаблон llms.txt
├── src/
│   ├── main.ts           # главная: общая основа + «острова»; сбой демо не ломает страницу
│   ├── subpage.ts        # страницы операторов: общая основа и сценарии
│   ├── scenario-page.ts  # страницы сценариев: общая основа и блок кода
│   ├── styles/           # tokens.css (дизайн-токены, темы) + site.css
│   ├── data/             # единственный источник данных сайта:
│   │   ├── project.ts        #   ссылки, версии, entity/сервисы
│   │   ├── compatibility.ts  #   правила проверки совместимости
│   │   ├── wizard.ts         #   вопросы и логика мастера установки
│   │   └── automations.ts    #   библиотека YAML-сценариев
│   ├── demo/             # DemoHost: реальная карточка + mock hass (как frontend/demo)
│   ├── islands/          # hero, scenario, playground, automations, wizard, compat
│   └── lib/              # page (общая основа страниц), recipe-link (#alice и порядок сценариев), code-markup + code-block (блок кода), theme, reveal, copy, track (no-op аналитика)
├── test/                 # vitest
└── docs/                 # concept / sync / seo / deploy / design-audit
```

## Многостраничность

Сайт собирается Vite в режиме multi-page: входы `build.rollupOptions.input` строятся из списка `PAGES` в `seo/config.ts`, из того же списка плагин собирает `sitemap.xml`. Новая страница — это каталог с `index.html` и строка в `PAGES`; что ещё проверить, описано в [`docs/seo.md`](docs/seo.md). Страницы сценариев в `PAGES` помечены `generated`: файлов у них нет, разметку отдаёт плагин `seo/scenarios.ts` — в сборке как виртуальные входы Rollup, на dev-сервере через middleware. Новый сценарий в `src/data/automations.ts` — новая страница автоматически.

`base: "./"` относительный, поэтому страница в подкаталоге ссылается на общие файлы через `../` (`../src/styles/site.css`, `../fonts/…`, `../favicon.svg`, `../assets/…`), и сборка работает и в подпапке GitHub Pages, и на собственном домене. Стили общие; страницы операторов подключают `src/subpage.ts` — тему, появление секций, продуктовые события и библиотеку сценариев, без тяжёлой карточки вызова.

## Принципы

- **Реальный интерфейс** — карточка в hero/демо это production-бандл интеграции; никаких «перерисованных» версий.
- **Симуляция без секретов** — сайт статический, не запрашивает пароли, SMS, токены и адреса HA; все данные аккаунта вводятся только в Home Assistant.
- **Один источник данных** — совместимость, мастер и автоматизации живут в `src/data/*` и покрыты тестами.
- **Доступность** — семантика, клавиатурная навигация, видимый фокус, `prefers-reduced-motion`, тексты не полагаются только на цвет.
- **Без трекеров** — `src/lib/track.ts` по умолчанию no-op; cookies не используются.
