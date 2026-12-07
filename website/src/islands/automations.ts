// На телефоне сценарии — аккордеон (сначала пять); на десктопе — список
// слева и открытый сценарий справа. Адрес `#alice` (или `#recipe-<id>`)
// выбирает сценарий и прокручивает к нему — при загрузке и при смене адреса.
import {
  AUTOMATIONS,
  DIFFICULTY_LABELS,
  type AutomationRecipe,
} from "../data/automations";
import { codeBlock } from "../lib/code-block";
import { icon, type IconName } from "../lib/icons";
import { orderRecipes, recipeFromHash } from "../lib/recipe-link";
import { revealNow } from "../lib/reveal";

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

/** С этой ширины сценарии — список слева и открытый сценарий справа. */
export const SPLIT_QUERY = "(min-width: 961px)";
const VISIBLE = 5;
const VISIBLE_SPLIT = 8;

export function initAutomations(): void {
  const root = document.getElementById("auto-rows");
  if (!root) return;

  // Главная — порядок утверждённого макета; страница оператора ставит
  // первым свой сценарий из data-first.
  const recipes = orderRecipes(AUTOMATIONS, root.dataset.first);
  const ids = recipes.map((r) => r.id);

  const split = matchMedia(SPLIT_QUERY);
  const layout = document.createElement("div");
  layout.className = "auto-split";
  const list = document.createElement("div");
  list.className = "auto-list";
  const view = document.createElement("div");
  view.className = "auto-view";
  view.setAttribute("aria-live", "polite");
  root.before(layout);
  list.appendChild(root);
  layout.append(list, view);

  const rows = recipes.map(renderRow);
  rows.forEach((row) => root.appendChild(row));
  let selected = 0;
  let expanded = false;

  const more = document.createElement("button");
  more.type = "button";
  more.className = "more auto-more";
  more.setAttribute("aria-controls", root.id);
  list.appendChild(more);

  // Карточку пересоздаём только при смене сценария: смена списка не должна
  // сбрасывать прокрутку YAML и заново проигрывать появление.
  let rendered = -1;
  const select = (index: number): void => {
    selected = index;
    rows.forEach((row, i) => {
      const summary = row.querySelector("summary");
      if (i === index) summary?.setAttribute("aria-current", "true");
      else summary?.removeAttribute("aria-current");
      row.classList.toggle("current", i === index);
    });
    const recipe = recipes[index];
    if (recipe && rendered !== index) {
      view.replaceChildren(renderView(recipe));
      rendered = index;
    }
  };

  const paint = (): void => {
    const visible = split.matches ? VISIBLE_SPLIT : VISIBLE;
    rows.forEach((row, index) => {
      row.hidden = !expanded && index >= visible;
      if (row.hidden || split.matches) row.open = false;
    });
    more.hidden = recipes.length <= visible;
    more.setAttribute("aria-expanded", String(expanded));
    more.textContent = expanded ? "Показать меньше" : `Все сценарии — ${recipes.length}`;
    layout.classList.toggle("is-split", split.matches);
    if (split.matches) select(selected);
  };

  // На десктопе строка выбирает сценарий, а не раскрывается.
  rows.forEach((row, index) => {
    row.querySelector("summary")?.addEventListener("click", (e) => {
      if (!split.matches) return;
      e.preventDefault();
      select(index);
    });
  });
  more.addEventListener("click", () => {
    expanded = !expanded;
    if (!expanded && selected >= (split.matches ? VISIBLE_SPLIT : VISIBLE)) selected = 0;
    paint();
  });
  split.addEventListener("change", paint);
  paint();

  // Прямая ссылка: выбрать сценарий, при необходимости раскрыть список и
  // прокрутить. К заголовку секции — на десктопе (открытый сценарий справа)
  // и когда сценарий первый; иначе на телефоне — к раскрытой строке.
  const heading = layout.closest("section")?.querySelector("h2") ?? layout;
  const openFromHash = (hash: string): boolean => {
    const id = recipeFromHash(hash, ids);
    if (!id) return false;
    const index = ids.indexOf(id);
    if (index >= (split.matches ? VISIBLE_SPLIT : VISIBLE)) expanded = true;
    selected = index;
    paint();
    const row = rows[index];
    if (row && !split.matches) row.open = true;
    const target = split.matches || index === 0 ? heading : row;
    if (target) {
      revealNow(target);
      target.scrollIntoView({ block: "start" });
    }
    return true;
  };

  if (openFromHash(location.hash) && document.readyState !== "complete") {
    // Шрифты и демо выше по странице ещё меняют высоту: повторить после load.
    window.addEventListener("load", () => openFromHash(location.hash), { once: true });
  }
  window.addEventListener("hashchange", () => openFromHash(location.hash));
  // Повторный клик по той же ссылке адрес не меняет — hashchange не будет.
  document.addEventListener("click", (e) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href^='#']");
    if (!link || link.hash !== location.hash) return;
    if (openFromHash(link.hash)) e.preventDefault();
  });
}

function recipeIcon(recipe: AutomationRecipe, large = false): HTMLElement {
  const [iconName, color] = RECIPE_ICONS[recipe.id] ?? ["wand", "var(--accent)"];
  const anchor = document.createElement("span");
  anchor.className = large ? "ic lg" : "ic";
  anchor.style.setProperty("--c", color);
  anchor.innerHTML = icon(iconName);
  return anchor;
}

function recipeBody(recipe: AutomationRecipe): HTMLElement[] {
  const story = document.createElement("p");
  story.textContent = recipe.story;
  const out: HTMLElement[] = [story];
  if (recipe.requires.length) {
    const requires = document.createElement("p");
    requires.className = "flow-req";
    requires.textContent = `Понадобится: ${recipe.requires.join("; ")}.`;
    out.push(requires);
  }
  if (recipe.kind === "dashboard") {
    const hint = document.createElement("p");
    hint.className = "flow-req";
    hint.textContent = "Это код вкладки панели Home Assistant, а не автоматизации.";
    out.push(hint);
  }
  out.push(codeBlock(recipe.yaml, recipe.id));
  return out;
}

function renderView(recipe: AutomationRecipe): HTMLElement {
  const card = document.createElement("article");
  card.className = "auto-card";
  const head = document.createElement("div");
  head.className = "auto-card-head";
  const title = document.createElement("h3");
  title.textContent = recipe.title;
  const diff = document.createElement("span");
  diff.className = `badge diff-${recipe.difficulty}`;
  diff.textContent = DIFFICULTY_LABELS[recipe.difficulty];
  const titles = document.createElement("div");
  titles.append(title, diff);
  head.append(recipeIcon(recipe, true), titles);
  card.append(head, ...recipeBody(recipe));
  return card;
}

function renderRow(recipe: AutomationRecipe): HTMLDetailsElement {
  const row = document.createElement("details");
  row.className = "row auto-row";
  row.name = "automations";
  row.id = `recipe-${recipe.id}`;
  const summary = document.createElement("summary");
  const title = document.createElement("span");
  title.className = "auto-title";
  title.textContent = recipe.title;
  const diff = document.createElement("span");
  diff.className = `diff diff-${recipe.difficulty}`;
  diff.textContent = DIFFICULTY_LABELS[recipe.difficulty];
  const chevron = document.createElement("span");
  chevron.className = "chev";
  chevron.innerHTML = icon("chev");
  summary.append(recipeIcon(recipe), title, diff, chevron);

  const body = document.createElement("div");
  body.className = "body";
  body.append(...recipeBody(recipe));
  row.append(summary, body);
  return row;
}
