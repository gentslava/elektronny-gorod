// Плитки устройств и отчёт: все правила совместимости остаются в data.
import {
  DEVICES,
  DEVICE_FEATURES,
  VERDICT_LABELS,
  checkCompatibility,
  type Device,
  type HaVersion,
} from "../data/compatibility";
import { project } from "../data/project";
import { icon, type IconName } from "../lib/icons";

const DEVICE_ICONS: Record<Device, IconName> = {
  intercom: "intercom",
  camera: "cctv",
  lock: "gate",
};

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

    const list = document.createElement("div");
    list.className = "verdicts";
    for (const item of report.items) {
      const row = document.createElement("details");
      row.className = `v v-${item.verdict}`;
      const head = document.createElement("summary");
      head.className = "v-head";
      const dot = document.createElement("i");
      dot.className = "v-dot";
      dot.setAttribute("aria-hidden", "true");
      const name = document.createElement("span");
      name.className = "v-label";
      name.textContent = item.label;
      const verdict = document.createElement("em");
      verdict.className = "verdict";
      verdict.textContent = VERDICT_LABELS[item.verdict];
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = item.note;
      head.append(dot, name, verdict);
      row.append(head, note);
      list.appendChild(row);
    }
    result.appendChild(list);
  };
  version.addEventListener("change", render);
  render();
}
