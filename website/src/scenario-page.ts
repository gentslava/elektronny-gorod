// Точка входа страниц сценариев (seo/scenarios.ts): общая основа сайта,
// блок кода (перенос строк, копирование) и поля «Замените на свои». Демо и
// острова здесь не нужны — страница лёгкая, весь текст и код уже в HTML. Код
// на странице не сворачивается: его читают целиком.

import { enhanceCodeBlock } from "./lib/code-block";
import { entityFill } from "./lib/entity-fill";
import { initPage, safe } from "./lib/page";

initPage();
safe("code", () => {
  // Заготовки берутся из чипов страницы: без JS чипы остаются как есть, с JS
  // на их месте поля, а код подставляет вписанные имена.
  const chips = document.querySelector<HTMLElement>(".scn-ents");
  const entities = [...new Set([...(chips?.querySelectorAll("code") ?? [])].map((c) => c.textContent ?? ""))];
  for (const block of document.querySelectorAll<HTMLElement>(".code-block")) {
    const text = block.querySelector("pre code")?.textContent ?? "";
    const own = entities.filter((e) => e && text.includes(e));
    enhanceCodeBlock(block, { entities: own });
  }
  if (chips && entities.length) {
    // Про заготовки у полей своя вводная — вторая не нужна.
    document.querySelector(".scn-ents-lead")?.remove();
    chips.replaceWith(entityFill(entities));
  }
});
