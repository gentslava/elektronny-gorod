// Точка входа страниц сценариев (seo/scenarios.ts): общая основа сайта и
// копирование YAML. Демо и острова здесь не нужны — страница лёгкая, весь
// текст и код уже в HTML.

import { bindCopyButton } from "./lib/code-block";
import { initPage, safe } from "./lib/page";

initPage();
safe("copy", () => {
  for (const btn of document.querySelectorAll<HTMLButtonElement>(".code-copy[data-copy]")) {
    const code = btn.parentElement?.querySelector("code");
    if (!code) continue;
    bindCopyButton(btn, () => code.textContent ?? "", btn.dataset.copy ?? "");
    btn.hidden = false;
  }
});
