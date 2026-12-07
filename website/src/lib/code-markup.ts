// Разметка блока кода без DOM: её вставляет и сборка (страницы сценариев,
// seo/scenarios.ts), и остров через code-block.ts. Без JS блок — просто
// полный код: панель с меткой языка, кнопка скрыта, свёрнутости и переноса
// нет — их включает enhanceCodeBlock.

export const IC_COPY =
  `<svg class="ic-copy" viewBox="0 0 16 16" aria-hidden="true"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>`;

export const IC_CHECK =
  `<svg class="ic-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>`;

export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Блок кода: панель над кодом — метка языка и кнопка-иконка копирования
 * (имя — aria-label, результат объявляет скрытый `.code-live`). Кнопка вне
 * области кода — не перекрывает ни код, ни скроллбар.
 * `id` — сценарий для события копирования.
 */
export function codeBlockHtml(text: string, id: string): string {
  return (
    `<div class="code-block" data-code="${escapeHtml(id)}">` +
    `<div class="code-bar"><span class="code-lang">YAML</span>` +
    `<button class="code-btn code-copy" type="button" aria-label="Скопировать код" title="Скопировать код" hidden>${IC_COPY}${IC_CHECK}</button>` +
    `<span class="code-live" aria-live="polite"></span>` +
    `</div>` +
    `<pre><code>${escapeHtml(text)}</code></pre>` +
    `</div>`
  );
}
