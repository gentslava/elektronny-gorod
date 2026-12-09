// Флаг уровня окна приложения: «эта вкладка — гость учебного вызова». Карточка гостя
// и карточка вызова живут в одном JS-контексте фронтенда HA, но в разных бандл-экземплярах
// (разные дашборды, панели), поэтому общее состояние — на `window`. Карточка вызова в
// такой вкладке не поднимает плеер и микрофон: иначе гость услышал бы себя, а его
// микрофон ушёл бы в `intercom_uplink` как голос жителя.

/** Значение флага между тапом «Позвонить» и первым событием фазы (id вызова ещё не известен). */
export const TEST_CALL_GUEST_PENDING = "pending";
/** `window`-событие смены флага; `detail` — новое значение. */
export const TEST_CALL_GUEST_EVENT = "eg-test-call-guest";

const KEY = "__egTestCallGuest";

/** Поставить (id вызова или `pending`) или снять (`undefined`) флаг и известить подписчиков. */
export function setTestCallGuest(value: string | undefined): void {
  const w = window as unknown as Record<string, unknown>;
  if (value === undefined) delete w[KEY];
  else w[KEY] = value;
  window.dispatchEvent(new CustomEvent(TEST_CALL_GUEST_EVENT, { detail: value }));
}

export function testCallGuest(): string | undefined {
  const v = (window as unknown as Record<string, unknown>)[KEY];
  return typeof v === "string" ? v : undefined;
}
