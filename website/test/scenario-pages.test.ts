// Страницы сценариев (seo/scenarios.ts): страница на каждый сценарий из
// данных и хаб, в сборке и в sitemap.xml; JSON-LD повторяет видимое; код
// сценария есть в HTML без JS; главная и страницы операторов ссылаются на
// каждую страницу статичным списком. Общие правила метаданных (canonical,
// уникальность title/description/H1) проверяет seo.test.ts для всех PAGES.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";
import { codeBlockHtml } from "../src/lib/code-markup";
import { orderRecipes } from "../src/lib/recipe-link";
import { PAGES, SCENARIOS_PATH, SITE_URL } from "../seo/config";
import { htmlToText } from "../seo/plugin";
import { moreScenarios, renderScenarioList, scenarioRequires } from "../seo/scenarios";
import { jsonLdBlocks, pageSource, readSite, renderPage } from "./render";

const decode = (html: string): string =>
  html
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

const byType = (html: string, type: string) =>
  jsonLdBlocks(html).filter((b) => b["@type"] === type);

const section = (html: string, id: string): string =>
  html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))?.[0] ?? "";

const hrefs = (html: string): string[] =>
  [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1] as string);

const resolve = (href: string, pagePath: string): string => {
  const url = new URL(href, `${SITE_URL}${pagePath}`);
  url.hash = "";
  return url.href;
};

const scenarioPath = (id: string) => `${SCENARIOS_PATH}${id}/`;

const pages = await Promise.all(
  AUTOMATIONS.map(async (recipe) => {
    const page = PAGES.find((p) => p.path === scenarioPath(recipe.id));
    const html = page ? await renderPage(await pageSource(page)) : "";
    return { recipe, page, html };
  }),
);
const hubPage = PAGES.find((p) => p.path === SCENARIOS_PATH);
const hub = hubPage ? await renderPage(await pageSource(hubPage)) : "";

describe("блок кода: стили", () => {
  const css = readSite("src/styles/site.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = (selector: RegExp) =>
    [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => selector.test(m[1] ?? "")).map((m) => m[2] ?? "");

  // Высоту кода ограничивает только свёрнутое превью (класс от скрипта):
  // без JS и на странице сценария код виден целиком, без внутренней прокрутки.
  it("max-height у кода — только у свёрнутого превью", () => {
    const limited = [...css.matchAll(/([^{}]+)\{[^}]*max-height[^}]*\}/g)]
      .map((m) => (m[1] ?? "").trim())
      .filter((selector) => /\b(pre|code)\b|\.code-block|\.cl\b/.test(selector));
    expect(limited).toEqual([".code-block.is-folded pre"]);
  });

  // Маркер переноса — декор: псевдоэлемент без текста, его нет в
  // textContent и копировании (это проверяет islands-dom.test.ts).
  it("маркер переноса — псевдоэлемент без текста", () => {
    const marker = rules(/\.cl::(after|before)/);
    expect(marker).toHaveLength(1);
    expect(marker[0]).toMatch(/content: '';/);
    expect(marker[0]).toMatch(/user-select: none/);
    expect(marker[0]).toMatch(/pointer-events: none/);
  });

  it("после копирования иконка меняется на галочку; «Скопировано» только для скринридера", () => {
    expect(rules(/^\s*\.ic-check, \.ok \.ic-copy\s*$/).join()).toMatch(/display: none/);
    expect(rules(/^\s*\.ok \.ic-check\s*$/).join()).toMatch(/display: block/);
    expect(rules(/^\s*\.code-live\s*$/).join()).toMatch(/clip-path: inset\(50%\)/);
  });

  it("кнопка копирования — не меньше 40×40, на телефоне 44×44", () => {
    const sizes = rules(/^\s*\.code-btn\s*$/).map((r) => [r.match(/width: (\d+)px/)?.[1], r.match(/height: (\d+)px/)?.[1]]);
    expect(sizes).toEqual([["40", "40"], ["44", "44"]]);
  });

  it("с JS код переносится: горизонтальной прокрутки нет", () => {
    expect(rules(/^\s*\.code-block\.is-ready pre\s*$/).join()).toMatch(/white-space: pre-wrap/);
    expect(rules(/^\s*\.code-block\.is-ready code\s*$/).join()).toMatch(/overflow-wrap: anywhere/);
  });
});

describe("состав", () => {
  it("на каждый сценарий — страница, плюс хаб; лишних нет", () => {
    const generated = PAGES.filter((p) => p.generated).map((p) => p.path).sort();
    const expected = [SCENARIOS_PATH, ...AUTOMATIONS.map((r) => scenarioPath(r.id))].sort();
    expect(generated).toEqual(expected);
  });

  it("заголовки страниц сценариев уникальны", () => {
    const seo = AUTOMATIONS.map((r) => r.seo);
    expect(new Set(seo).size).toBe(seo.length);
  });
});

describe.each(pages)("страница $recipe.id", ({ recipe, page, html }) => {
  // Длину title и description проверяет seo.test.ts: бренды не всегда
  // помещаются в title, поэтому они обязательны в description.
  it("title — запрос и Home Assistant, description — с брендами", () => {
    const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
    const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "");

    expect(page).toBeDefined();
    expect(title.startsWith(`${recipe.seo} — `)).toBe(true);
    expect(title).toMatch(/Home Assistant$/);
    expect(description).toMatch(/Home Assistant/);
    expect(description).toMatch(/Дом\.ру/);
    expect(description).toMatch(/Электронн/);
  });

  it("H1 — заголовок сценария, под ним его объяснение", () => {
    expect(htmlToText(html.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? "")).toBe(recipe.seo);
    expect(decode(html.match(/<p class="lead">([^<]*)<\/p>/)?.[1] ?? "")).toBe(recipe.story);
  });

  it("код сценария — в HTML целиком, без JS", () => {
    const block = html.match(/<div class="code-block"[\s\S]*?<\/pre><\/div>/)?.[0] ?? "";
    expect(block).toBe(codeBlockHtml(recipe.yaml, recipe.id));
    expect(decode(block.match(/<pre><code>([\s\S]*?)<\/code><\/pre>/)?.[1] ?? "")).toBe(recipe.yaml);
    // Свёрнутость и перенос включает скрипт; кнопка копирования без JS не работала бы.
    expect(block).not.toMatch(/is-folded|is-ready|code-more/);
    const buttons = block.match(/<button[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(1);
    for (const button of buttons) expect(button).toMatch(/ hidden>$/);
  });

  it("«Понадобится» — список, интеграция первой", () => {
    const list = html.match(/<ul class="scn-list">([\s\S]*?)<\/ul>/)?.[1] ?? "";
    const items = [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => htmlToText(m[1] ?? ""));
    const expected = scenarioRequires(recipe);

    expect(expected.slice(1)).toEqual(recipe.requires);
    expect(items).toHaveLength(expected.length);
    items.forEach((item, i) => expect(item.startsWith(expected[i] ?? "")).toBe(true));
  });

  it("сущности из данных перечислены", () => {
    const list = html.match(/<ul class="scn-ents">([\s\S]*?)<\/ul>/)?.[1] ?? "";
    expect([...list.matchAll(/<code>([^<]*)<\/code>/g)].map((m) => m[1])).toEqual(recipe.entities);
    // Без JS — чипы и заготовки в коде; поля подстановки строит скрипт страницы.
    expect(html).not.toMatch(/<input\b|<textarea\b|ent-fill|<mark\b/);
    expect(decode(section(html, "code"))).toContain(recipe.entities[0]);
  });

  it("JSON-LD повторяет видимое: цепочка, статья и код", () => {
    const [crumbs, ...moreCrumbs] = byType(html, "BreadcrumbList");
    const [article, ...moreArticles] = byType(html, "TechArticle");
    const items = crumbs?.itemListElement as { name: string; item: string; position: number }[];
    const visibleCrumbs = [
      ...(html.match(/<nav class="crumbs"[\s\S]*?<\/nav>/)?.[0] ?? "").matchAll(/<li>([\s\S]*?)<\/li>/g),
    ].map((m) => htmlToText(m[1] ?? ""));

    expect(moreCrumbs).toHaveLength(0);
    expect(moreArticles).toHaveLength(0);
    expect(items.map((i) => i.item)).toEqual([
      SITE_URL,
      `${SITE_URL}${SCENARIOS_PATH}`,
      `${SITE_URL}${scenarioPath(recipe.id)}`,
    ]);
    expect(items.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(items.map((i) => i.name)).toEqual(visibleCrumbs);

    expect(article).toMatchObject({
      headline: recipe.seo,
      description: recipe.story,
      url: `${SITE_URL}${scenarioPath(recipe.id)}`,
      dependencies: scenarioRequires(recipe).join("; "),
      hasPart: { "@type": "SoftwareSourceCode", programmingLanguage: "YAML", text: recipe.yaml },
    });
    expect(article?.about).toMatchObject({ "@type": "SoftwareApplication", url: SITE_URL });
  });

  it("ссылки на операторов, установку, хаб и другие сценарии", () => {
    const links = hrefs(html).map((href) => resolve(href, scenarioPath(recipe.id)));
    expect(links).toEqual(
      expect.arrayContaining([
        `${SITE_URL}domru/`,
        `${SITE_URL}elektronny-gorod/`,
        SITE_URL,
        `${SITE_URL}${SCENARIOS_PATH}`,
      ]),
    );
    const more = hrefs(section(html, "more"))
      .map((href) => resolve(href, scenarioPath(recipe.id)))
      .filter((url) => url !== `${SITE_URL}${SCENARIOS_PATH}`);
    expect(more).toEqual(moreScenarios(recipe).map((r) => `${SITE_URL}${scenarioPath(r.id)}`));
    expect(more).not.toContain(`${SITE_URL}${scenarioPath(recipe.id)}`);
  });
});

describe("«Другие сценарии»", () => {
  it("на каждую страницу ведёт хотя бы одна другая", () => {
    const linked = new Set(AUTOMATIONS.flatMap((r) => moreScenarios(r).map((m) => m.id)));
    expect([...linked].sort()).toEqual(AUTOMATIONS.map((r) => r.id).sort());
  });
});

describe("хаб", () => {
  const cards = [...hub.matchAll(/<a class="scn-card" href="([^"]+)">([\s\S]*?)<\/a>/g)].map((m) => ({
    url: resolve(m[1] ?? "", SCENARIOS_PATH),
    title: htmlToText(m[2]?.match(/<span class="scn-card-t">([\s\S]*?)<\/span>/)?.[1] ?? ""),
  }));
  const scenarioUrls = AUTOMATIONS.map((r) => `${SITE_URL}${scenarioPath(r.id)}`);

  it("ссылается на все сценарии, по разу", () => {
    expect(cards.map((c) => c.url)).toEqual(scenarioUrls);
  });

  it("ItemList повторяет видимый список", () => {
    const [collection] = byType(hub, "CollectionPage");
    const list = (collection?.mainEntity as { itemListElement: { name: string; url: string; position: number }[] })
      .itemListElement;

    expect(list.map((i) => i.url)).toEqual(cards.map((c) => c.url));
    expect(list.map((i) => i.name)).toEqual(cards.map((c) => c.title));
    expect(list.map((i) => i.position)).toEqual(list.map((_, i) => i + 1));
    expect(byType(hub, "BreadcrumbList")[0]?.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Домофон в Home Assistant", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Сценарии", item: `${SITE_URL}${SCENARIOS_PATH}` },
    ]);
  });
});

describe("статичный список в «Готовых сценариях»", () => {
  it.each([
    { file: "index.html", path: "", first: undefined },
    { file: "domru/index.html", path: "domru/", first: "yandex-station" },
    { file: "elektronny-gorod/index.html", path: "elektronny-gorod/", first: "yandex-station" },
  ])("$file: все сценарии со ссылками, в порядке острова", async ({ file, path, first }) => {
    const html = await renderPage(readSite(file));
    const list = html.match(/<ul class="auto-static">([\s\S]*?)<\/ul>/)?.[1] ?? "";
    const links = hrefs(list).map((href) => resolve(href, path));

    expect(links).toEqual(
      orderRecipes(AUTOMATIONS, first).map((r) => `${SITE_URL}${scenarioPath(r.id)}`),
    );
    expect(html).not.toContain("eg:scenario-list");
    // Ссылка на хаб — рядом со списком, не только в подвале.
    expect(hrefs(section(html, "automations")).map((h) => resolve(h, path))).toContain(
      `${SITE_URL}${SCENARIOS_PATH}`,
    );
  });

  it("метка вне списка с data-scenarios роняет сборку", () => {
    expect(() => renderScenarioList('<div class="auto-rows" id="auto-rows"><!-- eg:scenario-list --></div>')).toThrow(
      /data-scenarios/,
    );
    expect(() => renderScenarioList("<p><!-- eg:scenario-list --></p>")).toThrow(/data-scenarios/);
  });
});

describe("сборка", () => {
  const siteRoot = fileURLToPath(new URL("../", import.meta.url));
  let outDir = "";
  const read = (relative: string) => readFileSync(join(outDir, relative), "utf8");

  beforeAll(async () => {
    outDir = mkdtempSync(join(tmpdir(), "eg-site-"));
    const { build } = await import("vite");
    await build({
      root: siteRoot,
      configFile: join(siteRoot, "vite.config.ts"),
      logLevel: "silent",
      build: { outDir, emptyOutDir: true },
    });
  }, 120_000);

  afterAll(() => {
    if (outDir) rmSync(outDir, { recursive: true, force: true });
  });

  it("каждая страница сценария и хаб — в dist и в sitemap.xml", () => {
    const sitemap = read("sitemap.xml");
    for (const page of PAGES.filter((p) => p.generated)) {
      expect(() => read(page.file), page.file).not.toThrow();
      expect(sitemap).toContain(`<loc>${SITE_URL}${page.path}</loc>`);
    }
  });

  it.each(AUTOMATIONS.map((r) => r.id))("%s: лёгкая страница, код в HTML", (id) => {
    const recipe = AUTOMATIONS.find((r) => r.id === id);
    const html = read(`${SCENARIOS_PATH}${id}/index.html`);
    const code = html.match(/<pre><code>([\s\S]*?)<\/code><\/pre>/)?.[1] ?? "";
    const scripts = [...html.matchAll(/<(?:script[^>]*\bsrc|link rel="modulepreload"[^>]*\bhref)="([^"]+)"/g)].map(
      (m) => m[1] as string,
    );

    expect(decode(code)).toBe(recipe?.yaml);
    expect(html).not.toMatch(/%[A-Z][A-Z0-9_]*%/);
    expect(scripts.some((s) => s.includes("scenario-page"))).toBe(true);
    // Ни острова сценариев, ни бандла карточки вызова, ни демо главной.
    for (const heavy of ["automations", "eg-intercom-call-card", "main-"]) {
      expect(scripts.filter((s) => s.includes(heavy)), heavy).toEqual([]);
    }
  });

  it("llms.txt ссылается на страницу каждого сценария", () => {
    const llms = read("llms.txt");
    for (const recipe of AUTOMATIONS) {
      expect(llms).toContain(`](${SITE_URL}${scenarioPath(recipe.id)})`);
    }
  });
});
