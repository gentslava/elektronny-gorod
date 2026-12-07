// Появление секций при скролле. Уважает prefers-reduced-motion:
// в этом случае всё видно сразу, без переходов. Скрытие включает класс
// html.motion — без JS контент виден сразу.

export function initReveal(): void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const targets = document.querySelectorAll<HTMLElement>("[data-reveal]");
  if (reduced || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("in"));
    return;
  }
  // Дети групп появляются друг за другом.
  document.querySelectorAll<HTMLElement>("[data-stagger]").forEach((group) => {
    [...group.children].forEach((child, i) => (child as HTMLElement).style.setProperty("--i", String(Math.min(i, 11))));
  });
  document.documentElement.classList.add("motion");
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          (e.target as HTMLElement).classList.add("in");
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0 },
  );
  targets.forEach((el) => io.observe(el));
}

/**
 * Показать секцию элемента сразу, без перехода. Нужен перед прокруткой к
 * элементу: пока секция не появилась, она сдвинута вниз, и прокрутка
 * промахнулась бы на величину сдвига.
 */
export function revealNow(el: Element): void {
  let node = el.closest<HTMLElement>("[data-reveal]");
  while (node) {
    if (!node.classList.contains("in")) {
      node.style.transition = "none";
      node.classList.add("in");
      void node.offsetHeight;
      node.style.transition = "";
    }
    node = node.parentElement?.closest<HTMLElement>("[data-reveal]") ?? null;
  }
}
