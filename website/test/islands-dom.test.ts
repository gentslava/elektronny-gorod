// @vitest-environment happy-dom
// Острова в настоящем DOM: прямая ссылка на сценарий и кнопка Marketplace в
// плане мастера. Чистая логика адреса — в recipe-link.test.ts; здесь
// проверяется, что остров её применяет: открывает строку, отмечает выбор,
// прокручивает и откликается на смену адреса.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { AUTOMATIONS } from "../src/data/automations";
import { initAutomations, SPLIT_QUERY } from "../src/islands/automations";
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

function mount(first?: string): void {
  const attr = first ? ` data-first="${first}"` : "";
  document.body.innerHTML = `
    <main>
      <section id="features"><a id="alice-link" href="#alice">как настроить</a></section>
      <section id="automations"><div class="wrap" data-reveal>
        <h2>Готовые сценарии</h2>
        <div class="auto-rows" id="auto-rows"${attr}></div>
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

  it("чужой якорь ничего не открывает и не прокручивает", () => {
    setHash("#faq");
    mount(STATION);
    initAutomations();

    expect(document.querySelectorAll(".auto-row[open]")).toHaveLength(0);
    expect(scroll).not.toHaveBeenCalled();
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
