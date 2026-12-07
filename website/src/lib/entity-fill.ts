// Свои имена вместо заготовок в коде сценариев. Посетитель вписывает ID
// сущности под рецептом — код всех сценариев на всех страницах подставляет
// его вживую. Значения общие (ключ — заготовка, например `lock.YOUR_INTERCOM`)
// и живут в localStorage этого браузера; без хранилища работают до перезагрузки.
// Значения попадают на страницу только текстом (textContent), не разметкой.

const KEY = "eg-entity-ids";

export type EntityValues = Readonly<Record<string, string>>;

/** Домен заготовки: `lock` у `lock.YOUR_INTERCOM`. */
export const entityDomain = (placeholder: string): string => placeholder.slice(0, placeholder.indexOf("."));

const escapeRe = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Ввод посетителя → идентификатор объекта (entity_id). Пусто — заготовка остаётся. Без домена
 * (`front_door`) домен дописывается. Чужой домен или недопустимые символы —
 * ошибка, в коде остаётся заготовка.
 */
export function normalizeEntity(placeholder: string, raw: string): { value: string | null; error?: string } {
  const input = raw.trim();
  if (!input) return { value: null };
  const domain = entityDomain(placeholder);
  const full = input.includes(".") ? input : `${domain}.${input}`;
  if (new RegExp(`^${escapeRe(domain)}\\.[a-z0-9_]+$`).test(full)) return { value: full };
  const error = full.startsWith(`${domain}.`)
    ? "Латинские строчные буквы, цифры и _, например front_door"
    : `Здесь нужно имя вида ${domain}.front_door`;
  return { value: null, error };
}

/** Заготовка в тексте — целым словом: `lock.YOUR_INTERCOM` не задевает `lock.YOUR_INTERCOM_2`. */
const placeholderRe = (placeholders: string[]): RegExp | null =>
  placeholders.length
    ? new RegExp(`(?<![\\w.])(${placeholders.map(escapeRe).join("|")})(?!\\w)`, "g")
    : null;

/** Текст кода по кускам: подставленные значения отмечены `filled`. */
export function fillSegments(
  text: string,
  placeholders: string[],
  values: EntityValues,
): { text: string; filled: boolean }[] {
  const re = placeholderRe(placeholders.filter((p) => values[p]));
  if (!re) return [{ text, filled: false }];
  const out: { text: string; filled: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(re)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), filled: false });
    out.push({ text: values[match[1] as string] as string, filled: true });
    last = at + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), filled: false });
  return out;
}

/** Код с подставленными значениями — ровно то, что видно и копируется. */
export const applyEntities = (text: string, placeholders: string[], values: EntityValues): string =>
  fillSegments(text, placeholders, values)
    .map((s) => s.text)
    .join("");

/* ---------- Общее хранилище ---------- */

function read(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!parsed || typeof parsed !== "object") return {};
    // Хранилище — чужие данные: берём только то, что прошло бы проверку поля.
    const out: Record<string, string> = {};
    for (const [placeholder, value] of Object.entries(parsed)) {
      if (!/^[a-z_]+\.\w+$/.test(placeholder) || typeof value !== "string") continue;
      const checked = normalizeEntity(placeholder, value).value;
      if (checked) out[placeholder] = checked;
    }
    return out;
  } catch {
    return {};
  }
}

let values: Record<string, string> = read();

/**
 * Кого обновлять при смене значений — только то, что сейчас на странице.
 * Подписок нет: модуль не держит ссылок на элементы (WeakMap), удалённая
 * карточка острова выпадает сама и не пересобирается.
 */
const WATCH = "data-ent-watch";
const renderers = new WeakMap<Element, () => void>();

/** Обновлять элемент при смене значений, пока он на странице. */
export function watchEntities(el: Element, render: () => void): void {
  renderers.set(el, render);
  el.setAttribute(WATCH, "");
}

function refresh(): void {
  for (const el of document.querySelectorAll(`[${WATCH}]`)) renderers.get(el)?.();
}

function changed(): void {
  try {
    if (Object.keys(values).length) localStorage.setItem(KEY, JSON.stringify(values));
    else localStorage.removeItem(KEY);
  } catch {
    // Без хранилища значения живут до перезагрузки страницы.
  }
  refresh();
}

export const entityValues = (): EntityValues => values;

export function setEntity(placeholder: string, value: string | null): void {
  if ((values[placeholder] ?? null) === value) return;
  values = { ...values };
  if (value) values[placeholder] = value;
  else delete values[placeholder];
  changed();
}

export function resetEntities(): void {
  values = {};
  changed();
}

/** Перечитать хранилище — для тестов и вкладок, где значения сменили. */
export function reloadEntities(): void {
  values = read();
  refresh();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === null) reloadEntities();
  });
}

/* ---------- Поля под рецептом ---------- */

let forms = 0;

/**
 * Поля «Замените на свои»: поле на каждую заготовку, подсказка, где взять
 * имя, и «Сбросить». Подпись поля — сама заготовка.
 */
export function entityFill(placeholders: string[]): HTMLElement {
  const n = ++forms;
  const root = document.createElement("div");
  root.className = "ent-fill";

  const hint = document.createElement("p");
  hint.className = "ent-hint";
  hint.id = `ent-${n}-hint`;
  hint.textContent =
    "Впишите свои имена — код обновится сам. Где их взять: Настройки → Устройства и службы → Объекты. Или долгое нажатие на объект → ⚙ → Идентификатор объекта.";

  const fields = document.createElement("div");
  fields.className = "ent-fields";
  const inputs = placeholders.map((placeholder, i) => {
    const id = `ent-${n}-${i}`;
    const field = document.createElement("div");
    field.className = "ent-field";
    const label = document.createElement("label");
    label.htmlFor = id;
    const code = document.createElement("code");
    code.textContent = placeholder;
    label.append(code);
    const input = document.createElement("input");
    input.id = id;
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.dataset.placeholder = placeholder;
    const error = document.createElement("p");
    error.className = "ent-err";
    error.id = `${id}-err`;
    error.hidden = true;

    const showError = (message?: string): void => {
      error.textContent = message ?? "";
      error.hidden = !message;
      input.setAttribute("aria-invalid", String(Boolean(message)));
      input.setAttribute("aria-describedby", message ? `${hint.id} ${error.id}` : hint.id);
    };
    showError();
    // Верное значение подставляется сразу; ошибка — когда поле покинули или
    // нажали Enter, чтобы не мигать на полуслове. Исправленное — снимает её.
    input.addEventListener("input", () => {
      const { value, error: message } = normalizeEntity(placeholder, input.value);
      setEntity(placeholder, value);
      if (!message) showError();
    });
    // Покинули поле — показать имя целиком: `podezd` станет `lock.podezd`.
    input.addEventListener("change", () => {
      const { value, error: message } = normalizeEntity(placeholder, input.value);
      if (value) input.value = value;
      showError(message);
    });
    field.append(label, input, error);
    fields.append(field);
    return { input, placeholder, showError };
  });

  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "ent-reset";
  reset.textContent = "Сбросить";
  reset.addEventListener("click", () => {
    resetEntities();
    for (const { input, showError } of inputs) {
      input.value = "";
      showError();
    }
  });

  // Поля показывают общие значения: вписанное в другом рецепте появляется и
  // здесь. Текст поля, который уже значит то же самое (`podezd` при
  // `lock.podezd`, недописанное при пустом значении), не трогаем — иначе
  // правка одного поля стирала бы набранное в соседнем.
  const sync = (): void => {
    const current = entityValues();
    for (const { input, placeholder, showError } of inputs) {
      const value = current[placeholder] ?? null;
      if (normalizeEntity(placeholder, input.value).value === value) continue;
      input.value = value ?? "";
      showError();
    }
  };
  sync();
  watchEntities(root, sync);

  root.append(hint, fields, reset);
  return root;
}
