import { afterEach, describe, expect, it, vi } from "vitest";
import { buildYaml, CALL_STEPS, DEVICE_WIDTH, deviceZoom, initPlayground, STORY } from "../src/islands/playground";
import { readSite } from "./render";
import { AUTOMATIONS } from "../src/data/automations";
import { loadCardBundle } from "../src/demo/ha-stubs";
import { DemoElement, installDemoHarness } from "./demo-harness";

vi.mock("../src/demo/ha-stubs", () => ({ loadCardBundle: vi.fn(async () => {}) }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("общая карточка рассказа и конфигуратора", () => {
  it("каждый доступный этап имеет подпись и настоящее событие", () => {
    expect(CALL_STEPS).toEqual(["ringing", "active", "door", "ended"]);
    expect(CALL_STEPS.map((step) => STORY[step][2])).toEqual([
      "event: ring", "elektronny_gorod.answer", "lock.unlock", "event: ended",
    ]);
  });
  it("смена вида меняет только layout в готовом YAML", () => {
    const full = buildYaml("full");
    const compact = buildYaml("compact");
    expect(full).toContain("type: custom:eg-intercom-call-card");
    expect(full).toContain("lock: lock.YOUR_INTERCOM");
    expect(full).toContain("camera: camera.YOUR_INTERCOM_intercom_call");
    expect(compact.replace("layout: compact\n", "")).toBe(full);
  });
  it("в настройках нет языка, темы и недоступных этапов", () => {
    const html = readSite("index.html");
    const controls = html.slice(html.indexOf('id="pg-controls"'), html.indexOf('id="features"'));
    expect(controls).not.toMatch(/pg-lang|pg-theme|Ошибка связи|Ожидание/);
    expect(controls.match(/id="pg-stage"/g)).toHaveLength(1);
  });
  it("уведомление hero повторяет настоящий рецепт", () => {
    const html = readSite("index.html");
    const recipe = AUTOMATIONS.find((r) => r.id === "push-with-camera")!;
    for (const text of ["🔔 Звонок в домофон", "🔓 Открыть дверь"]) {
      expect(recipe.yaml).toContain(text);
      expect(html).toContain(text);
    }
  });
});

describe("устройства конфигуратора", () => {
  it("рисуют карточку в настоящей ширине экрана и уменьшают её под колонку", () => {
    // Раскладка карточки зависит от её ширины: телефон < 700 ≤ планшет < 1100 ≤ панель.
    expect(DEVICE_WIDTH.phone).toBeLessThan(700);
    expect(DEVICE_WIDTH.tablet).toBeGreaterThanOrEqual(760);
    expect(DEVICE_WIDTH.tablet).toBeLessThan(1100);
    expect(DEVICE_WIDTH.panel).toBeGreaterThanOrEqual(1100);
    expect(deviceZoom("phone", 566)).toBe(1);
    expect(deviceZoom("panel", 566)).toBeCloseTo(566 / 1280);
    expect(deviceZoom("tablet", 0)).toBe(1);
  });
});

describe("смена вида во время ответа", () => {
  it("сохраняет connecting и запланированный переход в разговор", async () => {
    vi.useFakeTimers();
    vi.mocked(loadCardBundle).mockResolvedValue(undefined);
    const env = installDemoHarness(true);
    for (const id of ["pg-stage", "pg-frame", "pg-reserve", "pg-status", "pg-story", "pg-controls", "pg-yaml-code", "pg-yaml-copy"]) env.node(id);
    env.select(".pg-stage-zone", new DemoElement());
    const controls = env.node("pg-controls");
    const phases = CALL_STEPS.map((value) => Object.assign(new DemoElement(), { name: "pg-phase", value }));
    controls.select('input[name="pg-phase"]', ...phases);
    await initPlayground();

    const card = () => env.node("pg-stage").children[0]!;
    const phase = () => (card().hass.states as Record<string, { state: string }>)["sensor.intercom_call_state"]!.state;
    const service = (domain: string, action: string) => (card().hass.callService as (domain: string, action: string) => Promise<void>)(domain, action);
    await service("elektronny_gorod", "answer");
    expect(phase()).toBe("connecting");

    await vi.advanceTimersByTimeAsync(100);
    controls.emit("change", Object.assign(new DemoElement(), { name: "pg-layout", value: "compact" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(phase()).toBe("connecting");
    expect(card().config.layout).toBe("compact");

    await vi.advanceTimersByTimeAsync(999);
    expect(phase()).toBe("connecting");
    await vi.advanceTimersByTimeAsync(1);
    expect(phase()).toBe("active");
    expect(phases.find((input) => input.checked)?.value).toBe("active");
  });
});
