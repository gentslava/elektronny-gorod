// Точка входа страниц сценариев (seo/scenarios.ts): общая основа сайта и
// блок кода (перенос строк, копирование). Демо и острова здесь не нужны —
// страница лёгкая, весь текст и код уже в HTML. Код на странице не
// сворачивается: его читают целиком.

import { enhanceCodeBlock } from "./lib/code-block";
import { initPage, safe } from "./lib/page";

initPage();
safe("code", () => {
  for (const block of document.querySelectorAll<HTMLElement>(".code-block")) enhanceCodeBlock(block);
});
