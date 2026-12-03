/** Одна выезжающая плашка для radio-переключателей сайта. */
export function initSegments(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(".seg").forEach((seg) => {
    if (seg.dataset.ready) return;
    seg.dataset.ready = "true";
    const knob = document.createElement("i");
    knob.className = "knob";
    knob.setAttribute("aria-hidden", "true");
    seg.prepend(knob);
    const place = (): void => {
      const label = seg.querySelector<HTMLInputElement>("input:checked")?.parentElement;
      if (!label) return;
      knob.style.left = `${label.offsetLeft}px`;
      knob.style.width = `${label.offsetWidth}px`;
    };
    seg.addEventListener("change", place);
    seg.addEventListener("segment-sync", place);
    new ResizeObserver(place).observe(seg);
    void document.fonts.ready.then(place);
    place();
  });
}
