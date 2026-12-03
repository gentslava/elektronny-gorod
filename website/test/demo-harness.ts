// Узкий DOM-контракт двух demo-islands: без браузерного движка и карточки Lit.
// Сам DemoHost остаётся настоящим; тест управляет только загрузкой его бандла.
import { vi } from "vitest";

export class DemoElement {
  children: DemoElement[] = [];
  dataset: Record<string, string> = {};
  style = {};
  className = "";
  classList = { toggle() {} };
  innerHTML = "";
  clientWidth = 0;
  name = "";
  value = "";
  checked = false;
  hidden = false;
  hass: Record<string, unknown> = {};
  config: Record<string, unknown> = {};
  updateComplete = Promise.resolve();
  _mic = {};
  private text = "";
  private queries = new Map<string, DemoElement[]>();
  private listeners = new Map<string, EventListener[]>();

  get textContent(): string { return this.text; }
  set textContent(value: string) { this.text = value; this.children = []; }
  append(...children: DemoElement[]): void { this.children.push(...children); }
  appendChild(child: DemoElement): void { this.append(child); }
  replaceChildren(...children: DemoElement[]): void { this.children = children; }
  querySelectorAll(selector: string): DemoElement[] { return this.queries.get(selector) ?? []; }
  querySelector(selector: string): DemoElement | null { return this.querySelectorAll(selector)[0] ?? null; }
  select(selector: string, ...elements: DemoElement[]): void { this.queries.set(selector, elements); }
  closest(): null { return null; }
  setAttribute(): void {}
  setConfig(config: Record<string, unknown>): void { this.config = config; }
  requestUpdate(): void {}
  getBoundingClientRect(): { top: number; bottom: number; height: number } {
    return { top: 400, bottom: 500, height: 100 };
  }
  addEventListener(type: string, fn: EventListener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  emit(type: string, target: DemoElement = this): void {
    const event = new Event(type);
    Object.defineProperty(event, "target", { value: target });
    this.listeners.get(type)?.forEach((fn) => fn(event));
  }
}

export function installDemoHarness(mobile = false) {
  const ids = new Map<string, DemoElement>();
  const selectors = new Map<string, DemoElement[]>();
  const changes: (() => void)[] = [];
  const mq = { matches: mobile, addEventListener: (_: string, fn: () => void) => changes.push(fn) };
  const node = (id: string): DemoElement => {
    if (!ids.has(id)) ids.set(id, new DemoElement());
    return ids.get(id)!;
  };
  vi.stubGlobal("document", {
    getElementById: (id: string) => ids.get(id) ?? null,
    querySelector: (selector: string) => selectors.get(selector)?.[0] ?? null,
    querySelectorAll: (selector: string) => selectors.get(selector) ?? [],
    createElement: () => new DemoElement(),
    fonts: { ready: Promise.resolve() },
  });
  vi.stubGlobal("window", { setTimeout, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("matchMedia", () => mq);
  vi.stubGlobal("innerHeight", 900);
  vi.stubGlobal("ResizeObserver", class { observe() {} });
  return {
    node,
    select: (selector: string, ...elements: DemoElement[]) => selectors.set(selector, elements),
    setMobile: (value: boolean) => { mq.matches = value; changes.forEach((fn) => fn()); },
  };
}

export function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}
