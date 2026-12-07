// На телефоне сценарии — аккордеон (сначала пять); на десктопе — список
// слева и открытый сценарий справа. Адрес `#alice` (или `#recipe-<id>`)
// выбирает сценарий и прокручивает к нему — при загрузке и при смене адреса.
import {
  AUTOMATIONS,
  DIFFICULTY_LABELS,
  type AutomationRecipe,
} from "../data/automations";
import { codeBlock } from "../lib/code-block";
import { entityFill } from "../lib/entity-fill";
import { icon } from "../lib/icons";
import { recipeIconParts } from "../lib/recipe-icons";
import { orderRecipes, recipeFromHash } from "../lib/recipe-link";
import { revealNow } from "../lib/reveal";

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
  // Статичный список из сборки — для поиска и без JS; остров его заменяет.
  root.querySelector(".auto-static")?.remove();
  const pages = root.dataset.scenarios;
  const body = (recipe: AutomationRecipe) => recipeBody(recipe, pages);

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

  const rows = recipes.map((recipe) => renderRow(recipe, body(recipe)));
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
      view.replaceChildren(renderView(recipe, body(recipe)));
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

  // Посетитель сам выбрал сценарий или раскрыл список — отложенный повтор
  // прямой ссылки (после load) его выбор не перебивает.
  let replay = false;

  // На десктопе строка выбирает сценарий, а не раскрывается.
  rows.forEach((row, index) => {
    row.querySelector("summary")?.addEventListener("click", (e) => {
      replay = false;
      if (!split.matches) return;
      e.preventDefault();
      select(index);
    });
  });
  more.addEventListener("click", () => {
    replay = false;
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
  // `focus` — переход по ссылке на странице. При загрузке по адресу фокус не
  // трогаем: посетитель пришёл извне, рамка фокуса на заголовке была бы шумом.
  const openFromHash = (hash: string, focus = false): boolean => {
    const id = recipeFromHash(hash, ids);
    if (!id) return false;
    const index = ids.indexOf(id);
    if (index >= (split.matches ? VISIBLE_SPLIT : VISIBLE)) expanded = true;
    selected = index;
    paint();
    const row = rows[index];
    // Открыт один сценарий: name="automations" закрывает остальные не во всех
    // браузерах.
    if (!split.matches) rows.forEach((r, i) => (r.open = i === index));
    const target = split.matches || index === 0 ? heading : row;
    if (target) {
      revealNow(target);
      target.scrollIntoView({ block: "start" });
    }
    // Следующий Tab — из открытого сценария, а не от ссылки: на телефоне
    // фокус на его строке, на десктопе — на заголовке карточки справа.
    if (focus) {
      const opened = split.matches
        ? view.querySelector<HTMLElement>(".auto-card h3")
        : row?.querySelector<HTMLElement>("summary");
      opened?.focus({ preventScroll: true });
    }
    return true;
  };

  const linked = openFromHash(location.hash);
  if (linked && document.readyState !== "complete") {
    // Шрифты и демо выше по странице ещё меняют высоту: повторить после load,
    // если посетитель за это время не выбрал другой сценарий.
    replay = true;
    window.addEventListener("load", () => {
      if (replay) openFromHash(location.hash);
      replay = false;
    }, { once: true });
  }
  // Страница оператора показывает свой сценарий (data-first) открытым и без
  // адреса; на десктопе он и так открыт справа. Без прокрутки — это не ссылка.
  if (!linked && root.dataset.first && !split.matches && rows[0]) rows[0].open = true;
  window.addEventListener("hashchange", () => openFromHash(location.hash, true));
  // Повторный клик по той же ссылке адрес не меняет — hashchange не будет.
  document.addEventListener("click", (e) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href^='#']");
    if (!link || link.hash !== location.hash) return;
    if (openFromHash(link.hash, true)) e.preventDefault();
  });
}

function recipeIcon(recipe: AutomationRecipe, large = false): HTMLElement {
  const { svg, color } = recipeIconParts(recipe.id);
  const anchor = document.createElement("span");
  anchor.className = large ? "ic lg" : "ic";
  anchor.style.setProperty("--c", color);
  anchor.innerHTML = svg;
  return anchor;
}

/** Содержимое сценария; `pages` — путь к страницам сценариев от текущей. */
function recipeBody(recipe: AutomationRecipe, pages?: string): HTMLElement[] {
  const story = document.createElement("p");
  story.textContent = recipe.story;
  const out: HTMLElement[] = [story];
  if (recipe.requires.length) {
    const requires = document.createElement("div");
    requires.className = "flow-req";
    const label = document.createElement("p");
    label.textContent = "Понадобится:";
    const list = document.createElement("ul");
    for (const item of recipe.requires) {
      const li = document.createElement("li");
      li.textContent = item;
      list.appendChild(li);
    }
    requires.append(label, list);
    out.push(requires);
  }
  if (recipe.kind === "dashboard") {
    const hint = document.createElement("p");
    hint.className = "flow-req";
    hint.textContent = "Это код вкладки панели Home Assistant, а не автоматизации.";
    out.push(hint);
  }
  // Свои имена — под раскрытием, чтобы карточка оставалась короткой. Вписанное
  // общее для всех сценариев: в коде остальных карточек оно уже подставлено.
  if (recipe.entities.length) {
    const fill = document.createElement("details");
    fill.className = "ent-more";
    const summary = document.createElement("summary");
    summary.textContent = "Подставить свои имена";
    fill.append(summary, entityFill(recipe.entities));
    out.push(fill);
  }
  // В карточке — превью кода с «Показать целиком»; целиком — на странице сценария.
  out.push(codeBlock(recipe.yaml, recipe.id, { fold: true, entities: recipe.entities }));
  if (pages !== undefined) {
    const link = document.createElement("a");
    link.className = "auto-page";
    link.href = `${pages}${recipe.id}/`;
    link.textContent = "Страница сценария →";
    out.push(link);
  }
  return out;
}

function renderView(recipe: AutomationRecipe, content: HTMLElement[]): HTMLElement {
  const card = document.createElement("article");
  card.className = "auto-card";
  const head = document.createElement("div");
  head.className = "auto-card-head";
  const title = document.createElement("h3");
  title.textContent = recipe.title;
  // Цель фокуса после прямой ссылки на сценарий.
  title.tabIndex = -1;
  const diff = document.createElement("span");
  diff.className = `badge diff-${recipe.difficulty}`;
  diff.textContent = DIFFICULTY_LABELS[recipe.difficulty];
  const titles = document.createElement("div");
  titles.append(title, diff);
  head.append(recipeIcon(recipe, true), titles);
  card.append(head, ...content);
  return card;
}

function renderRow(recipe: AutomationRecipe, content: HTMLElement[]): HTMLDetailsElement {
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
  body.append(...content);
  row.append(summary, body);
  return row;
}
