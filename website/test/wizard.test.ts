import { describe, expect, it } from "vitest";

import {
  buildPlan,
  isComplete,
  progressQuestions,
  visibleQuestions,
  type WizardAnswers,
} from "../src/data/wizard";

const BASE: WizardAnswers = {
  hasHA: "yes",
  wantAudio: "no",
  wantTalk: "no",
  wantRtsp: "no",
};

describe("wizard: видимость вопросов", () => {
  it("вопрос про HTTPS появляется только при желании говорить", () => {
    expect(visibleQuestions({ wantTalk: "no" }).map((q) => q.id)).not.toContain(
      "hasHTTPS",
    );
    expect(visibleQuestions({ wantTalk: "yes" }).map((q) => q.id)).toContain(
      "hasHTTPS",
    );
  });

  it("isComplete учитывает только видимые вопросы", () => {
    expect(isComplete(BASE)).toBe(true);
    expect(isComplete({ ...BASE, wantTalk: "yes" })).toBe(false);
    expect(isComplete({ ...BASE, wantTalk: "yes", hasHTTPS: "yes" })).toBe(true);
  });

  it("прогресс начинается с пяти возможных вопросов и исключает отвергнутые ветки", () => {
    expect(progressQuestions({})).toHaveLength(5);
    expect(progressQuestions({ wantTalk: "no" })).toHaveLength(4);
  });

  it("ответ про Home Assistant не меняет набор вопросов", () => {
    expect(progressQuestions({ hasHA: "no" })).toEqual(progressQuestions({}));
    expect(progressQuestions({ hasHA: "yes" })).toEqual(progressQuestions({}));
  });

  it("для выбранного маршрута прогресс совпадает с реальными вопросами", () => {
    for (const wantTalk of ["yes", "no"] as const) {
      const answers = { wantTalk };
      expect(progressQuestions(answers)).toEqual(visibleQuestions(answers));
    }
  });
});

describe("wizard: сборка плана", () => {
  it("новичок без HA получает шаг HA, затем сразу Marketplace", () => {
    const plan = buildPlan({ ...BASE, hasHA: "no" });
    expect(plan.steps[0]?.title).toContain("Home Assistant");
    expect(plan.steps[1]?.title).toContain("Marketplace");
  });

  it("пользователь с HA начинает с Marketplace", () => {
    const plan = buildPlan(BASE);
    expect(plan.steps[0]?.title).toContain("Marketplace");
  });

  it("план не упоминает HACS ни на одном маршруте", () => {
    for (const hasHA of ["yes", "no"] as const) {
      const plan = buildPlan({ ...BASE, hasHA });
      const text = [
        ...plan.steps.map((s) => `${s.title} ${s.detail} ${s.link?.label ?? ""}`),
        ...plan.notes,
        ...plan.unlocks,
        ...plan.skipped,
      ].join(" ");
      expect(text).not.toContain("HACS");
    }
  });

  it("план всегда содержит deep link в Marketplace и config flow", () => {
    const plan = buildPlan(BASE);
    const links = plan.steps.map((s) => s.link?.href ?? "");
    expect(links.some((l) => l.includes("hacs_repository"))).toBe(true);
    expect(links.some((l) => l.includes("config_flow_start"))).toBe(true);
  });

  it("кнопка Marketplace в плане считается установкой, как на странице", () => {
    for (const hasHA of ["yes", "no"] as const) {
      const step = buildPlan({ ...BASE, hasHA }).steps.find((s) =>
        s.link?.href.includes("hacs_repository"),
      );
      expect(step?.link?.track).toBe("cta_install");
    }
  });

  it("разговор без HTTPS добавляет шаг настройки HTTPS", () => {
    const plan = buildPlan({ ...BASE, wantTalk: "yes", hasHTTPS: "no" });
    expect(plan.steps.some((s) => s.title.includes("HTTPS"))).toBe(true);
    expect(plan.unlocks.some((u) => u.includes("разговор"))).toBe(true);
  });

  it("разговор с готовым HTTPS не навязывает лишний шаг", () => {
    const plan = buildPlan({ ...BASE, wantTalk: "yes", hasHTTPS: "yes" });
    expect(plan.steps.some((s) => s.title.includes("HTTPS"))).toBe(false);
  });

  it("отказ от звука честно уводит go2rtc в «можно пропустить»", () => {
    const plan = buildPlan(BASE);
    expect(plan.steps.some((s) => s.title.includes("go2rtc"))).toBe(false);
    expect(plan.skipped.some((s) => s.includes("go2rtc"))).toBe(true);
  });

  it("RTSP-шаг помечен опциональным и предупреждает об ответственности", () => {
    const plan = buildPlan({ ...BASE, wantRtsp: "yes" });
    const rtsp = plan.steps.find((s) => s.title.includes("RTSP"));
    expect(rtsp?.optional).toBe(true);
    expect(rtsp?.detail).toContain("ответственности");
  });

  it("план не просит вводить данные аккаунта на сайте", () => {
    const plan = buildPlan({ ...BASE, wantTalk: "yes", hasHTTPS: "dontknow" });
    const text = plan.steps.map((s) => s.title + s.detail).join(" ");
    expect(text).toContain("только внутри вашего Home Assistant");
  });
});
