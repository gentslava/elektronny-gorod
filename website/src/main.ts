// Точка входа главной: статичный HTML оживляют независимые «острова».
// Каждый остров изолирован try/catch — сбой демо не ломает страницу.

import { initPage, safe } from "./lib/page";
import { initAutomations } from "./islands/automations";
import { initWizard } from "./islands/wizard";
import { initCompat } from "./islands/compat";
import { initHero } from "./islands/hero";
import { initScenario } from "./islands/scenario";
import { initPlayground } from "./islands/playground";

initPage();
safe("automations", initAutomations);
safe("wizard", initWizard);
safe("compat", initCompat);

// Живые демо тяжелее — не блокируем первый рендер.
queueMicrotask(() => {
  safe("hero", initHero);
  safe("scenario", initScenario);
  safe("playground", initPlayground);
});
