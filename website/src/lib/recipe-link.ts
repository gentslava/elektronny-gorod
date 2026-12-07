// Прямые ссылки на сценарий и порядок сценариев. Отдельно от острова, чтобы
// логику можно было проверить без DOM.
import type { AutomationRecipe } from "../data/automations";

/**
 * Короткие адреса сценариев. Их публикуют на форумах (`/domru/#alice`),
 * поэтому адрес нельзя менять вместе с id сценария: тест проверяет, что
 * каждый ведёт на существующий сценарий.
 */
export const RECIPE_ALIASES: ReadonlyMap<string, string> = new Map([
  ["alice", "yandex-station"],
]);

/** Сценарий, который главная по утверждённому макету показывает пятым. */
const MAIN_STATION_ID = "yandex-station";
const MAIN_STATION_INDEX = 4;

/**
 * Id сценария по адресу страницы: короткий `#alice` или `#recipe-<id>` —
 * id строки сценария. Регистр не важен. Если сценария нет — `null`.
 */
export function recipeFromHash(
  hash: string,
  ids: readonly string[],
): string | null {
  let key: string;
  try {
    key = decodeURIComponent(hash.replace(/^#/, "")).trim().toLowerCase();
  } catch {
    return null;
  }
  const id =
    RECIPE_ALIASES.get(key) ??
    (key.startsWith("recipe-") ? key.slice("recipe-".length) : null);
  return id && ids.includes(id) ? id : null;
}

/**
 * Порядок сценариев на странице. `first` — сценарий, который страница
 * показывает первым и открытым (страницы операторов: Яндекс Станция). Без
 * него — порядок главной: Станция пятой, как в утверждённом макете.
 */
export function orderRecipes(
  recipes: readonly AutomationRecipe[],
  first?: string | null,
): AutomationRecipe[] {
  const out = [...recipes];
  const lead = first ? out.findIndex((r) => r.id === first) : -1;
  if (lead >= 0) {
    out.unshift(...out.splice(lead, 1));
    return out;
  }
  const station = out.findIndex((r) => r.id === MAIN_STATION_ID);
  if (station > MAIN_STATION_INDEX) {
    out.splice(MAIN_STATION_INDEX, 0, ...out.splice(station, 1));
  }
  return out;
}
