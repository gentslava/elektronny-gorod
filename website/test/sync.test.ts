// Версия и минимальная HA больше не дублируются в сайте: `project.ts` читает
// их из `manifest.json` и `hacs.json`, а разметку заполняет Vite при сборке.
// Поэтому сверять значения бессмысленно — они равны по построению. Стеречь
// нужно другое: чтобы никто не вернул захардкоженную константу обратно.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { project } from "../src/data/project";
import { PAGES, SOFTWARE_APPLICATION } from "../seo/config";
import { htmlToText } from "../seo/plugin";
import { findPlugin, renderPage } from "./render";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const readRepo = (relative: string) =>
  readFileSync(`${repoRoot}${relative}`, "utf8");

describe("синхронизация с репозиторием", () => {
  it("значения выводятся из источников, а не копируются", () => {
    const manifest = JSON.parse(
      readRepo("custom_components/elektronny_gorod/manifest.json"),
    );
    const hacs = JSON.parse(readRepo("hacs.json"));

    expect(project.version).toBe(manifest.version);
    expect(project.minHomeAssistant).toBe(hacs.homeassistant);
  });

  it("разметка не содержит захардкоженных версий", () => {
    const html = readRepo("website/index.html");

    // Именно эти два места отставали от релиза раньше (A-100): JSON-LD и чип
    // в шапке. Плейсхолдер здесь — не косметика, а гарантия, что подстановка
    // при сборке остаётся единственным путём. JSON-LD приложения теперь
    // один на все страницы и живёт в seo/config.ts — стережём его там.
    expect(SOFTWARE_APPLICATION.softwareVersion).toBe("%APP_VERSION%");
    expect(SOFTWARE_APPLICATION.operatingSystem).toBe(
      "Home Assistant %MIN_HA%+",
    );
    expect(html).toContain('<span class="chip">%APP_VERSION% ·');
    expect(html).toContain('<span class="chip">Home Assistant %MIN_HA%+</span>');

    expect(JSON.stringify(SOFTWARE_APPLICATION)).not.toMatch(/\d+\.\d+\.\d+/);
  });

  it.each(PAGES)("$file: версии в тексте — только плейсхолдеры", ({ file }) => {
    const html = readRepo(`website/${file}`);
    // Видимый текст без скриптов и SVG: в путях иконок числа вида 1.59.82 —
    // это координаты, а не версии.
    const text = htmlToText(
      html.replace(/<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, " "),
    );

    // Подстраницы показывают версию и минимум HA в чипах и в тексте установки —
    // тот же класс отставания, что A-100 на главной.
    expect(html).toContain("%APP_VERSION%");
    expect(html).toContain("%MIN_HA%");
    expect(text).not.toMatch(/\b\d+\.\d+\.\d+\b/);
  });

  it("ссылка на release notes ведёт на файл текущей версии", () => {
    const repoPath = project.releaseNotesLatest.split("/blob/master/")[1];

    expect(repoPath).toBeDefined();
    // Симптом A-103 был именно такой: ссылка вела на прошлый релиз. Проверять
    // только существование файла мало — старый файл существует.
    expect(project.releaseNotesLatest).toContain(`/${project.version}.md`);
    expect(() => readRepo(repoPath as string)).not.toThrow();
  });

  it("сборка подставляет версию вместо плейсхолдеров", async () => {
    // Через сам конфиг, а не напрямую через функцию: иначе снятие плагина из
    // `plugins: [...]` оставляло проверку зелёной, а на сайт уезжал буквально
    // `%APP_VERSION%`.
    const plugin = await findPlugin("eg-version-placeholders");

    expect(plugin, "плагин подстановки не подключён в vite.config").toBeDefined();

    // JSON-LD вставляет SEO-плагин, версию в него — плагин версий, поэтому
    // страница проходит всю цепочку плагинов конфига, как при сборке.
    const rendered = await renderPage(readRepo("website/index.html"));

    // Без этой проверки снятие плагина оставляло тесты и сборку зелёными, а на
    // сайт уезжал буквально `%APP_VERSION%` — хуже, чем прошлая версия.
    expect(rendered).not.toContain("%APP_VERSION%");
    expect(rendered).not.toContain("%MIN_HA%");
    expect(rendered).toContain(`"softwareVersion": "${project.version}"`);
    expect(rendered).toContain(
      `"operatingSystem": "Home Assistant ${project.minHomeAssistant}+"`,
    );
    expect(rendered).toContain(`<span class="chip">${project.version} ·`);
  });

  it("неподставленный плейсхолдер роняет сборку, а не уезжает на сайт", async () => {
    const plugin = await findPlugin("eg-version-placeholders");
    const hook = plugin?.transformIndexHtml as (html: string) => string;

    expect(() => hook("<p>%TYPO_PLACEHOLDER%</p>")).toThrow(/TYPO_PLACEHOLDER/);
    // Проценты в обычном тексте плейсхолдером не считаются.
    expect(() => hook("<p>100% работает</p>")).not.toThrow();
  });
});
