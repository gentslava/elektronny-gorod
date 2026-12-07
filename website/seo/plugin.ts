// Vite-плагин поисковой разметки. Делает при сборке то, что руками
// расходится: JSON-LD приложения и FAQ на каждой странице, теги верификации,
// sitemap.xml и llms.txt, а в сборке предпросмотра PR — запрет индексации.
// Плейсхолдеры версий (`%APP_VERSION%`, `%MIN_HA%`)
// он оставляет плагину версий, который стоит в конфиге следующим.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  PAGES,
  SITE_URL,
  SOFTWARE_APPLICATION,
  VERIFICATION,
  type SitePage,
  type SiteVerification,
} from "./config";
import { scenarioLlmsList } from "./scenarios";

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface SeoOptions {
  siteUrl?: string;
  pages?: readonly SitePage[];
  verification?: SiteVerification;
  /** Дата для `lastmod`; по умолчанию — день сборки. */
  buildDate?: Date;
  /**
   * Сборка предпросмотра PR (`pr-preview/pr-N/`): каждая страница получает
   * `noindex, nofollow`, чтобы копия не спорила с сайтом в выдаче. Остальная
   * разметка, включая canonical на основной адрес, не меняется.
   */
  preview?: boolean;
}

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&laquo;": "«",
  "&raquo;": "»",
  "&mdash;": "—",
  "&ndash;": "–",
};

/** Видимый текст фрагмента разметки: без тегов, сущностей и лишних пробелов. */
export function htmlToText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? e)
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?»)])/g, "$1")
    .replace(/([«(])\s+/g, "$1")
    .trim();
}

const FAQ_ITEM =
  /<details>\s*<summary>([\s\S]*?)<\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g;

/**
 * Вопросы и ответы из видимых `<details>` страницы. Видимый FAQ — единственный
 * источник: JSON-LD повторяет его при каждой сборке, а не правится рядом.
 * Вопрос FAQ — голый `<details>` без атрибутов; раскрывающиеся блоки сайта
 * (сценарии, «Не работает») всегда несут class и в FAQ не попадают. Голый
 * блок не по разметке FAQ и ответ faq-a в <details> с атрибутами роняют
 * сборку, а не пропадают молча.
 */
export function extractFaq(html: string): FaqEntry[] {
  const entries = [...html.matchAll(FAQ_ITEM)].map((m) => ({
    question: htmlToText(m[1] ?? ""),
    answer: htmlToText(m[2] ?? ""),
  }));
  const blocks = html.match(/<details>/g)?.length ?? 0;
  // Ответ FAQ в <details> с атрибутом (open, id, class) регулярка вопроса не
  // видит: без этой сверки вопрос молча выпал бы из JSON-LD.
  const answers = html.match(/<div class="faq-a">/g)?.length ?? 0;

  if (blocks !== entries.length || answers !== entries.length) {
    throw new Error(
      `FAQ: распознано ${entries.length} вопросов при ${blocks} голых <details> и ${answers} ответах faq-a. ` +
        'Вопрос FAQ — голый <details><summary>…</summary><div class="faq-a">…</div></details>, без атрибутов.',
    );
  }
  for (const e of entries) {
    if (!e.question || !e.answer) {
      throw new Error(`FAQ: пустой вопрос или ответ: «${e.question}»`);
    }
  }
  return entries;
}

export function faqJsonLd(entries: FaqEntry[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map((e) => ({
      "@type": "Question",
      name: e.question,
      acceptedAnswer: { "@type": "Answer", text: e.answer },
    })),
  };
}

/** `</script>` внутри строки закрыл бы блок раньше времени. */
function jsonLdScript(data: unknown): string {
  const json = JSON.stringify(data, null, 2).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">\n${json}\n</script>`;
}

const escapeAttr = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Пустой код — пустая строка: тег с пустым content хуже, чем никакого. */
export function verificationTags(codes: SiteVerification): string {
  const tags: string[] = [];
  if (codes.google.trim()) {
    tags.push(
      `<meta name="google-site-verification" content="${escapeAttr(codes.google.trim())}" />`,
    );
  }
  if (codes.yandex.trim()) {
    tags.push(
      `<meta name="yandex-verification" content="${escapeAttr(codes.yandex.trim())}" />`,
    );
  }
  return tags.join("\n");
}

/** Запрет индексации для предпросмотра PR. */
const PREVIEW_ROBOTS_TAG = '<meta name="robots" content="noindex, nofollow" />';

export const pageUrl = (siteUrl: string, page: SitePage) =>
  `${siteUrl}${page.path}`;

export function sitemapXml(
  siteUrl: string,
  pages: readonly SitePage[],
  date: Date,
): string {
  const lastmod = date.toISOString().slice(0, 10);
  const urls = pages
    .map(
      (p) =>
        `  <url>\n    <loc>${pageUrl(siteUrl, p)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

const LLMS_TEMPLATE = fileURLToPath(new URL("./llms.txt", import.meta.url));

/** llms.txt: шаблон seo/llms.txt и список страниц сценариев из данных. */
export function llmsTxt(siteUrl: string): string {
  return readFileSync(LLMS_TEMPLATE, "utf8")
    .replace("%SCENARIOS%", scenarioLlmsList())
    .replaceAll("%SITE_URL%", siteUrl);
}

export function renderSeoHead(
  html: string,
  siteUrl: string,
  verification: SiteVerification,
  preview = false,
): string {
  const blocks = [
    preview ? PREVIEW_ROBOTS_TAG : "",
    verificationTags(verification),
    jsonLdScript(SOFTWARE_APPLICATION),
  ];
  const faq = extractFaq(html);
  if (faq.length) blocks.push(jsonLdScript(faqJsonLd(faq)));

  if (!html.includes("</head>")) throw new Error("SEO: в странице нет </head>");

  const head = blocks.filter(Boolean).join("\n");
  return html
    .replace("</head>", `${head}\n</head>`)
    .replaceAll("%SITE_URL%", siteUrl);
}

/** Контекст `generateBundle`, который нужен плагину. Тип плагина из `vite`
 * не используется намеренно: vitest тянет свою копию vite, и типы двух
 * копий несовместимы в `defineConfig` (как и у плагина версий). */
interface EmitContext {
  emitFile(file: { type: "asset"; fileName: string; source: string }): unknown;
}

export const seo = (options: SeoOptions = {}) => {
  const siteUrl = options.siteUrl ?? SITE_URL;
  const pages = options.pages ?? PAGES;
  const verification = options.verification ?? VERIFICATION;
  const preview = options.preview ?? false;

  if (!siteUrl.endsWith("/")) {
    throw new Error(`SITE_URL должен оканчиваться слешем: ${siteUrl}`);
  }

  return {
    name: "eg-seo",
    transformIndexHtml(html: string) {
      return renderSeoHead(html, siteUrl, verification, preview);
    },
    generateBundle(this: EmitContext) {
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: sitemapXml(siteUrl, pages, options.buildDate ?? new Date()),
      });
      this.emitFile({
        type: "asset",
        fileName: "llms.txt",
        source: llmsTxt(siteUrl),
      });
    },
  };
};
