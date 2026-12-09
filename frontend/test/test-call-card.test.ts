// @vitest-environment happy-dom
// Карточка гостя учебного вызова: старт только по тапу «Позвонить», фазы, голос в обе
// стороны с командами `test_call/*`, возврат после переподключения без нового вызова.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { DIAG_LOGGER, DIAG_PREFIX } from "../src/components/call-diagnostics.js";
import { t } from "../src/i18n.js";
import { setTestCallGuest, TEST_CALL_GUEST_PENDING, testCallGuest } from "../src/util/test-call-guest.js";

const SENSOR = "sensor.test_call_state";
const P = "elektronny_gorod/test_call/";
const s = t("ru").testCall;
const order: string[] = [];

class FakeAudioContext {
  public static all: FakeAudioContext[] = [];
  public state: AudioContextState = "suspended";
  public currentTime = 0;
  public sampleRate = 48000;
  public destination = {};
  public readonly gain = { gain: { value: 1 }, connect: (): void => {}, disconnect: (): void => {} };
  public audioWorklet = { addModule: async (): Promise<void> => {} };
  constructor() {
    FakeAudioContext.all.push(this);
    order.push("ctx");
  }
  public createGain(): typeof this.gain {
    return this.gain;
  }
  public createBuffer(_c: number, length: number): { getChannelData: () => Float32Array } {
    return { getChannelData: () => new Float32Array(length) };
  }
  public createBufferSource(): unknown {
    return { connect() {}, disconnect() {}, start() {}, stop() {}, onended: null };
  }
  public createMediaStreamSource(): { connect: () => void; disconnect: () => void } {
    return { connect: () => {}, disconnect: () => {} };
  }
  public addEventListener(): void {}
  public removeEventListener(): void {}
  public resume(): Promise<void> {
    this.state = "running";
    return Promise.resolve();
  }
  public suspend(): Promise<void> {
    this.state = "suspended";
    return Promise.resolve();
  }
  public close(): Promise<void> {
    this.state = "closed";
    return Promise.resolve();
  }
}

class Worklet {
  public port = { onmessage: null };
  public disconnect(): void {}
}

class FakeSocket {
  public readyState = 1;
  public send(): void {}
}

interface Sub {
  cb: (ev: unknown) => void;
  msg: Record<string, unknown>;
  options?: Record<string, unknown>;
  unsubbed: boolean;
}

class FakeConn {
  public socket = new FakeSocket();
  public readonly subs: Sub[] = [];
  /** Сообщения, ушедшие через sendMessagePromise (микрофон, отбой). */
  public readonly sent: Record<string, unknown>[] = [];
  /** Ошибка, которой отклоняется ближайший subscribeMessage. */
  public subscribeError?: unknown;
  private _ready: (() => void)[] = [];
  public subscribeMessage = async (
    cb: (ev: unknown) => void,
    msg: Record<string, unknown>,
    options?: Record<string, unknown>,
  ): Promise<() => Promise<void>> => {
    if (this.subscribeError !== undefined) {
      const err = this.subscribeError;
      this.subscribeError = undefined;
      throw err;
    }
    order.push(`sub:${String(msg.type).split("/").pop()}`);
    const sub: Sub = { cb, msg, options, unsubbed: false };
    this.subs.push(sub);
    return async () => {
      sub.unsubbed = true;
    };
  };
  public sendMessagePromise = async (msg: Record<string, unknown>): Promise<unknown> => {
    this.sent.push(msg);
    return { handler_id: 7 };
  };
  public addEventListener(type: string, cb: () => void): void {
    if (type === "ready") this._ready.push(cb);
  }
  public removeEventListener(type: string, cb: () => void): void {
    if (type === "ready") this._ready = this._ready.filter((c) => c !== cb);
  }
  /** Переподключение: новый сокет и событие `ready`. */
  public reconnect(): void {
    this.socket = new FakeSocket();
    for (const cb of [...this._ready]) cb();
  }
  public phases(): Sub[] {
    return this.subs.filter((x) => /\/(start|resume)$/.test(String(x.msg.type)));
  }
}

type Card = HTMLElement & { setConfig(c: unknown): void; hass: unknown };

let card: Card | undefined;
let conn: FakeConn;
let logs: string[];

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

const button = (label: string): HTMLButtonElement | undefined =>
  find(card!.shadowRoot!, `button[aria-label="${label}"]`) as HTMLButtonElement | undefined;
const statusText = (): string => (find(card!.shadowRoot!, ".status")?.textContent ?? "").trim();

async function flush(): Promise<void> {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
}

/** Событие фазы, как его шлёт `test_call/start` и `resume`. */
const phase = (state: string, id = "t1", reason?: string): void =>
  conn.phases()[conn.phases().length - 1].cb({ test_call_id: id, state, ...(reason ? { reason } : {}) });

async function mount(): Promise<Card> {
  card = document.createElement("eg-intercom-test-call-card") as Card;
  card.setConfig({ call_state: SENSOR, name: "Подъезд" });
  card.hass = {
    states: { [SENSOR]: { entity_id: SENSOR, state: "idle", attributes: {} } },
    connection: conn,
    locale: { language: "ru" },
    callService: async (domain: string, svc: string, data?: Record<string, unknown>) => {
      if (domain === "system_log" && svc === "write" && data) {
        expect(data.logger).toBe(DIAG_LOGGER);
        logs.push(String(data.message));
      }
    },
  };
  document.body.append(card);
  await flush();
  return card;
}

async function call(): Promise<void> {
  button(s.call)!.click();
  await flush();
}

beforeAll(async () => {
  await import("../src/eg-intercom-test-call-card.js");
});

beforeEach(() => {
  FakeAudioContext.all = [];
  order.length = 0;
  logs = [];
  conn = new FakeConn();
  Object.defineProperty(window, "AudioContext", { configurable: true, value: FakeAudioContext });
  Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
  vi.stubGlobal("AudioWorkletNode", Worklet);
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => {
        order.push("gum");
        return { getTracks: () => [{ stop() {} }] };
      },
    },
  });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:worklet");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

afterEach(() => {
  card?.remove();
  card = undefined;
  setTestCallGuest(undefined); // флаг на window переживает карточку и тест
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("карточка гостя учебного вызова", () => {
  it("call primes the player in the gesture before start", async () => {
    await mount();
    expect(conn.subs).toHaveLength(0); // сам по себе вызов не стартует
    button(s.call)!.click();
    // синхронно в жесте: контекст плеера создан раньше подписки, флаг гостя поднят
    expect(order).toEqual(["ctx", "sub:start"]);
    expect(testCallGuest()).toBe(TEST_CALL_GUEST_PENDING);
    await flush();
    expect(conn.subs[0].msg).toEqual({ type: P + "start", entity_id: SENSOR });
    expect(conn.subs[0].options).toEqual({ resubscribe: false });
  });

  it("first event stores the id and sets the guest flag", async () => {
    await mount();
    await call();
    phase("ringing");
    expect(testCallGuest()).toBe("t1");
  });

  it("status follows phase events", async () => {
    await mount();
    await call();
    phase("ringing");
    await flush();
    expect(statusText()).toBe(s.ringing);
    phase("active");
    await flush();
    expect(statusText()).toBe(s.active);
    phase("ended");
    await flush();
    expect(statusText()).toBe(s.ended);
  });

  it("preempted reason shows the preempted status", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("ended", "t1", "preempted");
    await flush();
    expect(statusText()).toBe(s.endedPreempted);
  });

  it("call_in_progress error shows busy and clears the flag", async () => {
    await mount();
    conn.subscribeError = { code: "call_in_progress", message: "x" };
    await call();
    expect(statusText()).toBe(s.busy);
    expect(testCallGuest()).toBeUndefined();
    expect(button(s.call)).toBeTruthy();
  });

  it("active starts mic and player with guest commands", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("active");
    await flush();
    const audio = conn.subs.find((x) => x.msg.type === P + "guest_audio");
    expect(audio?.msg).toEqual({ type: P + "guest_audio", test_call_id: "t1" });
    expect(conn.sent).toContainEqual({ type: P + "guest_mic", test_call_id: "t1", sample_rate: 48000 });
    // контекст голоса создан в жесте, до захвата микрофона
    expect(order.indexOf("ctx")).toBeLessThan(order.indexOf("gum"));
  });

  it("hangup sends the id", async () => {
    await mount();
    await call();
    phase("ringing");
    await flush();
    button(s.hangup)!.click();
    await flush();
    expect(conn.sent).toContainEqual({ type: P + "hangup", test_call_id: "t1" });
  });

  it("reconnect resumes without a new call", async () => {
    await mount();
    await call();
    phase("ringing");
    await flush();
    conn.reconnect();
    await flush();
    expect(conn.subs.filter((x) => x.msg.type === P + "start")).toHaveLength(1);
    const resumes = conn.subs.filter((x) => x.msg.type === P + "resume");
    expect(resumes).toHaveLength(1);
    expect(resumes[0].msg).toEqual({ type: P + "resume", test_call_id: "t1" });
    expect(resumes[0].options).toEqual({ resubscribe: false });
  });

  it("ended call is not resumed after reconnect", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("ended");
    await flush();
    conn.reconnect();
    await flush();
    expect(conn.subs.filter((x) => x.msg.type === P + "resume")).toHaveLength(0);
    expect(conn.subs.filter((x) => x.msg.type === P + "start")).toHaveLength(1);
  });

  it("second call re-subscribes the mic on the same socket", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("active");
    await flush();
    phase("ended");
    await flush();
    await call();
    phase("ringing", "t2");
    phase("active", "t2");
    await flush();
    const mics = conn.sent.filter((m) => m.type === P + "guest_mic");
    expect(mics.map((m) => m.test_call_id)).toEqual(["t1", "t2"]);
    expect(conn.subs.filter((x) => x.msg.type === P + "guest_audio").map((x) => x.msg.test_call_id)).toEqual(["t1", "t2"]);
  });

  it("ended and removal clear the guest flag", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("ended");
    await flush();
    expect(testCallGuest()).toBeUndefined();

    await call();
    phase("ringing", "t2");
    expect(testCallGuest()).toBe("t2");
    card!.remove();
    expect(testCallGuest()).toBe("t2"); // удаление вызов не завершает: флаг держит id
  });

  it("removal before the first event drops the pending flag", async () => {
    await mount();
    await call();
    card!.remove();
    expect(testCallGuest()).toBeUndefined();
  });

  it("remounted card resumes the call kept by the flag", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("active");
    await flush();
    card!.remove();
    await mount();
    expect(conn.subs.filter((x) => x.msg.type === P + "start")).toHaveLength(1);
    const resumes = conn.subs.filter((x) => x.msg.type === P + "resume");
    expect(resumes.map((x) => x.msg)).toEqual([{ type: P + "resume", test_call_id: "t1" }]);
    phase("active");
    await flush();
    expect(statusText()).toBe(s.active);
    expect(testCallGuest()).toBe("t1");
  });

  it("remounted card after the call ended shows ended and clears the flag", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("active");
    await flush();
    card!.remove();
    await mount();
    phase("ended");
    await flush();
    expect(statusText()).toBe(s.ended);
    expect(testCallGuest()).toBeUndefined();
  });

  it("removal during a call does not hang up and closes the audio context", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("active");
    await flush();
    const ctx = FakeAudioContext.all[0];
    card!.remove();
    await flush();
    expect(conn.sent.some((m) => m.type === P + "hangup")).toBe(false);
    expect(ctx.state).toBe("closed");
    expect(testCallGuest()).toBe("t1");
  });

  it("removal after the call ended also closes the audio context", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("ended");
    await flush();
    const ctx = FakeAudioContext.all[0];
    card!.remove();
    await flush();
    expect(ctx.state).toBe("closed");
  });

  it("reconnect during active resumes the same call and re-subscribes both audio paths", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("active");
    await flush();
    conn.reconnect();
    await flush();
    phase("active"); // снимок resume
    await flush();
    expect(conn.subs.filter((x) => x.msg.type === P + "start")).toHaveLength(1);
    expect(conn.subs.filter((x) => x.msg.type === P + "resume").map((x) => x.msg.test_call_id)).toEqual(["t1"]);
    const audio = conn.subs.filter((x) => x.msg.type === P + "guest_audio");
    expect(audio.length).toBeGreaterThanOrEqual(2);
    expect(audio.every((x) => x.msg.test_call_id === "t1")).toBe(true);
    expect(statusText()).toBe(s.active);
  });

  it("diagnostics carry role guest and no ids", async () => {
    await mount();
    await call();
    phase("ringing");
    phase("active");
    await flush();
    expect(logs.length).toBeGreaterThan(0);
    for (const line of logs) {
      expect(line.startsWith(DIAG_PREFIX)).toBe(true);
      expect(JSON.parse(line.slice(DIAG_PREFIX.length)).role).toBe("guest");
      expect(line).not.toContain("t1");
      expect(line).not.toContain(SENSOR);
      expect(line).not.toContain("sensor.");
    }
  });
});
