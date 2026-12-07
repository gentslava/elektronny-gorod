// Иконка и цвет каждого сценария. Общие для острова сценариев и страниц
// сценариев, которые собираются при сборке, — поэтому без DOM.
import { icon, type IconName } from "./icons";

export const RECIPE_ICONS: Record<string, [IconName, string]> = {
  "push-with-camera": ["image", "var(--warn)"],
  "push-on-ring": ["bell", "var(--warn)"],
  "missed-call": ["missed", "var(--danger)"],
  "hallway-light": ["bulb", "var(--warn)"],
  "yandex-station": ["speaker", "var(--accent)"],
  "mute-media": ["music", "var(--accent)"],
  "family-notify": ["users", "var(--accent)"],
  "logbook-entry": ["book", "var(--ink-2)"],
  "tablet-call-screen": ["tablet", "var(--accent)"],
  "camera-panel": ["grid", "var(--accent)"],
  "locks-panel": ["lockI", "var(--success)"],
  "face-known": ["smile", "var(--accent)"],
  "night-dnd": ["moonI", "var(--ink-2)"],
  "bedside-button": ["bed", "var(--success)"],
  "low-balance": ["wallet", "var(--warn)"],
  "days-to-block": ["alert", "var(--danger)"],
  "evening-snapshot": ["image", "var(--ink-2)"],
};

export function recipeIconParts(id: string): { svg: string; color: string } {
  const [name, color] = RECIPE_ICONS[id] ?? ["wand", "var(--accent)"];
  return { svg: icon(name), color };
}

/** Разметка иконки сценария: та же, что строит остров. */
export function recipeIconHtml(id: string, large = false): string {
  const { svg, color } = recipeIconParts(id);
  return `<span class="${large ? "ic lg" : "ic"}" style="--c:${color}" aria-hidden="true">${svg}</span>`;
}
