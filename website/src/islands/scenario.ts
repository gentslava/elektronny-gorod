// На десктопе этап звонка выбирается скроллом; на телефоне — в конфигураторе.
import { DemoHost } from "../demo/demo-host";
import { fadeIn, reducedMotion } from "../lib/motion";
import { safe } from "../lib/page";
import type { DemoPhase } from "../demo/scenario";

/** Граница раскладок; совпадает с @media в site.css. */
export const MOBILE_QUERY = "(max-width: 720px)";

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

export interface PhaseStep {
  phase: DemoPhase;
  doorOpen: boolean;
  talkSec: number;
}

/** Фазы, после которых ended показывает «Вызов завершён» (или уже показан). */
const ENDED_FROM: ReadonlySet<DemoPhase> = new Set<DemoPhase>([
  "ringing",
  "connecting",
  "active",
  "ended",
]);

/**
 * Через какие фазы провести карточку, чтобы она показала шаг. Экран «Вызов
 * завершён» карточка рисует только на переходе из живого звонка, поэтому в
 * ended из ожидания идём через разговор шага 05.
 */
export function phaseRoute(
  from: DemoPhase,
  view: StepView,
): [PhaseStep, ...PhaseStep[]] {
  const target = { phase: view.phase, doorOpen: view.doorOpen, talkSec: view.talkSec };
  if (view.phase !== "ended" || ENDED_FROM.has(from)) return [target];
  return [{ phase: "active", doorOpen: false, talkSec: ENDED_TALK_SEC }, target];
}

/** Карточка, которой управляет showStep: её часть DemoHost. */
export type StepHost = Pick<DemoHost, "getPhase" | "setPhase" | "rendered">;

/**
 * Показать шаг на карточке: фазы маршрута по очереди, с рендером между ними —
 * переход карточка замечает только между двумя рендерами. `stale` прерывает
 * маршрут, если за время рендера выбран уже другой шаг.
 */
export async function showStep(
  host: StepHost,
  view: StepView,
  stale: () => boolean = () => false,
): Promise<void> {
  for (const [i, s] of phaseRoute(host.getPhase(), view).entries()) {
    if (i > 0) {
      await host.rendered();
      if (stale()) return;
    }
    host.setPhase(s.phase, { doorOpen: s.doorOpen, talkSec: s.talkSec });
  }
}

export interface ModeState {
  mobile: boolean;
  stageMounted: boolean;
}
export interface ModePlan {
  mountStage: boolean;
  trackScroll: boolean;
}
/** На телефоне рассказ использует карточку конфигуратора. */
export function planMode(s: ModeState): ModePlan {
  return { mountStage: !s.mobile && !s.stageMounted, trackScroll: !s.mobile };
}

export async function initScenario(): Promise<void> {
  const stage = document.getElementById("sc-stage");
  const section = document.querySelector<HTMLElement>(".desktop-story");
  const steps = [...document.querySelectorAll<HTMLElement>("#sc-steps .sc-step")];
  if (!stage || !section || !steps.length) return;
  const shell = document.getElementById("sc-shell");
  const push = document.getElementById("sc-push");
  const mq = matchMedia(MOBILE_QUERY);
  let host: DemoHost | undefined;
  let ready = false;
  let current: HTMLElement | undefined;
  let revision = 0;
  let pushOn = false;
  let mounting = 0;
  const apply = (step: HTMLElement): void => {
    if (!host || step === current) return;
    current = step;
    steps.forEach((s) => s.classList.toggle("current", s === step));
    const view = stepView(step.dataset);
    const seq = ++revision;
    const stale = (): boolean => seq !== revision;
    const card = host;
    const showPush = (): void => {
      pushOn = view.push;
      shell?.classList.toggle("push-on", view.push);
      if (!push) return;
      if (view.push || push.hidden || !push.animate || reducedMotion()) {
        push.hidden = !view.push;
        return;
      }
      // Пуш уходит вверх и тает, пока под ним проявляется экран вызова.
      const out = push.animate({ opacity: [1, 0], transform: ["none", "translateY(-12px)"] }, { duration: 240, easing: "ease-in", fill: "forwards" });
      const hide = (): void => {
        out.cancel();
        if (!stale()) push.hidden = true;
      };
      out.onfinish = hide;
      setTimeout(hide, 320);
    };
    // Сигнал по нити доходит до текущего шага.
    const index = steps.indexOf(step);
    const wrap = section.querySelector<HTMLElement>(".wrap");
    if (wrap) {
      const top = step.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
      wrap.style.setProperty("--signal", `${Math.round(top + 52)}px`);
    }
    steps.forEach((s, i) => s.classList.toggle("passed", i < index));
    // Этапы звонка карточка меняет внутри себя. Когда звонок появляется
    // (или уходит обратно в ожидание), прежний экран остаётся, пока новая
    // карточка не нарисована, — затем за один кадр подменяется ею.
    if ((card.getPhase() === "idle") === (view.phase === "idle")) {
      showPush();
      void showStep(card, view, stale);
      return;
    }
    void (async () => {
      await showStep(card, view, stale);
      await card.rendered();
      if (stale()) return;
      // Под пушем экран приглушён: он сам разгорается CSS-переходом.
      // Без пуша новая карточка проявляется из прозрачности.
      const dimmed = pushOn;
      showPush();
      if (!dimmed && !view.push) fadeIn(stage);
    })();
  };

  const pick = (): void => {
    if (!ready || mq.matches) return;
    const center = innerHeight / 2;
    const nearest = steps.reduce((a, b) => {
      const distance = (el: HTMLElement): number => {
        const r = el.getBoundingClientRect();
        return Math.abs((r.top + r.bottom) / 2 - center);
      };
      return distance(a) < distance(b) ? a : b;
    });
    apply(nearest);
  };
  let ticking = false;
  const onScroll = (): void => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; pick(); });
  };
  const sync = async (): Promise<void> => {
    const seq = ++mounting;
    ready = false;
    ++revision;
    window.removeEventListener("scroll", onScroll);
    host?.destroy();
    host = undefined;
    current = undefined;
    const plan = planMode({ mobile: mq.matches, stageMounted: false });
    if (!plan.mountStage) return;
    const next = new DemoHost(stage, { phase: "idle" });
    host = next;
    await next.mount();
    // Следующий sync уже уничтожил старый host до своего mount. Повторный
    // destroy здесь очистил бы общую сцену вместе с новой карточкой.
    if (seq !== mounting) return;
    ready = true;
    if (plan.trackScroll) window.addEventListener("scroll", onScroll, { passive: true });
    pick();
  };
  mq.addEventListener("change", () => safe("scenario layout", sync));
  await sync();
}
