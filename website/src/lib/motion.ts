// Движение сайта: плавное раскрытие <details> и смена состояний живой
// карточки. Всё выключается при prefers-reduced-motion.

const EASE = "cubic-bezier(.2,.7,.2,1)";

export function reducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const running = new WeakMap<HTMLDetailsElement, Animation>();

/** Высота закрытого details — только summary. */
function closedHeight(details: HTMLDetailsElement): number {
  const summary = details.querySelector(":scope > summary");
  return summary ? summary.getBoundingClientRect().height : 0;
}

function animateHeight(details: HTMLDetailsElement, from: number, to: number, done: () => void): void {
  running.get(details)?.cancel();
  details.style.overflow = "hidden";
  const duration = Math.min(420, 180 + Math.abs(to - from) * 0.35);
  const anim = details.animate({ height: [`${from}px`, `${to}px`] }, { duration, easing: EASE });
  running.set(details, anim);
  const finish = (): void => {
    if (running.get(details) !== anim) return;
    running.delete(details);
    clearTimeout(timer);
    anim.cancel();
    details.style.overflow = "";
    done();
  };
  // В фоновой вкладке кадры не идут: состояние меняем и без них.
  const timer = setTimeout(finish, duration + 120);
  anim.onfinish = finish;
  anim.oncancel = () => {
    if (running.get(details) !== anim) return;
    running.delete(details);
    clearTimeout(timer);
    details.style.overflow = "";
  };
}

/** Закрыть с анимацией (используется и для соседей по name-группе). */
export function closeDetails(details: HTMLDetailsElement): void {
  if (!details.open) return;
  if (reducedMotion()) {
    details.open = false;
    return;
  }
  const from = details.getBoundingClientRect().height;
  details.classList.add("closing");
  animateHeight(details, from, closedHeight(details), () => {
    details.classList.remove("closing");
    details.open = false;
  });
}

export function openDetails(details: HTMLDetailsElement): void {
  if (details.open && !details.classList.contains("closing")) return;
  const name = details.getAttribute("name");
  if (name) {
    document.querySelectorAll<HTMLDetailsElement>(`details[name="${CSS.escape(name)}"][open]`).forEach((other) => {
      if (other !== details) closeDetails(other);
    });
  }
  if (reducedMotion()) {
    details.open = true;
    return;
  }
  const from = details.getBoundingClientRect().height;
  details.classList.remove("closing");
  // Пока соседи закрываются, браузер не должен закрыть их мгновенно:
  // name снимаем на время открытия.
  if (name) details.removeAttribute("name");
  details.open = true;
  if (name) details.setAttribute("name", name);
  const to = details.getBoundingClientRect().height;
  animateHeight(details, from, to, () => undefined);
}

/** Один делегированный обработчик на все details страницы. */
export function initDisclosure(): void {
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented) return;
    const summary = (e.target as Element | null)?.closest?.("summary");
    const details = summary?.parentElement;
    if (!summary || !(details instanceof HTMLDetailsElement)) return;
    // Ссылка или кнопка внутри summary работает сама по себе.
    if ((e.target as Element).closest("summary a, summary button")) return;
    e.preventDefault();
    if (details.open && !details.classList.contains("closing")) closeDetails(details);
    else openDetails(details);
  });
}

/**
 * Мягко проявить карточку, уже нарисованную в новом виде: только прозрачность,
 * без масштаба и высоты. Конечное значение берётся из CSS (под пушем карточка
 * приглушена), поэтому ключевой кадр один — начальный.
 */
export function fadeIn(stage: HTMLElement): void {
  if (reducedMotion() || !stage.animate) return;
  stage.getAnimations().forEach((a) => a.cancel());
  stage.animate([{ opacity: 0, offset: 0 }], { duration: 380, easing: "ease-out" });
}
