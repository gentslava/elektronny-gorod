// Ошибки home-assistant-js-websocket (9.9.0, фронтенд HA 2026.12) в одном месте.
//
// Отказ сервера на команду приходит объектом `{code, message}`. Разрыв соединения
// hajs выражает двумя формами: голым кодом `ERR_CONNECTION_LOST` (3) или результатом
// `{type: "result", success: false, error: {code: 3, message: "Connection lost"}}` —
// им `_handleClose` отклоняет команды и подписки без авто-переподписки, оставшиеся
// в полёте. После разрыва hajs сам переподключается и публикует `ready`.

/** `ERR_CONNECTION_LOST` hajs. */
const ERR_CONNECTION_LOST = 3;

/** Отказ означает разрыв соединения, а не ответ сервера (как `isConnectionLost` hajs). */
export function isConnectionLost(err: unknown): boolean {
  if (err === ERR_CONNECTION_LOST) return true;
  const inner = err && typeof err === "object" && "error" in err ? (err as { error: unknown }).error : undefined;
  return !!inner && typeof inner === "object" && (inner as { code?: unknown }).code === ERR_CONNECTION_LOST;
}

/** Читаемый текст ошибки: Error, `{code, message}` сервера, результат hajs или код. */
export function errorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (typeof err === "number") return isConnectionLost(err) ? "Connection lost" : `ошибка соединения ${err}`;
  if (err && typeof err === "object") {
    const o = err as { message?: unknown; error?: { message?: unknown } };
    if (typeof o.message === "string") return o.message;
    if (o.error && typeof o.error.message === "string") return o.error.message;
  }
  return "неизвестная ошибка";
}

/** Короткий код ошибки для диагностики (без текста): `no_active_call`, `connection_lost`… */
export function errorCode(err: unknown): string {
  if (isConnectionLost(err)) return "connection_lost";
  const code = err && typeof err === "object" && "code" in err ? (err as { code: unknown }).code : undefined;
  return typeof code === "string" && /^[a-z0-9_]{1,40}$/i.test(code) ? code : "error";
}
