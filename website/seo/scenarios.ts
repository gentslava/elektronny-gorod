// Страницы сценариев: хаб `scenarios/` и страница `scenarios/<id>/` на
// каждый сценарий из src/data/automations.ts. HTML собирается при сборке из
// тех же данных, что показывает остров, — второй копии текста нет. Файлов на
// диске нет: плагин отдаёт разметку как входы Rollup и как страницы dev-сервера.
// Правила — в docs/seo.md.
import {
  AUTOMATIONS,
  DIFFICULTY_LABELS,
  type AutomationRecipe,
} from "../src/data/automations";
import { icon, type IconName } from "../src/lib/icons";
import { recipeIconHtml } from "../src/lib/recipe-icons";
import { orderRecipes } from "../src/lib/recipe-link";
import { DESCRIPTION_MAX, PAGES, SCENARIOS_PATH, SOFTWARE_APPLICATION, TITLE_MAX } from "./config";

const BRANDS = "Дом.ру и Электронный город";
const INSTALL_URL =
  "https://my.home-assistant.io/redirect/hacs_repository/?owner=gentslava&repository=domru-elektronny-gorod&category=integration";
const REPO_URL = "https://github.com/gentslava/domru-elektronny-gorod";
/** Сколько сценариев предлагает блок «Другие сценарии». */
const MORE_COUNT = 6;
/** Метка статичного списка сценариев в разметке главной и операторов. */
export const SCENARIO_LIST_MARKER = "<!-- eg:scenario-list -->";

/** Иконка в цветной подложке — та же разметка, что у плиток сайта. */
const iconHtml = (name: IconName, color: string): string =>
  `<span class="ic" style="--c:${color}" aria-hidden="true">${icon(name)}</span>`;

const esc = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** `</script>` внутри строки закрыл бы блок раньше времени. */
const jsonLd = (data: unknown): string =>
  `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, "\\u003c")}\n</script>`;

export const scenarioUrl = (recipe: AutomationRecipe): string =>
  `%SITE_URL%${SCENARIOS_PATH}${recipe.id}/`;

/**
 * title страницы: запрос, бренды и Home Assistant; если с брендами длиннее
 * TITLE_MAX — без брендов (они остаются в description и на странице).
 * Слишком длинный `seo` роняет сборку, а не обрезается в выдаче.
 */
export function scenarioTitle(recipe: AutomationRecipe): string {
  const title = [`${recipe.seo} — ${BRANDS} в Home Assistant`, `${recipe.seo} — Home Assistant`].find(
    (t) => t.length <= TITLE_MAX,
  );
  if (!title) throw new Error(`Сценарии: seo «${recipe.seo}» не помещается в title (${TITLE_MAX})`);
  return title;
}

const DESCRIPTION_TAIL = `Код для Home Assistant: ${BRANDS}.`;

/**
 * description: первые предложения объяснения сценария, пока всё помещается
 * в DESCRIPTION_MAX, и бренды. Предложения не режутся посередине — сниппет
 * читается целиком; если не помещается и первое, сборка падает.
 */
export function scenarioDescription(recipe: AutomationRecipe): string {
  const sentences = recipe.story.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [recipe.story];
  let text = "";
  for (const sentence of sentences) {
    const next = text ? `${text} ${sentence}` : sentence;
    if (`${next} ${DESCRIPTION_TAIL}`.length > DESCRIPTION_MAX) break;
    text = next;
  }
  if (!text) throw new Error(`Сценарии: первое предложение «${recipe.id}» не помещается в description`);
  return `${text} ${DESCRIPTION_TAIL}`;
}

const GROUPS: { title: string; test: (r: AutomationRecipe) => boolean }[] = [
  { title: "Когда звонят в домофон", test: (r) => r.category === "ring" && r.kind !== "dashboard" },
  { title: "Панели Home Assistant", test: (r) => r.kind === "dashboard" },
  { title: "Другие автоматизации", test: (r) => r.category !== "ring" && r.kind !== "dashboard" },
];

const groupOf = (recipe: AutomationRecipe): string =>
  GROUPS.find((g) => g.test(recipe))?.title ?? "";

/* ---------------- Общие части страницы ---------------- */

const GH_MARK =
  '<svg class="gh-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>';

const COPY_ICONS =
  '<svg class="ic-copy" viewBox="0 0 16 16" aria-hidden="true"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg><svg class="ic-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>';

interface Shell {
  /** Путь от страницы к корню сайта: "../" для хаба, "../../" для сценария. */
  root: string;
  path: string;
  title: string;
  description: string;
  /** Заголовок для og/twitter — короче title. */
  ogTitle: string;
  jsonLd: unknown[];
  main: string;
}

function head(s: Shell): string {
  const url = `%SITE_URL%${s.path}`;
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(s.title)}</title>
  <meta name="description" content="${esc(s.description)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" type="image/svg+xml" href="${s.root}favicon.svg" />
  <link rel="icon" type="image/png" href="${s.root}icon-192.png" sizes="192x192" />
  <link rel="apple-touch-icon" href="${s.root}apple-touch-icon.png" />
  <meta name="theme-color" content="#0e1014" />

  <meta property="og:type" content="article" />
  <meta property="og:locale" content="ru_RU" />
  <meta property="og:site_name" content="Домофон в Home Assistant" />
  <meta property="og:title" content="${esc(s.ogTitle)}" />
  <meta property="og:description" content="${esc(s.description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="%SITE_URL%og.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(s.ogTitle)}" />
  <meta name="twitter:description" content="${esc(s.description)}" />
  <meta name="twitter:image" content="%SITE_URL%og.jpg" />
  ${s.jsonLd.map(jsonLd).join("\n  ")}

  <link rel="preload" href="${s.root}fonts/Unbounded-cyrillic.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="${s.root}fonts/GolosText-cyrillic.woff2" as="font" type="font/woff2" crossorigin />

  <link rel="stylesheet" href="${s.root}src/styles/tokens.css" />
  <link rel="stylesheet" href="${s.root}src/styles/site.css" />
</head>`;
}

function shell(s: Shell): string {
  const r = s.root;
  const hub = `${r}${SCENARIOS_PATH}`;
  return `${head(s)}
<body>
  <a class="skip-link" href="#main">К содержанию</a>

  <header class="top">
    <div class="wrap top-in">
      <a class="wordmark" href="${r}">домофон<span class="dim">·в·</span>home assistant</a>
      <nav class="top-nav" aria-label="Навигация">
        <a href="${hub}">Сценарии</a>
        <a href="${r}#install">Установка</a>
        <a href="${r}domru/">Дом.ру</a>
        <a href="${r}elektronny-gorod/">Электронный город</a>
        <a class="gh-link" href="${REPO_URL}" data-track="open_github" rel="noopener">${GH_MARK}GitHub</a>
      </nav>
      <button class="theme-toggle" id="theme-toggle" type="button" aria-label="Переключить светлую и тёмную тему">
        <span class="sun" aria-hidden="true">${icon("sun")}</span><span class="moon" aria-hidden="true">${icon("moon")}</span>
      </button>
      <button class="menu-toggle" id="menu-toggle" type="button" aria-label="Открыть меню" aria-expanded="false" aria-controls="site-menu">${icon("menu")}</button>
    </div>
  </header>

  <div class="site-menu" id="site-menu" hidden>
    <div class="menu-head">
      <a class="wordmark" href="${r}">домофон<span class="dim">·в·</span>home assistant</a>
      <button class="menu-toggle" id="menu-close" type="button" aria-label="Закрыть меню">${icon("close")}</button>
    </div>
    <nav class="menu-links" aria-label="Меню">
      <a href="${hub}">Все сценарии</a>
      <a href="${r}#install">Как установить</a>
      <a href="${r}#scenario">Как проходит звонок</a>
      <a href="${r}#faq">Вопросы</a>
    </nav>
    <div class="menu-ops">
      <div><a href="${r}domru/">Дом.ру</a><a href="${r}elektronny-gorod/">Электронный город</a><a href="${REPO_URL}" rel="noopener">GitHub</a></div>
      <a class="btn btn-primary" data-track="cta_install" href="${INSTALL_URL}" rel="noopener">Установить через Marketplace</a>
    </div>
  </div>

  <main id="main">
${s.main}
    <section class="final deep" id="cta" aria-label="Установить интеграцию">
      <div class="wrap" data-reveal>
        <div class="lock-mark seal" aria-hidden="true">${icon("unlock")}</div>
        <h2>Установите за пять минут</h2>
        <p class="lead">Бесплатно. Нужен Home Assistant %MIN_HA% или новее и аккаунт Дом.ру или Электронного города.</p>
        <div class="final-ctas">
          <a class="btn btn-primary" data-track="cta_install" href="${INSTALL_URL}" rel="noopener">Установить через Marketplace</a>
        </div>
        <div class="links"><a href="${REPO_URL}" rel="noopener">GitHub</a><a href="${REPO_URL}#readme" rel="noopener">Инструкция</a><a href="https://boosty.to/gentslava" data-track="open_support" rel="noopener">Поддержать автора</a></div>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="wrap">
      <div class="footer-in">
        <span>© gentslava · MIT License</span>
        <nav aria-label="Ссылки" style="display:flex;gap:18px;flex-wrap:wrap">
          <a href="${r}">Главная</a>
          <a href="${hub}">Сценарии</a>
          <a href="${r}domru/">Дом.ру</a>
          <a href="${r}elektronny-gorod/">Электронный город</a>
          <a class="gh-link" href="${REPO_URL}" rel="noopener">GitHub</a>
          <a href="${REPO_URL}/issues" rel="noopener">Issues</a>
        </nav>
      </div>
      <p class="legal">Неофициальный проект сообщества. Он не связан с ООО «Новотелеком» («Электронный город»), АО «ЭР-Телеком Холдинг» («Дом.ру») и Nabu Casa (Home Assistant). Названия операторов нужны, чтобы показать совместимость. Имена устройств в коде — заготовки: замените их на свои.</p>
    </div>
  </footer>

  <script type="module" src="${r}src/scenario-page.ts"></script>
</body>
</html>
`;
}

const crumbsHtml = (items: { name: string; href?: string }[]): string =>
  `<nav class="crumbs" aria-label="Навигационная цепочка">
            <ol>
              ${items
                .map((i) =>
                  i.href
                    ? `<li><a href="${i.href}">${esc(i.name)}</a></li>`
                    : `<li><span aria-current="page">${esc(i.name)}</span></li>`,
                )
                .join("\n              ")}
            </ol>
          </nav>`;

const breadcrumbLd = (items: { name: string; url: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((i, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: i.name,
    item: i.url,
  })),
});

/** Карточка-ссылка на сценарий: иконка, название, первая фраза объяснения. */
function scenarioCard(recipe: AutomationRecipe, href: string): string {
  const first = recipe.story.match(/[^.!?]+[.!?]+/)?.[0]?.trim() ?? recipe.story;
  return `<li><a class="scn-card" href="${href}">${recipeIconHtml(recipe.id)}<span><span class="scn-card-t">${esc(recipe.title)}</span><span class="scn-card-s">${esc(first)}</span></span></a></li>`;
}

/* ---------------- Страница сценария ---------------- */

/** Сценарии для блока «Другие»: следующие по списку, по кругу. */
export function moreScenarios(recipe: AutomationRecipe): AutomationRecipe[] {
  const index = AUTOMATIONS.findIndex((r) => r.id === recipe.id);
  return Array.from(
    { length: Math.min(MORE_COUNT, AUTOMATIONS.length - 1) },
    (_, i) => AUTOMATIONS[(index + 1 + i) % AUTOMATIONS.length] as AutomationRecipe,
  );
}

/** Что понадобится: сама интеграция и дополнительные компоненты сценария. */
export const scenarioRequires = (recipe: AutomationRecipe): string[] => [
  `Интеграция «${BRANDS}» в Home Assistant`,
  ...recipe.requires,
];

export function scenarioJsonLd(recipe: AutomationRecipe): unknown[] {
  const url = scenarioUrl(recipe);
  return [
    breadcrumbLd([
      { name: "Домофон в Home Assistant", url: "%SITE_URL%" },
      { name: "Сценарии", url: `%SITE_URL%${SCENARIOS_PATH}` },
      { name: recipe.title, url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: recipe.seo,
      alternativeHeadline: recipe.title,
      description: recipe.story,
      url,
      inLanguage: "ru",
      dependencies: scenarioRequires(recipe).join("; "),
      about: { "@type": "SoftwareApplication", name: SOFTWARE_APPLICATION.name, url: "%SITE_URL%" },
      isPartOf: { "@type": "CollectionPage", url: `%SITE_URL%${SCENARIOS_PATH}` },
      hasPart: {
        "@type": "SoftwareSourceCode",
        programmingLanguage: "YAML",
        runtimePlatform: "Home Assistant",
        codeSampleType: "code snippet",
        text: recipe.yaml,
      },
    },
  ];
}

export function renderScenarioPage(recipe: AutomationRecipe): string {
  const root = "../../";
  const chain = recipe.chain.map((step) => `<li><span>${esc(step)}</span></li>`).join("");
  const requires = scenarioRequires(recipe)
    .map((item, i) =>
      i === 0
        ? `<li>${esc(item)} — <a href="${root}#install">как установить</a></li>`
        : `<li>${esc(item)}</li>`,
    )
    .join("\n              ");
  const entities = recipe.entities.map((e) => `<li><code>${esc(e)}</code></li>`).join("");
  const dashboard =
    recipe.kind === "dashboard"
      ? `\n            <p class="flow-req">Это код вкладки панели Home Assistant, а не автоматизации.</p>`
      : "";
  const more = moreScenarios(recipe)
    .map((r) => scenarioCard(r, `../${r.id}/`))
    .join("\n          ");

  const main = `
    <section class="hero hero-sub scn-hero" id="hero" aria-label="Сценарий">
      <div class="wrap">
        ${crumbsHtml([
          { name: "Домофон в Home Assistant", href: root },
          { name: "Сценарии", href: "../" },
          { name: recipe.title },
        ])}
        <div class="scn-title">${recipeIconHtml(recipe.id, true)}<h1>${esc(recipe.seo)}</h1></div>
        <p class="lead">${esc(recipe.story)}</p>
        <div class="hero-badges"><span class="badge diff-${recipe.difficulty}">${DIFFICULTY_LABELS[recipe.difficulty]}</span><span class="chip">${esc(groupOf(recipe))}</span><span class="chip">${BRANDS}</span></div>
        <ol class="scn-chain" aria-label="Как работает">${chain}</ol>
      </div>
    </section>

    <section class="station" id="code" aria-label="Код сценария">
      <div class="wrap" data-reveal>
        <i class="node" aria-hidden="true"></i>
        <div class="scn-grid">
          <div class="scn-side">
            <h2>Что понадобится</h2>
            <ul class="scn-list">
              ${requires}
            </ul>
            <h3>Замените на свои</h3>
            <p>Имена устройств в коде — заготовки. Подставьте имена из своего Home Assistant.</p>
            <ul class="scn-ents">${entities}</ul>
          </div>
          <div class="scn-code">
            <h2>Код</h2>${dashboard}
            <div class="code-wrap"><pre><code>${esc(recipe.yaml)}</code></pre><button class="code-copy" type="button" data-copy="${recipe.id}" aria-label="Скопировать YAML" title="Скопировать" hidden>${COPY_ICONS}</button></div>
          </div>
        </div>
      </div>
    </section>

    <section class="station" id="operators" aria-label="Операторы">
      <div class="wrap" data-reveal>
        <i class="node" aria-hidden="true"></i>
        <h2>Для Дом.ру и Электронного города</h2>
        <p class="lead">Интеграция одна на оба оператора: у Дом.ру и Электронного города общий сервер. Вход — тем же аккаунтом, что в приложении.</p>
        <ul class="scn-ops">
          <li><a class="scn-card" href="${root}domru/">${iconHtml("intercom", "var(--accent)")}<span><span class="scn-card-t">Дом.ру</span><span class="scn-card-s">Аккаунт приложения «Умный Дом.ру»</span></span></a></li>
          <li><a class="scn-card" href="${root}elektronny-gorod/">${iconHtml("intercom", "var(--success)")}<span><span class="scn-card-t">Электронный город</span><span class="scn-card-s">Аккаунт приложения «Мой Дом»</span></span></a></li>
          <li><a class="scn-card" href="${root}#install">${iconHtml("zap", "var(--warn)")}<span><span class="scn-card-t">Как установить</span><span class="scn-card-s">Ответьте на пять вопросов — покажем, что сделать</span></span></a></li>
        </ul>
      </div>
    </section>

    <section class="station" id="more" aria-label="Другие сценарии">
      <div class="wrap" data-reveal>
        <i class="node" aria-hidden="true"></i>
        <h2>Другие сценарии</h2>
        <ul class="scn-cards">
          ${more}
        </ul>
        <p class="scn-all"><a href="../">Все сценарии — ${AUTOMATIONS.length}</a></p>
      </div>
    </section>
`;

  return shell({
    root,
    path: `${SCENARIOS_PATH}${recipe.id}/`,
    title: scenarioTitle(recipe),
    description: scenarioDescription(recipe),
    ogTitle: recipe.seo,
    jsonLd: scenarioJsonLd(recipe),
    main,
  });
}

/* ---------------- Хаб ---------------- */

export const HUB_TITLE = "Сценарии домофона Дом.ру и Электронного города в Home Assistant";
export const HUB_H1 = "Готовые сценарии для домофона";
export const HUB_DESCRIPTION =
  "Автоматизации для домофона Дом.ру и Электронного города в Home Assistant: пуш с кадром, «Алиса, открой», свет, планшет в прихожей, баланс. Готовый YAML.";

export function hubJsonLd(): unknown[] {
  const url = `%SITE_URL%${SCENARIOS_PATH}`;
  return [
    breadcrumbLd([
      { name: "Домофон в Home Assistant", url: "%SITE_URL%" },
      { name: "Сценарии", url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: HUB_H1,
      description: HUB_DESCRIPTION,
      url,
      inLanguage: "ru",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: AUTOMATIONS.map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: r.title,
          url: scenarioUrl(r),
        })),
      },
    },
  ];
}

export function renderScenarioHub(): string {
  const groups = GROUPS.map((g) => {
    const items = AUTOMATIONS.filter(g.test);
    if (!items.length) return "";
    return `
    <section class="station" aria-label="${esc(g.title)}">
      <div class="wrap" data-reveal>
        <i class="node" aria-hidden="true"></i>
        <h2>${esc(g.title)}</h2>
        <ul class="scn-cards">
          ${items.map((r) => scenarioCard(r, `./${r.id}/`)).join("\n          ")}
        </ul>
      </div>
    </section>`;
  }).join("\n");

  const main = `
    <section class="hero hero-sub scn-hero" id="hero" aria-label="Главное">
      <div class="wrap">
        ${crumbsHtml([{ name: "Домофон в Home Assistant", href: "../" }, { name: "Сценарии" }])}
        <h1>${HUB_H1} <span class="nobr">в&nbsp;Home Assistant</span></h1>
        <p class="lead">Автоматизации и панели для интеграции «${BRANDS}». Откройте сценарий, скопируйте код и замените имена устройств на свои.</p>
      </div>
    </section>
${groups}
`;

  return shell({
    root: "../",
    path: SCENARIOS_PATH,
    title: HUB_TITLE,
    description: HUB_DESCRIPTION,
    ogTitle: HUB_H1,
    jsonLd: hubJsonLd(),
    main,
  });
}

/* ---------------- Статичный список в секции «Готовые сценарии» ---------------- */

/**
 * Список сценариев со ссылками на их страницы — в HTML главной и страниц
 * операторов. Его видят поисковики и посетители без JS; остров заменяет его
 * интерактивной библиотекой. Порядок — тот же, что у острова.
 */
export function renderScenarioList(html: string): string {
  if (!html.includes(SCENARIO_LIST_MARKER)) return html;
  const match = html.match(/<div class="auto-rows" id="auto-rows"([^>]*)>\s*<!-- eg:scenario-list -->/);
  const attrs = match?.[1] ?? "";
  const base = attrs.match(/\bdata-scenarios="([^"]+)"/)?.[1];
  if (!match || !base) {
    throw new Error(
      `Сценарии: метка ${SCENARIO_LIST_MARKER} должна стоять в <div class="auto-rows" id="auto-rows" data-scenarios="…">`,
    );
  }
  const first = attrs.match(/\bdata-first="([^"]+)"/)?.[1];
  const items = orderRecipes(AUTOMATIONS, first)
    .map(
      (r) =>
        `<li><a href="${base}${r.id}/">${recipeIconHtml(r.id)}<span>${esc(r.title)}</span></a></li>`,
    )
    .join("");
  return html.replace(SCENARIO_LIST_MARKER, `<ul class="auto-static">${items}</ul>`);
}

/** Строки llms.txt: страница каждого сценария и его объяснение. */
export const scenarioLlmsList = (): string =>
  AUTOMATIONS.map((r) => `- [${r.seo}](${scenarioUrl(r)}): ${r.story}`).join("\n");

/* ---------------- Плагин ---------------- */

/** Разметка сгенерированной страницы по её пути от корня сайта. */
export function scenarioSource(path: string): string | undefined {
  if (path === SCENARIOS_PATH) return renderScenarioHub();
  const recipe = AUTOMATIONS.find((r) => `${SCENARIOS_PATH}${r.id}/` === path);
  return recipe ? renderScenarioPage(recipe) : undefined;
}

/** Минимум dev-сервера Vite, который нужен плагину. */
interface DevServer {
  middlewares: {
    use(
      fn: (
        req: { url?: string; originalUrl?: string },
        res: { setHeader(name: string, value: string): void; end(body: string): void },
        next: (err?: unknown) => void,
      ) => void,
    ): void;
  };
  transformIndexHtml(url: string, html: string, originalUrl?: string): Promise<string>;
}

/**
 * Плагин страниц сценариев. В сборке страницы — виртуальные входы Rollup
 * (`<root>/scenarios/<id>/index.html`): resolveId признаёт путь, load отдаёт
 * разметку, а Vite обрабатывает её как обычный HTML. На dev-сервере те же
 * страницы отдаёт middleware. Статичный список сценариев подставляет
 * transformIndexHtml — по метке в разметке.
 */
export const scenarioPages = () => {
  let root = "";
  const generated = new Map<string, string>();
  const pathOf = (id: string): string | undefined => generated.get(id.split("?")[0] ?? "");

  return {
    name: "eg-scenario-pages",
    enforce: "pre" as const,
    configResolved(config: { root: string }) {
      root = config.root.replace(/\/?$/, "/");
      generated.clear();
      for (const page of PAGES.filter((p) => p.generated)) {
        generated.set(`${root}${page.file}`, page.path);
      }
    },
    resolveId(id: string) {
      return pathOf(id) !== undefined ? id : null;
    },
    load(id: string) {
      const path = pathOf(id);
      return path === undefined ? null : scenarioSource(path) ?? null;
    },
    configureServer(server: DevServer) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split("?")[0] ?? "";
        const html = scenarioSource(url.replace(/^\//, ""));
        if (html === undefined) return next();
        server
          .transformIndexHtml(url, html, req.originalUrl)
          .then((out) => {
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(out);
          })
          .catch(next);
      });
    },
    transformIndexHtml(html: string) {
      return renderScenarioList(html);
    },
  };
};
