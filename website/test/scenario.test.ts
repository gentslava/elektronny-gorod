import { afterEach, describe, expect, it, vi } from "vitest";

import { DemoHost } from "../src/demo/demo-host";
import { DEMO_PHASES } from "../src/demo/scenario";
import type { DemoPhase } from "../src/demo/scenario";
import {
  MOBILE_QUERY,
  initScenario,
  phaseRoute,
  planMode,
  showStep,
  stepView,
  type StepHost,
} from "../src/islands/scenario";
import { readSite } from "./render";
import { loadCardBundle } from "../src/demo/ha-stubs";
import { deferred, DemoElement, installDemoHarness } from "./demo-harness";

vi.mock("../src/demo/ha-stubs", () => ({ loadCardBundle: vi.fn(async () => {}) }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Контракт с карточкой: фазы демо = значения sensor.*_call_state из
// state-machine интеграции (frontend/src/state-machine.ts).
const CARD_PHASES = ["idle", "ringing", "connecting", "active", "ended", "error"];

describe("фазы демо", () => {
  it("совпадают с фазами state-machine карточки", () => {
    expect([...DEMO_PHASES].sort()).toEqual([...CARD_PHASES].sort());
  });

  it("сбрасывает удерживаемый ended при переходе обратно в idle", () => {
    const host = new DemoHost({} as HTMLElement, { phase: "ended" });
    const card = {
      _endedEntity: "sensor.intercom_call_state",
      _clearEnded() {
        this._endedEntity = "";
      },
      updateComplete: Promise.resolve(),
      requestUpdate() {},
    };
    (host as unknown as { card: typeof card }).card = card;

    host.setPhase("idle");

    expect(card._endedEntity).toBe("");
  });
});

describe("монтирование при смене ширины", () => {
  it("поздний desktop mount не удаляет карточку нового desktop", async () => {
    const bundle = deferred();
    vi.mocked(loadCardBundle).mockReturnValue(bundle.promise);
    const env = installDemoHarness();
    const stage = env.node("sc-stage");
    const destroy = DemoHost.prototype.destroy;
    const cleanup: { before: number; after: number }[] = [];
    vi.spyOn(DemoHost.prototype, "destroy").mockImplementation(function (this: DemoHost) {
      const before = stage.children.length;
      destroy.call(this);
      cleanup.push({ before, after: stage.children.length });
    });
    env.node("sc-shell");
    env.node("sc-push");
    env.select(".desktop-story", new DemoElement());
    const step = new DemoElement();
    step.dataset.phase = "ringing";
    env.select("#sc-steps .sc-step", step);

    // Оба desktop mount ждут одну ещё не загруженную ESM-карточку.
    const first = initScenario();
    env.setMobile(true);
    env.setMobile(false);
    expect(loadCardBundle).toHaveBeenCalledTimes(2);
    bundle.resolve();
    await first;
    await Promise.resolve();

    expect(stage.children, `Очистки общей сцены: ${JSON.stringify(cleanup)}`).toHaveLength(1);
    const card = stage.children[0]!;
    expect((card.hass.states as Record<string, { state: string }>)["sensor.intercom_call_state"]!.state).toBe("ringing");
  });
});

// На телефоне одна карточка конфигуратора, на десктопе — отдельный рассказ.
describe("раскладки сценария", () => {
  const html = readSite("index.html");
  const steps = [
    ...html.matchAll(/<article class="sc-step"([^>]*)>([\s\S]*?)<\/article>/g),
  ].map((m) => {
    const attrs = m[1] ?? "";
    const attr = (name: string) =>
      attrs.match(new RegExp(`data-${name}="([^"]*)"`))?.[1];
    return {
      data: { phase: attr("phase"), open: attr("open"), push: attr("push") },
      body: m[2] ?? "",
    };
  });

  it("фазы шагов те же, что задавал прежний apply()", () => {
    expect(steps.map((s) => stepView(s.data))).toEqual([
      { phase: "idle", doorOpen: false, talkSec: 0, push: false },
      { phase: "idle", doorOpen: false, talkSec: 0, push: true },
      { phase: "ringing", doorOpen: false, talkSec: 0, push: false },
      { phase: "active", doorOpen: false, talkSec: 3, push: false },
      { phase: "active", doorOpen: true, talkSec: 31, push: false },
      { phase: "ended", doorOpen: false, talkSec: 0, push: false },
    ]);
  });

  it("на телефоне нет дублирующих карточек под шагами", () => {
    expect(steps).toHaveLength(6);
    expect(html).not.toContain("sc-inline");
    expect(html.match(/id="pg-stage"/g)).toHaveLength(1);
    expect(html).toContain('<div id="scenario"><section class="station desktop-story"');
    expect(html).toContain('id="demo"');
  });

  it("граница режима в острове совпадает с @media сценария в CSS", () => {
    // Только секция сценария: от её заголовка до заголовка следующей секции,
    // иначе тест засчитал бы чужой @media с той же шириной.
    const css = readSite("src/styles/site.css");
    const start = css.indexOf("/* ============ Сценарий звонка");
    const end = css.indexOf("/* ============", start + 1);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    expect(css.slice(start, end)).toContain(`@media ${MOBILE_QUERY} {`);
  });

  it("мобильный режим не монтирует отдельную сцену и не слушает скролл", () => {
    expect(planMode({ mobile: true, stageMounted: false })).toEqual({
      mountStage: false,
      trackScroll: false,
    });
    expect(planMode({ mobile: true, stageMounted: true })).toEqual({
      mountStage: false,
      trackScroll: false,
    });
  });

  it("десктоп монтирует липкую сцену один раз и выбирает шаг по скроллу", () => {
    expect(planMode({ mobile: false, stageMounted: false })).toEqual({
      mountStage: true,
      trackScroll: true,
    });
    expect(planMode({ mobile: false, stageMounted: false })).toEqual({
      mountStage: true,
      trackScroll: true,
    });
    expect(planMode({ mobile: false, stageMounted: true })).toEqual({
      mountStage: false,
      trackScroll: true,
    });
  });
});

// «Вызов завершён» карточка показывает только на переходе из живого звонка:
// в шаг 06 из ожидания (перезагрузка ниже сценария, расширение окна) сцена
// идёт через разговор.
describe("маршрут фаз шага", () => {
  const ended = stepView({ phase: "ended" });

  it("в ended из ожидания идёт через разговор", () => {
    expect(phaseRoute("idle", ended).map((s) => s.phase)).toEqual(["active", "ended"]);
    expect(phaseRoute("idle", ended)[0].talkSec).toBeGreaterThan(0);
  });

  it("в ended из живого звонка и из ended — сразу", () => {
    for (const from of ["ringing", "connecting", "active", "ended"] as DemoPhase[]) {
      expect(phaseRoute(from, ended).map((s) => s.phase)).toEqual(["ended"]);
    }
  });

  it("остальные шаги — сразу в свою фазу", () => {
    for (const data of [{ phase: "idle" }, { phase: "ringing" }, { phase: "active", open: "true" }]) {
      const view = stepView(data);
      expect(phaseRoute("idle", view)).toEqual([
        { phase: view.phase, doorOpen: view.doorOpen, talkSec: view.talkSec },
      ]);
    }
  });

  const fakeHost = (start: DemoPhase) => {
    const log: string[] = [];
    let phase = start;
    const host: StepHost = {
      getPhase: () => phase,
      setPhase: (p) => {
        phase = p;
        log.push(p);
      },
      rendered: async () => {
        log.push("render");
      },
    };
    return { host, log };
  };

  it("между разговором и ended ждёт рендер карточки", async () => {
    const { host, log } = fakeHost("idle");
    await showStep(host, ended);
    expect(log).toEqual(["active", "render", "ended"]);
  });

  it("бросает маршрут, если за время рендера выбран другой шаг", async () => {
    const { host, log } = fakeHost("idle");
    await showStep(host, ended, () => true);
    expect(log).toEqual(["active", "render"]);
  });
});
