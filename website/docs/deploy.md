# Публикация сайта

Сайт — статическая сборка (`npm run build` → `website/dist/`), подходит любой статический хостинг. Секретов и серверной части нет.

## Вариант 1: GitHub Pages (используется)

Адрес: `https://gentslava.github.io/domru-elektronny-gorod/`. Сборка использует `base: './'`, поэтому работает и в подпапке Pages, и на собственном домене.

Сайт публикуется из ветки `gh-pages` (Settings → Pages → **Deploy from a branch**, `gh-pages` / `/ (root)`). Не через артефакт Actions: такой деплой каждый раз заменяет сайт целиком, и предпросмотры PR в подпапке не пережили бы ближайшего деплоя `master`.

Ветка `gh-pages` генерируется CI, руками её не правят:

| Путь в `gh-pages` | Кто пишет | Когда |
|---|---|---|
| корень | [`website.yml`](../../.github/workflows/website.yml) | push в `master` с изменениями `website/**` или `hacs.json`, успешный релиз (версия подставляется при сборке), вручную через workflow_dispatch |
| `pr-preview/pr-<N>/` | [`website-preview.yml`](../../.github/workflows/website-preview.yml) | PR с изменениями `website/**` или `hacs.json`: создание, push, переоткрытие; удаляется при закрытии PR |

Оба workflow прогоняют `npm ci`, typecheck, тесты и сборку. `website.yml` заменяет корень ветки содержимым `website/dist` и удаляет устаревшие файлы, кроме `pr-preview/` (`clean-exclude`), и кладёт в корень `.nojekyll`, чтобы Pages не прогонял сборку через Jekyll. Оба пишут rebase-ом, без force-push, поэтому одновременные деплои не затирают друг друга.

Файл подтверждения Google `google55c1f013ef2e75d1.html` лежит в `public/` и при каждом деплое оказывается в корне ветки по прежнему адресу. Подтверждение Яндекса и `robots.txt` живут в корневом репозитории `gentslava.github.io` и от этой ветки не зависят ([`seo.md`](seo.md#кабинеты-поисковиков)).

## Предпросмотр PR

Каждый PR, меняющий `website/**` или `hacs.json`, получает живую копию своего сайта:

```
https://gentslava.github.io/domru-elektronny-gorod/pr-preview/pr-<N>/
```

- Папку публикует экшен `rossjrw/pr-preview-action`, а ссылку — один комментарий в PR, который workflow находит по скрытой метке `<!-- website-preview -->` и правит; каждый push пересобирает предпросмотр и обновляет комментарий. Встроенный комментарий экшена выключен: собирая его, экшен подставляет свою версию из тегов своего репозитория прямо в shell-скрипт job-а с правом записи. Страница открывается через минуту-две после комментария, когда GitHub Pages закончит деплой ветки (вкладка Deployments репозитория).
- Draft PR тоже получают предпросмотр — смотреть сайт можно до ready for review.
- При закрытии PR (merge или без него) папка `pr-preview/pr-<N>/` удаляется, а комментарий сообщает об удалении.
- Сборка идёт с `SITE_PREVIEW=1`: на каждой странице `<meta name="robots" content="noindex, nofollow">`, canonical по-прежнему указывает на основной адрес. В остальном сборка побайтно совпадает с production — это проверяет `test/seo.test.ts`. `robots.txt` с `Disallow` в предпросмотр не кладётся: поисковики читают его только с корня хоста, а запрет обхода скрыл бы от них сам `noindex`.
- PR из форков предпросмотр не получают: публикация требует права записи в репозиторий, а давать его коду, которого мейнтейнер ещё не видел, нельзя — копия открылась бы на домене основного сайта. Такой PR собирается локально: `cd website && npm ci && npm run build && npm run preview`.
- Код PR и его npm-зависимости выполняются в job с read-only токеном; право записи в `gh-pages` и PR-комментарии есть только у job публикации, которая берёт готовый артефакт сборки.

Предпросмотр может остаться после закрытия PR, если прогон на закрытии не запустился: GitHub не запускает `pull_request` для PR с merge-конфликтом, а path-фильтр — для PR, из диффа которого правки сайта к моменту закрытия ушли. Повторное открытие и закрытие PR помогает, только если причина ушла: конфликт с `master` разрешён и в диффе PR снова есть правки `website/**` или `hacs.json` — фильтр тот же. В остальных случаях папку удаляют вручную коммитом в `gh-pages`:

```bash
git fetch origin gh-pages && git switch gh-pages
git rm -r pr-preview/pr-<N> && git commit -m "Remove preview for PR <N>" && git push origin gh-pages
```

### Разовая настройка репозитория

Переключить источник Pages на ветку можно только после того, как первый деплой `website.yml` из `master` создал корень ветки `gh-pages`, иначе основной сайт пропадёт. Две команды, обе нужны:

```bash
# 1. Деплой Pages идёт в окружение github-pages, а его правило разрешало только
#    master (так GitHub настроил его для деплоя из Actions). Без gh-pages в списке
#    сборка ветки падает на «not allowed to deploy to github-pages».
gh api -X POST repos/gentslava/domru-elektronny-gorod/environments/github-pages/deployment-branch-policies \
  -f name=gh-pages -f type=branch

# 2. Источник Pages — ветка gh-pages, корень.
gh api -X PUT repos/gentslava/domru-elektronny-gorod/pages \
  -f build_type=legacy -f 'source[branch]=gh-pages' -f 'source[path]=/'
```

Проверить: `gh api repos/gentslava/domru-elektronny-gorod/pages --jq '.build_type, .source'` → `legacy` и `{"branch":"gh-pages","path":"/"}`; во вкладке Actions зелёный прогон `pages-build-deployment`, сайт открывается по прежнему адресу.

Откат на деплой артефактом: вернуть прежний `website.yml` (`actions/upload-pages-artifact` + `actions/deploy-pages`), удалить `website-preview.yml`, переключить источник обратно — `gh api -X PUT repos/gentslava/domru-elektronny-gorod/pages -f build_type=workflow` — и перезапустить `Deploy website`. Ветку `gh-pages` и правило `gh-pages` окружения `github-pages` после этого можно удалить.

## Вариант 2: Cloudflare Pages / Vercel / Netlify

- Build command: `cd website && npm ci && npm run build`
- Output directory: `website/dist`
- Node: 20+

## Вариант 3: свой сервер

```bash
cd website && npm ci && npm run build
rsync -a dist/ user@host:/var/www/elektronny-gorod/
```

## После смены домена

Обновите canonical/OG-URL в `index.html` (см. [`sync.md`](sync.md)).
