// @vitest-environment happy-dom
// Настоящий рендер карточки: видео всегда без звука, голос гостя — WS-плеером
// (ADR-0018), LIVE — только по идущим кадрам (A-162), жест «Ответить» будит звук,
// CTA при блокировке, и один владелец захвата микрофона через настоящую кнопку
// (ревью A-161, R1/R2).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { findVideos } from "../src/components/call-video.js";
import { DIAG_LOGGER, DIAG_PREFIX } from "../src/components/call-diagnostics.js";
import { t } from "../src/i18n.js";

const CALL_CAM = "camera.test_intercom_call";
const SENSOR = "sensor.test_call_state";
const s = t("ru");

/** Плеер HA в части, важной здесь: свойство muted и `<video>` в shadow root. */
class FakeCameraStream extends HTMLElement {
  public muted?: boolean;
  public stateObj?: unknown;
  public hass?: unknown;
  public readonly video: HTMLVideoElement;
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    this.video = document.createElement("video");
    root.append(this.video);
  }
}

class FakeAudioContext {
  public static all: FakeAudioContext[] = [];
  public static allowResume = true;
  public state: AudioContextState = "suspended";
  public currentTime = 0;
  public sampleRate = 48000;
  public destination = {};
  public readonly gain = { gain: { value: 1 }, connect: (): void => {}, disconnect: (): void => {} };
  /** Сколько кусков голоса гостя запланировано в этом контексте. */
  public played = 0;
  private _listeners: (() => void)[] = [];
  constructor(public readonly options?: AudioContextOptions) {
    FakeAudioContext.all.push(this);
    order.push("ctx");
  }
  public createGain(): typeof this.gain {
    return this.gain;
  }
  public createBuffer(_c: number, length: number): { getChannelData: () => Float32Array } {
    const d = new Float32Array(length);
    return { getChannelData: () => d };
  }
  public createBufferSource(): unknown {
    return { connect() {}, disconnect() {}, start: () => this.played++, stop() {}, onended: null };
  }
  public createMediaStreamSource(): { connect: () => void; disconnect: () => void } {
    return { connect: () => {}, disconnect: () => {} };
  }
  public audioWorklet = { addModule: async (): Promise<void> => {} };
  public addEventListener(_t: string, cb: () => void): void {
    this._listeners.push(cb);
  }
  public removeEventListener(): void {}
  private _set(state: AudioContextState): void {
    this.state = state;
    for (const cb of this._listeners) cb();
  }
  public resume(): Promise<void> {
    if (FakeAudioContext.allowResume) this._set("running");
    return Promise.resolve();
  }
  public suspend(): Promise<void> {
    this._set("suspended");
    return Promise.resolve();
  }
  public close(): Promise<void> {
    this._set("closed");
    return Promise.resolve();
  }
}

class Worklet {
  public static all: Worklet[] = [];
  public port: { onmessage: ((e: { data: Int16Array }) => void) | null } = { onmessage: null };
  constructor() {
    Worklet.all.push(this);
  }
  public disconnect(): void {}
}

class FakeSocket {
  public readyState = 1;
  public readonly binary: Uint8Array[] = [];
  public send(data: Uint8Array): void {
    this.binary.push(data);
  }
}

class FakeConn {
  public socket = new FakeSocket();
  public readonly downlink: { msg: unknown }[] = [];
  /** Обработчик событий последней подписки голоса гостя. */
  public onDownlink?: (ev: unknown) => void;
  /** Сколько раз карточка сняла подписку голоса гостя. */
  public downlinkUnsubs = 0;
  public readonly uplink: { resolve: (v: { handler_id: number }) => void }[] = [];
  public subscribeMessage = async (cb: (ev: unknown) => void, msg: unknown): Promise<() => Promise<void>> => {
    this.downlink.push({ msg });
    this.onDownlink = cb;
    return async () => {
      this.downlinkUnsubs++;
    };
  };
  public sendMessagePromise = (): Promise<unknown> =>
    new Promise((resolve) => this.uplink.push({ resolve }));
  public addEventListener(): void {}
  public removeEventListener(): void {}
}

type Card = HTMLElement & { setConfig(c: unknown): void; hass: unknown };

let card: Card | undefined;
let conn: FakeConn;
/** Записи `system_log.write` от карточки. */
let logs: Record<string, unknown>[];
let tracks: { stopped: boolean; stop: () => void }[];
/** Порядок «захват микрофона» (`gum`) и создания AudioContext (`ctx`). */
let order: string[] = [];

function hass(phase: string, calls: string[] = [], features = 2): unknown {
  return {
    states: {
      [CALL_CAM]: { entity_id: CALL_CAM, state: "idle", attributes: { supported_features: features } },
      [SENSOR]: { entity_id: SENSOR, state: phase, attributes: { intercom_name: "Test", call_id: "c1" } },
    },
    connection: conn,
    locale: { language: "ru" },
    callService: async (domain: string, svc: string, data?: Record<string, unknown>) => {
      if (domain === "elektronny_gorod") calls.push(svc);
      if (domain === "system_log" && svc === "write" && data) logs.push(data);
    },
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

const button = (label: string): HTMLButtonElement | undefined =>
  find(card!.shadowRoot!, `button[aria-label="${label}"]`) as HTMLButtonElement | undefined;

async function flush(): Promise<void> {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
}

async function mount(phase: string, extra: Record<string, unknown> = {}, calls: string[] = []): Promise<Card> {
  card = document.createElement("eg-intercom-call-card") as Card;
  card.setConfig({ camera: CALL_CAM, call_state: SENSOR, mic_autostart: false, ...extra });
  card.hass = hass(phase, calls);
  document.body.append(card);
  await flush();
  return card;
}

beforeAll(async () => {
  customElements.define("ha-camera-stream", FakeCameraStream);
  await import("../src/eg-intercom-call-card.js");
});

beforeEach(() => {
  FakeAudioContext.all = [];
  FakeAudioContext.allowResume = true;
  Worklet.all = [];
  tracks = [];
  order = [];
  logs = [];
  conn = new FakeConn();
  Object.defineProperty(window, "AudioContext", { configurable: true, value: FakeAudioContext });
  Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
  vi.stubGlobal("AudioWorkletNode", Worklet);
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => {
        const tr = { stopped: false, stop(): void { this.stopped = true; } };
        tracks.push(tr);
        order.push("gum");
        return { getTracks: () => [tr] };
      },
    },
  });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:worklet");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

afterEach(() => {
  card?.remove();
  card = undefined;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("голос гостя отдельно от видео (ADR-0018)", () => {
  it("видео всегда без звука, «Звук» глушит голос гостя, а не видео", async () => {
    await mount("active");
    const player = find(card!.shadowRoot!, "ha-camera-stream") as FakeCameraStream;
    expect(player.muted).toBe(true);
    expect(conn.downlink).toEqual([{ msg: { type: "elektronny_gorod/intercom_downlink" } }]);

    button(s.action.sound)!.click();
    await flush();
    expect(player.muted).toBe(true);
    expect(FakeAudioContext.all[0].gain.gain.value).toBe(0);

    button(s.action.sound)!.click();
    await flush();
    expect(FakeAudioContext.all[0].gain.gain.value).toBe(1);
  });

  it("«Принять» будит звук синхронно в жесте, до ответа сервера", async () => {
    const calls: string[] = [];
    await mount("ringing", {}, calls);
    expect(FakeAudioContext.all).toHaveLength(0);

    button(s.action.accept)!.click();
    expect(FakeAudioContext.all).toHaveLength(1);
    expect(FakeAudioContext.all[0].state).toBe("running");
    expect(calls).toEqual(["answer"]);

    FakeAudioContext.allowResume = false; // дальше жестов нет
    card!.hass = hass("active");
    await flush();
    expect(find(card!.shadowRoot!, ".cta")).toBeUndefined();
  });

  it("ответ не отсюда: звук заблокирован → CTA, тап по видео будит голос гостя", async () => {
    FakeAudioContext.allowResume = false;
    await mount("active");
    expect(find(card!.shadowRoot!, ".cta")).toBeDefined();

    FakeAudioContext.allowResume = true;
    (find(card!.shadowRoot!, "button.tap") as HTMLButtonElement).click();
    await flush();
    expect(find(card!.shadowRoot!, ".cta")).toBeUndefined();
    expect(FakeAudioContext.all[0].state).toBe("running");
  });

  it("компактный превью голос гостя не играет", async () => {
    await mount("active", { layout: "compact" });
    expect(conn.downlink).toHaveLength(0);
  });

  it("после отбоя подписка снята, звук усыплён", async () => {
    await mount("active");
    expect(conn.downlinkUnsubs).toBe(0);
    card!.hass = hass("ended");
    await flush();
    expect(conn.downlinkUnsubs).toBe(1);
    expect(FakeAudioContext.all[0].state).toBe("suspended");
  });
});

describe("guest_audio_route: голос гостя в канале разговора (A-163)", () => {
  const chunk = { codec: "PCMU", sample_rate: 8000, frame_ms: 20, data: btoa("\xff".repeat(320)) };

  /** Ответ тапом «Принять», затем фаза active. */
  async function answer(extra: Record<string, unknown>): Promise<void> {
    await mount("ringing", extra);
    button(s.action.accept)!.click();
    card!.hass = hass("active");
    await flush();
  }

  /** Тап «Микрофон»: захват, подписка uplink, worklet. */
  async function micOn(): Promise<void> {
    button(s.action.micOn)!.click();
    await flush();
    for (const r of conn.uplink) r.resolve({ handler_id: 1 });
    await flush();
  }

  it("опция проверяется в setConfig", () => {
    const el = document.createElement("eg-intercom-call-card") as Card;
    expect(() => el.setConfig({ call_state: SENSOR, guest_audio_route: "speaker" })).toThrow(/guest_audio_route/);
    expect(() => el.setConfig({ call_state: SENSOR, guest_audio_route: "call" })).not.toThrow();
    expect(() => el.setConfig({ call_state: SENSOR, guest_audio_route: "media" })).not.toThrow();
    expect(() => el.setConfig({ call_state: SENSOR, guest_audio_route: "auto" })).not.toThrow();
  });

  describe("auto: канал по устройству", () => {
    const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36";
    const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";

    function routeOf(userAgent: string, cfg?: string): { route: string; route_cfg: string } {
      vi.stubGlobal("navigator", { ...navigator, userAgent });
      const el = document.createElement("eg-intercom-call-card") as Card;
      el.setConfig({ call_state: SENSOR, ...(cfg ? { guest_audio_route: cfg } : {}) } as never);
      const snap = (el as unknown as { _downlink: { stats(): { route: string; route_cfg: string } } })._downlink.stats();
      return { route: snap.route, route_cfg: snap.route_cfg };
    }

    afterEach(() => vi.unstubAllGlobals());

    it("по умолчанию Android — call, iPhone — media", () => {
      expect(routeOf(ANDROID)).toEqual({ route: "call", route_cfg: "auto" });
      expect(routeOf(IPHONE)).toEqual({ route: "media", route_cfg: "auto" });
    });

    it("явное значение перекрывает устройство", () => {
      expect(routeOf(ANDROID, "media")).toEqual({ route: "media", route_cfg: "media" });
      expect(routeOf(IPHONE, "call")).toEqual({ route: "call", route_cfg: "call" });
    });
  });

  it("по умолчанию (media): микрофон включён — третьего контекста нет, голос гостя в контексте тапа", async () => {
    await answer({});
    await micOn();
    expect(FakeAudioContext.all).toHaveLength(2); // свой и контекст микрофона
    const [own, mic] = FakeAudioContext.all;
    mic.state = "running"; // браузер запустил контекст микрофона
    conn.onDownlink!(chunk);
    expect(own.played).toBe(1);
    expect(mic.played).toBe(0);
  });

  it("call: голос гостя — в отдельном контексте «playback», созданном после захвата, не в контексте микрофона", async () => {
    await answer({ guest_audio_route: "call" });
    conn.onDownlink!(chunk); // до захвата — сразу в своём контексте, без ожидания
    expect(FakeAudioContext.all[0].played).toBe(1);

    await micOn();
    // свой (тап) → захват → контекст голоса гостя → контекст микрофона
    expect(order).toEqual(["ctx", "gum", "ctx", "ctx"]);
    const [own, call, mic] = FakeAudioContext.all;
    expect(own.options).toBeUndefined();
    expect(call.options).toEqual({ latencyHint: "playback" });
    expect(mic.options).toBeUndefined();
    call.state = "running"; // браузер запустил контекст
    mic.state = "running";
    conn.onDownlink!(chunk);

    expect(call.played).toBe(1);
    expect(mic.played).toBe(0);
    expect(own.played).toBe(1);
  });

  it("call: микрофон выключили — контекст голоса закрыт, голос в своём; включили снова — новый контекст", async () => {
    await answer({ guest_audio_route: "call" });
    await micOn();
    const [own, call, mic] = FakeAudioContext.all;
    call.state = "running";
    conn.onDownlink!(chunk);
    expect(call.played).toBe(1);

    button(s.action.micOff)!.click();
    await flush();
    expect(tracks.every((tr) => tr.stopped)).toBe(true);
    expect(mic.state).toBe("closed");
    expect(call.state).toBe("closed");
    conn.onDownlink!(chunk);
    expect(own.played).toBe(1);
    expect(own.state).toBe("running");

    await micOn();
    const again = FakeAudioContext.all[3];
    expect(again.options).toEqual({ latencyHint: "playback" });
    again.state = "running";
    conn.onDownlink!(chunk);
    expect(again.played).toBe(1);
  });

  it("call: микрофон не дали — голос гостя играет как в media, сразу", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: async () => Promise.reject(new DOMException("denied", "NotAllowedError")) },
    });
    await answer({ guest_audio_route: "call" });
    button(s.action.micOn)!.click();
    await flush();
    conn.onDownlink!(chunk);
    expect(FakeAudioContext.all).toHaveLength(1);
    expect(FakeAudioContext.all[0].played).toBe(1);
  });

  it("диагностика: в снимке голоса гостя — маршрут и вывод", async () => {
    await answer({ guest_audio_route: "call" });
    const snap = logs.map((l) => JSON.parse(String(l.message).slice(DIAG_PREFIX.length))).pop();
    expect(snap.dl).toMatchObject({
      route: "call", ctx_src: "own", after_capture: false, latency_hint: "interactive", ctx_rate: 48000,
    });
  });
});

describe("LIVE только по идущим кадрам (A-162)", () => {
  it("findVideos находит <video> во вложенных shadow root плеера", async () => {
    await mount("active");
    const player = find(card!.shadowRoot!, "ha-camera-stream") as FakeCameraStream;
    const host = find(card!.shadowRoot!, "eg-call-video")!;
    expect(findVideos(host.shadowRoot!)).toEqual([player.video]);
  });

  it(
    "видео стоит — «Загрузка видео…»; currentTime растёт — LIVE",
    async () => {
      await mount("active");
      const stage = find(card!.shadowRoot!, "eg-call-stage")!;
      const video = (find(card!.shadowRoot!, "ha-camera-stream") as FakeCameraStream).video;
      let time = 0.04;
      Object.defineProperty(video, "paused", { configurable: true, get: () => false });
      Object.defineProperty(video, "readyState", { configurable: true, get: () => 4 });
      Object.defineProperty(video, "currentTime", { configurable: true, get: () => time });

      await new Promise((r) => setTimeout(r, 2200)); // два тика сторожа, кадр стоит
      expect(stage.shadowRoot!.querySelector(".live")).toBeNull();
      expect(stage.shadowRoot!.querySelector(".chip.pending")?.textContent).toContain(s.video.loading);

      time = 1;
      await new Promise((r) => setTimeout(r, 1100));
      expect(stage.shadowRoot!.querySelector(".live")).not.toBeNull();
      expect(stage.shadowRoot!.querySelector(".chip.pending")).toBeNull();
    },
    10000,
  );
});

describe("ревью CodeRabbit PR #138", () => {
  it(
    "MJPEG-плеер (img без video): ни LIVE, ни вечной «Загрузки видео…»",
    async () => {
      await mount("active");
      const stage = find(card!.shadowRoot!, "eg-call-stage")!;
      const player = find(card!.shadowRoot!, "ha-camera-stream") as FakeCameraStream;
      player.shadowRoot!.replaceChildren(document.createElement("img"));
      await new Promise((r) => setTimeout(r, 1200));
      expect(stage.shadowRoot!.querySelector(".live")).toBeNull();
      expect(stage.shadowRoot!.querySelector(".chip.pending")).toBeNull();
    },
    10000,
  );

  it("звук заблокирован, видео ещё нет («Загрузка видео…») — CTA есть и будит голос гостя", async () => {
    FakeAudioContext.allowResume = false;
    card = document.createElement("eg-intercom-call-card") as Card;
    card.setConfig({ camera: CALL_CAM, call_state: SENSOR, mic_autostart: false });
    card.hass = hass("active", [], 0); // STREAM ещё не опубликован
    document.body.append(card);
    await flush();
    const stage = find(card.shadowRoot!, "eg-call-stage")!;
    expect(stage.shadowRoot!.querySelector(".fallback")).not.toBeNull();
    expect(stage.shadowRoot!.querySelector(".cta")).not.toBeNull();

    FakeAudioContext.allowResume = true;
    (stage.shadowRoot!.querySelector("button.tap") as HTMLButtonElement).click();
    await flush();
    expect(FakeAudioContext.all[0].state).toBe("running");
    expect(stage.shadowRoot!.querySelector(".cta")).toBeNull();
  });
});

describe("микрофон на HTTP (ревью CodeRabbit PR #138)", () => {
  it("тап «Нет доступа» без getUserMedia — подсказка про HTTPS остаётся", async () => {
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: false });
    vi.stubGlobal("navigator", {});
    await mount("active");
    expect(find(card!.shadowRoot!, ".mic-banner")).toBeDefined();
    button(s.action.micNoAccess)!.click();
    await flush();
    expect(find(card!.shadowRoot!, ".mic-banner")).toBeDefined();
  });
});

describe("один владелец захвата микрофона через настоящую кнопку (ревью A-161)", () => {
  it("R1: карточку убрали, пока подписка в полёте — захват не оживает", async () => {
    await mount("active");
    button(s.action.micOn)!.click();
    await flush();
    expect(conn.uplink).toHaveLength(1);

    card!.remove();
    conn.uplink[0].resolve({ handler_id: 1 });
    await flush();
    for (const w of Worklet.all) w.port.onmessage?.({ data: new Int16Array([1]) });

    expect(tracks.every((tr) => tr.stopped)).toBe(true);
    expect(conn.socket.binary).toHaveLength(0);
  });

  it("запуск в полёте: кнопка сразу «выключить микрофон»", async () => {
    await mount("active");
    button(s.action.micOn)!.click();
    await flush();
    expect(button(s.action.micOff)).toBeDefined();
  });

  it("R2: два быстрых тапа — один захват, одна подписка, после тапов ничего не шлётся", async () => {
    await mount("active");
    const mic = button(s.action.micOn)!;
    mic.click();
    mic.click(); // двойной тап по той же кнопке до ответа подписки
    await flush();
    for (const r of conn.uplink) r.resolve({ handler_id: 1 });
    await flush();
    for (const w of Worklet.all) w.port.onmessage?.({ data: new Int16Array([1]) });

    // Второй тап отменил запуск — до getUserMedia или после подписки, но не больше одной.
    expect(conn.uplink.length).toBeLessThanOrEqual(1);
    expect(tracks.length).toBeLessThanOrEqual(1);
    expect(tracks.every((tr) => tr.stopped)).toBe(true);
    expect(Worklet.all).toHaveLength(0);
    expect(conn.socket.binary).toHaveLength(0);
    expect(button(s.action.micOn)).toBeDefined();
  });
});

describe("диагностика звонка в журнал HA (ADR-0018)", () => {
  const snapshots = (): Record<string, unknown>[] =>
    logs.map((l) => JSON.parse(String(l.message).slice(DIAG_PREFIX.length)));

  it("на активном звонке — запись info под логгером карточки, без адресов", async () => {
    await mount("active");
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0]).toMatchObject({ level: "info", logger: DIAG_LOGGER });
    const snap = snapshots()[0];
    expect(snap).toMatchObject({ ph: "active", ev: ["phase_active"], dl: { sub: expect.any(Boolean) }, ul: { sent: 0 } });
    expect(String(logs[0].message)).not.toMatch(/\b(?:\d{1,3}\.){3}\d{1,3}\b|camera\.|sensor\.|"port"|"address"/);
  });

  it(
    "отбой — последняя запись с событием, дальше тишина",
    async () => {
      await mount("active");
      card!.hass = hass("ended");
      await flush();
      const count = logs.length;
      expect(snapshots()[count - 1].ev).toContain("phase_ended");
      await new Promise((r) => setTimeout(r, 2300));
      expect(logs).toHaveLength(count);
    },
    10000,
  );

  it("карточку убрали со страницы — запись card_removed и стоп", async () => {
    await mount("active");
    card!.remove();
    await flush();
    const count = logs.length;
    expect(snapshots()[count - 1].ev).toContain("card_removed");
    await new Promise((r) => setTimeout(r, 2300));
    expect(logs).toHaveLength(count);
  }, 10000);

  it("diagnostics: false — ни одной записи", async () => {
    await mount("active", { diagnostics: false });
    button(s.action.hangup)!.click();
    await flush();
    expect(logs).toHaveLength(0);
  });
});

describe("lifecycle карточки во время разговора (ревью PR #138)", () => {
  it("R2: HA скрыл и снова показал ту же карточку — голос гостя возобновляется", async () => {
    await mount("active");
    expect(conn.downlink).toHaveLength(1);
    const el = card!;
    el.remove(); // hui-card/hui-conditional-base: removeChild того же элемента
    await flush();
    expect(conn.downlink).toHaveLength(1);

    document.body.append(el); // appendChild того же элемента
    el.hass = hass("active");
    await flush();
    expect(conn.downlink).toHaveLength(2);
    const ctx = FakeAudioContext.all[FakeAudioContext.all.length - 1];
    expect(ctx.state).not.toBe("closed");
  });

  it("R2: повторный показ без нового hass тоже возобновляет голос", async () => {
    await mount("active");
    const el = card!;
    el.remove();
    await flush();
    document.body.append(el);
    await flush();
    expect(conn.downlink).toHaveLength(2);
  });

  function stubPermission(query: () => Promise<{ state: string }>): void {
    vi.stubGlobal("navigator", {
      permissions: { query },
      mediaDevices: {
        getUserMedia: async () => {
          const tr = { stopped: false, stop(): void { this.stopped = true; } };
          tracks.push(tr);
          return { getTracks: () => [tr] };
        },
      },
    });
  }

  it("R3/SEC-R1: карточку убрали, пока ждали Permissions.query — микрофон не захватывается", async () => {
    let grant!: (v: { state: string }) => void;
    stubPermission(() => new Promise((r) => (grant = r)));
    await mount("active", { mic_autostart: true });
    card!.remove();
    grant({ state: "granted" });
    await flush();
    for (const r of conn.uplink) r.resolve({ handler_id: 1 });
    await flush();
    for (const w of Worklet.all) w.port.onmessage?.({ data: new Int16Array([1]) });

    expect(tracks).toHaveLength(0);
    expect(conn.uplink).toHaveLength(0);
    expect(conn.socket.binary).toHaveLength(0);
  });

  it("R3: разрешение отдаётся сразу, карточку убрали после первого рендера — захвата нет", async () => {
    stubPermission(async () => ({ state: "granted" }));
    card = document.createElement("eg-intercom-call-card") as Card;
    card.setConfig({ camera: CALL_CAM, call_state: SENSOR, mic_autostart: true });
    card.hass = hass("active");
    document.body.append(card);
    await (card as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    card.remove();
    await flush();
    for (const r of conn.uplink) r.resolve({ handler_id: 1 });
    await flush();
    for (const w of Worklet.all) w.port.onmessage?.({ data: new Int16Array([1]) });

    expect(tracks.filter((t) => !t.stopped)).toHaveLength(0);
    expect(conn.socket.binary).toHaveLength(0);
  });

  it(
    "SEC-R2: diagnostics: false во время звонка сразу останавливает запись в журнал",
    async () => {
      await mount("active");
      const before = logs.length;
      expect(before).toBeGreaterThan(0);
      card!.setConfig({ camera: CALL_CAM, call_state: SENSOR, mic_autostart: false, diagnostics: false });
      await new Promise((r) => setTimeout(r, 2300));
      expect(logs).toHaveLength(before);
    },
    10000,
  );
});

describe("скрытая карточка получает hass (ревью PR #138, раунд 2, HA-R2-01)", () => {
  it("ответ, пока карточка скрыта: ресурсов нет; показали — подняты один раз", async () => {
    await mount("ringing");
    const el = card!;
    el.remove(); // hui-card скрыл карточку во время звонка
    await flush();
    el.hass = hass("active"); // hui-card продолжает присваивать hass скрытому элементу
    await flush();
    el.hass = hass("active");
    await flush();

    expect(conn.downlink).toHaveLength(0);
    expect(FakeAudioContext.all).toHaveLength(0);
    expect(logs).toHaveLength(0);

    document.body.append(el);
    await flush();
    expect(conn.downlink).toHaveLength(1);
    expect(FakeAudioContext.all).toHaveLength(1);
    expect(FakeAudioContext.all[0].state).not.toBe("closed");
    expect(logs.length).toBeGreaterThan(0);

    el.hass = hass("active"); // следующее обновление того же разговора — без второй подписки
    await flush();
    expect(conn.downlink).toHaveLength(1);
  });

  it("R2-B: diagnostics: false сразу после ухода карточки гасит собиравшийся последний снимок", async () => {
    await mount("active");
    const before = logs.length;
    card!.remove(); // stop() — последний снимок собирается асинхронно
    card!.setConfig({ camera: CALL_CAM, call_state: SENSOR, mic_autostart: false, diagnostics: false });
    await flush();
    expect(logs).toHaveLength(before);
  });

  it("звонок кончился, пока карточка скрыта: при показе — ни звука, ни диагностики", async () => {
    await mount("active");
    const el = card!;
    el.remove();
    await flush();
    const logsAfterRemove = logs.length;
    el.hass = hass("ended");
    await flush();
    el.hass = hass("idle");
    await flush();
    expect(logs).toHaveLength(logsAfterRemove);

    document.body.append(el);
    await flush();
    expect(conn.downlink).toHaveLength(1); // только подписка до скрытия
    expect(logs).toHaveLength(logsAfterRemove);
  });
});
