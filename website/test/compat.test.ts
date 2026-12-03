import { describe, expect, it } from "vitest";
import { project } from "../src/data/project";

import {
  DEVICES,
  DEVICE_FEATURES,
  FEATURES,
  VERDICT_LABELS,
  checkCompatibility,
  groupItems,
  type Device,
  type FeatureId,
} from "../src/data/compatibility";

describe("compatibility engine", () => {
  it("плитки устройств показывают все доступные им функции без дубликатов", () => {
    for (const device of Object.keys(DEVICES) as Device[]) {
      const shown = DEVICE_FEATURES[device];
      expect(new Set(shown).size).toBe(shown.length);
      for (const feature of Object.keys(FEATURES) as FeatureId[]) {
        if (FEATURES[feature].devices.includes(device)) {
          expect(shown, `${device}: потеряна функция ${feature}`).toContain(feature);
        }
      }
      const report = checkCompatibility({ device, haVersion: "ok", features: shown });
      expect(report.items.map((item) => item.feature)).toEqual(shown);
    }
  });

  it("отчёт делит функции устройства на «сразу» и «нужна настройка», ничего не теряя", () => {
    for (const device of Object.keys(DEVICES) as Device[]) {
      const report = checkCompatibility({ device, haVersion: "ok", features: DEVICE_FEATURES[device] });
      // Устройству показываем только его функции: строк «нет» в отчёте не бывает.
      expect(report.items.filter((i) => i.verdict === "unsupported"), device).toEqual([]);
      const groups = groupItems(report.items);
      expect(groups.flatMap((g) => g.items).length).toBe(report.items.length);
      for (const g of groups) {
        // Подпись говорит, что нужно настроить; у «сразу» её нет.
        for (const item of g.items) {
          expect(Boolean(VERDICT_LABELS[item.verdict]), `${device}/${item.feature}`).toBe(g.group === "setup");
        }
      }
    }
    const intercom = groupItems(
      checkCompatibility({ device: "intercom", haVersion: "ok", features: DEVICE_FEATURES.intercom }).items,
    );
    expect(intercom.map((g) => [g.group, g.items.map((i) => i.feature)])).toEqual([
      ["ready", ["video", "doorbell-event", "open-door", "history"]],
      ["setup", ["audio", "talk", "rtsp"]],
    ]);
  });

  it("блокирует старый Home Assistant с честным сообщением", () => {
    const r = checkCompatibility({
      device: "intercom",
      haVersion: "old",
      features: ["video"],
    });
    expect(r.blocked).toBe(true);
    expect(r.summary).toContain(project.minHomeAssistant);
    expect(r.items).toHaveLength(0);
  });

  it("звук камеры требует go2rtc", () => {
    const r = checkCompatibility({
      device: "camera",
      haVersion: "ok",
      features: ["audio"],
    });
    expect(r.items[0]?.verdict).toBe("ok-go2rtc");
  });

  it("разговор помечен как требующий HTTPS", () => {
    const r = checkCompatibility({
      device: "intercom",
      haVersion: "ok",
      features: ["talk"],
    });
    expect(r.items[0]?.verdict).toBe("needs-https");
  });

  it("событие звонка не обещается для дворовой камеры", () => {
    const r = checkCompatibility({
      device: "camera",
      haVersion: "ok",
      features: ["doorbell-event"],
    });
    expect(r.items[0]?.verdict).toBe("unsupported");
    expect(r.items[0]?.note.length).toBeGreaterThan(10);
  });

  it("история движения камеры — экспериментальная", () => {
    const r = checkCompatibility({
      device: "camera",
      haVersion: "ok",
      features: ["motion-history"],
    });
    expect(r.items[0]?.verdict).toBe("experimental");
  });

  it("пустой выбор функций разворачивается в полный список", () => {
    const r = checkCompatibility({
      device: "intercom",
      haVersion: "ok",
      features: [],
    });
    expect(r.items.length).toBe(Object.keys(FEATURES).length);
  });

  it("неизвестная версия HA даёт подсказку в summary", () => {
    const r = checkCompatibility({
      device: "intercom",
      haVersion: "unknown",
      features: ["video"],
    });
    expect(r.summary).toContain("Настройки");
  });

  it("summary объясняет, что операторы равнозначны", () => {
    const r = checkCompatibility({
      device: "intercom",
      haVersion: "ok",
      features: ["video"],
    });
    expect(r.summary).toContain("одно API");
  });
});
