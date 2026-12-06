// Общая модель карточки: мобильный рассказ и десктопные настройки.
import { DemoHost } from "../demo/demo-host";
import { bindCopyButton, IC_CHECK, IC_COPY } from "../lib/code-block";
import { fadeIn } from "../lib/motion";
import { initSegments } from "../lib/segment";
import { showStep, stepView } from "./scenario";

export const CALL_STEPS = ["ringing", "active", "door", "ended"] as const;
export type CallStep = typeof CALL_STEPS[number];
export const STORY: Record<CallStep, readonly [string, string, string]> = {
  ringing: ["Гость звонит в домофон", "Через секунду на телефоне и панели появляется видео с камеры домофона.", "event: ring"],
  active: ["Вы отвечаете", "Нажмите «Принять» — и говорите с гостем, как по видеосвязи.", "elektronny_gorod.answer"],
  door: ["Открываете дверь", "Сдвиньте ключ вправо. Отвечать не обязательно — например, если пришёл курьер.", "lock.unlock"],
  ended: ["Звонок закончился", "Он сохранился в истории звонков. Если вы настроили сценарии, они уже сработали.", "event: ended"],
};
/**
 * Настоящая ширина экрана устройства. Карточка выбирает раскладку по своей
 * ширине (container query), поэтому рисуем её в этой ширине и уменьшаем
 * через zoom под колонку — иначе планшет и панель не отличить.
 */
export const DEVICE_WIDTH = { phone: 390, tablet: 820, panel: 1280 } as const;
export type Device = keyof typeof DEVICE_WIDTH;
/** Во сколько раз уменьшить экран устройства, чтобы он поместился в колонку. */
export function deviceZoom(device: Device, available: number): number {
  return available > 0 ? Math.min(1, available / DEVICE_WIDTH[device]) : 1;
}

export function buildYaml(layout: "full" | "compact"): string {
  return ["type: custom:eg-intercom-call-card", ...(layout === "compact" ? ["layout: compact"] : []),
    "camera: camera.YOUR_INTERCOM_intercom_call", "doorbells:",
    "  - call_state: sensor.YOUR_INTERCOM_call_state", "    doorbell_camera: camera.YOUR_INTERCOM",
    "    lock: lock.YOUR_INTERCOM", "    name: Подъезд"].join("\n");
}

export async function initPlayground(): Promise<void> {
  const stage = document.getElementById("pg-stage");
  const frame = document.getElementById("pg-frame");
  const reserve = document.getElementById("pg-reserve");
  const zone = document.querySelector<HTMLElement>(".pg-stage-zone");
  const status = document.getElementById("pg-status");
  const story = document.getElementById("pg-story");
  const controls = document.getElementById("pg-controls");
  const yamlCode = document.getElementById("pg-yaml-code");
  const copy = document.getElementById("pg-yaml-copy") as HTMLButtonElement | null;
  if (!stage || !frame || !reserve || !zone || !status || !story || !controls || !yamlCode || !copy) return;
  let layout: "full" | "compact" = "full";
  let device: Device = "phone";
  const mobile = matchMedia("(max-width: 720px)");
  // На телефоне карточка всегда во всю ширину; zoom нужен только десктопу.
  const fit = (): void => {
    if (mobile.matches) {
      frame.style.width = "";
      frame.style.zoom = "";
      return;
    }
    frame.style.width = `${DEVICE_WIDTH[device]}px`;
    frame.style.zoom = String(deviceZoom(device, reserve.clientWidth));
  };
  let step: CallStep = "ringing";
  let sequence = 0;
  let flow: number | undefined;
  const paint = (): void => {
    const [title, text, log] = STORY[step];
    story.replaceChildren();
    const h = document.createElement("h3"); h.textContent = title;
    const p = document.createElement("p"); p.textContent = text;
    const mono = document.createElement("div"); mono.className = "mono"; mono.textContent = log;
    story.append(h, p, mono);
    status.textContent = log;
    controls.querySelectorAll<HTMLInputElement>('input[name="pg-phase"]').forEach((input) => {
      input.checked = input.value === step;
    });
    controls.querySelector<HTMLInputElement>('input[name="pg-phase"]')?.closest(".seg")?.dispatchEvent(new Event("segment-sync"));
    yamlCode.textContent = buildYaml(layout);
  };
  // Этапы звонка карточка меняет внутри себя: без мигания всей карточки.
  const apply = async (next: CallStep): Promise<void> => {
    clearTimeout(flow);
    step = next;
    const revision = ++sequence;
    paint();
    await showStep(host, stepView({ phase: next === "door" ? "active" : next, open: String(next === "door") }), () => revision !== sequence);
  };
  const host = new DemoHost(stage, {
    layout, phase: "ringing",
    onAction: ({ domain, service }) => {
      clearTimeout(flow);
      ++sequence;
      if (service === "answer") {
        host.setPhase("connecting");
        flow = window.setTimeout(() => void apply("active"), 1100);
      } else if (service === "hangup") void apply("ended");
      else if (domain === "lock" && service === "unlock") void apply("door");
    },
  });
  copy.innerHTML = IC_COPY + IC_CHECK + "<span>Скопировать</span>";
  bindCopyButton(copy, () => buildYaml(layout), "card-config");
  initSegments(controls);
  paint();
  try { await host.mount(); }
  catch {
    const fallback = document.createElement("img");
    const light = document.documentElement.dataset.theme === "light";
    fallback.src = `${import.meta.env.BASE_URL}assets/wall-panel${light ? "-light" : ""}.jpg`;
    fallback.alt = "Карточка звонка: живой пример не загрузился";
    stage.replaceChildren(fallback);
    status.textContent = "Не удалось загрузить пример — показан снимок карточки";
    return;
  }
  await apply("ringing");

  // Измеряем все состояния в отдельной невидимой карточке. Видимая карточка
  // не меняется, резерв одинаков и для полной, и для компактной раскладки.
  let measuredWidth = 0;
  let measureRevision = 0;
  const measure = async (): Promise<void> => {
    const width = reserve.clientWidth;
    if (!width || width === measuredWidth) return;
    measuredWidth = width;
    const revision = ++measureRevision;
    const probe = document.createElement("div");
    probe.className = "stage";
    probe.inert = true;
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none";
    document.body.append(probe);
    const sample = new DemoHost(probe, { phase: "ringing" });
    let max = 0;
    try {
      await sample.mount();
      const sizes = mobile.matches
        ? [{ w: width, zoom: 1 }]
        : (Object.keys(DEVICE_WIDTH) as Device[]).map((d) => ({ w: DEVICE_WIDTH[d], zoom: deviceZoom(d, width) }));
      for (const { w, zoom } of sizes) {
        probe.style.width = `${w}px`;
        probe.style.zoom = String(zoom);
        for (const l of ["full", "compact"] as const) {
          sample.setLayout(l);
          for (const next of CALL_STEPS) {
            if (revision !== measureRevision) return;
            await showStep(sample, stepView({ phase: next === "door" ? "active" : next, open: String(next === "door") }));
            await sample.rendered();
            max = Math.max(max, probe.getBoundingClientRect().height);
          }
          sample.setPhase("connecting");
          await sample.rendered();
          max = Math.max(max, probe.getBoundingClientRect().height);
        }
      }
      if (revision === measureRevision) reserve.style.minHeight = `${Math.ceil(max)}px`;
    } finally { sample.destroy(); probe.remove(); }
  };
  controls.addEventListener("change", (e) => {
    const input = e.target as HTMLInputElement;
    if (input.name === "pg-phase") void apply(input.value as CallStep);
    else if (input.name === "pg-device") {
      device = input.value as Device;
      frame.dataset.device = device;
      fit();
      fadeIn(frame);
    }
    else if (input.name === "pg-layout") {
      layout = input.value === "compact" ? "compact" : "full";
      // Новый экземпляр должен увидеть живой звонок перед ended: иначе
      // production-карточка считает, что завершённого звонка ещё не было.
      const next = step;
      const connecting = host.getPhase() === "connecting";
      if (next === "ended") host.setPhase("active");
      host.setLayout(layout);
      const revision = ++sequence;
      paint();
      // setLayout сохраняет connecting. Повтор стабильного шага отменил бы
      // таймер ответа; смена вида не должна прерывать начатое соединение.
      if (connecting) return;
      void host.rendered().then(() => {
        if (revision === sequence) return apply(next);
      });
    }
  });
  new ResizeObserver(() => { fit(); void measure(); }).observe(reserve);
  mobile.addEventListener("change", fit);
  await document.fonts.ready;
  await measure();
}
