// @vitest-environment happy-dom
// «Замените на свои»: поля вместо чипов-заготовок. Вписанное имя подставляется
// в код вживую и копируется ровно как видно; значения общие для всех
// сценариев и страниц (localStorage), «Сбросить» возвращает заготовки. Событие
// звонка — список на все двери: в коде каждый ID — свой пункт. Без JS
// остаются чипы — это проверяет scenario-pages.test.ts по HTML сборки.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";
import { ENTITY_HINTS } from "../src/data/entity-hints";
import { SPLIT_QUERY } from "../src/islands/automations";
import { renderScenarioPage } from "../seo/scenarios";

const KEY = "eg-entity-ids";
const station = AUTOMATIONS.find((r) => r.id === "yandex-station")!;
const bedside = AUTOMATIONS.find((r) => r.id === "bedside-button")!;
// Явно вымышленные имена.
const LOCK = "lock.YOUR_INTERCOM";
const EVENT = "event.YOUR_INTERCOM_doorbell_call";
const STATION = "media_player.YOUR_STATION";
const BUTTON = "binary_sensor.YOUR_BUTTON";
const TWO_DOORS = "event.podezd_doorbell_call\nevent.kalitka_doorbell_call";
const TWO_SPEAKERS = "media_player.stantsiia_kukhnia\nmedia_player.stantsiia_spalnia";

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

type Field = HTMLInputElement | HTMLTextAreaElement;
const FIELD = ".ent-fill [data-placeholder]";
const input = (root: ParentNode, placeholder: string): Field =>
  root.querySelector<Field>(`.ent-fill [data-placeholder="${placeholder}"]`)!;
const fields = (root: ParentNode): Field[] => [...root.querySelectorAll<Field>(FIELD)];

function type(el: Field, value: string, commit = false): void {
  el.focus();
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  if (commit) el.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Тихая строка «+ ещё дверь» поля-списка. */
const nextOf = (el: Field): HTMLButtonElement => el.parentElement!.querySelector<HTMLButtonElement>(".ent-next")!;

const codeText = (root: ParentNode): string => root.querySelector("pre code")!.textContent ?? "";
const marks = (root: ParentNode): string[] => [...root.querySelectorAll("pre code mark")].map((m) => m.textContent ?? "");
/**
 * Ожидаемый код: заготовка целым словом → имя; заготовка-список (стоит
 * пунктом `- `) → по пункту на ID с тем же отступом.
 */
const replaced = (text: string, values: Record<string, string>): string =>
  Object.entries(values).reduce(
    (acc, [ph, v]) =>
      acc
        .split("\n")
        .map((line) => {
          const item = new RegExp(`^( *- )${ph.replace(/\./g, "\\.")}$`).exec(line);
          return item ? v.split("\n").map((id) => item[1] + id).join("\n") : line.split(ph).join(v);
        })
        .join("\n"),
    text,
  );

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
    for (const bad of ["Podezd", "lock.Podezd", "lock.", "lock.po-dezd", "lock.po dezd", "lock.a.b", "<b>x</b>", "lock.a\nlock.b"]) {
      const result = normalizeEntity(LOCK, bad);
      expect(result.value, bad).toBeNull();
      expect(result.error, bad).toBeTruthy();
    }
    expect(normalizeEntity("notify.mobile_app_YOUR_PHONE", "mobile_app_pixel").value).toBe("notify.mobile_app_pixel");
  });

  it("список: строки, запятые, пробелы; без домена — дописан; повтор — один раз", async () => {
    const { normalizeEntity } = await load();
    expect(normalizeEntity(EVENT, "event.podezd_doorbell_call")).toEqual({ value: "event.podezd_doorbell_call" });
    expect(normalizeEntity(EVENT, "event.podezd_doorbell_call\nevent.kalitka_doorbell_call")).toEqual({ value: TWO_DOORS });
    expect(normalizeEntity(EVENT, " podezd_doorbell_call, kalitka_doorbell_call ;")).toEqual({ value: TWO_DOORS });
    expect(normalizeEntity(EVENT, "event.podezd_doorbell_call\n\n  event.kalitka_doorbell_call\n")).toEqual({ value: TWO_DOORS });
    expect(normalizeEntity(EVENT, "podezd_doorbell_call event.podezd_doorbell_call")).toEqual({ value: "event.podezd_doorbell_call" });
    expect(normalizeEntity(EVENT, " \n , ")).toEqual({ value: null });
  });

  it("список: один неверный ID — значения нет, ошибка называет его", async () => {
    const { normalizeEntity } = await load();
    expect(normalizeEntity(EVENT, "event.podezd_doorbell_call\ncamera.kalitka")).toEqual({
      value: null,
      error:
        "«camera.kalitka»: это камера (camera). Сюда — события «Вызов домофона» всех дверей (event), например event.podezd_doorbell_call. У домофона есть камера и событие с одинаковым названием: нужно событие на устройстве двери.",
    });
    expect(normalizeEntity(EVENT, "event.a, event.").error).toBe("«event.»: нужен объект event, например event.podezd_doorbell_call.");
  });

  it("заготовка заменяется только целым словом", async () => {
    const { applyEntities } = await load();
    const text = "a: lock.YOUR_INTERCOM\nb: lock.YOUR_INTERCOM_2\nc: xlock.YOUR_INTERCOM\nd: 'lock.YOUR_INTERCOM'";
    expect(applyEntities(text, [LOCK], { [LOCK]: "lock.podezd" })).toBe(
      "a: lock.podezd\nb: lock.YOUR_INTERCOM_2\nc: xlock.YOUR_INTERCOM\nd: 'lock.podezd'",
    );
  });

  it("список встаёт пунктами YAML с отступом заготовки", async () => {
    const { applyEntities, fillSegments } = await load();
    const text = "      - trigger: state\n        entity_id:\n          - event.YOUR_INTERCOM_doorbell_call\n        not_from:\n          - unknown";
    expect(applyEntities(text, [EVENT], { [EVENT]: TWO_DOORS })).toBe(
      "      - trigger: state\n        entity_id:\n          - event.podezd_doorbell_call\n          - event.kalitka_doorbell_call\n        not_from:\n          - unknown",
    );
    // Подсвечены только ID, не отступ между ними.
    expect(fillSegments(text, [EVENT], { [EVENT]: TWO_DOORS }).filter((s) => s.filled).map((s) => s.text)).toEqual(
      TWO_DOORS.split("\n"),
    );
  });
});

describe("страница сценария", () => {
  it("чипы стали полями: подпись по смыслу, заготовка мелко, пример в пустом поле", async () => {
    const code = await scenarioPage();
    expect(code.querySelector(".scn-ents")).toBeNull();
    const help = code.querySelector<HTMLDetailsElement>(".ent-help")!;
    expect(fields(code).map((i) => i.dataset.placeholder)).toEqual(station.entities);
    const names = fields(code).map((field) => {
      const ph = field.dataset.placeholder!;
      const label = code.querySelector<HTMLLabelElement>(`label[for="${field.id}"]`)!;
      expect(label.querySelector("code")?.textContent).toBe(ph);
      return label.querySelector(".ent-name")?.textContent;
    });
    expect(names).toEqual(["События «Вызов домофона» всех дверей (event)", "Колонки с Алисой (media_player)"]);

    // Событие звонка — многострочное поле: пример на две двери и как вписать.
    const doors = input(code, EVENT);
    expect(doors.tagName).toBe("TEXTAREA");
    expect(doors.placeholder).toBe("event.podezd_doorbell_call\nevent.kalitka_doorbell_call");
    const how = code.querySelector<HTMLElement>(`#${doors.id}-how`)!;
    expect(how.textContent).toBe("Каждая дверь — с новой строки");
    // Синих кнопок-ссылок у поля нет: только тихая строка внутри, у пустого
    // поля скрытая — там пример.
    expect(doors.closest(".ent-field")!.querySelectorAll("button:not([hidden])")).toHaveLength(0);
    expect(nextOf(doors).hidden).toBe(true);
    // Описание поля — его короткая подсказка; свёрнутые шаги — нет.
    expect(doors.getAttribute("aria-describedby")).toBe(how.id);
    // Колонки — тоже список: звонок объявляют все.
    const speaker = input(code, STATION);
    expect(speaker.tagName).toBe("TEXTAREA");
    expect(speaker.placeholder).toBe(TWO_SPEAKERS);
    const speakers = code.querySelector<HTMLElement>(`#${speaker.id}-how`)!;
    expect(speakers.textContent).toBe("Каждая колонка — с новой строки");
    expect(speaker.getAttribute("aria-describedby")).toBe(speakers.id);

    // Рецепт смешанный — дверь и колонки: в «Где найти имена?» шаги к двери,
    // затем общий путь для остальных.
    const steps = (n: number) => [...help.querySelectorAll("ol")[n]!.querySelectorAll("li")].map((li) => li.textContent);
    expect(steps(0)).toEqual([
      "Настройки → Устройства и службы → «Дом.ру и Электронный город» → устройство каждой вашей двери по очереди (подъезд, калитка). Не «Вызов домофона»: это камера звонка, отдельное устройство.",
      "На странице двери: «Вызов домофона» в разделе «События» — для event.",
      "Нажмите на объект → ⚙ → «Идентификатор объекта» → скопируйте.",
    ]);
    expect(help.textContent).toContain(
      "Обычно имена одной двери начинаются одинаково: lock.podezd_lock и event.podezd_doorbell_call. На установках постарше замок бывает без _lock: lock.podezd.",
    );
    // Колонка — не объект двери: общий путь к объектам.
    expect([...help.querySelectorAll("p")].map((el) => el.textContent)).toContain("Остальные (media_player):");
    expect(steps(1)).toEqual([
      "Настройки → Устройства и службы → Объекты.",
      "Нажмите на объект → ⚙ → «Идентификатор объекта» → скопируйте.",
    ]);
    const reset = code.querySelector<HTMLButtonElement>(".ent-reset")!;
    expect(reset.type).toBe("button");
    expect(reset.textContent).toBe("Сбросить");
  });

  // Кнопка у кровати — объект другой интеграции: шаги про дверь ей не
  // подходят, у неё свой общий путь к объектам.
  it("дверь и кнопка: шаги про дверь, затем путь к объектам для кнопки", async () => {
    const code = await scenarioPage(bedside);
    const help = code.querySelector<HTMLElement>(".ent-help")!;
    // Коротких подсказок у этих полей нет — и описания нет: шаги бывают закрыты.
    expect(input(code, LOCK).hasAttribute("aria-describedby")).toBe(false);
    expect(input(code, BUTTON).hasAttribute("aria-describedby")).toBe(false);
    expect(help.querySelector("ol li")?.textContent).toContain("→ устройство вашей двери (подъезд, калитка)");
    expect(help.textContent).toContain(
      "Остальные (binary_sensor):Настройки → Устройства и службы → Объекты.Нажмите на объект → ⚙ → «Идентификатор объекта» → скопируйте.",
    );
    // Без других объектов — только шаги к двери.
    const doorsOnly = await scenarioPage(AUTOMATIONS.find((r) => r.id === "push-on-ring")!);
    expect(doorsOnly.querySelectorAll(".ent-help ol")).toHaveLength(1);
    expect(doorsOnly.querySelector(".ent-help")?.textContent).not.toContain("Остальные");
  });

  // Владелец: на странице сразу должны быть поля. Одна вводная, под ней поля,
  // длинная инструкция свёрнута под полями.
  it("одна вводная, сразу поля; «Где найти имена?» свёрнуто под ними и раскрывается", async () => {
    const code = await scenarioPage();
    // Вводная из HTML без JS («заготовки…») убрана: у полей своя.
    expect(code.querySelector(".scn-ents-lead")).toBeNull();
    const intro = [...code.querySelectorAll(".scn-side p")].filter((p) => !p.closest(".ent-field, .ent-help"));
    expect(intro.map((p) => p.textContent)).toEqual(["Впишите свои имена — код обновится сам."]);
    const fill = code.querySelector<HTMLElement>(".ent-fill")!;
    expect([...fill.children].map((el) => el.className)).toEqual(["ent-lead", "ent-fields", "ent-help", "ent-reset"]);
    const help = fill.querySelector<HTMLDetailsElement>("details.ent-help")!;
    expect(help.querySelector("summary")?.textContent).toBe("Где найти имена?");
    expect(help.open).toBe(false);
    help.querySelector("summary")!.click();
    expect(help.open).toBe(true);
    // Описание поля — только то, что видно всегда: подсказка у поля и ошибка.
    for (const field of fields(code)) {
      for (const id of field.getAttribute("aria-describedby")?.split(" ") ?? []) {
        const target = document.getElementById(id)!;
        expect(target.closest(".ent-field"), id).toBe(field.closest(".ent-field"));
        expect(target.closest(".ent-help"), id).toBeNull();
      }
    }
  });

  // Поля — первым блоком колонки: на 1280×800 первое поле видно без прокрутки
  // (замер — в отчёте PR), «Что понадобится» — под ними.
  it("поля — первым блоком колонки, «Что понадобится» под ними; без JS — так же с чипами", async () => {
    const html = renderScenarioPage(station);
    const side = html.slice(html.indexOf('<div class="scn-side">'), html.indexOf('<div class="scn-code">'));
    expect(side.indexOf("<h2>Замените на свои</h2>")).toBeGreaterThan(0);
    expect(side.indexOf('<ul class="scn-ents">')).toBeLessThan(side.indexOf("<h2>Что понадобится</h2>"));
    const code = await scenarioPage();
    const order = [...code.querySelector(".scn-side")!.children].map((el) => (el.tagName === "H2" ? el.textContent : el.className));
    expect(order).toEqual(["Замените на свои", "ent-fill", "Что понадобится", "scn-list"]);
  });

  it("одна дверь: шаги про устройство вашей двери, поле однострочное", async () => {
    const code = await scenarioPage(bedside);
    expect(fields(code).every((f) => f.tagName === "INPUT")).toBe(true);
    expect(code.querySelector(".ent-help li")?.textContent).toContain("→ устройство вашей двери (подъезд, калитка)");
    expect(code.querySelector(".ent-help li:nth-child(2)")?.textContent).toBe("На странице двери: «Замок» — для поля lock.");
  });

  it("код обновляется вживую, имя подсвечено, две двери и две колонки — по два пункта", async () => {
    const code = await scenarioPage();
    type(input(code, EVENT), TWO_DOORS);
    type(input(code, STATION), "stantsiia_kukhnia, stantsiia_spalnia");

    const expected = replaced(station.yaml, { [EVENT]: TWO_DOORS, [STATION]: TWO_SPEAKERS });
    expect(codeText(code)).toBe(expected);
    expect(codeText(code)).toContain(
      "        entity_id:\n          - event.podezd_doorbell_call\n          - event.kalitka_doorbell_call\n        # восстановление",
    );
    expect(codeText(code)).toContain(
      "        target:\n          entity_id:\n            - media_player.stantsiia_kukhnia\n            - media_player.stantsiia_spalnia\n        data:",
    );
    const shown = marks(code);
    const targets = station.yaml.split(STATION).length - 1;
    for (const id of TWO_SPEAKERS.split("\n")) expect(shown.filter((m) => m === id)).toHaveLength(targets);
    expect(shown.filter((m) => m.startsWith("event."))).toEqual(TWO_DOORS.split("\n"));
    // Мелодия — из «Мультимедиа»: адреса Home Assistant в коде нет.
    expect(codeText(code)).not.toMatch(/YOUR_HA_IP|:8123/);
    expect(codeText(code)).toContain('media_content_id: "media-source://media_source/local/doorbell_ring.mp3"');
    expect(codeText(code)).toContain("scenario_name: Домофон открыть");
    // Строка на каждый перевод строки, с висячим отступом новой строки списка.
    const lines = [...code.querySelectorAll<HTMLElement>("pre code .cl")];
    // Вторая дверь — пункт в триггере, вторая колонка — пункт у каждой цели.
    expect(lines).toHaveLength(station.yaml.split("\n").length + 1 + targets);
    expect(lines.map((l) => l.textContent).join("")).toBe(expected);
    const second = lines.find((l) => l.textContent === "          - event.kalitka_doorbell_call\n")!;
    expect(second.style.getPropertyValue("--i")).toBe("12");
    expect(second.querySelector("mark")?.textContent).toBe("event.kalitka_doorbell_call");
  });

  it("«Копировать» — подставленный текст байт в байт, как на экране", async () => {
    const code = await scenarioPage();
    const values = { [EVENT]: TWO_DOORS, [STATION]: "media_player.stantsiya" };
    for (const [ph, v] of Object.entries(values)) type(input(code, ph), v);
    code.querySelector<HTMLButtonElement>(".code-copy")!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    const copied = String(writeText.mock.calls[0]?.[0]);
    expect(copied).toBe(replaced(station.yaml, values));
    expect(copied).toBe(codeText(code));
    expect(copied).not.toMatch(/↪|↳/);
    expect(copied).not.toMatch(/YOUR_(?!HA_IP)/);
  });

  it("ошибка: подсказка у поля, связана через aria-describedby, в коде заготовка", async () => {
    const code = await scenarioPage();
    const speaker = input(code, STATION);
    type(speaker, "media_player.stantsiya");
    type(speaker, "switch.stantsiya", true);

    const error = code.querySelector<HTMLElement>(`#${speaker.id}-err`)!;
    expect(error.hidden).toBe(false);
    expect(error.textContent).toContain("media_player.");
    expect(speaker.getAttribute("aria-invalid")).toBe("true");
    expect(speaker.getAttribute("aria-describedby")?.split(" ")).toContain(error.id);
    expect(codeText(code)).toBe(station.yaml);
    expect(marks(code)).toEqual([]);

    type(speaker, "stantsiya");
    expect(error.hidden).toBe(true);
    expect(speaker.getAttribute("aria-invalid")).toBe("false");
    expect(speaker.getAttribute("aria-describedby")?.split(" ")).not.toContain(error.id);
    expect(codeText(code)).toContain("media_player.stantsiya");
  });

  it("ошибка в списке: в коде заготовка, подсказка про список остаётся связанной", async () => {
    const code = await scenarioPage();
    const doors = input(code, EVENT);
    type(doors, "event.podezd_doorbell_call\ncamera.kalitka", true);
    const error = code.querySelector<HTMLElement>(`#${doors.id}-err`)!;
    expect(error.textContent).toMatch(/^«camera\.kalitka»: это камера \(camera\)/);
    expect(doors.getAttribute("aria-describedby")?.split(" ")).toEqual([`${doors.id}-how`, error.id]);
    expect(codeText(code)).toBe(station.yaml);
  });

  it("неверный ввод без ухода с поля ошибку не показывает", async () => {
    const code = await scenarioPage();
    const speaker = input(code, STATION);
    type(speaker, "switch.");
    expect(code.querySelector<HTMLElement>(`#${speaker.id}-err`)!.hidden).toBe(true);
  });

  it("«Сбросить»: поля пусты, в коде заготовки, хранилище чисто", async () => {
    const code = await scenarioPage();
    type(input(code, STATION), "stantsiya");
    type(input(code, EVENT), TWO_DOORS);
    expect(localStorage.getItem(KEY)).not.toBeNull();

    code.querySelector<HTMLButtonElement>(".ent-reset")!.click();
    expect(fields(code).map((i) => i.value)).toEqual(station.entities.map(() => ""));
    expect(codeText(code)).toBe(station.yaml);
    expect(marks(code)).toEqual([]);
    expect(code.querySelectorAll("pre code .cl")).toHaveLength(station.yaml.split("\n").length);
    expect(localStorage.getItem(KEY)).toBeNull();
    code.querySelector<HTMLButtonElement>(".code-copy")!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(station.yaml));
  });
});

describe("«+ ещё дверь» внутри поля-списка", () => {
  it("тихая строка под последним ID: кнопка с подписью, у пустого поля и одиночного её нет", async () => {
    const code = await scenarioPage();
    const doors = input(code, EVENT);
    const next = nextOf(doors);
    expect(next.tagName).toBe("BUTTON");
    expect(next.type).toBe("button");
    expect(next.textContent).toBe("+ ещё дверь");
    expect(next.getAttribute("aria-label")).toBe("Добавить ещё дверь");
    expect(next.hidden).toBe(true);
    expect(doors.classList.contains("has-next")).toBe(false);
    // Поле и строка — в общей обёртке, строка после поля.
    expect(next.parentElement).toBe(doors.parentElement);
    expect(doors.nextElementSibling).toBe(next);
    type(doors, "event.podezd_doorbell_call");
    expect(next.hidden).toBe(false);
    expect(doors.classList.contains("has-next")).toBe(true);
    expect(nextOf(input(code, STATION)).textContent).toBe("+ ещё колонка");
    expect(nextOf(input(code, STATION)).getAttribute("aria-label")).toBe("Добавить ещё колонка");
    // Одиночное поле — без строки и обёртки.
    const lock = await scenarioPage(bedside).then((c) => input(c, LOCK));
    expect(lock.parentElement!.querySelector(".ent-next")).toBeNull();
    expect(lock.parentElement!.classList.contains("ent-field")).toBe(true);
  });

  it("нажатие: с новой строки и фокус в конец; ушли с поля — пустые строки в конце убраны", async () => {
    const code = await scenarioPage();
    const doors = input(code, EVENT) as HTMLTextAreaElement;
    type(doors, "event.podezd_doorbell_call");
    doors.blur();
    const next = nextOf(doors);
    expect(next.hidden).toBe(false);
    // Нажатие не уводит фокус из поля.
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    next.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    next.click();
    expect(doors.value).toBe("event.podezd_doorbell_call\n");
    expect(document.activeElement).toBe(doors);
    expect(doors.selectionStart).toBe(doors.value.length);
    expect(doors.selectionEnd).toBe(doors.value.length);
    // Курсор на пустой последней строке — строка не дублирует её.
    expect(next.hidden).toBe(true);
    // Значение то же: в коде одна дверь.
    expect(fill.entityValues()[EVENT]).toBe("event.podezd_doorbell_call");

    // Ушли с поля, ничего не вписав, — пустая строка в конце убрана,
    // «+ ещё дверь» снова сразу под ID.
    doors.blur();
    expect(doors.value).toBe("event.podezd_doorbell_call");
    expect(next.hidden).toBe(false);

    // Поле в фокусе, последняя строка занята — строка видна; нажатие без
    // смены фокуса — третья строка, курсор на ней, строка скрыта.
    type(doors, "event.podezd_doorbell_call\nevent.kalitka_doorbell_call");
    expect(document.activeElement).toBe(doors);
    expect(next.hidden).toBe(false);
    next.click();
    expect(doors.value).toBe("event.podezd_doorbell_call\nevent.kalitka_doorbell_call\n");
    expect(doors.selectionStart).toBe(doors.value.length);
    expect(next.hidden).toBe(true);
    expect(doors.classList.contains("has-next")).toBe(false);
  });

  // CR-133-05: присваивание value стирало всю историю отмены поля. Саму
  // историю happy-dom не ведёт — её проверяет Playwright-проба; здесь путь:
  // команда правки insertText с курсором в конце, иначе прежняя вставка.
  // Пересчёт — ровно один: у команды — из её input, у вставки — свой.
  async function clickNext(exec: unknown) {
    const code = await scenarioPage();
    const doors = input(code, EVENT) as HTMLTextAreaElement;
    type(doors, "event.podezd_doorbell_call");
    doors.setSelectionRange(0, 0);
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
    let inputs = 0;
    doors.addEventListener("input", () => inputs++);
    const measure = vi.spyOn(globalThis, "getComputedStyle");
    try {
      nextOf(doors).click();
    } finally {
      Reflect.deleteProperty(document, "execCommand");
    }
    const fits = measure.mock.calls.filter(([el]) => el === doors).length;
    return { doors, inputs, fits };
  }

  it("нажатие — командой правки insertText: в историю отмены, input и пересчёт один раз", async () => {
    let caret = -1;
    const exec = vi.fn((_cmd: string, _ui: boolean, text: string) => {
      const el = document.activeElement as HTMLTextAreaElement;
      caret = el.selectionStart;
      el.value = el.value.slice(0, el.selectionStart) + text + el.value.slice(el.selectionEnd);
      el.setSelectionRange(el.value.length, el.value.length);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    });
    const { doors, inputs, fits } = await clickNext(exec);
    expect(exec).toHaveBeenCalledTimes(1);
    expect(exec).toHaveBeenCalledWith("insertText", false, "\n");
    // Команда вставляет в конец: курсор туда ставится до неё.
    expect(caret).toBe("event.podezd_doorbell_call".length);
    expect(doors.value).toBe("event.podezd_doorbell_call\n");
    expect(inputs).toBe(1);
    expect(fits).toBe(1);
    expect(nextOf(doors).hidden).toBe(true);
    expect(fill.entityValues()[EVENT]).toBe("event.podezd_doorbell_call");
  });

  it.each([
    ["вернула false", () => false],
    ["её нет", undefined],
  ])("команда правки %s — прежняя вставка, пересчёт один раз", async (_name, exec) => {
    const { doors, inputs, fits } = await clickNext(exec);
    expect(doors.value).toBe("event.podezd_doorbell_call\n");
    expect(document.activeElement).toBe(doors);
    expect(doors.selectionStart).toBe(doors.value.length);
    expect(inputs).toBe(0);
    expect(fits).toBe(1);
    expect(nextOf(doors).hidden).toBe(true);
    expect(doors.classList.contains("has-next")).toBe(false);
    expect(fill.entityValues()[EVENT]).toBe("event.podezd_doorbell_call");
  });

  it("текст строки не попадает ни в значение, ни в код, ни в копию: байт в байт", async () => {
    const code = await scenarioPage();
    const doors = input(code, EVENT);
    type(doors, "event.podezd_doorbell_call");
    nextOf(doors).click();
    type(doors, `${doors.value}event.kalitka_doorbell_call`);
    nextOf(doors).click();
    expect(doors.value).toBe(`${TWO_DOORS}\n`);
    expect(doors.value).not.toContain("+ ещё");
    expect(fill.entityValues()[EVENT]).toBe(TWO_DOORS);
    expect(localStorage.getItem(KEY)).not.toContain("+ ещё");
    const expected = replaced(station.yaml, { [EVENT]: TWO_DOORS });
    expect(codeText(code)).toBe(expected);
    expect(codeText(code)).not.toContain("+ ещё");
    code.querySelector<HTMLButtonElement>(".code-copy")!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    const copied = String(writeText.mock.calls[0]?.[0]);
    expect(copied).toBe(expected);
    expect(copied).not.toContain("+ ещё");
  });
});

describe("значения общие", () => {
  it("вписанное на одной странице подставлено на другой после загрузки", async () => {
    let code = await scenarioPage();
    type(input(code, EVENT), "podezd_doorbell_call, kalitka_doorbell_call");
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ [EVENT]: TWO_DOORS });

    const other = AUTOMATIONS.find((r) => r.id === "push-with-camera")!;
    code = await scenarioPage(other);
    expect(input(code, EVENT).value).toBe(TWO_DOORS);
    expect(codeText(code)).toBe(replaced(other.yaml, { [EVENT]: TWO_DOORS }));
    expect(marks(code)).toEqual(TWO_DOORS.split("\n"));
  });

  it("остров: имя из одной карточки — в коде и полях остальных", async () => {
    await island();
    const users = AUTOMATIONS.filter((r) => r.entities.includes(LOCK));
    expect(users.length).toBeGreaterThan(2);
    const first = document.getElementById(`recipe-${users[0]!.id}`)!;
    const details = first.querySelector<HTMLDetailsElement>("details.ent-more")!;
    expect(details.querySelector("summary")?.textContent).toBe("Подставить свои имена");
    // Внутри — та же схема: вводная, поля, свёрнутое «Где найти имена?».
    const inner = details.querySelector<HTMLElement>(".ent-fill")!;
    expect([...inner.children].map((el) => el.className)).toEqual(["ent-lead", "ent-fields", "ent-help", "ent-reset"]);
    expect(inner.querySelector<HTMLDetailsElement>(".ent-help")!.open).toBe(false);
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

  it("остров: список дверей — во всех сценариях на звонке", async () => {
    await island();
    const users = AUTOMATIONS.filter((r) => r.entities.includes(EVENT));
    expect(users.length).toBeGreaterThan(5);
    type(input(document.getElementById(`recipe-${users[0]!.id}`)!, EVENT), TWO_DOORS);
    for (const recipe of users) {
      const row = document.getElementById(`recipe-${recipe.id}`)!;
      expect(codeText(row), recipe.id).toBe(replaced(recipe.yaml, { [EVENT]: TWO_DOORS }));
      expect(input(row, EVENT).value, recipe.id).toBe(TWO_DOORS);
    }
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
    const ph = view.querySelector<Field>(FIELD)!.dataset.placeholder!;
    type(input(view, ph), `${ph.split(".")[0]}.vymyshlennoe_imya`);
    type(input(view, ph), `${ph.split(".")[0]}.drugoe_imya`);

    const updated = rerender.mock.contexts as Element[];
    expect(updated.every((el) => el.isConnected)).toBe(true);
    const codes = updated.filter((el) => el.matches("pre code"));
    expect(codes).toHaveLength(2 * document.querySelectorAll(".code-block pre code").length);
    expect(removed.map((code) => code.textContent)).toEqual(before);
  });

  it("набранное не стирается правкой соседнего поля; ушли с поля — имена целиком", async () => {
    const code = await scenarioPage();
    const doors = input(code, EVENT);
    type(doors, "podezd_doorbell_call, kalitka_doorbell_call");
    expect(doors.value).toBe("podezd_doorbell_call, kalitka_doorbell_call");
    const speaker = input(code, STATION);
    type(speaker, "media_player.");
    expect(doors.value).toBe("podezd_doorbell_call, kalitka_doorbell_call");
    expect(speaker.value).toBe("media_player.");
    doors.dispatchEvent(new Event("change", { bubbles: true }));
    expect(doors.value).toBe(TWO_DOORS);
  });

  // Владелец: три длинных ID в колонке ~450 px — поле росло по `\n`, а длинный
  // ID переносится по ширине и занимает две строки: появлялась прокрутка, а
  // пустая строка давала пустоту внизу. Высота — по scrollHeight.
  it("поле-список растёт по визуальным строкам до MAX_LINES, дальше прокрутка; уменьшается обратно", async () => {
    // Раскладку happy-dom не считает: строка 20 px, отступы 8 + 8, в строке
    // 30 символов — длинный ID без `\n` занимает две строки. «+ ещё дверь»
    // стоит в нижнем отступе: с ней он 8 + 28.
    const style = document.createElement("style");
    style.textContent =
      ".ent-field textarea { line-height: 20px; padding: 8px 12px; border: 0; box-sizing: border-box; } .ent-field textarea.has-next { padding-bottom: 36px; }";
    try {
      const code = await scenarioPage();
      document.head.append(style);
      const doors = input(code, EVENT) as HTMLTextAreaElement;
      const pad = (): number => {
        const css = getComputedStyle(doors);
        return parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
      };
      Object.defineProperty(doors, "scrollHeight", {
        configurable: true,
        get: () => doors.value.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 30)), 0) * 20 + pad(),
      });
      const height = (): number => parseFloat(doors.style.height);
      // n строк значения и строка «+ ещё дверь» под ними.
      const lines = (n: number): number => n * 20 + 16 + 28;
      const bare = (n: number): number => n * 20 + 16;
      const long = (door: string): string => `event.${door}_ochen_dlinnoe_imia_doorbell_call`;
      expect(doors.getAttribute("rows")).toBe("1");
      expect(doors.style.resize).toBe("");

      // Пустое — по примеру на две двери, без «+ ещё дверь».
      type(doors, "");
      expect(nextOf(doors).hidden).toBe(true);
      expect(height()).toBe(bare(2));
      // Короткий ID — одна строка, без пустоты.
      type(doors, "event.dvor_doorbell_call");
      expect(height()).toBe(lines(1));
      // Длинный ID без `\n` — две визуальные строки, прокрутки нет.
      type(doors, long("podezd"));
      expect(height()).toBe(lines(2));
      expect(doors.style.overflowY).toBe("hidden");
      // Три длинных — шесть строк.
      const three = ["podezd", "kalitka", "dvor"].map(long).join("\n");
      type(doors, three);
      expect(height()).toBe(lines(6));
      // Шесть длинных — двенадцать строк: предел MAX_LINES, дальше прокрутка.
      // Строка «+ ещё дверь» легла бы поверх прокручиваемого текста — её нет.
      const six = ["a", "b", "c", "d", "e", "f"].map((d) => long(`dver_${d}`)).join("\n");
      type(doors, six);
      expect(fill.MAX_LINES).toBe(10);
      expect(height()).toBe(bare(10));
      expect(doors.style.overflowY).toBe("auto");
      expect(nextOf(doors).hidden).toBe(true);
      expect(doors.classList.contains("has-next")).toBe(false);
      // Удалили — поле уменьшается, строка вернулась.
      type(doors, three);
      expect(height()).toBe(lines(6));
      expect(doors.style.overflowY).toBe("hidden");
      // Курсор на пустой последней строке — она и есть следующая: строки
      // «+ ещё дверь» нет, высота — по строкам значения.
      type(doors, `${three}\n`);
      expect(nextOf(doors).hidden).toBe(true);
      expect(height()).toBe(bare(7));
      // Ушли с поля — имена целиком, «+ ещё дверь» снова под последним.
      doors.blur();
      doors.dispatchEvent(new Event("change", { bubbles: true }));
      expect(doors.value).toBe(three);
      expect(height()).toBe(lines(6));
      // Значение из хранилища и «Сбросить» — тоже пересчёт.
      localStorage.setItem(KEY, JSON.stringify({ [EVENT]: "event.dvor_doorbell_call" }));
      fill.reloadEntities();
      expect(height()).toBe(lines(1));
      code.querySelector<HTMLButtonElement>(".ent-reset")!.click();
      expect(height()).toBe(bare(2));
    } finally {
      style.remove();
    }
  });

  // CR-133-06: строка сайта — 19.5 px, предел 10 строк дробный (239.5), а
  // scrollHeight целый (240): ровно десять строк читались как прокрутка, и
  // «+ ещё дверь» пряталась. Числа — как в Chromium на странице.
  it("дробная строка: на десятой строке «+ ещё дверь» видна, на одиннадцатой — прокрутка", async () => {
    const style = document.createElement("style");
    style.textContent =
      ".ent-field textarea { line-height: 19.5px; padding: 9px 12px; border: 0; box-sizing: border-box; } .ent-field textarea.has-next { padding-bottom: 35.5px; }";
    try {
      const code = await scenarioPage();
      document.head.append(style);
      const doors = input(code, EVENT) as HTMLTextAreaElement;
      Object.defineProperty(doors, "scrollHeight", {
        configurable: true,
        get: () => {
          const css = getComputedStyle(doors);
          return Math.round(doors.value.split("\n").length * 19.5 + parseFloat(css.paddingTop) + parseFloat(css.paddingBottom));
        },
      });
      const doorsOf = (n: number): string => Array.from({ length: n }, (_, i) => `event.dver_${i}_doorbell_call`).join("\n");
      const height = (): number => parseFloat(doors.style.height);

      type(doors, doorsOf(9));
      doors.blur();
      expect(nextOf(doors).hidden).toBe(false);
      expect(height()).toBe(220);

      type(doors, doorsOf(10));
      doors.blur();
      expect(nextOf(doors).hidden).toBe(false);
      expect(doors.classList.contains("has-next")).toBe(true);
      expect(doors.style.overflowY).toBe("hidden");
      expect(height()).toBe(240);

      type(doors, doorsOf(11));
      doors.blur();
      expect(nextOf(doors).hidden).toBe(true);
      expect(doors.style.overflowY).toBe("auto");
      expect(height()).toBe(213);
    } finally {
      style.remove();
    }
  });

  it("«Сбросить» очищает и недописанное поле с ошибкой", async () => {
    const code = await scenarioPage();
    const speaker = input(code, STATION);
    type(speaker, "switch.stantsiya", true);
    code.querySelector<HTMLButtonElement>(".ent-reset")!.click();
    expect(speaker.value).toBe("");
    expect(code.querySelector<HTMLElement>(`#${speaker.id}-err`)!.hidden).toBe(true);
    expect(speaker.getAttribute("aria-invalid")).toBe("false");
  });

  it("другая вкладка сменила значения — страница подхватывает", async () => {
    const code = await scenarioPage();
    localStorage.setItem(KEY, JSON.stringify({ [STATION]: "media_player.iz_vkladki", [EVENT]: TWO_DOORS }));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(input(code, STATION).value).toBe("media_player.iz_vkladki");
    expect(input(code, EVENT).value).toBe(TWO_DOORS);
    expect(codeText(code)).toBe(replaced(station.yaml, { [STATION]: "media_player.iz_vkladki", [EVENT]: TWO_DOORS }));
  });
});

describe("хранилище — чужие данные", () => {
  it("непроверенные значения и мусор не попадают в код", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ [EVENT]: "event.a\n<img src=x onerror=alert(1)>", [STATION]: "media_player.stantsiya", [LOCK]: "lock.a\nlock.b", [BUTTON]: 5, "x": "y" }),
    );
    const code = await scenarioPage();
    expect(fill.entityValues()).toEqual({ [STATION]: "media_player.stantsiya" });
    expect(input(code, EVENT).value).toBe("");
    expect(code.querySelector("pre code img, pre code mark *")).toBeNull();

    localStorage.setItem(KEY, JSON.stringify({ [EVENT]: "event.a, event.b" }));
    await load();
    expect(fill.entityValues()).toEqual({ [EVENT]: "event.a\nevent.b" });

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
    type(input(code, STATION), "stantsiya");
    expect(codeText(code)).toContain("media_player.stantsiya");
  });

  it("имя вставляется текстом, не разметкой", async () => {
    const code = await scenarioPage();
    type(input(code, EVENT), TWO_DOORS);
    type(input(code, STATION), "stantsiya");
    expect(marks(code).length).toBeGreaterThan(2);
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
      if (hint.list) expect(normalizeEntity(ph, hint.list.example).value, ph).toBe(hint.list.example);
    }
  });

  it("камера вместо события: что ввели и что нужно", async () => {
    const { normalizeEntity } = await load();
    expect(normalizeEntity(EVENT, "camera.vyzov_domofona").error).toBe(
      "«camera.vyzov_domofona»: это камера (camera). Сюда — события «Вызов домофона» всех дверей (event), например event.podezd_doorbell_call. У домофона есть камера и событие с одинаковым названием: нужно событие на устройстве двери.",
    );
    expect(normalizeEntity(LOCK, "climate.zal").error).toBe(
      "Это объект climate. Сюда — замок домофона (lock), например lock.podezd_lock. На установках постарше ID замка без _lock на конце: lock.podezd.",
    );
    expect(normalizeEntity(LOCK, "Вызов домофона").error).toBe("Нужен объект lock, например lock.podezd_lock.");
  });

  it("ошибка в одном поле не переносит значение в соседние", async () => {
    const code = await scenarioPage();
    type(input(code, EVENT), "camera.vyzov_domofona", true);
    expect(code.querySelector(`#${input(code, EVENT).id}-err`)?.textContent).toContain("это камера (camera)");
    expect(input(code, STATION).value).toBe("");
    expect(codeText(code)).toBe(station.yaml);
  });

  it("notify — действие: в «Где найти имена?» путь к «Действиям», у объектов — к объектам", async () => {
    const push = AUTOMATIONS.find((r) => r.id === "push-on-ring")!;
    const code = await scenarioPage(push);
    const help = code.querySelector<HTMLElement>(".ent-help")!;
    const paragraphs = [...help.querySelectorAll("p")].map((p) => p.textContent ?? "");
    expect(paragraphs.find((p) => p.includes("Инструментарий"))).toBe(
      "Уведомление (notify) — не объект, а действие приложения на телефоне или планшете. Где взять: Настройки → Инструментарий → Действия, начните вводить notify.mobile_app — там список ваших устройств.",
    );
    // Длинного текста у поля нет: оно описано только своей ошибкой.
    const phone = input(code, "notify.mobile_app_YOUR_PHONE");
    expect(phone.closest(".ent-field")?.querySelector(".ent-where")).toBeNull();
    expect(phone.hasAttribute("aria-describedby")).toBe(false);
    // У списка дверей — короткая подсказка «с новой строки».
    const described = input(code, EVENT)
      .getAttribute("aria-describedby")!
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    expect(described).toContain("Каждая дверь — с новой строки");
    expect(described).not.toContain("Инструментарий");
    // Шаги называют только поля этого рецепта.
    expect(help.querySelector("li:nth-child(2)")?.textContent).toBe(
      "На странице двери: «Вызов домофона» в разделе «События» — для event.",
    );

    // Только уведомления — без шагов про объекты.
    const face = AUTOMATIONS.find((r) => r.id === "face-known")!;
    const only = await scenarioPage(face);
    expect(only.querySelector(".ent-help ol")).toBeNull();
    expect(only.querySelector(".ent-help")?.textContent).toContain("Инструментарий → Действия");
    expect(only.querySelector(".ent-lead")?.textContent).toBe("Впишите свои имена — код обновится сам.");
  });

  it("мобильные атрибуты и своё имя у каждого поля", async () => {
    const code = await scenarioPage();
    const all = fields(code);
    for (const field of all) {
      expect(field.getAttribute("autocomplete")).toBe("off");
      expect(field.getAttribute("autocapitalize")).toBe("none");
      expect(field.getAttribute("autocorrect")).toBe("off");
      expect(field.getAttribute("spellcheck")).toBe("false");
      expect(field.getAttribute("inputmode")).toBe("text");
    }
    // Список — Enter переводит строку; однострочное — «Готово».
    expect(input(code, STATION).getAttribute("enterkeyhint")).toBe("enter");
    expect(input(code, EVENT).getAttribute("enterkeyhint")).toBe("enter");
    expect(new Set(all.map((f) => f.name)).size).toBe(all.length);
    expect(all.every((f) => f.name)).toBe(true);
    const single = input(await scenarioPage(bedside), LOCK) as HTMLInputElement;
    expect(single.type).toBe("text");
    expect(single.getAttribute("enterkeyhint")).toBe("done");
  });
});

describe("образец по двери", () => {
  it("замок ↔ событие звонка; из списка — по первому с известным хвостом", async () => {
    const { doorSuggestion } = await load();
    // Замок свежей установки — lock.<дверь>_lock, установки постарше — lock.<дверь>.
    expect(doorSuggestion(EVENT, { [LOCK]: "lock.podezd_lock" })).toBe("event.podezd_doorbell_call");
    expect(doorSuggestion(EVENT, { [LOCK]: "lock.podezd" })).toBe("event.podezd_doorbell_call");
    // Из события — вид свежей установки.
    expect(doorSuggestion(LOCK, { [EVENT]: "event.podezd_doorbell_call" })).toBe("lock.podezd_lock");
    expect(doorSuggestion(LOCK, { [EVENT]: "event.dver\nevent.kalitka_doorbell_call" })).toBe("lock.kalitka_lock");
  });

  it("без известного хвоста и для чужих полей образца нет", async () => {
    const { doorSuggestion } = await load();
    expect(doorSuggestion(LOCK, { [EVENT]: "event.dver_zvonok" })).toBeNull();
    expect(doorSuggestion(LOCK, { [EVENT]: "event.dver_zvonok\nevent.zvonok" })).toBeNull();
    // Переименованные ID длиннее известного хвоста: имя двери не выделить,
    // обрезка «на длину хвоста» дала бы чушь вроде lock.i.
    expect(doorSuggestion(LOCK, { [EVENT]: "event.individual_name" })).toBeNull();
    expect(doorSuggestion(STATION, { [LOCK]: "lock.podezd" })).toBeNull();
    expect(doorSuggestion("lock.YOUR_GATE", { [LOCK]: "lock.podezd" })).toBeNull();
    expect(doorSuggestion(EVENT, {})).toBeNull();
  });

  it("замок вписан на другой странице: у событий — кнопка с образцом, значение не ставится само", async () => {
    const page = await scenarioPage(bedside);
    type(input(page, LOCK), "podezd");
    const code = await scenarioPage();
    const chip = (ph: string) => input(code, ph).closest(".ent-field")!.querySelector<HTMLButtonElement>(".ent-suggest")!;

    expect(chip(EVENT).hidden).toBe(false);
    expect(chip(EVENT).textContent).toBe("Подставить event.podezd_doorbell_call");
    expect(chip(EVENT).type).toBe("button");
    expect(input(code, EVENT).placeholder).toBe("event.podezd_doorbell_call");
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
  });

  it("пока поле правят, кнопка скрыта; «Сбросить» убирает кнопку", async () => {
    const page = await scenarioPage(bedside);
    type(input(page, LOCK), "lock.podezd");
    const code = await scenarioPage();
    const chip = () => input(code, EVENT).closest(".ent-field")!.querySelector<HTMLButtonElement>(".ent-suggest")!;
    type(input(code, EVENT), "event.");
    expect(chip().hidden).toBe(true);
    code.querySelector<HTMLButtonElement>(".ent-reset")!.click();
    expect(chip().hidden).toBe(true);
    expect(input(code, EVENT).placeholder).toBe("event.podezd_doorbell_call\nevent.kalitka_doorbell_call");
  });
});
