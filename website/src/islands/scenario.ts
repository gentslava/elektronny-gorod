// Скролл-повествование «Что происходит при звонке».
//
// Десктоп (> 920px): шаги слева управляют липкой сценой с реальной карточкой.
// Активен шаг, чья середина ближе всего к центру вьюпорта — карточка всегда
// синхронна с читаемым текстом.
//
// Мобильные (≤ 920px): липкой сцены нет — каждый шаг показывает свою карточку
// в своей фазе прямо под текстом. Колонка, стоящая в потоке над шагами,
// перекрывала текст и сдвигала шаги при смене фазы, а выбор шага по центру
// вьюпорта от этого зацикливался (docs/plans/2026-12-01-scenario-mobile.md).

import { DemoHost } from "../demo/demo-host";
import { safe } from "../lib/page";
import type { DemoPhase } from "../demo/scenario";

/** Граница раскладок; совпадает с @media в site.css. */
export const MOBILE_QUERY = "(max-width: 920px)";

export interface StepView {
  phase: DemoPhase;
  doorOpen: boolean;
  talkSec: number;
  push: boolean;
}

/** Длительность разговора на шагах 04 и 05 (дверь открыта позже). */
const TALK_SEC = 3;
const TALK_SEC_DOOR_OPEN = 31;
/** Завершённый звонок — продолжение разговора шага 05. */
const ENDED_TALK_SEC = TALK_SEC_DOOR_OPEN;

/** Что показывает карточка для шага: из data-атрибутов `.sc-step`. */
export function stepView(data: {
  phase?: string;
  open?: string;
  push?: string;
}): StepView {
  const phase = (data.phase ?? "idle") as DemoPhase;
  const doorOpen = data.open === "true";
  return {
    phase,
    doorOpen,
    talkSec: phase === "active" ? (doorOpen ? TALK_SEC_DOOR_OPEN : TALK_SEC) : 0,
    push: data.push === "true",
  };
}

export interface ModeState {
  mobile: boolean;
  stageMounted: boolean;
  inlineMounted: boolean;
}

export interface ModePlan {
  /** Смонтировать липкую сцену десктопа (один раз). */
  mountStage: boolean;
  /** Смонтировать карточки под шагами (один раз). */
  mountInline: boolean;
  /** Выбор шага по скроллу работает только на десктопе. */
  trackScroll: boolean;
}

/**
 * Что сделать при входе в режим. Каждый набор карточек монтируется один раз
 * при первом входе в свою раскладку; дальше режимы переключает CSS.
 */
export function planMode(s: ModeState): ModePlan {
  return {
    mountStage: !s.mobile && !s.stageMounted,
    mountInline: s.mobile && !s.inlineMounted,
    trackScroll: !s.mobile,
  };
}

export async function initScenario(): Promise<void> {
  const stage = document.getElementById("sc-stage");
  const stepsRoot = document.getElementById("sc-steps");
  const section = document.getElementById("scenario");
  if (!stage || !stepsRoot || !section) return;

  const steps = [...stepsRoot.querySelectorAll<HTMLElement>(".sc-step")];
  if (!steps.length) return;

  const shell = document.getElementById("sc-shell");
  const push = document.getElementById("sc-push");

  // ---- Десктоп: одна липкая сцена, фаза — по шагу у центра вьюпорта ----

  const host = new DemoHost(stage, { layout: "full", phase: "idle" });
  let current: HTMLElement | null = null;

  const apply = (el: HTMLElement): void => {
    if (el === current) return;
    current = el;
    steps.forEach((s) => s.classList.toggle("current", s === el));
    const view = stepView(el.dataset);
    host.setPhase(view.phase, { doorOpen: view.doorOpen, talkSec: view.talkSec });
    if (push) push.hidden = !view.push;
    shell?.classList.toggle("push-on", view.push);
  };

  const pick = (): void => {
    const mid = window.innerHeight / 2;
    let best: HTMLElement | null = null;
    let bestDist = Infinity;
    for (const s of steps) {
      const r = s.getBoundingClientRect();
      const d = Math.abs((r.top + r.bottom) / 2 - mid);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best) apply(best);
  };

  // scroll — с rAF-троттлингом.
  let ticking = false;
  const onScroll = (): void => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      pick();
    });
  };

  // ---- Мобильные: своя карточка под каждым шагом ----

  // Пуш шага 02 — тот же мок, что на десктопной сцене: один источник разметки.
  const inlinePush = (): HTMLElement | null => {
    if (!push) return null;
    const clone = push.cloneNode(true) as HTMLElement;
    clone.removeAttribute("id");
    clone.hidden = false;
    return clone;
  };

  // Таймеры карточки идут от монтирования: окно ответа (30 с) истекло бы раньше,
  // чем читатель долистает до шага. Фазу шага повторяем, когда карточка
  // подходит к вьюпорту, — как десктоп повторяет её при каждой смене шага.
  const refresh = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) inlineHosts.get(e.target)?.();
    },
    { rootMargin: "200px 0px 200px 0px" },
  );
  const inlineHosts = new Map<Element, () => void>();

  const mountStep = async (step: HTMLElement): Promise<void> => {
    const box = step.querySelector<HTMLElement>(".sc-inline");
    const target = box?.querySelector<HTMLElement>(".stage");
    if (!box || !target) return;
    const view = stepView(step.dataset);
    if (view.push) {
      const p = inlinePush();
      if (p) box.appendChild(p);
      box.classList.add("push-on");
    }
    // Экран «Вызов завершён» карточка показывает только на переходе из
    // живого звонка, поэтому шаг ended стартует из разговора шага 05.
    const ended = view.phase === "ended";
    const inline = new DemoHost(target, {
      layout: "full",
      phase: ended ? "active" : view.phase,
      talkSec: ended ? ENDED_TALK_SEC : view.talkSec,
    });
    await inline.mount();
    // Открытая дверь, окно ответа и удержание ended выставляет setPhase.
    const show = (): void =>
      inline.setPhase(view.phase, { doorOpen: view.doorOpen, talkSec: view.talkSec });
    show();
    inlineHosts.set(box, show);
    refresh.observe(box);
  };

  // Высота контейнеров зарезервирована в CSS, поэтому монтаж сразу всех шести
  // не сдвигает страницу. Карточки монтируются по одной с уступкой главному
  // потоку, чтобы их рендеры не складывались в одну задачу на загрузке.
  const mountInline = async (): Promise<void> => {
    for (const step of steps) {
      await new Promise((r) => setTimeout(r));
      await mountStep(step);
    }
  };

  // ---- Переключение раскладок ----

  const mq = window.matchMedia(MOBILE_QUERY);
  const state: ModeState = { mobile: mq.matches, stageMounted: false, inlineMounted: false };
  let sectionVisible = false;
  let listening = false;

  const listen = (on: boolean): void => {
    if (on === listening) return;
    listening = on;
    if (on) window.addEventListener("scroll", onScroll, { passive: true });
    else window.removeEventListener("scroll", onScroll);
  };

  const sync = async (): Promise<void> => {
    state.mobile = mq.matches;
    const plan = planMode(state);
    listen(plan.trackScroll && sectionVisible);
    if (plan.mountInline) {
      state.inlineMounted = true;
      await mountInline();
    }
    if (plan.mountStage) {
      state.stageMounted = true;
      await host.mount();
      current = null;
    }
    if (planMode(state).trackScroll) pick();
  };

  // Считаем только пока секция видима.
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) sectionVisible = e.isIntersecting;
      listen(planMode(state).trackScroll && sectionVisible);
      if (sectionVisible && planMode(state).trackScroll) pick();
    },
    { rootMargin: "10% 0px 10% 0px" },
  );
  io.observe(section);
  // Сбой монтирования при смене раскладки — предупреждение, как у safe(),
  // а не необработанный rejection.
  mq.addEventListener("change", () => safe("scenario layout", sync));
  await sync();
}
