// Все рецепты используют один аккордеон: сначала пять, остальные — по кнопке.
import {
  AUTOMATIONS,
  DIFFICULTY_LABELS,
  type AutomationRecipe,
} from "../data/automations";
import { codeBlock } from "../lib/code-block";
import { icon, type IconName } from "../lib/icons";

const RECIPE_ICONS: Record<string, [IconName, string]> = {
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

export function initAutomations(): void {
  const root = document.getElementById("auto-rows");
  if (!root) return;

  // Порядок первых пяти повторяет утверждённый макет.
  const recipes = [...AUTOMATIONS];
  const station = recipes.findIndex((r) => r.id === "yandex-station");
  if (station > 4) recipes.splice(4, 0, ...recipes.splice(station, 1));

  const rows = recipes.map(renderRow);
  rows.forEach((row, index) => {
    row.hidden = index >= 5;
    root.appendChild(row);
  });

  const more = document.createElement("button");
  more.type = "button";
  more.className = "more auto-more";
  more.textContent = `Все сценарии — ${recipes.length}`;
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-controls", root.id);
  more.addEventListener("click", () => {
    const expanded = more.getAttribute("aria-expanded") !== "true";
    rows.forEach((row, index) => {
      row.hidden = !expanded && index >= 5;
      if (row.hidden) row.open = false;
    });
    more.setAttribute("aria-expanded", String(expanded));
    more.textContent = expanded ? "Показать меньше" : `Все сценарии — ${recipes.length}`;
  });
  root.after(more);
}

function renderRow(recipe: AutomationRecipe): HTMLDetailsElement {
  const row = document.createElement("details");
  row.className = "row auto-row";
  row.name = "automations";
  row.id = `recipe-${recipe.id}`;
  const summary = document.createElement("summary");
  const [iconName, color] = RECIPE_ICONS[recipe.id] ?? ["wand", "var(--accent)"];
  const anchor = document.createElement("span");
  anchor.className = "ic";
  anchor.style.setProperty("--c", color);
  anchor.innerHTML = icon(iconName);
  const title = document.createElement("span");
  title.className = "auto-title";
  title.textContent = recipe.title;
  const diff = document.createElement("span");
  diff.className = `diff diff-${recipe.difficulty}`;
  diff.textContent = DIFFICULTY_LABELS[recipe.difficulty];
  const chevron = document.createElement("span");
  chevron.className = "chev";
  chevron.innerHTML = icon("chev");
  summary.append(anchor, title, diff, chevron);

  const body = document.createElement("div");
  body.className = "body";
  const story = document.createElement("p");
  story.textContent = recipe.story;
  body.appendChild(story);
  if (recipe.requires.length) {
    const requires = document.createElement("p");
    requires.className = "flow-req";
    requires.textContent = `Понадобится: ${recipe.requires.join("; ")}.`;
    body.appendChild(requires);
  }
  if (recipe.kind === "dashboard") {
    const hint = document.createElement("p");
    hint.textContent = "Это код вкладки панели Home Assistant, а не автоматизации.";
    body.appendChild(hint);
  }
  body.appendChild(codeBlock(recipe.yaml, recipe.id));
  row.append(summary, body);
  return row;
}
