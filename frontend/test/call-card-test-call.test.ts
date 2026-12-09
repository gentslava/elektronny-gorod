// @vitest-environment happy-dom
// Карточка вызова при учебном вызове (`test: true`): метка, запрет открытия двери в самом
// обработчике, `call_id` в сервисах только для учебного, режим гостя в своей вкладке и
// вытеснение учебной панели настоящим вызовом.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { t } from "../src/i18n.js";
import { setTestCallGuest } from "../src/util/test-call-guest.js";

const A = "sensor.a_call_state";
const B = "sensor.b_call_state";
const LOCK_A = "lock.a";
const s = t("ru");

type Attrs = Record<string, unknown>;
type Card = HTMLElement & {
  setConfig(c: unknown): void;
  hass: unknown;
  _mic: { start: () => Promise<void>; queryPermission: () => Promise<string>; stop: () => void };
  _downlink: { start: () => Promise<void>; stop: () => void };
};

const callService = vi.fn(async (..._args: unknown[]) => undefined);
const subscribeMessage = vi.fn(async () => async () => undefined);

function hass(states: Record<string, { state: string; attributes?: Attrs }>): unknown {
  const out: Record<string, unknown> = {};
  for (const [id, v] of Object.entries(states)) {
    out[id] = { entity_id: id, state: v.state, attributes: { intercom_name: id, ...v.attributes } };
  }
  return {
    states: out,
    locale: { language: "ru" },
    connection: { subscribeMessage, sendMessagePromise: vi.fn(async () => ({})) },
    callService,
  };
}

function find(root: ParentNode, selector: string): Element | undefined {
  const direct = root.querySelector(selector);
  if (direct) return direct;
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) {
      const nested = find(el.shadowRoot, selector);
      if (nested) return nested;
    }
  }
  return undefined;
}

function text(root: ParentNode): string {
  let out = "";
  for (const el of root.querySelectorAll("*")) if (el.shadowRoot) out += text(el.shadowRoot);
  return out + ((root as Element).textContent ?? "");
}

async function flush(): Promise<void> {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
}

let card: Card | undefined;

async function mount(
  layout: "full" | "compact",
  states: Record<string, { state: string; attributes?: Attrs }>,
  config: Attrs = {},
): Promise<Card> {
  card = document.createElement("eg-intercom-call-card") as Card;
  card.setConfig({
    doorbells: [
      { call_state: A, lock: LOCK_A },
      { call_state: B },
    ],
    layout,
    mic: false,
    ...config,
  });
  card.hass = hass(states);
  document.body.append(card);
  await flush();
  return card;
}

const TEST_ACTIVE = { state: "active", attributes: { test: true, call_id: "test-x" } };

beforeAll(async () => {
  await import("../src/eg-intercom-call-card.js");
});

beforeEach(() => {
  callService.mockClear();
  subscribeMessage.mockClear();
});

afterEach(() => {
  card?.remove();
  card = undefined;
  setTestCallGuest(undefined);
});

describe.each(["full", "compact"] as const)("метка и открытие при учебном вызове (%s)", (layout) => {
  it("метка «Учебный вызов», открытие неактивно с подсказкой", async () => {
    const c = await mount(layout, { [A]: { state: "ringing", attributes: { test: true, call_id: "test-x" } } });
    expect(text(c.shadowRoot!)).toContain(s.testCall.title);
    if (layout === "full") {
      const ctl = find(c.shadowRoot!, "eg-open-control") as unknown as HTMLElement & { disabled: boolean };
      expect(ctl.disabled).toBe(true);
      expect(ctl.getAttribute("title")).toBe(s.testCall.openDisabled);
    } else {
      const q = find(c.shadowRoot!, ".q-open") as HTMLButtonElement;
      expect(q.disabled).toBe(true);
      expect(q.getAttribute("title")).toBe(s.testCall.openDisabled);
    }
  });

  it("настоящий вызов: без метки, открытие активно", async () => {
    const c = await mount(layout, { [A]: { state: "ringing" } });
    expect(text(c.shadowRoot!)).not.toContain(s.testCall.title);
    if (layout === "full") {
      expect((find(c.shadowRoot!, "eg-open-control") as unknown as { disabled: boolean }).disabled).toBe(false);
    } else {
      expect((find(c.shadowRoot!, ".q-open") as HTMLButtonElement).disabled).toBe(false);
    }
  });
});

describe("_open", () => {
  it("при учебном вызове не открывает замок даже из уже начатого жеста", async () => {
    const c = await mount("full", { [A]: { state: "ringing", attributes: { test: true, call_id: "test-x" } } });
    find(c.shadowRoot!, "eg-open-control")!.dispatchEvent(new CustomEvent("open", { bubbles: true, composed: true }));
    await flush();
    expect(callService).not.toHaveBeenCalledWith("lock", "unlock", expect.anything());
  });

  it("при настоящем вызове открывает замок", async () => {
    const c = await mount("full", { [A]: { state: "ringing" } });
    find(c.shadowRoot!, "eg-open-control")!.dispatchEvent(new CustomEvent("open", { bubbles: true, composed: true }));
    await flush();
    expect(callService).toHaveBeenCalledWith("lock", "unlock", { entity_id: LOCK_A });
  });
});

describe("answer и hangup", () => {
  it.each([
    ["answer", ".circle.accept"],
    ["hangup", ".circle.reject"],
  ])("%s несёт call_id только у учебного вызова", async (service, selector) => {
    const c = await mount("full", { [A]: { state: "ringing", attributes: { test: true, call_id: "test-x" } } });
    (find(c.shadowRoot!, selector) as HTMLButtonElement).click();
    expect(callService).toHaveBeenCalledWith("elektronny_gorod", service, { call_id: "test-x" });
  });

  it.each([
    ["answer", ".circle.accept"],
    ["hangup", ".circle.reject"],
  ])("%s настоящего вызова — без третьего аргумента", async (service, selector) => {
    const c = await mount("full", { [A]: { state: "ringing", attributes: { call_id: "c1" } } });
    (find(c.shadowRoot!, selector) as HTMLButtonElement).click();
    expect(callService).toHaveBeenCalledTimes(1);
    expect(callService.mock.calls[0]).toEqual(["elektronny_gorod", service]);
  });
});

describe("вкладка гостя", () => {
  async function mountActive(extra: Attrs = {}): Promise<Card> {
    Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
    const c = await mount("full", { [A]: TEST_ACTIVE }, { mic: true, ...extra });
    return c;
  }

  function spyStarts(c: Card): { mic: ReturnType<typeof vi.fn>; downlink: ReturnType<typeof vi.fn> } {
    const mic = vi.fn(async () => undefined);
    const downlink = vi.fn(async () => undefined);
    c._mic.start = mic;
    c._mic.queryPermission = async () => "granted";
    c._downlink.start = downlink;
    return { mic, downlink };
  }

  async function activeFrom(flag: string | undefined, callId = "test-x"): Promise<{ mic: ReturnType<typeof vi.fn>; downlink: ReturnType<typeof vi.fn>; c: Card }> {
    Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
    card = document.createElement("eg-intercom-call-card") as Card;
    card.setConfig({ doorbells: [{ call_state: A, lock: LOCK_A }], mic: true });
    const spies = spyStarts(card);
    setTestCallGuest(flag);
    card.hass = hass({ [A]: { state: "ringing", attributes: { test: true, call_id: callId } } });
    document.body.append(card);
    await flush();
    card.hass = hass({ [A]: { state: "active", attributes: { test: true, call_id: callId } } });
    await flush();
    return { ...spies, c: card };
  }

  it("флаг равен call_id: ни плеера, ни микрофона, есть уведомление, кнопок ответа нет", async () => {
    const { mic, downlink, c } = await activeFrom("test-x");
    expect(downlink).not.toHaveBeenCalled();
    expect(mic).not.toHaveBeenCalled();
    expect(text(c.shadowRoot!)).toContain(s.testCall.guestNotice);
    expect(find(c.shadowRoot!, ".circle.accept")).toBeUndefined();
  });

  it("флаг pending: тоже гость", async () => {
    const { mic, downlink, c } = await activeFrom("pending");
    expect(downlink).not.toHaveBeenCalled();
    expect(mic).not.toHaveBeenCalled();
    expect(text(c.shadowRoot!)).toContain(s.testCall.guestNotice);
  });

  it("другая вкладка (флага нет): плеер и микрофон как в живом звонке", async () => {
    const { mic, downlink, c } = await activeFrom(undefined);
    expect(downlink).toHaveBeenCalled();
    expect(mic).toHaveBeenCalled();
    expect(text(c.shadowRoot!)).not.toContain(s.testCall.guestNotice);
  });

  it("устаревший id прошлого вызова не делает вкладку гостем", async () => {
    const { mic, downlink, c } = await activeFrom("test-old", "test-new");
    expect(downlink).toHaveBeenCalled();
    expect(mic).toHaveBeenCalled();
    expect(text(c.shadowRoot!)).not.toContain(s.testCall.guestNotice);
  });

  it("устаревший id не влияет на настоящий вызов", async () => {
    Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
    card = document.createElement("eg-intercom-call-card") as Card;
    card.setConfig({ doorbells: [{ call_state: A }], mic: true });
    const spies = spyStarts(card);
    setTestCallGuest("test-old");
    card.hass = hass({ [A]: { state: "active", attributes: { call_id: "c1" } } });
    document.body.append(card);
    await flush();
    expect(spies.downlink).toHaveBeenCalled();
    expect(spies.mic).toHaveBeenCalled();
    expect(text(card.shadowRoot!)).not.toContain(s.testCall.guestNotice);
  });

  it("флаг поставлен посреди разговора: плеер и микрофон гасятся", async () => {
    const c = await mountActive();
    const micStop = vi.fn();
    const downlinkStop = vi.fn();
    c._mic.stop = micStop;
    c._downlink.stop = downlinkStop;
    setTestCallGuest("test-x");
    await flush();
    expect(micStop).toHaveBeenCalled();
    expect(downlinkStop).toHaveBeenCalled();
    expect(text(c.shadowRoot!)).toContain(s.testCall.guestNotice);
  });

  it("отказ «занято»: pending снят при идущем разговоре — звук и микрофон жителя вернулись", async () => {
    const c = await mountActive();
    const spies = spyStarts(c);
    setTestCallGuest("pending");
    await flush();
    expect(spies.downlink).not.toHaveBeenCalled();
    setTestCallGuest(undefined);
    await flush();
    expect(spies.downlink).toHaveBeenCalledTimes(1);
    expect(spies.mic).toHaveBeenCalledTimes(1);
    expect(text(c.shadowRoot!)).not.toContain(s.testCall.guestNotice);
  });

  it("возврат звука уважает выбор «Звук выкл.»", async () => {
    const c = await mountActive();
    spyStarts(c);
    (c as unknown as { _muted: boolean })._muted = true;
    setTestCallGuest("pending");
    setTestCallGuest(undefined);
    await flush();
    expect((c as unknown as { _muted: boolean })._muted).toBe(true);
  });

  it("гость при ringing: кнопки «Принять» нет, у жителя в ringing — есть", async () => {
    const guest = await mount("full", { [A]: { state: "ringing", attributes: { test: true, call_id: "test-x" } } });
    expect(find(guest.shadowRoot!, ".circle.accept")).toBeDefined();
    guest.remove();
    setTestCallGuest("test-x");
    const c = await mount("full", { [A]: { state: "ringing", attributes: { test: true, call_id: "test-x" } } });
    expect(find(c.shadowRoot!, ".circle.accept")).toBeUndefined();
  });

  it("компактная раскладка: уведомление гостя и нет кнопки «Принять»", async () => {
    setTestCallGuest("test-x");
    const c = await mount("compact", { [A]: { state: "ringing", attributes: { test: true, call_id: "test-x" } } });
    expect(text(c.shadowRoot!)).toContain(s.testCall.guestNotice);
    expect(find(c.shadowRoot!, ".q-accept")).toBeUndefined();
  });
});

describe("вытеснение учебной панели", () => {
  it("настоящий вызов другой панели вытесняет учебную: карточка показывает его без метки", async () => {
    const c = await mount("full", {
      [A]: { state: "ringing", attributes: { test: true, call_id: "test-x" } },
      [B]: { state: "idle" },
    });
    expect(text(c.shadowRoot!)).toContain(s.testCall.title);
    c.hass = hass({
      [A]: { state: "ended", attributes: { test: true, call_id: "test-x" } },
      [B]: { state: "ringing", attributes: { call_id: "c1" } },
    });
    await flush();
    expect(text(c.shadowRoot!)).not.toContain(s.testCall.title);
    (find(c.shadowRoot!, ".circle.accept") as HTMLButtonElement).click();
    expect(callService.mock.calls[callService.mock.calls.length - 1]).toEqual(["elektronny_gorod", "answer"]);
  });
});
