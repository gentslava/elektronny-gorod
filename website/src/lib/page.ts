// Общая основа всех страниц сайта: тема, появление секций, продуктовые
// события и плавный скролл. Главная добавляет поверх свои «острова»,
// подстраницы обходятся этим.

import { initTheme } from "./theme";
import { initReveal } from "./reveal";
import { track, type SiteEvent } from "./track";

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
