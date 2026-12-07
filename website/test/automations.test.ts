import { describe, expect, it } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";

// Сервисы, которые реально существуют: core-домены HA + сервисы интеграции.
const ALLOWED_SERVICE_DOMAINS = new Set([
  "notify",
  "lock",
  "light",
  "media_player",
  "switch",
  "logbook",
  "camera",
  "elektronny_gorod",
]);

// Плейсхолдеры в стиле README — без реальных адресов/договоров.
const PLACEHOLDER = /YOUR_[A-Z_]+/;

describe("библиотека автоматизаций", () => {
  it("не пуста и без дубликатов id", () => {
    expect(AUTOMATIONS.length).toBeGreaterThanOrEqual(8);
    const ids = AUTOMATIONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // «Без звонков с домофона» и «Без уведомлений от УК» доступны, только пока
  // включён общий «Не беспокоить» (switch.py: available). Включение
  // недоступного переключателя ничего не делает — сценарий молча не работает.
  it("зависимый «не беспокоить» включается только после общего", () => {
    const DEPENDENT = /_dnd_(intercom_calls|management_company_calls)$/;
    let checked = 0;
    for (const recipe of AUTOMATIONS) {
      for (const block of recipe.yaml.split(/\n\s*- alias:/)) {
        const calls = [
          ...block.matchAll(/action:\s*switch\.(turn_on|turn_off)\s*\n\s*target:\s*\n\s*entity_id:\s*(\S+)/g),
        ].map(([, verb, entity]) => ({ verb, entity: entity ?? "" }));
        calls.forEach((call, i) => {
          if (call.verb !== "turn_on" || !DEPENDENT.test(call.entity)) return;
          checked += 1;
          const rootOn = calls
            .slice(0, i)
            .some((c) => c.verb === "turn_on" && c.entity.endsWith("_dnd_root"));
          expect(rootOn, `${recipe.id}: ${call.entity} без включённого dnd_root`).toBe(true);
        });
      }
    }
    // Иначе проверка прошла бы вхолостую, сломайся разбор YAML.
    expect(checked).toBeGreaterThan(0);
  });

  for (const recipe of AUTOMATIONS) {
    describe(recipe.id, () => {
      it("использует только существующие сервисы", () => {
        if (recipe.kind === "dashboard") {
          // Рецепт вкладки Lovelace: сервисов нет, должны быть карточки.
          expect(recipe.yaml).toContain("cards:");
          return;
        }
        const actions = [...recipe.yaml.matchAll(/action:\s*"?([a-z_]+)\.([a-z_]+)"?/g)];
        expect(actions.length).toBeGreaterThan(0);
        for (const [, domain] of actions) {
          if (domain === "OPEN_DOOR") continue;
          expect(
            ALLOWED_SERVICE_DOMAINS.has(domain ?? ""),
            `неизвестный домен сервиса «${domain}» в ${recipe.id}`,
          ).toBe(true);
        }
      });

      it("ссылается на сущности через плейсхолдеры, без PII", () => {
        for (const entity of recipe.entities) {
          expect(entity).toMatch(/^[a-z_]+\.[A-Za-z0-9_]+$/);
        }
        // Ни одного «реального» номера договора/квартиры в YAML.
        expect(recipe.yaml).not.toMatch(/apartment:\s*\d+/);
        expect(
          PLACEHOLDER.test(recipe.yaml) || recipe.id === "low-balance",
          `в ${recipe.id} нет плейсхолдеров YOUR_*`,
        ).toBe(true);
      });

      it("объяснение и YAML согласованы", () => {
        expect(recipe.story.length).toBeGreaterThan(20);
        expect(recipe.yaml).toContain(
          recipe.kind === "dashboard" ? "cards:" : "alias:",
        );
        const first = recipe.entities[0];
        expect(first).toBeDefined();
        if (first) expect(recipe.yaml).toContain(first);
      });
    });
  }
});
