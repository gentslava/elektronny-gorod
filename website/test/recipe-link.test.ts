import { describe, expect, it } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";
import {
  RECIPE_ALIASES,
  orderRecipes,
  recipeFromHash,
} from "../src/lib/recipe-link";
import { readSite } from "./render";

const IDS = AUTOMATIONS.map((r) => r.id);
const OPERATOR_PAGES = ["domru/index.html", "elektronny-gorod/index.html"];

describe("прямая ссылка на сценарий", () => {
  it("#alice ведёт на сценарий Яндекс Станции", () => {
    expect(recipeFromHash("#alice", IDS)).toBe("yandex-station");
  });

  it("регистр и пробелы в адресе не мешают", () => {
    expect(recipeFromHash("#Alice", IDS)).toBe("yandex-station");
    expect(recipeFromHash("#ALICE%20", IDS)).toBe("yandex-station");
  });

  it("#recipe-<id> выбирает любой существующий сценарий", () => {
    for (const id of IDS) expect(recipeFromHash(`#recipe-${id}`, IDS)).toBe(id);
  });

  it("чужие якоря и неизвестные сценарии не выбирают ничего", () => {
    for (const hash of ["", "#", "#faq", "#automations", "#recipe-", "#recipe-nope", "#yandex-station"]) {
      expect(recipeFromHash(hash, IDS), hash).toBeNull();
    }
  });

  it("имена свойств объекта не принимаются за короткий адрес", () => {
    for (const hash of ["#constructor", "#toString", "#__proto__", "#hasOwnProperty"]) {
      expect(recipeFromHash(hash, IDS), hash).toBeNull();
    }
  });

  it("битая кодировка в адресе не роняет остров", () => {
    expect(recipeFromHash("#%E0%A4%A", IDS)).toBeNull();
  });

  it("короткий адрес без своего сценария на странице не срабатывает", () => {
    expect(recipeFromHash("#alice", IDS.filter((id) => id !== "yandex-station"))).toBeNull();
  });

  // Адреса уже опубликованы на форумах: переименование сценария не должно
  // молча сломать ссылку.
  it("каждый короткий адрес ведёт на существующий сценарий", () => {
    expect(RECIPE_ALIASES.size).toBeGreaterThan(0);
    for (const [alias, id] of RECIPE_ALIASES) {
      expect(IDS, alias).toContain(id);
      expect(recipeFromHash(`#${alias}`, IDS)).toBe(id);
    }
  });
});

describe("порядок сценариев", () => {
  it("страница оператора ставит свой сценарий первым, остальные — по порядку", () => {
    const ordered = orderRecipes(AUTOMATIONS, "yandex-station").map((r) => r.id);
    expect(ordered[0]).toBe("yandex-station");
    expect(ordered.slice(1)).toEqual(IDS.filter((id) => id !== "yandex-station"));
  });

  it("главная держит Станцию пятой, как в утверждённом макете", () => {
    const ordered = orderRecipes(AUTOMATIONS).map((r) => r.id);
    expect(ordered[4]).toBe("yandex-station");
    expect([...ordered].sort()).toEqual([...IDS].sort());
  });

  it("неизвестный первый сценарий не теряет и не дублирует сценарии", () => {
    expect(orderRecipes(AUTOMATIONS, "nope")).toEqual(orderRecipes(AUTOMATIONS));
  });

  it("не меняет исходный список", () => {
    const before = AUTOMATIONS.map((r) => r.id);
    orderRecipes(AUTOMATIONS, "missed-call");
    expect(AUTOMATIONS.map((r) => r.id)).toEqual(before);
  });
});

describe("страницы: сценарии и ссылки на Алису", () => {
  it.each(OPERATOR_PAGES)("%s: сценарии есть, первым — существующий сценарий", (file) => {
    const html = readSite(file);
    const first = html.match(/id="auto-rows" data-first="([^"]+)"/)?.[1];
    expect(first).toBeDefined();
    expect(IDS).toContain(first);
    expect(html).toContain('href="#automations"');
  });

  it.each(["index.html", ...OPERATOR_PAGES])("%s: возможность «Алиса» ведёт на сценарий", (file) => {
    const html = readSite(file);
    expect(html).toMatch(/<h3>Алиса объявит звонок<\/h3><p>[^]*?href="#alice"/);
    // Элемент с id="alice" перехватил бы прокрутку у острова сценариев.
    expect(html).not.toContain('id="alice"');
  });

  it("страницы операторов подключают остров сценариев", () => {
    expect(readSite("src/subpage.ts")).toMatch(/safe\("automations", initAutomations\)/);
  });
});
