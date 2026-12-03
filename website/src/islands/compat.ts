// Плитки устройств и отчёт: все правила совместимости остаются в data.
import {
  DEVICES,
  DEVICE_FEATURES,
  VERDICT_LABELS,
  checkCompatibility,
  groupItems,
  type Device,
  type FeatureId,
  type HaVersion,
} from "../data/compatibility";
import { project } from "../data/project";
import { icon, type IconName } from "../lib/icons";

const DEVICE_ICONS: Record<Device, IconName> = {
  intercom: "intercom",
  camera: "cctv",
  lock: "gate",
};

const FEATURE_ICONS: Record<FeatureId, [IconName, string]> = {
  video: ["video", "var(--accent)"],
  "doorbell-event": ["bell", "var(--warn)"],
  "open-door": ["key", "var(--success)"],
  history: ["book", "var(--ink-2)"],
  audio: ["volume", "var(--accent)"],
  talk: ["mic", "var(--success)"],
  rtsp: ["grid", "var(--ink-2)"],
  "motion-history": ["image", "var(--ink-2)"],
};

const GROUP_ICONS = { ready: "zap", setup: "sliders" } as const;

export function initCompat(): void {
  const form = document.getElementById("compat-form") as HTMLFormElement | null;
  const result = document.getElementById("compat-result");
  if (!form || !result) return;
  let device: Device = "intercom";

  const devices = document.createElement("div");
  devices.className = "devs";
  devices.setAttribute("role", "group");
  devices.setAttribute("aria-label", "Ваше устройство");
  const buttons = new Map<Device, HTMLButtonElement>();
  for (const key of Object.keys(DEVICES) as Device[]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dev";
    button.innerHTML = `<span class="ic lg">${icon(DEVICE_ICONS[key])}</span>`;
    button.append(DEVICES[key]);
    button.addEventListener("click", () => {
      device = key;
      render();
    });
    buttons.set(key, button);
    devices.appendChild(button);
  }
  form.appendChild(devices);

  const options = document.createElement("details");
  options.className = "compat-options";
  const summary = document.createElement("summary");
  summary.textContent = "Проверить версию Home Assistant";
  const label = document.createElement("label");
  label.textContent = "Версия Home Assistant ";
  const version = document.createElement("select");
  version.name = "c-ha";
  for (const [value, title] of [
    ["ok", `${project.minHomeAssistant} или новее`],
    ["old", "Старее"],
    ["unknown", "Не знаю"],
  ] as const) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = title ?? "";
    version.appendChild(option);
  }
  label.appendChild(version);
  options.append(summary, label);
  form.appendChild(options);
  result.setAttribute("aria-live", "polite");

  const render = (): void => {
    buttons.forEach((button, key) => {
      const active = key === device;
      button.classList.toggle("on", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const report = checkCompatibility({
      device,
      haVersion: version.value as HaVersion,
      features: DEVICE_FEATURES[device],
    });
    result.replaceChildren();
    const summary = document.createElement("p");
    summary.className = "compat-summary";
    summary.textContent = report.summary;
    // Равенство операторов уже объяснено в lead секции.
    if (report.blocked || version.value === "unknown") result.appendChild(summary);

    for (const group of groupItems(report.items)) {
      const block = document.createElement("div");
      block.className = `v-group v-group-${group.group}`;
      const title = document.createElement("h3");
      title.className = "v-group-title";
      title.innerHTML = icon(GROUP_ICONS[group.group]);
      title.append(group.title);
      const list = document.createElement("div");
      list.className = "verdicts";
      for (const item of group.items) {
        const row = document.createElement("details");
        row.className = `v v-${item.verdict}`;
        const head = document.createElement("summary");
        head.className = "v-head";
        const [featureIcon, color] = FEATURE_ICONS[item.feature];
        const mark = document.createElement("span");
        mark.className = "ic v-ic";
        mark.style.setProperty("--c", color);
        mark.innerHTML = icon(featureIcon);
        const name = document.createElement("span");
        name.className = "v-label";
        name.textContent = item.label;
        head.append(mark, name);
        const need = VERDICT_LABELS[item.verdict];
        if (need) {
          const verdict = document.createElement("span");
          verdict.className = "verdict";
          verdict.textContent = need;
          head.appendChild(verdict);
        }
        const note = document.createElement("p");
        note.className = "note";
        note.textContent = item.note;
        row.append(head, note);
        list.appendChild(row);
      }
      block.append(title, list);
      result.appendChild(block);
    }
  };
  version.addEventListener("change", render);
  render();
}
