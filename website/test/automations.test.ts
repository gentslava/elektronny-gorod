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
  "timer",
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
  describe("«Алиса, открой»", () => {
    const yaml = AUTOMATIONS.find((r) => r.id === "yandex-station")?.yaml ?? "";
    const integration = (file: string) =>
      readFileSync(fileURLToPath(new URL(`../../custom_components/elektronny_gorod/${file}`, import.meta.url)), "utf8");
    const constants = integration("const.py");
    const phase = (name: string) => constants.match(new RegExp(`^CALL_STATE_${name}: Final = "(\\w+)"`, "m"))?.[1];
    const inCall = ["RINGING", "CONNECTING", "ACTIVE"].map(phase).sort();
    const words = (list: string) => [...list.matchAll(/\w+/g)].map((m) => m[0]).sort();
    const open = yaml.slice(yaml.indexOf("scenario_name: Домофон открыть"), yaml.indexOf("# 3)"));

    it("во время звонка: фазы вызова из интеграции", () => {
      const during = open.match(/states\('sensor\.YOUR_INTERCOM_call_state'\) in \[([^\]]*)\]/);
      expect(during, "условие не смотрит на фазу вызова").not.toBeNull();
      expect(words(during?.[1] ?? "")).toEqual(inCall);
      expect(yaml).not.toMatch(/now\(\)\.timestamp\(\) - 120/);
    });

    it("после звонка: таймер на две минуты, запускается при выходе из фаз вызова", () => {
      const timer = yaml.match(/^timer:\n(?:\s*#.*\n)*\s*(\w+):\n\s*duration: "00:02:00"\n/m);
      expect(timer, "нет таймера на две минуты").not.toBeNull();
      expect(open).toContain(`is_state('timer.${timer?.[1]}', 'active')`);

      const end = yaml.match(
        /entity_id: sensor\.YOUR_INTERCOM_call_state\n\s*from: \[([^\]]*)\]\n\s*not_to: \[([^\]]*)\]\n\s*actions:\n\s*- action: timer\.start\n\s*target:\n\s*entity_id: timer\.(\w+)/,
      );
      expect(end, "нет автоматизации «конец звонка» → timer.start").not.toBeNull();
      expect(words(end?.[1] ?? "")).toEqual(inCall);
      expect(words(end?.[2] ?? "")).toEqual(inCall);
      expect(end?.[3]).toBe(timer?.[1]);
    });

    // Окно не должно пережить перезапуск HA: восстановленное «можно» без
    // звонка открыло бы дверь голосом. Template binary_sensor с delay_off
    // восстанавливает `on` и запускает новый delay_off (ревью #130, HA
    // 2026.12.0); таймер без `restore` после старта — idle, а сенсор фазы
    // интеграции не восстанавливается и стартует в idle.
    it("не переживает перезапуск Home Assistant", () => {
      expect(yaml).not.toMatch(/restore:\s*true/);
      expect(yaml).not.toMatch(/^template:/m);
      expect(yaml).not.toMatch(/delay_off/);

      const sensor = integration("sensor.py");
      const cls = sensor.match(/class ElektronnyGorodCallStateSensor\(([^)]*)\)/)?.[1];
      expect(cls).toBe("SensorEntity");
      expect(sensor).toMatch(/self\._attr_native_value = CALL_STATE_IDLE\n/);
    });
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

      it("«Замените на свои» — ровно заготовки сущностей из кода", () => {
        // По этому списку строятся поля подстановки: лишняя заготовка дала бы
        // поле, которое ничего не меняет, пропущенная — код без поля.
        expect(new Set(recipe.entities).size).toBe(recipe.entities.length);
        for (const entity of recipe.entities) {
          expect(recipe.yaml, `${entity} нет в коде ${recipe.id}`).toMatch(
            new RegExp(`(?<![\\w.])${entity.replace(/\./g, "\\.")}(?!\\w)`),
          );
        }
        const inCode = new Set(recipe.yaml.match(/(?<![\w.])[a-z_]+\.[a-z0-9_]*(?:YOUR|FAMILY)_\w*/g) ?? []);
        for (const entity of inCode) {
          expect(recipe.entities, `${entity} из кода ${recipe.id} не в списке`).toContain(entity);
        }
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
