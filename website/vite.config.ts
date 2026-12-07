import { defineConfig } from "vitest/config";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { PAGES } from "./seo/config";
import { seo } from "./seo/plugin";
import { scenarioPages } from "./seo/scenarios";

// Реальный production-бандл карточки вызова из интеграции (Lit вшит).
// Сайт демонстрирует именно shipped-артефакт, а не копию интерфейса.
const CARD_BUNDLE = fileURLToPath(
  new URL(
    "../custom_components/elektronny_gorod/www/eg-intercom-call-card.js",
    import.meta.url,
  ),
);

// Версия и минимум HA живут в manifest.json и hacs.json. Разметка берёт их
// оттуда при сборке: раньше строки правились руками и отставали от релиза.
const repoJson = (relative: string) =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8"),
  );

export const versionPlaceholders = () => ({
  name: "eg-version-placeholders",
  transformIndexHtml(html: string) {
    const manifest = repoJson(
      "../custom_components/elektronny_gorod/manifest.json",
    );
    const hacs = repoJson("../hacs.json");

    const rendered = html
      .replaceAll("%APP_VERSION%", manifest.version)
      .replaceAll("%MIN_HA%", hacs.homeassistant);

    // Последний шаг подстановки: любой оставшийся плейсхолдер — опечатка или
    // снятый плагин, и на сайт он уехал бы буквально.
    const leftover = rendered.match(/%[A-Z][A-Z0-9_]*%/);
    if (leftover) {
      throw new Error(`Неподставленный плейсхолдер ${leftover[0]}`);
    }
    return rendered;
  },
});

// Входы сборки — из того же списка, что sitemap.xml (seo/config.ts).
const input = Object.fromEntries(
  PAGES.map((p) => [p.id, fileURLToPath(new URL(p.file, import.meta.url))]),
);

export default defineConfig({
  // Относительная база: сайт работает и на своём домене, и в подпапке
  // GitHub Pages (gentslava.github.io/domru-elektronny-gorod/).
  base: "./",
  // Порядок значим: страницы сценариев и их статичный список собираются
  // первыми, SEO-плагин вставляет JSON-LD с плейсхолдерами версий, плагин
  // версий подставляет их и проверяет, что ничего не осталось.
  // SITE_PREVIEW=1 — сборка предпросмотра PR (.github/workflows/website-preview.yml):
  // страницы закрыты от индексации, всё остальное как в production.
  plugins: [
    scenarioPages(),
    seo({ preview: process.env.SITE_PREVIEW === "1" }),
    versionPlaceholders(),
  ],
  resolve: {
    alias: { "@card-bundle": CARD_BUNDLE },
  },
  server: {
    fs: { allow: [".", ".."] },
  },
  build: {
    target: "es2022",
    // Бандл карточки минифицирован — предупреждение о размере не информативно.
    chunkSizeWarningLimit: 700,
    rollupOptions: { input },
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
