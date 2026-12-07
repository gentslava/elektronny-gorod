// Поисковая разметка: у каждой страницы свои title/description/H1/canonical,
// JSON-LD разбирается и повторяет видимый FAQ, sitemap.xml перечисляет ровно
// страницы сборки, коды верификации выводятся только заданными, а предпросмотр
// PR закрыт от индексации и в остальном совпадает с production.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";
import { project } from "../src/data/project";
import { DESCRIPTION_MAX, PAGES, SCENARIOS_PATH, SITE_URL, TITLE_MAX, VERIFICATION } from "../seo/config";

/** Пределы из docs/seo.md — литералами: тест не должен верить константам, которые проверяет. */
const TITLE_LIMIT = 70;
const DESCRIPTION_LIMIT = 180;
import { extractFaq, htmlToText, seo } from "../seo/plugin";
import {
  configPlugins,
  findPlugin,
  jsonLdBlocks,
  pageSource,
  readSite,
  renderPage,
} from "./render";

const rendered = await Promise.all(
  PAGES.map(async (page) => {
    const source = await pageSource(page);
    return { page, source, html: await renderPage(source) };
  }),
);
/** Страницы сценариев (хаб и сами сценарии) — собираются из данных. */
const isScenario = (path: string) => path.startsWith(SCENARIOS_PATH);
/** Страницы с разделом «Вопросы»: главная и операторы. */
const withFaq = rendered.filter(({ page }) => !isScenario(page.path));

const one = (html: string, re: RegExp): string => {
  const all = [...html.matchAll(re)].map((m) => m[1] ?? "");
  expect(all, `ожидался ровно один ${re}`).toHaveLength(1);
  return all[0] as string;
};

const meta = (html: string, attr: string, key: string) =>
  one(html, new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`, "g"));

const byType = (html: string, type: string) =>
  jsonLdBlocks(html).filter((b) => b["@type"] === type);

describe("метаданные страниц", () => {
  it.each(rendered)("$page.file: canonical и og:url — свои", ({ page, html }) => {
    const url = `${SITE_URL}${page.path}`;
    expect(one(html, /<link rel="canonical" href="([^"]*)"/g)).toBe(url);
    expect(meta(html, "property", "og:url")).toBe(url);
    expect(meta(html, "property", "og:image")).toBe(`${SITE_URL}og.jpg`);
  });

  it("title, description, H1 и canonical уникальны", () => {
    for (const read of [
      (h: string) => one(h, /<title>([^<]*)<\/title>/g),
      (h: string) => meta(h, "name", "description"),
      (h: string) => htmlToText(one(h, /<h1>([\s\S]*?)<\/h1>/g)),
      (h: string) => one(h, /<link rel="canonical" href="([^"]*)"/g),
    ]) {
      const values = rendered.map(({ html }) => read(html));
      expect(new Set(values).size).toBe(values.length);
    }
  });

  // Длиннее поисковики обрезают сниппет на полуслове (docs/seo.md).
  it("пределы генератора — из docs/seo.md", () => {
    expect(TITLE_MAX).toBe(TITLE_LIMIT);
    expect(DESCRIPTION_MAX).toBe(DESCRIPTION_LIMIT);
  });

  it.each(rendered)("$page.file: title и description — в пределах длины", ({ html }) => {
    expect(htmlToText(one(html, /<title>([^<]*)<\/title>/g)).length).toBeLessThanOrEqual(TITLE_LIMIT);
    expect(htmlToText(meta(html, "name", "description")).length).toBeLessThanOrEqual(DESCRIPTION_LIMIT);
  });

  it.each(withFaq)("$page.file: в title и H1 есть ключ страницы", ({ page, html }) => {
    const title = one(html, /<title>([^<]*)<\/title>/g);
    const h1 = htmlToText(one(html, /<h1>([\s\S]*?)<\/h1>/g));
    const key =
      page.path === "domru/"
        ? /Дом\.ру/
        : page.path === "elektronny-gorod/"
          ? /Электронн/
          : /Дом\.ру[\s\S]*Электронн/;

    for (const text of [title, h1]) {
      expect(text).toMatch(/Home Assistant/);
      expect(text).toMatch(key);
    }
  });

  it.each(rendered)("$page.file: плейсхолдеров не осталось", ({ html }) => {
    expect(html).not.toMatch(/%[A-Z][A-Z0-9_]*%/);
  });
});

describe("JSON-LD", () => {
  it.each(rendered)("$page.file: SoftwareApplication с текущей версией", ({ html }) => {
    const [app, ...rest] = byType(html, "SoftwareApplication");
    expect(rest).toHaveLength(0);
    expect(app).toMatchObject({
      softwareVersion: project.version,
      operatingSystem: `Home Assistant ${project.minHomeAssistant}+`,
      url: SITE_URL,
    });
    expect(app?.alternateName).toEqual(
      expect.arrayContaining([expect.stringMatching(/Умный Дом\.ру/)]),
    );
    expect(app?.featureList).toEqual(expect.any(Array));
    for (const shot of app?.screenshot as string[]) {
      expect(shot.startsWith(SITE_URL)).toBe(true);
    }
  });

  it.each(withFaq)("$page.file: FAQPage повторяет видимые вопросы", ({ source, html }) => {
    // Видимые вопросы читаются из исходника отдельно от плагина: так тест
    // ловит и потерю вопроса трансформацией, и её ручное дублирование.
    // Вопрос — голый <details>; блоки с class (сценарии, «Не работает») — нет.
    const visible = [...source.matchAll(/<details>\s*<summary>([\s\S]*?)<\/summary>/g)].map(
      (m) => htmlToText(m[1] ?? ""),
    );
    const [faq, ...rest] = byType(html, "FAQPage");
    const questions = (
      faq?.mainEntity as { name: string; acceptedAnswer: { text: string } }[]
    ).map((q) => q.name);

    expect(rest).toHaveLength(0);
    expect(visible.length).toBeGreaterThanOrEqual(5);
    expect(questions).toEqual(visible);
    for (const q of faq?.mainEntity as { acceptedAnswer: { text: string } }[]) {
      expect(q.acceptedAnswer.text.length).toBeGreaterThan(40);
      expect(q.acceptedAnswer.text).not.toMatch(/<|&[a-z]+;/);
    }
    // JSON-LD FAQ руками в исходник не пишется — только генерируется.
    expect(source).not.toContain('"FAQPage"');
  });

  it("ответ FAQ в JSON-LD — видимый текст ответа", async () => {
    const html = (await renderPage(`<html><head></head><body>
      <details>
        <summary>Можно ли открыть&nbsp;дверь?</summary>
        <div class="faq-a"><p>Да: сущность <code>lock</code>, см.
          <a href="#x">инструкцию</a>.</p></div>
      </details></body></html>`));
    const [faq] = byType(html, "FAQPage");

    expect(faq?.mainEntity).toEqual([
      {
        "@type": "Question",
        name: "Можно ли открыть дверь?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Да: сущность lock, см. инструкцию.",
        },
      },
    ]);
  });

  it("<details> вне разметки FAQ роняет сборку, а не теряется молча", () => {
    const hook = seo().transformIndexHtml as (html: string) => string;
    expect(() =>
      hook("<head></head><details><summary>Вопрос</summary><p>ответ</p></details>"),
    ).toThrow(/FAQ/);
  });

  it.each(["<details open>", '<details id="q1">', '<details class="faq">'])(
    "вопрос FAQ в %s роняет сборку, а не выпадает из JSON-LD молча",
    (open) => {
      const html = `<details><summary>Первый</summary><div class="faq-a"><p>Ответ</p></div></details>
        ${open}<summary>Второй</summary><div class="faq-a"><p>Ответ</p></div></details>`;
      expect(() => extractFaq(html)).toThrow(/FAQ/);
    },
  );

  it("раскрывающиеся блоки с class не попадают в FAQ", () => {
    const html = `<details><summary>Вопрос</summary><div class="faq-a"><p>Ответ</p></div></details>
      <details class="row notworking"><summary>Не работает</summary><div class="body"><p>шаги</p></div></details>`;
    expect(extractFaq(html)).toEqual([{ question: "Вопрос", answer: "Ответ" }]);
  });

  it.each(withFaq.filter(({ page }) => page.path))(
    "$page.file: BreadcrumbList ведёт с главной на эту страницу",
    ({ page, html }) => {
      const [crumbs] = byType(html, "BreadcrumbList");
      const items = crumbs?.itemListElement as { item: string; position: number }[];

      expect(items.map((i) => i.item)).toEqual([SITE_URL, `${SITE_URL}${page.path}`]);
      expect(items.map((i) => i.position)).toEqual([1, 2]);
    },
  );
});

describe("состав страниц", () => {
  // Входы сборки и sitemap строятся из PAGES, поэтому сверять их друг с
  // другом тавтологично: страница, забытая в PAGES, пропадёт из обоих сразу.
  // Внешние якоря — файлы на диске и ссылки, которые на страницы ведут.
  const siteRoot = fileURLToPath(new URL("../", import.meta.url));
  const pageUrls = new Set(PAGES.map((p) => `${SITE_URL}${p.path}`));

  const SKIP = new Set(["node_modules", "dist", "public"]);
  const indexFiles = (dir = ""): string[] =>
    readdirSync(`${siteRoot}${dir}`, { withFileTypes: true }).flatMap((e) => {
      if (e.isDirectory()) {
        return SKIP.has(e.name) || e.name.startsWith(".")
          ? []
          : indexFiles(`${dir}${e.name}/`);
      }
      return e.name === "index.html" ? [`${dir}${e.name}`] : [];
    });

  // Сгенерированных страниц на диске нет: файл с тем же путём плагин молча
  // подменил бы своей разметкой — равенство списков ловит и это.
  it("каждый index.html сайта перечислен в PAGES", () => {
    const onDisk = PAGES.filter((p) => !p.generated).map((p) => p.file);
    expect(indexFiles().sort()).toEqual(onDisk.sort());
  });

  it.each(rendered)("$page.file: ссылки на страницы сайта ведут на PAGES", ({ page, html }) => {
    const base = `${SITE_URL}${page.path}`;
    const internal = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)]
      .map((m) => m[1] as string)
      .filter((href) => !/^(mailto:|tel:|#)/.test(href))
      // Относительная ссылка — всегда своя; абсолютная своя, если ведёт на SITE_URL.
      .filter((href) => !/^https?:/.test(href) || href.startsWith(SITE_URL))
      .map((href) => {
        const url = new URL(href, base);
        url.hash = "";
        return url.href;
      });

    expect(internal.length).toBeGreaterThan(0);
    for (const url of internal) expect(pageUrls, url).toContain(url);
  });

  it("главная ссылается на каждую страницу", () => {
    const main = rendered.find(({ page }) => page.path === "")?.html ?? "";
    for (const page of PAGES.filter((p) => p.path)) {
      expect(main).toContain(`href="./${page.path}"`);
    }
  });

  it("ссылки llms.txt на сайт ведут на PAGES", () => {
    const llms = readSite("seo/llms.txt").replaceAll("%SITE_URL%", SITE_URL);
    const links = [...llms.matchAll(/\]\((https?:[^)]+)\)/g)]
      .map((m) => m[1] as string)
      .filter((url) => url.startsWith(SITE_URL));

    expect(links.length).toBeGreaterThan(0);
    for (const url of links) expect(pageUrls, url).toContain(url);
  });
});

describe("sitemap.xml и llms.txt", () => {
  const emitted = async (options?: Parameters<typeof seo>[0]) => {
    const files: Record<string, string> = {};
    const plugin = options ? seo(options) : await findPlugin("eg-seo");
    const hook = plugin?.generateBundle as unknown as (this: unknown) => void;
    hook.call({
      emitFile: (f: { fileName: string; source: string }) => {
        files[f.fileName] = f.source;
      },
    });
    return files;
  };

  it("sitemap перечисляет ровно входы сборки", async () => {
    const config = (await import("../vite.config")).default as {
      build?: { rollupOptions?: { input?: Record<string, string> } };
    };
    const input = Object.values(config.build?.rollupOptions?.input ?? {});
    const siteRoot = fileURLToPath(new URL("../", import.meta.url));
    const expected = input
      .map((abs) => abs.slice(siteRoot.length).replace(/index\.html$/, ""))
      .map((path) => `${SITE_URL}${path}`)
      .sort();

    const sitemap = (await emitted())["sitemap.xml"] ?? "";
    const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]).sort();

    expect(input).toHaveLength(PAGES.length);
    expect(locs).toEqual(expected);
    expect(sitemap).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  });

  it("lastmod — дата сборки", async () => {
    const files = await emitted({ buildDate: new Date("2027-03-04T10:00:00Z") });
    const lastmods = [...(files["sitemap.xml"] ?? "").matchAll(/<lastmod>([^<]*)</g)];

    expect(lastmods).toHaveLength(PAGES.length);
    for (const m of lastmods) expect(m[1]).toBe("2027-03-04");
  });

  it("файлы верификации из public/ в sitemap не попадают", async () => {
    const verificationFiles = readdirSync(
      fileURLToPath(new URL("../public/", import.meta.url)),
    ).filter((f) => /^(google[0-9a-f]+|yandex_[0-9a-f]+)\.html$/.test(f));
    const sitemap = (await emitted())["sitemap.xml"] ?? "";

    // Файл Google лежит в public/ как подтверждение прав — он должен быть.
    expect(verificationFiles.length).toBeGreaterThan(0);
    for (const f of verificationFiles) expect(sitemap).not.toContain(f);
    expect(sitemap).not.toMatch(/google[0-9a-f]+\.html|yandex_[0-9a-f]+\.html/);
  });

  it("llms.txt ссылается на все страницы и без плейсхолдеров", async () => {
    const llms = (await emitted())["llms.txt"] ?? "";

    for (const page of PAGES) expect(llms).toContain(`(${SITE_URL}${page.path})`);
    expect(llms).toContain("README");
    expect(llms).toContain("/releases");
    expect(llms).not.toMatch(/%[A-Z][A-Z0-9_]*%/);
  });
});

describe("верификация поисковиков", () => {
  const head = (html: string) => html.slice(0, html.indexOf("</head>"));
  const page = readSite("index.html");

  it("пустой код — тега нет", () => {
    const hook = seo({ verification: { google: "", yandex: " " } })
      .transformIndexHtml as (html: string) => string;
    const out = head(hook(page));

    expect(out).not.toContain("google-site-verification");
    expect(out).not.toContain("yandex-verification");
  });

  it("заданный код — тег в <head>", () => {
    const hook = seo({ verification: { google: "g-code", yandex: "y-code" } })
      .transformIndexHtml as (html: string) => string;
    const out = head(hook(page));

    expect(out).toContain('<meta name="google-site-verification" content="g-code" />');
    expect(out).toContain('<meta name="yandex-verification" content="y-code" />');
  });

  it("сборка выводит теги ровно по константам seo/config.ts", () => {
    const html = head(rendered[0]?.html ?? "");

    expect(html.includes("google-site-verification")).toBe(Boolean(VERIFICATION.google));
    expect(html.includes("yandex-verification")).toBe(Boolean(VERIFICATION.yandex));
  });
});

describe("предпросмотр PR", () => {
  // Ожидаемый тег записан здесь, а не взят из плагина: иначе правка значения
  // в плагине (скажем, на index, follow) прошла бы тесты незамеченной.
  const NOINDEX = '<meta name="robots" content="noindex, nofollow" />';
  type Hook = (html: string) => string;
  const transform = (options: Parameters<typeof seo>[0]) =>
    seo(options).transformIndexHtml as Hook;

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each(rendered)("$page.file: production-сборка без запрета индексации", ({ html }) => {
    expect(html).not.toContain('name="robots"');
  });

  it.each(rendered)("$page.file: предпросмотр — production плюс noindex в <head>", ({ source }) => {
    const production = transform({})(source);
    const preview = transform({ preview: true })(source);

    expect(preview.split(NOINDEX)).toHaveLength(2);
    expect(preview.indexOf(NOINDEX)).toBeLessThan(preview.indexOf("</head>"));
    expect(preview.replace(`${NOINDEX}\n`, "")).toBe(production);
  });

  it("флаг SITE_PREVIEW=1 включает предпросмотр в vite.config", async () => {
    const page = readSite("index.html");
    vi.stubEnv("SITE_PREVIEW", "1");
    vi.resetModules();
    expect(await renderPage(page)).toContain(NOINDEX);

    vi.stubEnv("SITE_PREVIEW", "");
    vi.resetModules();
    expect(await renderPage(page)).not.toContain(NOINDEX);
  });
});

describe("тексты", () => {
  // Звонки глушат только оба переключателя: «Без звонков с домофона» доступен,
  // пока включён «Не беспокоить» (switch.py, api-reference). Обещание тишины
  // с одним «Не беспокоить» вводит в заблуждение.
  const SILENCE = /не (придут|приходят|присылает|приходит)/;
  const paragraphs = [
    ...rendered.flatMap(({ page, html }) => [
      // Плитка возможности: заголовок и текст читаются вместе.
      ...[...html.matchAll(/<h3>([^<]*)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => `${m[1]} ${m[2]}`),
      ...[...html.matchAll(/<(p|dd|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2] ?? ""),
    ].map((text) => ({ name: page.file, text: htmlToText(text) }))),
    ...AUTOMATIONS.map((r) => ({ name: r.id, text: r.story })),
  ].filter(({ text }) => text.includes("«Не беспокоить»") && SILENCE.test(text));

  it("обещание тишины называет оба переключателя «Не беспокоить»", () => {
    expect(paragraphs.length).toBeGreaterThan(3);
    for (const { name, text } of paragraphs) expect(text, name).toContain("«Без звонков с домофона»");
  });
});

describe("приглашение в дом", () => {
  // С A-156 приглашение работает у обоих операторов: страницы операторов
  // показывают одну и ту же плитку, и нигде не осталось оговорки, что оно
  // только для Электронного города.
  const operatorPages = rendered.filter(({ page }) => ["domru/", "elektronny-gorod/"].includes(page.path));
  const ONLY_EG = /только для (Электронного города|ЭГ)/i;

  it("страницы обоих операторов на месте", () => {
    expect(operatorPages.map(({ page }) => page.path).sort()).toEqual(["domru/", "elektronny-gorod/"]);
  });

  it.each(operatorPages)("$page.file: есть плитка и вопрос о приглашении", ({ html }) => {
    expect(html).toContain("<h3>Приглашение в дом</h3>");
    expect(html).toContain("<summary>Как пригласить родственника через Home Assistant?</summary>");
    expect(html).toContain("create_home_invite");
  });

  it("нигде нет оговорки, что приглашение только для Электронного города", () => {
    const texts = [
      ...rendered.map(({ page, html }) => ({ name: page.file, text: htmlToText(html) })),
      { name: "seo/llms.txt", text: readSite("seo/llms.txt") },
      { name: "seo/config.ts", text: readSite("seo/config.ts") },
    ];
    for (const { name, text } of texts) {
      for (const sentence of text.split(/(?<=[.!?])\s+|\n/)) {
        if (/приглашени/i.test(sentence)) expect(sentence, name).not.toMatch(ONLY_EG);
      }
    }
  });
});

describe("приватность", () => {
  // Только видимый текст и llms.txt: в атрибутах живут ссылки вроде ЮMoney,
  // а домены операторов (2090000.ru) похожи на номер, но номером не являются.
  const texts = [
    ...rendered.map(({ page, source }) => ({
      name: page.file,
      text: htmlToText(source.replace(/<script[\s\S]*?<\/script>/g, "")),
    })),
    { name: "seo/llms.txt", text: readSite("seo/llms.txt") },
  ].map(({ name, text }) => ({
    name,
    text: text.replace(/\b[\w.-]+\.(ru|com|io|org)\b\S*/g, " "),
  }));

  it.each(texts)("$name: нет телефонов, адресов и номеров договоров", ({ text }) => {
    expect(text).not.toMatch(/\+7[\s(-]*\d/);
    expect(text).not.toMatch(/\b8[\s(-]*\d{3}[\s)-]*\d{3}/);
    expect(text).not.toMatch(/\b\d{6,}\b/);
    expect(text).not.toMatch(/\b(кв|д)\.\s*\d/);
    // Единственный допустимый адрес — демо-плейсхолдер карточки вызова.
    expect(text.replace(/ул\. Примерная/g, "")).not.toMatch(/\bул\.\s*[А-ЯЁ]/);
    expect(text).not.toMatch(/(account|place)_\d/);
  });

  it("оба плагина разметки подключены в vite.config", async () => {
    expect((await configPlugins()).map((p) => p.name)).toEqual(
      expect.arrayContaining(["eg-seo", "eg-version-placeholders"]),
    );
  });
});
