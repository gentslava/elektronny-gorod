# website/ — продуктовый сайт интеграции

Продуктовый хаб «Дом.ру и Электронный город для Home Assistant». Главная — живая демонстрация настоящей карточки вызова, интерактивный сценарий звонка, playground, библиотека автоматизаций, мастер установки, проверка совместимости, FAQ и блок доверия. Рядом — лёгкие страницы операторов `/domru/` и `/elektronny-gorod/`: аккаунт и вход, что появится в Home Assistant, установка в три шага, свой FAQ.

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
npm test           # vitest: compat / wizard / scenario / automations / sync / seo
npm run build      # прод-сборка в dist/
npm run preview    # http://localhost:4173 — сборка как в проде
```

Тесты покрывают критическую интерактивную логику: движок совместимости, ветвление мастера установки, timeline hero-сценария и валидацию библиотеки автоматизаций (реальные сервисы, плейсхолдеры без PII). `seo.test.ts` стережёт поисковую разметку: уникальные title/description/H1/canonical, JSON-LD и его совпадение с видимым FAQ, состав `sitemap.xml`, теги верификации и отсутствие PII в тексте страниц.

## Структура

```
website/
├── index.html            # главная: статичный контент (SEO) + разметка секций
├── domru/index.html      # страница Дом.ру (без демо-островов)
├── elektronny-gorod/index.html  # страница Электронного города (без демо-островов)
├── public/               # шрифты, favicon, og.jpg, изображения демо, файл верификации Google
├── seo/
│   ├── config.ts         #   SITE_URL, список страниц, коды верификации, JSON-LD приложения
│   ├── plugin.ts         #   Vite-плагин: JSON-LD, FAQPage из видимого FAQ, sitemap.xml, llms.txt
│   └── llms.txt          #   шаблон llms.txt
├── src/
│   ├── main.ts           # главная: общая основа + «острова»; сбой демо не ломает страницу
│   ├── subpage.ts        # страницы операторов: только общая основа
│   ├── styles/           # tokens.css (дизайн-токены, темы) + site.css
│   ├── data/             # единственный источник данных сайта:
│   │   ├── project.ts        #   ссылки, версии, entity/сервисы
│   │   ├── compatibility.ts  #   правила проверки совместимости
│   │   ├── wizard.ts         #   вопросы и логика мастера установки
│   │   └── automations.ts    #   библиотека YAML-сценариев
│   ├── demo/             # DemoHost: реальная карточка + mock hass (как frontend/demo)
│   ├── islands/          # hero, scenario, playground, automations, wizard, compat
│   └── lib/              # page (общая основа страниц), theme, reveal, copy, track (no-op аналитика)
├── test/                 # vitest
└── docs/                 # concept / sync / seo / deploy / design-audit
```

## Многостраничность

Сайт собирается Vite в режиме multi-page: входы `build.rollupOptions.input` строятся из списка `PAGES` в `seo/config.ts`, из того же списка плагин собирает `sitemap.xml`. Новая страница — это каталог с `index.html` и строка в `PAGES`; что ещё проверить, описано в [`docs/seo.md`](docs/seo.md).

`base: "./"` относительный, поэтому страница в подкаталоге ссылается на общие файлы через `../` (`../src/styles/site.css`, `../fonts/…`, `../favicon.svg`, `../assets/…`), и сборка работает и в подпапке GitHub Pages, и на собственном домене. Стили общие; страницы операторов подключают `src/subpage.ts` — тему, появление секций и продуктовые события, без тяжёлой карточки вызова.

## Принципы

- **Реальный интерфейс** — карточка в hero/демо это production-бандл интеграции; никаких «перерисованных» версий.
- **Симуляция без секретов** — сайт статический, не запрашивает пароли, SMS, токены и адреса HA; все данные аккаунта вводятся только в Home Assistant.
- **Один источник данных** — совместимость, мастер и автоматизации живут в `src/data/*` и покрыты тестами.
- **Доступность** — семантика, клавиатурная навигация, видимый фокус, `prefers-reduced-motion`, тексты не полагаются только на цвет.
- **Без трекеров** — `src/lib/track.ts` по умолчанию no-op; cookies не используются.
