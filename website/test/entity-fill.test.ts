// @vitest-environment happy-dom
// «Замените на свои»: поля вместо чипов-заготовок. Вписанное имя подставляется
// в код вживую и копируется ровно как видно; значения общие для всех
// сценариев и страниц (localStorage), «Сбросить» возвращает заготовки. Без JS
// остаются чипы — это проверяет scenario-pages.test.ts по HTML сборки.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";
import { ENTITY_HINTS } from "../src/data/entity-hints";
import { SPLIT_QUERY } from "../src/islands/automations";
import { renderScenarioPage } from "../seo/scenarios";

const KEY = "eg-entity-ids";
const station = AUTOMATIONS.find((r) => r.id === "yandex-station")!;
// Явно вымышленные имена.
const LOCK = "lock.YOUR_INTERCOM";
const EVENT = "event.YOUR_INTERCOM_doorbell_call";
const STATE = "sensor.YOUR_INTERCOM_call_state";
const STATION = "media_player.YOUR_STATION";

type Fill = typeof import("../src/lib/entity-fill");
let fill: Fill;

/** Модули заново — как новая загрузка страницы: значения читаются из хранилища. */
async function load(): Promise<Fill> {
  vi.resetModules();
  fill = await import("../src/lib/entity-fill");
  return fill;
}

/** Страница сценария: секция кода из сборки, затем скрипт страницы. */
async function scenarioPage(recipe = station): Promise<HTMLElement> {
  const html = renderScenarioPage(recipe);
  const code = html.match(/<section class="station" id="code"[\s\S]*?<\/section>/)?.[0] ?? "";
  document.body.innerHTML = `<header class="top"></header><main>${code}</main>`;
  await load();
  await import("../src/scenario-page");
  return document.getElementById("code")!;
}

async function island(desktop = false): Promise<void> {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === SPLIT_QUERY ? desktop : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  document.body.innerHTML = `<section id="automations"><h2>Сценарии</h2><div class="auto-rows" id="auto-rows"></div></section>`;
  await load();
  const { initAutomations } = await import("../src/islands/automations");
  initAutomations();
}

const input = (root: ParentNode, placeholder: string): HTMLInputElement =>
  root.querySelector<HTMLInputElement>(`input[data-placeholder="${placeholder}"]`)!;

function type(el: HTMLInputElement, value: string, commit = false): void {
  el.focus();
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  if (commit) el.dispatchEvent(new Event("change", { bubbles: true }));
}

const codeText = (root: ParentNode): string => root.querySelector("pre code")!.textContent ?? "";
const marks = (root: ParentNode): string[] => [...root.querySelectorAll("pre code mark")].map((m) => m.textContent ?? "");
/** Ожидаемый код: заготовка целым словом → имя. */
const replaced = (text: string, values: Record<string, string>): string =>
  Object.entries(values).reduce((acc, [ph, v]) => acc.split(ph).join(v), text);

/** Хранилище в памяти: в Node 22+ глобальный localStorage без файла пуст и закрывает DOM-овский. */
class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
}

let localStorage: MemoryStorage;
let writeText: ReturnType<typeof vi.fn>;
beforeEach(() => {
  localStorage = new MemoryStorage();
  vi.stubGlobal("localStorage", localStorage);
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("ввод имени", () => {
  it("полное имя, имя без домена, пробелы по краям", async () => {
    const { normalizeEntity } = await load();
    expect(normalizeEntity(LOCK, "lock.podezd")).toEqual({ value: "lock.podezd" });
    expect(normalizeEntity(LOCK, "podezd")).toEqual({ value: "lock.podezd" });
    expect(normalizeEntity(LOCK, "  podezd_2 ")).toEqual({ value: "lock.podezd_2" });
    expect(normalizeEntity(LOCK, "   ")).toEqual({ value: null });
  });

  it("чужой домен и недопустимые символы — ошибка, значения нет", async () => {
    const { normalizeEntity } = await load();
    expect(normalizeEntity(LOCK, "switch.podezd")).toMatchObject({ value: null, error: expect.stringContaining("lock.") });
    for (const bad of ["Podezd", "lock.Podezd", "lock.", "lock.po-dezd", "lock.po dezd", "lock.a.b", "<b>x</b>"]) {
      const result = normalizeEntity(LOCK, bad);
      expect(result.value, bad).toBeNull();
      expect(result.error, bad).toBeTruthy();
    }
    expect(normalizeEntity("notify.mobile_app_YOUR_PHONE", "mobile_app_pixel").value).toBe("notify.mobile_app_pixel");
  });

  it("заготовка заменяется только целым словом", async () => {
    const { applyEntities } = await load();
    const text = "a: lock.YOUR_INTERCOM\nb: lock.YOUR_INTERCOM_2\nc: xlock.YOUR_INTERCOM\nd: 'lock.YOUR_INTERCOM'";
    expect(applyEntities(text, [LOCK], { [LOCK]: "lock.podezd" })).toBe(
      "a: lock.podezd\nb: lock.YOUR_INTERCOM_2\nc: xlock.YOUR_INTERCOM\nd: 'lock.podezd'",
    );
  });
});

describe("страница сценария", () => {
  it("чипы стали полями: подпись по смыслу, заготовка мелко, пример в пустом поле", async () => {
    const code = await scenarioPage();
    expect(code.querySelector(".scn-ents")).toBeNull();
    const fields = [...code.querySelectorAll<HTMLInputElement>(".ent-fill input")];
    expect(fields.map((i) => i.dataset.placeholder)).toEqual(station.entities);
    const names = fields.map((field) => {
      const ph = field.dataset.placeholder!;
      const label = code.querySelector<HTMLLabelElement>(`label[for="${field.id}"]`)!;
      expect(label.querySelector("code")?.textContent).toBe(ph);
      expect(field.placeholder).toBe(ENTITY_HINTS[ph]!.example);
      expect(field.getAttribute("aria-describedby")).toBe(code.querySelector(".ent-hint")!.id);
      return label.querySelector(".ent-name")?.textContent;
    });
    expect(names).toEqual([
      "Событие «Вызов домофона» (event)",
      "Датчик «Состояние вызова» (sensor)",
      "Колонка с Алисой (media_player)",
      "Замок домофона (lock)",
    ]);
    const guide = code.querySelector(".ent-hint")!;
    expect([...guide.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
      "Настройки → Устройства и службы → «Дом.ру и Электронный город» → устройство вашей двери (подъезд или калитка). Не «Вызов домофона»: это камера звонка, отдельное устройство.",
      "На странице двери: «Замок» — для поля lock, «Вызов домофона» в разделе «События» — для event, «Состояние вызова» — для sensor.",
      "Нажмите на объект → ⚙ → «Идентификатор объекта» → скопируйте.",
    ]);
    expect(guide.textContent).toContain("lock.podezd, event.podezd_doorbell_call, sensor.podezd_call_state");
    const reset = code.querySelector<HTMLButtonElement>(".ent-reset")!;
    expect(reset.type).toBe("button");
    expect(reset.textContent).toBe("Сбросить");
  });

  it("код обновляется вживую, имя подсвечено, прочие заготовки на месте", async () => {
    const code = await scenarioPage();
    type(input(code, LOCK), "lock.podezd");
    type(input(code, STATION), "stantsiya_kukhnya");

    const expected = replaced(station.yaml, { [LOCK]: "lock.podezd", [STATION]: "media_player.stantsiya_kukhnya" });
    expect(codeText(code)).toBe(expected);
    const shown = marks(code);
    expect(shown.filter((m) => m === "lock.podezd")).toHaveLength(station.yaml.split(LOCK).length - 1);
    expect(shown.filter((m) => m === "media_player.stantsiya_kukhnya")).toHaveLength(station.yaml.split(STATION).length - 1);
    expect(codeText(code)).toContain(EVENT);
    expect(codeText(code)).toContain("YOUR_HA_IP");
    expect(codeText(code)).toContain("scenario_name: Домофон открыть");
    // Строки на месте: подстановка не ломает перенос.
    expect(code.querySelectorAll("pre code .cl")).toHaveLength(station.yaml.split("\n").length);
  });

  it("«Копировать» — подставленный текст байт в байт, как на экране", async () => {
    const code = await scenarioPage();
    const values = { [EVENT]: "event.podezd_doorbell_call", [STATE]: "sensor.podezd_call_state", [STATION]: "media_player.stantsiya", [LOCK]: "lock.podezd" };
    for (const [ph, v] of Object.entries(values)) type(input(code, ph), v);
    code.querySelector<HTMLButtonElement>(".code-copy")!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    const copied = String(writeText.mock.calls[0]?.[0]);
    expect(copied).toBe(replaced(station.yaml, values));
    expect(copied).toBe(codeText(code));
    expect(copied).not.toMatch(/↪|↳/);
    expect(copied).not.toMatch(/\b(?:lock|media_player)\.YOUR_|event\.YOUR_INTERCOM_doorbell_call/);
  });

  it("ошибка: подсказка у поля, связана через aria-describedby, в коде заготовка", async () => {
    const code = await scenarioPage();
    const lock = input(code, LOCK);
    type(lock, "lock.podezd");
    type(lock, "switch.podezd", true);

    const error = code.querySelector<HTMLElement>(`#${lock.id}-err`)!;
    expect(error.hidden).toBe(false);
    expect(error.textContent).toContain("lock.");
    expect(lock.getAttribute("aria-invalid")).toBe("true");
    expect(lock.getAttribute("aria-describedby")?.split(" ")).toContain(error.id);
    expect(codeText(code)).toBe(station.yaml);
    expect(marks(code)).toEqual([]);

    type(lock, "podezd");
    expect(error.hidden).toBe(true);
    expect(lock.getAttribute("aria-invalid")).toBe("false");
    expect(lock.getAttribute("aria-describedby")?.split(" ")).not.toContain(error.id);
    expect(codeText(code)).toContain("lock.podezd");
  });

  it("неверный ввод без ухода с поля ошибку не показывает", async () => {
    const code = await scenarioPage();
    const lock = input(code, LOCK);
    type(lock, "switch.");
    expect(code.querySelector<HTMLElement>(`#${lock.id}-err`)!.hidden).toBe(true);
  });

  it("«Сбросить»: поля пусты, в коде заготовки, хранилище чисто", async () => {
    const code = await scenarioPage();
    type(input(code, LOCK), "podezd");
    type(input(code, EVENT), "event.podezd_doorbell_call");
    expect(localStorage.getItem(KEY)).not.toBeNull();

    code.querySelector<HTMLButtonElement>(".ent-reset")!.click();
    expect([...code.querySelectorAll<HTMLInputElement>(".ent-fill input")].map((i) => i.value)).toEqual(station.entities.map(() => ""));
    expect(codeText(code)).toBe(station.yaml);
    expect(marks(code)).toEqual([]);
    expect(localStorage.getItem(KEY)).toBeNull();
    code.querySelector<HTMLButtonElement>(".code-copy")!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(station.yaml));
  });
});

describe("значения общие", () => {
  it("вписанное на одной странице подставлено на другой после загрузки", async () => {
    let code = await scenarioPage();
    type(input(code, LOCK), "podezd");
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ [LOCK]: "lock.podezd" });

    const other = AUTOMATIONS.find((r) => r.id === "push-with-camera")!;
    code = await scenarioPage(other);
    expect(input(code, LOCK).value).toBe("lock.podezd");
    expect(codeText(code)).toBe(replaced(other.yaml, { [LOCK]: "lock.podezd" }));
    expect(marks(code)).toContain("lock.podezd");
  });

  it("остров: имя из одной карточки — в коде и полях остальных", async () => {
    await island();
    const users = AUTOMATIONS.filter((r) => r.entities.includes(LOCK));
    expect(users.length).toBeGreaterThan(2);
    const first = document.getElementById(`recipe-${users[0]!.id}`)!;
    const details = first.querySelector<HTMLDetailsElement>("details.ent-more")!;
    expect(details.querySelector("summary")?.textContent).toBe("Подставить свои имена");
    type(input(details, LOCK), "podezd", true);

    for (const recipe of users) {
      const row = document.getElementById(`recipe-${recipe.id}`)!;
      expect(codeText(row), recipe.id).toBe(replaced(recipe.yaml, { [LOCK]: "lock.podezd" }));
      expect(input(row, LOCK).value, recipe.id).toBe("lock.podezd");
    }
    // Рецепт без этой заготовки не меняется.
    const without = AUTOMATIONS.find((r) => !r.entities.includes(LOCK))!;
    expect(codeText(document.getElementById(`recipe-${without.id}`)!)).toBe(without.yaml);
  });

  it("остров на десктопе: открытая карточка тоже подставляет", async () => {
    await island(true);
    const row = document.getElementById(`recipe-${AUTOMATIONS[0]!.id}`)!;
    const ph = AUTOMATIONS[0]!.entities[0]!;
    const view = () => document.querySelector<HTMLElement>(".auto-view")!;
    type(input(row, ph), `${ph.split(".")[0]}.vymyshlennoe_imya`);
    expect(codeText(view())).toContain(`${ph.split(".")[0]}.vymyshlennoe_imya`);
    expect(input(view(), ph).value).toBe(`${ph.split(".")[0]}.vymyshlennoe_imya`);
  });

  it("переключение карточек не копит подписки: обновляются только блоки на странице", async () => {
    await island(true);
    const summaries = [...document.querySelectorAll<HTMLElement>(".auto-row > summary")];
    const removed: HTMLElement[] = [];
    // 30 переключений без ввода: каждое убирает открытую карточку.
    for (let i = 0; i < 30; i++) {
      const old = document.querySelector<HTMLElement>(".auto-view pre code");
      summaries[(i + 1) % summaries.length]!.click();
      if (old && !old.isConnected) removed.push(old);
    }
    expect(removed.length).toBeGreaterThanOrEqual(29);
    const before = removed.map((code) => code.textContent);

    const rerender = vi.spyOn(Element.prototype, "replaceChildren");
    const view = document.querySelector<HTMLElement>(".auto-view")!;
    const ph = view.querySelector<HTMLInputElement>(".ent-fill input")!.dataset.placeholder!;
    type(input(view, ph), `${ph.split(".")[0]}.vymyshlennoe_imya`);
    type(input(view, ph), `${ph.split(".")[0]}.drugoe_imya`);

    const updated = rerender.mock.contexts as Element[];
    expect(updated.every((el) => el.isConnected)).toBe(true);
    const codes = updated.filter((el) => el.matches("pre code"));
    expect(codes).toHaveLength(2 * document.querySelectorAll(".code-block pre code").length);
    expect(removed.map((code) => code.textContent)).toEqual(before);
  });

  it("набранное не стирается правкой соседнего поля; ушли с поля — имя целиком", async () => {
    const code = await scenarioPage();
    const lock = input(code, LOCK);
    type(lock, "podezd");
    expect(lock.value).toBe("podezd");
    const station = input(code, STATION);
    type(station, "media_player.");
    type(input(code, EVENT), "event.podezd_doorbell_call");
    expect(lock.value).toBe("podezd");
    expect(station.value).toBe("media_player.");
    lock.dispatchEvent(new Event("change", { bubbles: true }));
    expect(lock.value).toBe("lock.podezd");
  });

  it("«Сбросить» очищает и недописанное поле с ошибкой", async () => {
    const code = await scenarioPage();
    const lock = input(code, LOCK);
    type(lock, "switch.podezd", true);
    code.querySelector<HTMLButtonElement>(".ent-reset")!.click();
    expect(lock.value).toBe("");
    expect(code.querySelector<HTMLElement>(`#${lock.id}-err`)!.hidden).toBe(true);
    expect(lock.getAttribute("aria-invalid")).toBe("false");
  });

  it("другая вкладка сменила значения — страница подхватывает", async () => {
    const code = await scenarioPage();
    localStorage.setItem(KEY, JSON.stringify({ [LOCK]: "lock.iz_vkladki" }));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(input(code, LOCK).value).toBe("lock.iz_vkladki");
    expect(codeText(code)).toContain("lock.iz_vkladki");
  });
});

describe("хранилище — чужие данные", () => {
  it("непроверенные значения и мусор не попадают в код", async () => {
    localStorage.setItem(KEY, JSON.stringify({ [LOCK]: "<img src=x onerror=alert(1)>", [STATION]: "media_player.stantsiya", [EVENT]: 5, "x": "y" }));
    const code = await scenarioPage();
    expect(fill.entityValues()).toEqual({ [STATION]: "media_player.stantsiya" });
    expect(input(code, LOCK).value).toBe("");
    expect(code.querySelector("pre code img, pre code mark *")).toBeNull();

    localStorage.setItem(KEY, "{не json");
    await load();
    expect(fill.entityValues()).toEqual({});
  });

  it("без хранилища подстановка работает до перезагрузки", async () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(localStorage, method).mockImplementation(() => {
        throw new Error("blocked");
      });
    }
    const code = await scenarioPage();
    type(input(code, LOCK), "podezd");
    expect(codeText(code)).toContain("lock.podezd");
  });

  it("имя вставляется текстом, не разметкой", async () => {
    const code = await scenarioPage();
    type(input(code, LOCK), "podezd");
    for (const mark of code.querySelectorAll("pre code mark")) {
      expect(mark.className).toBe("ent-val");
      expect(mark.children).toHaveLength(0);
    }
  });
});

describe("подписи, примеры и ошибки по делу", () => {
  it("у каждой заготовки рецептов есть подпись и пример настоящего вида", async () => {
    const { normalizeEntity } = await load();
    const used = new Set(AUTOMATIONS.flatMap((r) => r.entities));
    expect([...used].filter((ph) => !ENTITY_HINTS[ph])).toEqual([]);
    expect(Object.keys(ENTITY_HINTS).filter((ph) => !used.has(ph))).toEqual([]);
    for (const [ph, hint] of Object.entries(ENTITY_HINTS)) {
      expect(hint.label.length, ph).toBeGreaterThan(3);
      expect(hint.example, ph).not.toMatch(/YOUR_|FAMILY_/);
      expect(normalizeEntity(ph, hint.example).value, ph).toBe(hint.example);
    }
  });

  it("камера вместо события: что ввели и что нужно", async () => {
    const { normalizeEntity } = await load();
    expect(normalizeEntity(EVENT, "camera.vyzov_domofona").error).toBe(
      "Это камера (camera). Сюда — событие «Вызов домофона» (event), например event.podezd_doorbell_call. У домофона есть камера и событие с одинаковым названием: нужно событие на устройстве двери.",
    );
    expect(normalizeEntity(STATE, "camera.vyzov_domofona").error).toBe(
      "Это камера (camera). Сюда — датчик «Состояние вызова» (sensor), например sensor.podezd_call_state.",
    );
    expect(normalizeEntity(LOCK, "climate.zal").error).toBe(
      "Это объект climate. Сюда — замок домофона (lock), например lock.podezd.",
    );
    expect(normalizeEntity(EVENT, "Вызов домофона").error).toBe("Нужен объект event, например event.podezd_doorbell_call.");
  });

  it("ошибка в одном поле не переносит значение в соседние", async () => {
    const code = await scenarioPage();
    type(input(code, EVENT), "camera.vyzov_domofona", true);
    expect(code.querySelector(`#${input(code, EVENT).id}-err`)?.textContent).toContain("Это камера (camera)");
    for (const ph of [STATE, STATION, LOCK]) expect(input(code, ph).value, ph).toBe("");
    expect(codeText(code)).toBe(station.yaml);
  });

  it("notify — действие: своя подсказка про «Действия»; у объектов — про объекты", async () => {
    const push = AUTOMATIONS.find((r) => r.id === "push-on-ring")!;
    const code = await scenarioPage(push);
    const described = (ph: string) =>
      input(code, ph)
        .getAttribute("aria-describedby")!
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ");
    const phone = described("notify.mobile_app_YOUR_PHONE");
    expect(phone).toContain("Настройки → Инструментарий → Действия, начните вводить notify.mobile_app");
    expect(phone).not.toContain("Идентификатор объекта");
    const event = described(EVENT);
    expect(event).toContain("«Идентификатор объекта»");
    expect(event).not.toContain("Инструментарий");
    expect(input(code, "notify.mobile_app_YOUR_PHONE").previousElementSibling?.className).toBe("ent-where");
    // Шаги называют только поля этого рецепта.
    expect(code.querySelector(".ent-hint li:nth-child(2)")?.textContent).toBe(
      "На странице двери: «Вызов домофона» в разделе «События» — для event.",
    );

    // Только уведомления — без шагов про объекты.
    const face = AUTOMATIONS.find((r) => r.id === "face-known")!;
    const only = await scenarioPage(face);
    expect(only.querySelector(".ent-hint ol")).toBeNull();
    expect(only.querySelector(".ent-hint")?.textContent).not.toContain("объект");
    expect(only.querySelector(".ent-where")?.textContent).toContain("Инструментарий → Действия");
  });

  it("мобильные атрибуты и своё имя у каждого поля", async () => {
    const code = await scenarioPage();
    const fields = [...code.querySelectorAll<HTMLInputElement>(".ent-fill input")];
    for (const field of fields) {
      expect(field.type).toBe("text");
      expect(field.getAttribute("autocomplete")).toBe("off");
      expect(field.getAttribute("autocapitalize")).toBe("none");
      expect(field.getAttribute("autocorrect")).toBe("off");
      expect(field.getAttribute("spellcheck")).toBe("false");
      expect(field.getAttribute("enterkeyhint")).toBe("done");
      expect(field.getAttribute("inputmode")).toBe("text");
    }
    expect(new Set(fields.map((f) => f.name)).size).toBe(fields.length);
    expect(fields.every((f) => f.name)).toBe(true);
  });
});

describe("образец по двери", () => {
  it("из любого поля двери — образцы для двух других", async () => {
    const { doorSuggestion } = await load();
    const from = (ph: string, value: string) => ({ [ph]: value });
    expect(doorSuggestion(EVENT, from(LOCK, "lock.podezd"))).toBe("event.podezd_doorbell_call");
    expect(doorSuggestion(STATE, from(LOCK, "lock.podezd"))).toBe("sensor.podezd_call_state");
    expect(doorSuggestion(LOCK, from(EVENT, "event.podezd_doorbell_call"))).toBe("lock.podezd");
    expect(doorSuggestion(STATE, from(EVENT, "event.podezd_doorbell_call"))).toBe("sensor.podezd_call_state");
    expect(doorSuggestion(LOCK, from(STATE, "sensor.podezd_call_state"))).toBe("lock.podezd");
    expect(doorSuggestion(EVENT, from(STATE, "sensor.podezd_call_state"))).toBe("event.podezd_doorbell_call");
  });

  it("без известного хвоста и для чужих полей образца нет", async () => {
    const { doorSuggestion } = await load();
    expect(doorSuggestion(LOCK, { [EVENT]: "event.dver_zvonok" })).toBeNull();
    expect(doorSuggestion(LOCK, { [STATE]: "sensor.call_state" })).toBeNull();
    // Переименованные ID длиннее известного хвоста: имя двери не выделить,
    // обрезка «на длину хвоста» дала бы чушь вроде lock.i.
    expect(doorSuggestion(LOCK, { [EVENT]: "event.individual_name" })).toBeNull();
    expect(doorSuggestion(STATE, { [EVENT]: "event.individual_name" })).toBeNull();
    expect(doorSuggestion(LOCK, { [STATE]: "sensor.some_long_state" })).toBeNull();
    expect(doorSuggestion(EVENT, { [STATE]: "sensor.some_long_state" })).toBeNull();
    expect(doorSuggestion(STATION, { [LOCK]: "lock.podezd" })).toBeNull();
    expect(doorSuggestion("lock.YOUR_GATE", { [LOCK]: "lock.podezd" })).toBeNull();
    expect(doorSuggestion(EVENT, {})).toBeNull();
  });

  it("заполнен замок: у события и датчика — кнопка с образцом, значение не ставится само", async () => {
    const code = await scenarioPage();
    type(input(code, LOCK), "podezd");
    const chip = (ph: string) => input(code, ph).parentElement!.querySelector<HTMLButtonElement>(".ent-suggest")!;

    expect(chip(EVENT).hidden).toBe(false);
    expect(chip(EVENT).textContent).toBe("Подставить event.podezd_doorbell_call");
    expect(chip(EVENT).type).toBe("button");
    expect(chip(STATE).textContent).toBe("Подставить sensor.podezd_call_state");
    expect(input(code, EVENT).placeholder).toBe("event.podezd_doorbell_call");
    expect(chip(LOCK).hidden).toBe(true);
    expect(chip(STATION).hidden).toBe(true);
    // Без нажатия — ни в поле, ни в коде, ни в хранилище.
    expect(input(code, EVENT).value).toBe("");
    expect(fill.entityValues()).toEqual({ [LOCK]: "lock.podezd" });
    expect(codeText(code)).toContain(EVENT);

    chip(EVENT).click();
    expect(input(code, EVENT).value).toBe("event.podezd_doorbell_call");
    expect(codeText(code)).toContain("event.podezd_doorbell_call");
    expect(codeText(code)).not.toContain(EVENT);
    expect(chip(EVENT).hidden).toBe(true);
    expect(chip(STATE).hidden).toBe(false);
  });

  it("пока поле правят, кнопка скрыта; «Сбросить» убирает кнопки", async () => {
    const code = await scenarioPage();
    type(input(code, LOCK), "lock.podezd");
    const chip = (ph: string) => input(code, ph).parentElement!.querySelector<HTMLButtonElement>(".ent-suggest")!;
    type(input(code, EVENT), "event.");
    expect(chip(EVENT).hidden).toBe(true);
    code.querySelector<HTMLButtonElement>(".ent-reset")!.click();
    expect(chip(EVENT).hidden).toBe(true);
    expect(chip(STATE).hidden).toBe(true);
    expect(input(code, EVENT).placeholder).toBe(ENTITY_HINTS[EVENT]!.example);
  });
});
