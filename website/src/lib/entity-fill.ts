// Свои имена вместо заготовок в коде сценариев. Посетитель вписывает ID
// сущности под рецептом — код всех сценариев на всех страницах подставляет
// его вживую. Значения общие (ключ — заготовка, например `lock.YOUR_INTERCOM`)
// и живут в localStorage этого браузера; без хранилища работают до перезагрузки.
// Значения попадают на страницу только текстом (textContent), не разметкой.
// Заготовка-список (событие звонка, `list` в entity-hints.ts) принимает
// несколько ID — по строке на каждый, под последней тихая строка «+ ещё
// дверь»: в коде каждый ID становится своим пунктом списка YAML.

import { DOMAIN_NAMES, ENTITY_HINTS, type EntityHint } from "../data/entity-hints";

const KEY = "eg-entity-ids";

export type EntityValues = Readonly<Record<string, string>>;

/** Домен заготовки: `lock` у `lock.YOUR_INTERCOM`. */
export const entityDomain = (placeholder: string): string => placeholder.slice(0, placeholder.indexOf("."));

/** Подпись и пример заготовки; для неизвестной — по домену. */
export const entityHint = (placeholder: string): EntityHint =>
  ENTITY_HINTS[placeholder] ?? {
    label: `Объект ${entityDomain(placeholder)}`,
    example: `${entityDomain(placeholder)}.moi_obekt`,
  };

/** «камера (camera)» — что за объект ввели. */
const kindOf = (domain: string): string => {
  const name = DOMAIN_NAMES[domain];
  return name ? `${name} (${domain})` : `объект ${domain}`;
};

const escapeRe = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Заготовка — пункт списка: в поле несколько ID. */
export const isList = (placeholder: string): boolean => Boolean(ENTITY_HINTS[placeholder]?.list);

/**
 * Ввод посетителя → идентификатор объекта (entity_id). Пусто — заготовка
 * остаётся. Без домена (`podezd`) домен дописывается. Чужой домен или
 * недопустимые символы — ошибка по делу, в коде остаётся заготовка.
 * У списка ID разделяют строки или запятые; значение — ID по строке, без
 * повторов; ошибка в одном — в коде остаётся заготовка, как у одиночного.
 */
export function normalizeEntity(placeholder: string, raw: string): { value: string | null; error?: string } {
  if (!isList(placeholder)) return normalizeOne(placeholder, raw);
  const ids: string[] = [];
  for (const item of raw.split(/[\s,;]+/).filter(Boolean)) {
    const { value, error = "" } = normalizeOne(placeholder, item);
    // Ошибка называет, какой из ID не подошёл.
    if (!value) return { value: null, error: `«${item}»: ${error.charAt(0).toLowerCase()}${error.slice(1)}` };
    if (!ids.includes(value)) ids.push(value);
  }
  return { value: ids.length ? ids.join("\n") : null };
}

function normalizeOne(placeholder: string, raw: string): { value: string | null; error?: string } {
  const input = raw.trim();
  if (!input) return { value: null };
  const domain = entityDomain(placeholder);
  const full = input.includes(".") ? input : `${domain}.${input}`;
  if (new RegExp(`^${escapeRe(domain)}\\.[a-z0-9_]+$`).test(full)) return { value: full };
  const { label, example, note } = entityHint(placeholder);
  const other = /^([a-z_]+)\.[a-z0-9_]+$/.exec(full)?.[1];
  // Ввели объект другого типа — сказать, что ввели и что нужно здесь.
  const error = other
    ? `Это ${kindOf(other)}. Сюда — ${label.charAt(0).toLowerCase()}${label.slice(1)} (${domain}), например ${example}.${note ? ` ${note}` : ""}`
    : `Нужен объект ${domain}, например ${example}.`;
  return { value: null, error };
}

/**
 * Образец для пустого поля двери по уже вписанному полю той же двери:
 * `lock.podezd_lock` или `lock.podezd` → `event.podezd_doorbell_call`, а из
 * события — `lock.podezd_lock`, как на свежей установке (из списка событий —
 * по первому с известным хвостом). Имя двери берётся только по известным
 * хвостам (`door` в данных), у замка — и без хвоста (`doorBare`). Значение не
 * ставится само: у части дверей ID переименованы, образец лишь предлагается.
 */
export function doorSuggestion(placeholder: string, values: EntityValues): string | null {
  const suffix = ENTITY_HINTS[placeholder]?.door;
  if (suffix === undefined) return null;
  for (const [other, hint] of Object.entries(ENTITY_HINTS)) {
    const value = values[other];
    if (other === placeholder || hint.door === undefined || !value) continue;
    for (const item of value.split("\n")) {
      const id = item.slice(item.indexOf(".") + 1);
      const door = id.endsWith(hint.door) ? id.slice(0, -hint.door.length) : hint.doorBare ? id : "";
      if (door) return `${entityDomain(placeholder)}.${door}${suffix}`;
    }
  }
  return null;
}

/** Заготовка в тексте — целым словом: `lock.YOUR_INTERCOM` не задевает `lock.YOUR_INTERCOM_2`. */
const placeholderRe = (placeholders: string[]): RegExp | null =>
  placeholders.length
    ? new RegExp(`(?<![\\w.])(${placeholders.map(escapeRe).join("|")})(?!\\w)`, "g")
    : null;

/**
 * Текст кода по кускам: подставленные значения отмечены `filled`. Список
 * встаёт пунктами: каждый следующий ID — новой строкой с тем же началом,
 * что у заготовки (`          - `), — отступ YAML сохраняется.
 */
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
    const prefix = text.slice(text.lastIndexOf("\n", at - 1) + 1, at);
    (values[match[1] as string] as string).split("\n").forEach((id, i) => {
      if (i) out.push({ text: `\n${prefix}`, filled: false });
      out.push({ text: id, filled: true });
    });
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

/** Сколько строк поле-список показывает без прокрутки. */
export const MAX_LINES = 10;

const px = (value: string): number => parseFloat(value) || 0;

/**
 * Высота поля-списка по содержимому: от одной строки до MAX_LINES, дальше —
 * прокрутка. Пустое поле — по примеру в нём (два ID), чтобы пример не
 * обрезался. Строка «+ ещё дверь» стоит в нижнем отступе поля, поэтому её
 * высота входит в высоту сама. `field-sizing: content` здесь не годится:
 * Safari его не знает.
 */
function fitHeight(input: HTMLTextAreaElement): boolean {
  const style = getComputedStyle(input);
  const line = px(style.lineHeight) || px(style.fontSize) * 1.4;
  const pad = px(style.paddingTop) + px(style.paddingBottom);
  const border = px(style.borderTopWidth) + px(style.borderBottomWidth);
  input.style.height = "auto";
  // Пустое — по строкам примера: значение не трогаем (история правки, курсор).
  const content = input.value ? input.scrollHeight : input.placeholder.split("\n").length * line + pad;
  // scrollHeight — целое, а строка бывает дробной (19.5 px): предел тоже
  // целый, вверх, иначе ровно десять строк читались бы как прокрутка.
  const max = Math.ceil(line * MAX_LINES + pad);
  const height = Math.min(Math.max(content, line + pad), max);
  // scrollHeight — с внутренними отступами, без рамки.
  input.style.height = `${style.boxSizing === "border-box" ? height + border : height - pad}px`;
  input.style.overflowY = content > max ? "auto" : "hidden";
  return content > max;
}

/**
 * Пересчёт высоты при смене ширины поля (окно, колонка, раскрытая карточка) и
 * после загрузки шрифта. Один наблюдатель на все поля. Наблюдается только
 * поле на странице: убранное наблюдатель отпускает (его размер при этом
 * меняется на ноль), вернувшееся подхватывает следующий пересчёт.
 */
const widths = new WeakMap<Element, { width: number; on: boolean; fit: () => void }>();
let observer: ResizeObserver | null = null;

function watchWidth(input: HTMLTextAreaElement, fit: () => void): void {
  if (typeof ResizeObserver === "undefined") return;
  const seen = widths.get(input) ?? { width: -1, on: false, fit };
  widths.set(input, seen);
  if (seen.on || !input.isConnected) return;
  observer ??= new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      const state = widths.get(target);
      if (!state) continue;
      if (!target.isConnected) {
        observer?.unobserve(target);
        state.on = false;
        continue;
      }
      // Своя смена высоты — не повод мерить заново.
      if (state.width === contentRect.width) continue;
      state.width = contentRect.width;
      state.fit();
    }
  });
  observer.observe(input);
  seen.on = true;
}

const text = (tag: string, className: string, content: string): HTMLElement => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = content;
  return el;
};

/**
 * notify.mobile_app_… — не объект, а действие (служба) HA: его ищут не среди
 * объектов, а в «Инструментарий → Действия». Термины — из переводов фронтенда
 * HA (ui.panel.config.dashboard.tools.main, ui.panel.config.tools.tabs.actions.title).
 */
const isAction = (placeholder: string): boolean => entityDomain(placeholder) === "notify";
const ACTION_WHERE =
  "Уведомление (notify) — не объект, а действие приложения на телефоне или планшете. Где взять: Настройки → Инструментарий → Действия, начните вводить notify.mobile_app — там список ваших устройств.";

/** Где на странице двери каждый её объект — только для полей рецепта. */
const DOOR_OBJECTS: [string, string][] = [
  ["lock.YOUR_INTERCOM", "«Замок» — для поля lock"],
  ["event.YOUR_INTERCOM_doorbell_call", "«Вызов домофона» в разделе «События» — для event"],
];

/** Объект устройства двери — для него шаги про устройство двери. */
const isDoor = (placeholder: string): boolean => ENTITY_HINTS[placeholder]?.door !== undefined;

/** Общий путь к объектам — для всего, что не дверь и не уведомление. */
const OBJECT_STEPS = ["Настройки → Устройства и службы → Объекты.", "Нажмите на объект → ⚙ → «Идентификатор объекта» → скопируйте."];

const steps = (lines: string[]): HTMLElement => {
  const list = document.createElement("ol");
  for (const line of lines) list.append(text("li", "", line));
  return list;
};

/**
 * «Где найти имена?» — под полями и свёрнуто: на первом экране поля, а не
 * инструкция. Для замка, события и датчика двери — путь к устройству двери,
 * для остальных объектов — общий путь, для уведомления — к действиям; в
 * смешанном рецепте (замок и кнопка) — по очереди. Описанием поля этот текст
 * не служит: он бывает закрыт. Термины — из переводов фронтенда HA
 * (ui.panel.config.dashboard.devices.main, ui.panel.config.devices.entities.event,
 * ui.dialogs.entity_registry.editor.entity_id).
 */
function help(placeholders: string[]): HTMLDetailsElement {
  const root = document.createElement("details");
  root.className = "ent-help";
  root.append(text("summary", "", "Где найти имена?"));
  const other = placeholders.filter((p) => !isAction(p) && !isDoor(p));
  if (placeholders.some(isDoor)) {
    const doors = placeholders.some((p) => isList(p) && isDoor(p));
    const device = doors ? "устройство каждой вашей двери по очереди" : "устройство вашей двери";
    root.append(
      steps([
        `Настройки → Устройства и службы → «Дом.ру и Электронный город» → ${device} (подъезд, калитка). Не «Вызов домофона»: это камера звонка, отдельное устройство.`,
        `На странице двери: ${DOOR_OBJECTS.filter(([p]) => placeholders.includes(p))
          .map(([, where]) => where)
          .join(", ")}.`,
        "Нажмите на объект → ⚙ → «Идентификатор объекта» → скопируйте.",
      ]),
      text(
        "p",
        "",
        "Обычно имена одной двери начинаются одинаково: lock.podezd_lock и event.podezd_doorbell_call. На установках постарше замок бывает без _lock: lock.podezd.",
      ),
    );
    if (other.length) root.append(text("p", "", `Остальные (${[...new Set(other.map(entityDomain))].join(", ")}):`));
  }
  if (other.length) root.append(steps(OBJECT_STEPS));
  if (placeholders.some(isAction)) root.append(text("p", "", ACTION_WHERE));
  return root;
}

/**
 * Поля «Замените на свои»: вводная, поле на каждую заготовку, свёрнутое
 * «Где найти имена?» и «Сбросить». Подпись поля — что это за объект, как в HA, и мелко —
 * заготовка из кода; в пустом поле — пример настоящего вида или образец по
 * уже вписанной двери, его можно поставить кнопкой.
 */
export function entityFill(placeholders: string[]): HTMLElement {
  const n = ++forms;
  const root = document.createElement("div");
  root.className = "ent-fill";

  const fields = document.createElement("div");
  fields.className = "ent-fields";
  const inputs = placeholders.map((placeholder, i) => {
    const id = `ent-${n}-${i}`;
    const field = document.createElement("div");
    field.className = "ent-field";
    const { label: what, example: one, list } = entityHint(placeholder);
    // В пустом списке — пример на два ID.
    const example = list ? `${one}\n${list.example}` : one;
    const label = document.createElement("label");
    label.htmlFor = id;
    label.append(text("span", "ent-name", `${what} (${entityDomain(placeholder)})`), text("code", "", placeholder));
    // Список — многострочное поле: Enter на телефоне переводит строку.
    const input = document.createElement(list ? "textarea" : "input");
    input.id = id;
    // Своё имя у каждого поля: автозаполнение браузера не переносит
    // введённое в одном поле в соседние.
    input.name = id;
    if (input instanceof HTMLInputElement) input.type = "text";
    input.placeholder = example;
    input.setAttribute("autocomplete", "off");
    input.setAttribute("spellcheck", "false");
    input.setAttribute("autocapitalize", "none");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("enterkeyhint", list ? "enter" : "done");
    input.setAttribute("inputmode", "text");
    input.dataset.placeholder = placeholder;
    // Короткая подсказка у поля — у списка: как вписать несколько. Под полем,
    // как вспомогательный текст в формах HA: поле ближе к заголовку.
    const how = list ? text("p", "ent-where", list.how) : null;
    if (how) how.id = `${id}-how`;
    // Тихая строка «+ ещё дверь» внутри поля, под последним ID: видно, что
    // значений может быть несколько. Это кнопка поверх нижнего отступа поля,
    // а не текст в нём: значение и код остаются байт в байт.
    let next: HTMLButtonElement | null = null;
    if (list) {
      next = text("button", "ent-next", `+ ещё ${list.more}`) as HTMLButtonElement;
      next.type = "button";
      next.setAttribute("aria-label", `Добавить ещё ${list.more}`);
    }
    // Строка не нужна у пустого поля — там пример — и пока курсор стоит на
    // пустой последней строке: она и есть следующая.
    const showNext = (room = true): void => {
      if (!next) return;
      const last = input.value.slice(input.value.lastIndexOf("\n") + 1);
      const on = room && Boolean(input.value.trim()) && !(document.activeElement === input && !last.trim());
      next.hidden = !on;
      input.classList.toggle("has-next", on);
    };
    // Список растёт по содержимому — по визуальным строкам, а не по `\n`:
    // длинный ID переносится по ширине и тоже занимает строки.
    const fit = (): void => {
      if (!(input instanceof HTMLTextAreaElement)) return;
      showNext();
      watchWidth(input, fit);
      // Больше MAX_LINES — поле прокручивается, и строка легла бы поверх
      // текста: её нет. Прокрутка от неё не зависит — отступ входит и в
      // содержимое, и в предел.
      if (fitHeight(input) && next && !next.hidden) {
        showNext(false);
        fitHeight(input);
      }
    };
    if (input instanceof HTMLTextAreaElement) {
      input.rows = 1;
      // Поле встаёт на страницу после сборки блока; шрифт меняет переносы.
      queueMicrotask(fit);
      void document.fonts?.ready.then(fit);
    }
    const suggest = document.createElement("button");
    suggest.type = "button";
    suggest.className = "ent-suggest";
    suggest.hidden = true;
    const error = text("p", "ent-err", "");
    error.id = `${id}-err`;
    error.hidden = true;

    const showError = (message?: string): void => {
      error.textContent = message ?? "";
      error.hidden = !message;
      input.setAttribute("aria-invalid", String(Boolean(message)));
      // Описание поля — только то, что видно всегда: подсказка у поля и
      // ошибка. Свёрнутое «Где найти имена?» сюда не входит.
      const ids = [how ? how.id : "", message ? error.id : ""].filter(Boolean);
      if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
      else input.removeAttribute("aria-describedby");
    };
    showError();
    // Верное значение подставляется сразу; ошибка — когда поле покинули или
    // нажали Enter, чтобы не мигать на полуслове. Исправленное — снимает её.
    input.addEventListener("input", () => {
      const { value, error: message } = normalizeEntity(placeholder, input.value);
      setEntity(placeholder, value);
      if (!message) showError();
      sync();
    });
    // Покинули поле — показать имя целиком: `podezd` станет `lock.podezd`,
    // список — по ID в строке.
    input.addEventListener("change", () => {
      const { value, error: message } = normalizeEntity(placeholder, input.value);
      if (value) input.value = value;
      fit();
      showError(message);
    });
    if (next) {
      // Ушли с поля — пустые строки в конце не нужны: «+ ещё дверь» встаёт
      // сразу под последним ID. Видна она поэтому только под занятой строкой.
      input.addEventListener("blur", () => {
        input.value = input.value.trimEnd();
        fit();
      });
      // «+ ещё дверь» — с новой строки, курсор в конце. Нажатие не уводит
      // фокус из поля: клавиатура телефона не прячется.
      next.addEventListener("mousedown", (e) => e.preventDefault());
      next.addEventListener("click", () => {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
        // Командой правки, как Enter: перевод строки входит в историю отмены
        // (Ctrl+Z), а присваивание value её стёрло бы целиком. Браузер сам
        // шлёт input — высоту пересчитывает его обработчик.
        if (document.execCommand?.("insertText", false, "\n")) return;
        // Команды нет — прежняя вставка, без истории отмены.
        input.value += "\n";
        input.setSelectionRange(input.value.length, input.value.length);
        fit();
      });
    }
    // Образец ставится только нажатием.
    suggest.addEventListener("click", () => {
      const value = suggest.dataset.value;
      if (!value) return;
      input.value = value;
      showError();
      setEntity(placeholder, value);
      input.focus();
    });
    // Поле и «+ ещё дверь» — в общей обёртке: строка стоит поверх его низа.
    let box: HTMLElement = input;
    if (next) {
      box = document.createElement("div");
      box.className = "ent-box";
      box.append(input, next);
    }
    field.append(label, box, ...(how ? [how] : []), suggest, error);
    fields.append(field);
    return { input, placeholder, example, suggest, showError, fit };
  });

  const reset = text("button", "ent-reset", "Сбросить") as HTMLButtonElement;
  reset.type = "button";
  reset.addEventListener("click", () => {
    resetEntities();
    for (const { input, showError } of inputs) {
      input.value = "";
      showError();
    }
    sync();
  });

  // Поля показывают общие значения: вписанное в другом рецепте появляется и
  // здесь. Текст поля, который уже значит то же самое (`podezd` при
  // `lock.podezd`, недописанное при пустом значении), не трогаем — иначе
  // правка одного поля стирала бы набранное в соседнем.
  function sync(): void {
    const current = entityValues();
    for (const { input, placeholder, example, suggest, showError, fit } of inputs) {
      const value = current[placeholder] ?? null;
      if (normalizeEntity(placeholder, input.value).value !== value) {
        input.value = value ?? "";
        showError();
      }
      fit();
      const offer = input.value.trim() ? null : doorSuggestion(placeholder, current);
      input.placeholder = offer ?? example;
      suggest.hidden = !offer;
      suggest.dataset.value = offer ?? "";
      suggest.replaceChildren("Подставить ", text("code", "", offer ?? ""));
    }
  }
  sync();
  watchEntities(root, sync);

  // Одна вводная, сразу поля; где искать имена — свёрнуто под ними.
  root.append(text("p", "ent-lead", "Впишите свои имена — код обновится сам."), fields, help(placeholders), reset);
  return root;
}
