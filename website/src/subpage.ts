// Точка входа страниц операторов: общая основа и библиотека сценариев.
// Живые демо карточки вызова здесь не монтируются — страница остаётся лёгкой;
// сценарии — статичный список с кодом, без production-бандла карточки.

import { initPage, safe } from "./lib/page";
import { initAutomations } from "./islands/automations";

initPage();
safe("automations", initAutomations);
