// Общая основа всех страниц сайта: тема, появление секций, продуктовые
// события и плавный скролл. Главная добавляет поверх свои «острова»,
// подстраницы обходятся этим.

import { initTheme } from "./theme";
import { initReveal } from "./reveal";
import { track, type SiteEvent } from "./track";
import { initSegments } from "./segment";

/** Сбой одной части не ломает страницу. */
export function safe(name: string, fn: () => void | Promise<void>): void {
  try {
    const r = fn();
    if (r instanceof Promise) {
      r.catch((err) => console.warn(`[site] ${name} failed`, err));
    }
  } catch (err) {
    console.warn(`[site] ${name} failed`, err);
  }
}

export function initPage(): void {
  safe("theme", () =>
    initTheme(
      document.getElementById("theme-toggle") as HTMLButtonElement | null,
    ),
  );
  safe("reveal", initReveal);
  safe("segments", initSegments);
  safe("menu", initMenu);
  safe("accordions", initAccordions);

  // Продуктовые события: клики по элементам с data-track.
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-track]");
    if (el?.dataset.track) track(el.dataset.track as SiteEvent);
  });

  // Плавный скролл включаем только после загрузки: иначе восстановление
  // позиции скролла при релоаде проигрывается как видимая анимация.
  const enableSmooth = (): void => {
    requestAnimationFrame(() =>
      document.documentElement.classList.add("smooth"),
    );
  };
  if (document.readyState === "complete") enableSmooth();
  else window.addEventListener("load", enableSmooth, { once: true });
}

function initMenu(): void {
  const menu = document.getElementById("site-menu");
  const open = document.getElementById("menu-toggle");
  const close = document.getElementById("menu-close");
  if (!menu || !open || !close) return;
  const mobile = matchMedia("(max-width: 720px)");
  const background = [...document.querySelectorAll<HTMLElement>("body > header, body > main, body > footer")];
  const setOpen = (on: boolean): void => {
    menu.hidden = !on;
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.setAttribute("aria-label", "Меню сайта");
    open.setAttribute("aria-expanded", String(on));
    document.body.classList.toggle("menu-open", on);
    background.forEach((el) => (el.inert = on));
    const focusTarget = on ? close : mobile.matches ? open
      : document.querySelector<HTMLElement>(".top-nav a");
    focusTarget?.focus({ preventScroll: true });
  };
  open.addEventListener("click", () => setOpen(true));
  close.addEventListener("click", () => setOpen(false));
  menu.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a")) setOpen(false);
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
    if (e.key !== "Tab") return;
    const items = [...menu.querySelectorAll<HTMLElement>("a[href], button")];
    const first = items[0];
    const last = items.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first?.focus();
    }
  });
  mobile.addEventListener("change", (e) => {
    if (!e.matches && !menu.hidden) setOpen(false);
  });
}

function initAccordions(): void {
  document.querySelectorAll<HTMLButtonElement>(".accordion-head").forEach((button) => {
    const body = document.getElementById(button.getAttribute("aria-controls") ?? "");
    if (!body) return;
    button.addEventListener("click", () => {
      body.hidden = !body.hidden;
      button.setAttribute("aria-expanded", String(!body.hidden));
    });
  });
  const faq = document.querySelector(".faq-list");
  if (!faq) return;
  const questions = [...faq.querySelectorAll<HTMLDetailsElement>("details")];
  if (questions.length <= 5) return;
  questions.slice(5).forEach((el) => (el.hidden = true));
  const more = document.createElement("button");
  more.className = "more";
  more.type = "button";
  const remaining = questions.length - 5;
  const last = remaining % 10;
  const lastTwo = remaining % 100;
  const word = last === 1 && lastTwo !== 11 ? "вопрос"
    : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "вопроса"
    : "вопросов";
  const moreLabel = `Ещё ${remaining} ${word}`;
  more.textContent = moreLabel;
  more.setAttribute("aria-expanded", "false");
  more.addEventListener("click", () => {
    const show = more.getAttribute("aria-expanded") !== "true";
    questions.slice(5).forEach((el) => (el.hidden = !show));
    more.setAttribute("aria-expanded", String(show));
    more.textContent = show ? "Свернуть вопросы" : moreLabel;
  });
  faq.after(more);
}
