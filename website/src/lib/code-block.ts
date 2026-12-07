// Блок кода — единый паттерн для YAML сценариев (остров, страницы сценариев).
// Разметка — code-markup.ts; здесь поведение: перенос строк с висячим
// отступом (всегда, горизонтальной прокрутки нет), копирование исходного
// текста и свёрнутое превью в карточках.

import { codeBlockHtml, IC_CHECK, IC_COPY } from "./code-markup";
import { copyText } from "./copy";
import { track } from "./track";

export { IC_CHECK, IC_COPY };

/** Сколько держится «Скопировано». */
export const COPIED_MS = 2000;

/** Блок короче стольких строк в карточке не сворачивается (превью — 16 строк, site.css). */
export const FOLD_MIN = 19;

/**
 * Привязать копирование к кнопке: после нажатия иконка на COPIED_MS меняется
 * на галочку. С `live` результат объявляется в нём (имя кнопки не меняется),
 * без него — сменой aria-label.
 */
export function bindCopyButton(
  btn: HTMLButtonElement,
  getText: () => string,
  trackId: string,
  live?: HTMLElement | null,
): void {
  btn.addEventListener("click", async () => {
    track("automation_copy", { id: trackId });
    const ok = await copyText(getText());
    btn.classList.add(ok ? "ok" : "fail");
    if (live) live.textContent = ok ? "Скопировано" : "Не удалось скопировать";
    else btn.setAttribute("aria-label", ok ? "Скопировано" : "Не удалось скопировать");
    setTimeout(() => {
      btn.classList.remove("ok", "fail");
      if (live) live.textContent = "";
      else btn.setAttribute("aria-label", "Скопировать YAML");
    }, COPIED_MS);
  });
}

/**
 * Отступ строки для висячего переноса, в символах: ведущие пробелы, маркеры
 * списка `- ` и комментария `# `. Продолжение перенесённой строки начинается
 * за ним (плюс поле под маркер переноса, site.css), а не с колонки 0 —
 * вложенность YAML читается и при переносе.
 */
export const lineIndent = (line: string): number => /^ *(?:- )*(?:# )?/.exec(line)?.[0].length ?? 0;

/**
 * Код построчно: строка — `<span class="cl">` с отступом в `--i`, перевод
 * строки внутри неё. textContent остаётся исходным текстом байт в байт:
 * маркер переноса — псевдоэлемент, в тексте его нет.
 */
function splitLines(code: HTMLElement, text: string): void {
  const lines = text.split("\n");
  code.replaceChildren(
    ...lines.map((line, i) => {
      const span = document.createElement("span");
      span.className = "cl";
      const indent = lineIndent(line);
      if (indent) span.style.setProperty("--i", String(indent));
      span.textContent = i < lines.length - 1 ? `${line}\n` : line;
      return span;
    }),
  );
}

/** Счётчик для id кода, на который указывает aria-controls кнопки. */
let blocks = 0;

const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Включить поведение блока из codeBlockHtml: перенос строк, копирование и —
 * с `fold` — свёрнутое превью с кнопкой «Показать целиком». Исходный текст
 * берётся из кода до разбивки на строки.
 */
export function enhanceCodeBlock(block: HTMLElement, { fold = false }: { fold?: boolean } = {}): void {
  const pre = block.querySelector("pre");
  const code = pre?.querySelector("code");
  if (!pre || !code || block.classList.contains("is-ready")) return;
  const text = code.textContent ?? "";
  splitLines(code, text);
  block.classList.add("is-ready");

  const copy = block.querySelector<HTMLButtonElement>(".code-copy");
  if (copy) {
    copy.hidden = false;
    bindCopyButton(copy, () => text, block.dataset.code ?? "", block.querySelector<HTMLElement>(".code-live"));
  }

  if (!fold || text.split("\n").length < FOLD_MIN) return;
  pre.id ||= `code-${++blocks}`;
  const more = document.createElement("button");
  more.type = "button";
  more.className = "code-more";
  more.setAttribute("aria-controls", pre.id);
  const setOpen = (open: boolean): void => {
    block.classList.toggle("is-folded", !open);
    block.classList.toggle("is-open", open);
    more.setAttribute("aria-expanded", String(open));
    more.textContent = open ? "Свернуть" : "Показать целиком";
  };
  more.addEventListener("click", () => {
    const open = more.getAttribute("aria-expanded") !== "true";
    setOpen(open);
    // Начало блока ушло под шапку или за верх экрана — вернуть к нему: после
    // сворачивания, и после разворота, если карточка перестала быть липкой.
    const header = Math.max(0, document.querySelector(".top")?.getBoundingClientRect().bottom ?? 0);
    if (block.getBoundingClientRect().top < header) {
      block.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
    }
  });
  setOpen(false);
  block.append(more);
}

/** Готовый блок для острова. */
export function codeBlock(text: string, trackId: string, options?: { fold?: boolean }): HTMLElement {
  const holder = document.createElement("div");
  holder.innerHTML = codeBlockHtml(text, trackId);
  const block = holder.firstElementChild as HTMLElement;
  enhanceCodeBlock(block, options);
  return block;
}
