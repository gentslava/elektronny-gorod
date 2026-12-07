import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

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

  // «Алиса, открой» работает, пока идёт звонок, и две минуты после его конца.
  // Конец — по фазе sensor.*_call_state: при ответе оператор шлёт `ended`
  // сразу, а разговор продолжается (call_controller.py, A-90), поэтому время
  // события звонка окно не задаёт. Фазы сверяются с константами интеграции.
  it("«Алиса, открой»: окно от конца звонка, а не от события", () => {
    const station = AUTOMATIONS.find((r) => r.id === "yandex-station");
    const yaml = station?.yaml ?? "";
    const constants = readFileSync(
      fileURLToPath(new URL("../../custom_components/elektronny_gorod/const.py", import.meta.url)),
      "utf8",
    );
    const phase = (name: string) => constants.match(new RegExp(`^CALL_STATE_${name}: Final = "(\\w+)"`, "m"))?.[1];
    const inCall = ["RINGING", "CONNECTING", "ACTIVE"].map(phase);
    const over = ["ENDED", "ERROR", "IDLE"].map(phase);

    const sensor = yaml.match(
      /default_entity_id: (binary_sensor\.\w+)\n\s*state: "\{\{ states\('sensor\.YOUR_INTERCOM_call_state'\) in \[([^\]]*)\] \}\}"\n\s*delay_off:\n\s*minutes: 2\n/,
    );
    expect(sensor, "нет датчика окна на фазе вызова с delay_off 2 минуты").not.toBeNull();
    const listed = [...(sensor?.[2] ?? "").matchAll(/'(\w+)'/g)].map((m) => m[1]);
    expect(listed.sort()).toEqual([...inCall].sort());
    for (const p of over) expect(listed).not.toContain(p);

    const open = yaml.slice(yaml.indexOf("scenario_name: Домофон открыть"));
    expect(open).toMatch(new RegExp(`- if: "\\{\\{ is_state\\('${sensor?.[1]}', 'on'\\) \\}\\}"`));
    expect(yaml).not.toMatch(/now\(\)\.timestamp\(\) - 120/);
  });

  // Тот же рецепт — «Пример 3» README: правка в одном месте без другого
  // оставила бы на сайте и в README разный код.
  it("YAML Яндекс Станции совпадает с «Примером 3» README", () => {
    const readme = readFileSync(fileURLToPath(new URL("../../README.md", import.meta.url)), "utf8");
    const section = readme.slice(readme.indexOf("### Пример 3. Яндекс Станция"));
    const block = section.match(/```yaml\n([\s\S]*?)\n```/)?.[1];
    expect(block).toBe(AUTOMATIONS.find((r) => r.id === "yandex-station")?.yaml);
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
