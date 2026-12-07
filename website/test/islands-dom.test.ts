// @vitest-environment happy-dom
// Острова в настоящем DOM: прямая ссылка на сценарий, содержимое сценария,
// блок кода (свёрнутое превью, перенос строк, копирование) и кнопка
// Marketplace в плане мастера. Чистая логика адреса — в recipe-link.test.ts; здесь
// проверяется, что остров её применяет: открывает строку, отмечает выбор,
// прокручивает и откликается на смену адреса.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";
import { initAutomations, SPLIT_QUERY } from "../src/islands/automations";
import { enhanceCodeBlock, FOLD_MIN, lineIndent } from "../src/lib/code-block";
import { codeBlockHtml } from "../src/lib/code-markup";
import { initWizard } from "../src/islands/wizard";

const STATION = "yandex-station";

let desktop = false;
let scroll: MockInstance;
// Остров вешает слушатели на window и document; без снятия острова прошлых
// тестов отвечали бы на события следующих.
let cleanup: (() => void)[] = [];

function trackListeners(target: Window | Document): void {
  const add = target.addEventListener.bind(target);
  vi.spyOn(target, "addEventListener").mockImplementation(((type: string, fn: EventListener, opts?: unknown) => {
    add(type, fn, opts as AddEventListenerOptions);
    cleanup.push(() => target.removeEventListener(type, fn, opts as EventListenerOptions));
  }) as typeof target.addEventListener);
}

/** Элементы, к которым прокрутили, по порядку. */
const scrolledTo = (): Element[] => scroll.mock.contexts as Element[];

function mount(first?: string, scenarios?: string): void {
  const attr = (first ? ` data-first="${first}"` : "") + (scenarios ? ` data-scenarios="${scenarios}"` : "");
  // Статичный список — как его вставляет сборка (seo/scenarios.ts).
  const list = scenarios ? `<ul class="auto-static"><li><a href="${scenarios}${STATION}/">Станция</a></li></ul>` : "";
  document.body.innerHTML = `
    <main>
      <section id="features"><a id="alice-link" href="#alice">как настроить</a></section>
      <section id="automations"><div class="wrap" data-reveal>
        <h2>Готовые сценарии</h2>
        <div class="auto-rows" id="auto-rows"${attr}>${list}</div>
      </div></section>
    </main>`;
}

const setHash = (hash: string): void => history.replaceState(null, "", hash || location.pathname);
const row = (id: string) => document.getElementById(`recipe-${id}`) as HTMLDetailsElement;
const heading = () => document.querySelector("#automations h2");

beforeEach(() => {
  desktop = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === SPLIT_QUERY ? desktop : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  scroll = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
  trackListeners(window);
  trackListeners(document);
  setHash("");
});

afterEach(() => {
  cleanup.forEach((off) => off());
  cleanup = [];
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("сценарии: #alice при загрузке", () => {
  it("телефон, страница оператора: Станция первой и открыта, прокрутка к заголовку", () => {
    setHash("#alice");
    mount(STATION);
    initAutomations();

    const first = document.querySelector<HTMLDetailsElement>(".auto-row");
    expect(first?.id).toBe(`recipe-${STATION}`);
    expect(row(STATION).open).toBe(true);
    expect(scrolledTo()).toContain(heading());
  });

  it("телефон, главная: Станция пятой, открыта, прокрутка к её строке", () => {
    setHash("#alice");
    mount();
    initAutomations();

    const rows = [...document.querySelectorAll<HTMLDetailsElement>(".auto-row")];
    expect(rows.indexOf(row(STATION))).toBe(4);
    expect(row(STATION).open).toBe(true);
    expect(rows.filter((r) => r.open)).toHaveLength(1);
    expect(scrolledTo()).toContain(row(STATION));
  });

  it("десктоп: Станция выбрана (aria-current) и открыта справа", () => {
    desktop = true;
    setHash("#alice");
    mount();
    initAutomations();

    const current = document.querySelectorAll(".auto-row summary[aria-current='true']");
    expect(current).toHaveLength(1);
    expect(current[0]?.closest(".auto-row")?.id).toBe(`recipe-${STATION}`);
    expect(document.querySelector(".auto-card h3")?.textContent).toBe(
      AUTOMATIONS.find((r) => r.id === STATION)?.title,
    );
    expect(scrolledTo()).toContain(heading());
  });

  it("сценарий за кнопкой «Все сценарии» раскрывает список", () => {
    const last = AUTOMATIONS[AUTOMATIONS.length - 1]!.id;
    setHash(`#recipe-${last}`);
    mount();
    initAutomations();

    expect(row(last).hidden).toBe(false);
    expect(row(last).open).toBe(true);
    expect(scrolledTo()).toContain(row(last));
  });

  it("чужой якорь не прокручивает и не открывает другой сценарий", () => {
    setHash("#faq");
    mount(STATION);
    initAutomations();

    // Открыт только сценарий страницы — как без адреса.
    expect([...document.querySelectorAll(".auto-row[open]")].map((r) => r.id)).toEqual([`recipe-${STATION}`]);
    expect(scroll).not.toHaveBeenCalled();
  });
});

describe("сценарии: без адреса", () => {
  it("телефон, страница оператора: свой сценарий первым и открыт, без прокрутки", () => {
    mount(STATION);
    initAutomations();

    expect(document.querySelector(".auto-row")?.id).toBe(`recipe-${STATION}`);
    expect(row(STATION).open).toBe(true);
    expect(document.querySelectorAll(".auto-row[open]")).toHaveLength(1);
    expect(scroll).not.toHaveBeenCalled();
  });

  it("телефон, главная: все сценарии свёрнуты", () => {
    mount();
    initAutomations();
    expect(document.querySelectorAll(".auto-row[open]")).toHaveLength(0);
  });

  it("десктоп, страница оператора: строки не раскрываются, сценарий выбран справа", () => {
    desktop = true;
    mount(STATION);
    initAutomations();

    expect(document.querySelectorAll(".auto-row[open]")).toHaveLength(0);
    expect(document.querySelector(".auto-row.current")?.id).toBe(`recipe-${STATION}`);
  });

  it("адрес другого сценария открывает его, а не сценарий страницы", () => {
    setHash("#recipe-missed-call");
    mount(STATION);
    initAutomations();

    expect(row("missed-call").open).toBe(true);
    expect(row(STATION).open).toBe(false);
  });
});

describe("сценарии: смена адреса", () => {
  it("hashchange открывает выбранный сценарий", () => {
    mount(STATION);
    initAutomations();
    expect(scroll).not.toHaveBeenCalled();

    setHash("#recipe-missed-call");
    window.dispatchEvent(new Event("hashchange"));

    expect(row("missed-call").open).toBe(true);
    expect(row(STATION).open).toBe(false);
    expect(scrolledTo()).toContain(row("missed-call"));
  });

  it("повторный клик по той же ссылке снова открывает сценарий", () => {
    setHash("#alice");
    mount(STATION);
    initAutomations();
    row(STATION).open = false;
    scroll.mockClear();

    const link = document.getElementById("alice-link") as HTMLAnchorElement;
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);

    expect(click.defaultPrevented).toBe(true);
    expect(row(STATION).open).toBe(true);
    expect(scrolledTo()).toContain(heading());
  });
});

describe("сценарии: фокус после прямой ссылки", () => {
  it("телефон: фокус на строке открытого сценария, без повторной прокрутки", () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    mount();
    initAutomations();
    (document.getElementById("alice-link") as HTMLElement).focus();

    setHash("#alice");
    window.dispatchEvent(new Event("hashchange"));

    expect(document.activeElement).toBe(row(STATION).querySelector("summary"));
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
  });

  it("загрузка по адресу фокус не трогает", () => {
    desktop = true;
    setHash("#alice");
    mount();
    initAutomations();
    expect(document.activeElement).toBe(document.body);
  });

  it("повторный клик по той же ссылке тоже переводит фокус", () => {
    setHash("#alice");
    mount(STATION);
    initAutomations();
    const link = document.getElementById("alice-link") as HTMLAnchorElement;
    link.focus();
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(row(STATION).querySelector("summary"));
  });

  it("десктоп: фокус на заголовке карточки справа (tabindex=-1)", () => {
    desktop = true;
    mount();
    initAutomations();
    (document.getElementById("alice-link") as HTMLElement).focus();

    setHash("#alice");
    window.dispatchEvent(new Event("hashchange"));

    const title = document.querySelector<HTMLElement>(".auto-view .auto-card h3");
    expect(title?.textContent).toBe(AUTOMATIONS.find((r) => r.id === STATION)?.title);
    expect(title?.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(title);
  });
});

describe("сценарии: повтор прямой ссылки после load", () => {
  // Пока страница грузится, остров повторяет выбор по адресу после load:
  // шрифты и демо выше меняют высоту.
  // Свойство на самом document, а не spy: снятый spy геттера с прототипа
  // ломал следующие тесты.
  beforeEach(() => {
    Object.defineProperty(document, "readyState", { configurable: true, get: () => "loading" });
  });
  afterEach(() => {
    delete (document as { readyState?: unknown }).readyState;
  });

  it("без действий посетителя — повторяет выбор и прокрутку", () => {
    desktop = true;
    setHash("#alice");
    mount();
    initAutomations();
    scroll.mockClear();

    window.dispatchEvent(new Event("load"));

    expect(document.querySelector(".auto-row.current")?.id).toBe(`recipe-${STATION}`);
    expect(scrolledTo()).toContain(heading());
  });

  it("десктоп: выбор посетителя до load не перебивается", () => {
    desktop = true;
    setHash("#alice");
    mount();
    initAutomations();
    row("missed-call").querySelector("summary")!.click();
    scroll.mockClear();

    window.dispatchEvent(new Event("load"));

    expect(document.querySelector(".auto-row.current")?.id).toBe("recipe-missed-call");
    expect(document.querySelector(".auto-card h3")?.textContent).toBe(
      AUTOMATIONS.find((r) => r.id === "missed-call")?.title,
    );
    expect(scroll).not.toHaveBeenCalled();
  });

  it("телефон: открытый посетителем сценарий до load не закрывается", () => {
    setHash("#alice");
    mount(STATION);
    initAutomations();
    const other = row("missed-call");
    other.hidden = false;
    other.querySelector("summary")!.click();
    scroll.mockClear();

    window.dispatchEvent(new Event("load"));

    expect(other.open).toBe(true);
    expect(scroll).not.toHaveBeenCalled();
  });
});

describe("сценарии: содержимое", () => {
  it("заменяет статичный список сборки и ведёт на страницы сценариев", () => {
    mount(STATION, "../scenarios/");
    initAutomations();

    expect(document.querySelector(".auto-static")).toBeNull();
    expect(document.querySelectorAll(".auto-row")).toHaveLength(AUTOMATIONS.length);
    for (const recipe of AUTOMATIONS) {
      const link = row(recipe.id).querySelector<HTMLAnchorElement>("a.auto-page");
      expect(link?.getAttribute("href")).toBe(`../scenarios/${recipe.id}/`);
    }
  });

  it("без data-scenarios ссылок на страницы нет", () => {
    mount(STATION);
    initAutomations();
    expect(document.querySelector("a.auto-page")).toBeNull();
  });

  it("«Понадобится» — список, пункт на компонент", () => {
    mount(STATION);
    initAutomations();
    const station = AUTOMATIONS.find((r) => r.id === STATION)!;
    const items = [...row(STATION).querySelectorAll(".flow-req li")].map((li) => li.textContent);

    expect(station.requires.length).toBeGreaterThan(1);
    expect(items).toEqual(station.requires);
    expect(row(STATION).querySelector(".flow-req")?.textContent).not.toContain("; ");
  });
});

describe("блок кода", () => {
  const station = AUTOMATIONS.find((r) => r.id === STATION)!;
  const short = AUTOMATIONS.find((r) => r.yaml.split("\n").length < FOLD_MIN)!;
  const card = () => document.querySelector<HTMLElement>(".auto-view .code-block")!;
  const press = (block: HTMLElement, selector: string) => block.querySelector<HTMLButtonElement>(selector)!.click();

  /** Блок страницы сценария: разметка сборки, затем скрипт страницы. */
  function staticBlock(text: string): HTMLElement {
    document.body.innerHTML = `<header class="top"></header><main>${codeBlockHtml(text, "test")}</main>`;
    const block = document.querySelector<HTMLElement>(".code-block")!;
    enhanceCodeBlock(block);
    return block;
  }

  let writeText: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });

  it("панель над кодом: «YAML» и одна кнопка-иконка копирования, не внутри кода", () => {
    const block = staticBlock(station.yaml);
    const bar = block.querySelector(".code-bar")!;
    expect(bar.querySelector(".code-lang")?.textContent).toBe("YAML");
    const buttons = [...bar.querySelectorAll<HTMLButtonElement>("button")];
    expect(buttons.map((b) => b.className)).toEqual(["code-btn code-copy"]);
    const copy = buttons[0]!;
    expect(copy.hidden).toBe(false);
    expect(copy.getAttribute("aria-label")).toBe("Скопировать код");
    expect(copy.title).toBe("Скопировать код");
    expect(copy.querySelector(".ic-copy")).not.toBeNull();
    expect(copy.textContent?.trim()).toBe("");
    expect(block.querySelector(".code-live")?.getAttribute("aria-live")).toBe("polite");
    expect(block.querySelector("pre button")).toBeNull();
    expect(bar.compareDocumentPosition(block.querySelector("pre")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("страница сценария: код целиком, перенос строк, без свёрнутости", () => {
    const block = staticBlock(station.yaml);
    expect(block.classList.contains("is-ready")).toBe(true);
    expect(block.classList.contains("is-folded")).toBe(false);
    expect(block.querySelector(".code-more")).toBeNull();
  });

  it("висячий отступ: продолжение строки — с её отступа", () => {
    expect(lineIndent("timer:")).toBe(0);
    expect(lineIndent("    duration: \"00:02:00\"")).toBe(4);
    expect(lineIndent("  - alias: \"x\"")).toBe(4);
    expect(lineIndent("  # комментарий")).toBe(4);
    const block = staticBlock(station.yaml);
    const lines = [...block.querySelectorAll<HTMLElement>("code .cl")];
    expect(lines).toHaveLength(station.yaml.split("\n").length);
    station.yaml.split("\n").forEach((line, i) => {
      expect(lines[i]?.style.getPropertyValue("--i") || "0").toBe(String(lineIndent(line)));
    });
  });

  it.each(AUTOMATIONS)("$id: «Копировать» — исходный текст байт в байт", async (recipe) => {
    const block = staticBlock(recipe.yaml);
    // Разбивка на строки и маркер переноса не меняют текст кода.
    const code = block.querySelector("code")!;
    expect(code.textContent).toBe(recipe.yaml);
    expect(code.textContent).not.toContain("↪");
    expect(code.querySelectorAll(".cl *")).toHaveLength(0);
    press(block, ".code-copy");
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText).toHaveBeenCalledWith(recipe.yaml);
    expect(String(writeText.mock.calls[0]?.[0])).not.toContain("↪");
    await vi.waitFor(() => expect(block.querySelector(".code-copy")?.classList.contains("ok")).toBe(true));
  });

  // Иконку на галочку меняет класс .ok (site.css, проверяет scenario-pages.test.ts).
  it("после копирования ~2 с галочка и скрытое «Скопировано»; имя кнопки прежнее", async () => {
    vi.useFakeTimers();
    try {
      const block = staticBlock(station.yaml);
      const copy = block.querySelector<HTMLButtonElement>(".code-copy")!;
      const live = block.querySelector(".code-live")!;
      expect(live.textContent).toBe("");
      press(block, ".code-copy");
      await vi.advanceTimersByTimeAsync(1900);
      expect(copy.classList.contains("ok")).toBe(true);
      expect(live.textContent).toBe("Скопировано");
      expect(copy.getAttribute("aria-label")).toBe("Скопировать код");
      await vi.advanceTimersByTimeAsync(200);
      expect(copy.classList.contains("ok")).toBe(false);
      expect(live.textContent).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });

  it("карточка: превью с «Показать целиком», разворот и сворачивание (aria-expanded)", () => {
    desktop = true;
    setHash("#alice");
    mount(STATION);
    initAutomations();
    const block = card();
    const more = block.querySelector<HTMLButtonElement>(".code-more")!;

    expect(block.classList.contains("is-folded")).toBe(true);
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(more.textContent).toBe("Показать целиком");
    expect(more.getAttribute("aria-controls")).toBe(block.querySelector("pre")?.id);

    more.click();
    expect(block.classList.contains("is-folded")).toBe(false);
    expect(block.classList.contains("is-open")).toBe(true);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(more.textContent).toBe("Свернуть");

    more.click();
    expect(block.classList.contains("is-folded")).toBe(true);
    expect(more.getAttribute("aria-expanded")).toBe("false");
  });

  it("сворачивание возвращает к началу блока, только если он ушёл за верх экрана", () => {
    mount(STATION, "../scenarios/");
    initAutomations();
    const block = row(STATION).querySelector<HTMLElement>(".code-block")!;
    const more = block.querySelector<HTMLButtonElement>(".code-more")!;
    let top = 300;
    vi.spyOn(block, "getBoundingClientRect").mockImplementation(() => ({ top }) as DOMRect);

    more.click();
    more.click();
    expect(scrolledTo()).not.toContain(block);

    more.click();
    top = -800;
    more.click();
    expect(scrolledTo()).toContain(block);
    // Ссылка на страницу сценария остаётся под кодом.
    expect(row(STATION).querySelector("a.auto-page")).not.toBeNull();
  });

  it("короткий код в карточке не сворачивается", () => {
    mount(short.id);
    initAutomations();
    const block = row(short.id).querySelector<HTMLElement>(".code-block")!;
    expect(block.classList.contains("is-folded")).toBe(false);
    expect(block.querySelector(".code-more")).toBeNull();
  });
});

describe("мастер: кнопка Marketplace в плане", () => {
  it("считается установкой — data-track=cta_install", () => {
    document.body.innerHTML = `<div id="wiz-questions"></div><div id="wiz-plan" hidden></div>`;
    initWizard();
    const plan = document.getElementById("wiz-plan")!;
    for (let i = 0; i < 10 && plan.hidden; i++) {
      document.querySelector<HTMLButtonElement>("#wiz-questions .quiz-b button")!.click();
    }
    expect(plan.hidden).toBe(false);

    const marketplace = plan.querySelector<HTMLAnchorElement>("a[href*='hacs_repository']");
    expect(marketplace).not.toBeNull();
    expect(marketplace?.dataset.track).toBe("cta_install");
  });
});
