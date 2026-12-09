// Голос гостя по HA-WS (ADR-0018): декод μ-law, расписание буферов, подписка,
// привязанная к сокету соединения, и единственный владелец запуска.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DownlinkPlayer,
  JITTER_DEFAULTS,
  JitterScheduler,
  MULAW_TABLE,
  base64ToBytes,
  decodeMulaw,
  mulawToPcm16,
  resolveGuestAudioRoute,
  upsampleLinear,
} from "../src/components/downlink-player.js";

describe("μ-law декод", () => {
  it("совпадает с audioop.ulaw2lin на опорных байтах", () => {
    // Значения сняты с Python audioop.ulaw2lin(bytes([b]), 2).
    const ref: [number, number][] = [
      [0x00, -32124], [0x01, -31100], [0x0f, -16764], [0x10, -15996],
      [0x7e, -8], [0x7f, 0], [0x80, 32124], [0x8f, 16764],
      [0xf0, 120], [0xfe, 8], [0xff, 0],
    ];
    for (const [byte, pcm] of ref) expect(mulawToPcm16(byte)).toBe(pcm);
  });

  it("таблица симметрична и совпадает с audioop по сумме модулей", () => {
    let sum = 0;
    let abs = 0;
    for (let b = 0; b < 256; b++) {
      const v = mulawToPcm16(b);
      sum += v;
      abs += Math.abs(v);
      expect(mulawToPcm16(b ^ 0x80)).toBe(0 - v);
    }
    expect(sum).toBe(0);
    expect(abs).toBe(1532928); // sum(abs(ulaw2lin)) по всем 256 байтам
  });

  it("decodeMulaw нормирует в [-1, 1) через таблицу", () => {
    const out = decodeMulaw(new Uint8Array([0x80, 0x00, 0xff]));
    expect(Array.from(out)).toEqual([32124 / 32768, -32124 / 32768, 0]);
    expect(MULAW_TABLE[0x80]).toBe(32124 / 32768);
  });

  it("base64 → байты", () => {
    expect(Array.from(base64ToBytes(btoa("\x00\x7f\xff")))).toEqual([0, 0x7f, 0xff]);
  });

  it("upsampleLinear: 8 кГц → 48 кГц, длина ×6, концы на месте", () => {
    const up = upsampleLinear(new Float32Array([0, 0.6]), 8000, 48000);
    expect(up).toHaveLength(12);
    expect(up[0]).toBe(0);
    expect(up[3]).toBeCloseTo(0.3);
    expect(up[11]).toBeCloseTo(0.6);
  });
});

describe("JitterScheduler", () => {
  const D = 0.04; // событие сервера — 2 кадра по 20 мс

  it("первый кусок — с запасом target, дальше встык", () => {
    const j = new JitterScheduler();
    expect(j.schedule(10, D)).toBeCloseTo(10 + JITTER_DEFAULTS.target);
    expect(j.schedule(10.04, D)).toBeCloseTo(10.12);
    expect(j.schedule(10.08, D)).toBeCloseTo(10.16);
  });

  it("опоздание (запас исчерпан) — заново набираем target, без наложения в прошлое", () => {
    const j = new JitterScheduler();
    j.schedule(0, D); // играет 0.08..0.12
    // Следующий кусок пришёл через 200 мс — расписание уже в прошлом.
    expect(j.schedule(0.2, D)).toBeCloseTo(0.28);
    expect(j.schedule(0.24, D)).toBeCloseTo(0.32);
  });

  it("разрыв потока (пауза RTP) — после паузы снова target", () => {
    const j = new JitterScheduler();
    j.schedule(0, D);
    j.schedule(0.04, D);
    expect(j.schedule(5, D)).toBeCloseTo(5 + JITTER_DEFAULTS.target);
  });

  it("пачка после затора TCP: запас не растёт выше max — лишнее выбрасывается", () => {
    const j = new JitterScheduler();
    const now = 1;
    const accepted: number[] = [];
    let dropped = 0;
    for (let i = 0; i < 25; i++) {
      const at = j.schedule(now, D); // секунда звука пришла разом
      if (at === null) dropped++;
      else accepted.push(at);
    }
    expect(dropped).toBeGreaterThan(0);
    const lastEnd = accepted[accepted.length - 1] + D;
    expect(lastEnd - now).toBeLessThanOrEqual(JITTER_DEFAULTS.max + D + 1e-9);
    // Догнали: следующий кусок в срок снова принимается встык.
    expect(j.schedule(now + 0.2, D)).toBeCloseTo(lastEnd);
  });

  it("reset — следующий кусок снова с target", () => {
    const j = new JitterScheduler();
    j.schedule(0, D);
    j.reset();
    expect(j.schedule(0.01, D)).toBeCloseTo(0.01 + JITTER_DEFAULTS.target);
  });
});

// ---- фейки Web Audio и соединения hajs ----
class FakeBufferSource {
  public buffer?: { length: number; sampleRate: number };
  public startedAt?: number;
  public stopped = false;
  public onended: (() => void) | null = null;
  public connect(): void {}
  public disconnect(): void {}
  public start(at: number): void {
    this.startedAt = at;
  }
  public stop(): void {
    this.stopped = true;
  }
}

class FakeAudioContext {
  public static all: FakeAudioContext[] = [];
  /** Разрешит ли браузер resume() (нет жеста — нет). */
  public static allowResume = true;
  public static nativeRate = true;
  public state: AudioContextState = "suspended";
  public currentTime = 0;
  public sampleRate = 48000;
  public baseLatency?: number;
  public outputLatency?: number;
  public destination = {};
  public readonly sources: FakeBufferSource[] = [];
  public readonly gain = {
    gain: { value: 1 },
    connected: false,
    connect(): void {
      this.connected = true;
    },
    disconnect(): void {
      this.connected = false;
    },
  };
  private _listeners: (() => void)[] = [];
  public closed = false;
  constructor(public readonly options?: AudioContextOptions) {
    FakeAudioContext.all.push(this);
  }
  public createGain(): typeof this.gain {
    return this.gain;
  }
  public createBuffer(_ch: number, length: number, sampleRate: number): { length: number; sampleRate: number; getChannelData: () => Float32Array } {
    if (!FakeAudioContext.nativeRate && sampleRate < 22050) throw new Error("NotSupportedError");
    const data = new Float32Array(length);
    return { length, sampleRate, getChannelData: () => data };
  }
  public createBufferSource(): FakeBufferSource {
    const s = new FakeBufferSource();
    this.sources.push(s);
    return s;
  }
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
    this.closed = true;
    this._set("closed");
    return Promise.resolve();
  }
}

class FakeSocket {
  public readyState = 1;
}

type Ev = Record<string, unknown>;

interface SubRecord {
  socket?: FakeSocket;
  msg: Record<string, unknown>;
  options?: { resubscribe?: boolean };
  callback: (ev: Ev) => void;
  unsubscribed: boolean;
  settled: boolean;
  resolve: () => void;
  reject: (e: unknown) => void;
}

/** Чем hajs 9.9.0 отклоняет команды в полёте при закрытии сокета (`connectionLost()`). */
const CONNECTION_LOST = { type: "result", success: false, error: { code: 3, message: "Connection lost" } };

class FakeConn {
  public socket?: FakeSocket = new FakeSocket();
  public readonly subs: SubRecord[] = [];
  /** Отвечать на подписку сразу (иначе — вручную через resolve/reject). */
  public autoReply = true;
  private _ready: (() => void)[] = [];

  public subscribeMessage = <T>(
    callback: (ev: T) => void,
    msg: Record<string, unknown>,
    options?: { resubscribe?: boolean },
  ): Promise<() => Promise<void>> =>
    new Promise((res, rej) => {
      const rec: SubRecord = {
        socket: this.socket,
        msg,
        options,
        callback: callback as (ev: Ev) => void,
        unsubscribed: false,
        settled: false,
        resolve: () => {
          rec.settled = true;
          res(async () => {
            rec.unsubscribed = true;
          });
        },
        reject: (e: unknown) => {
          rec.settled = true;
          rej(e);
        },
      };
      this.subs.push(rec);
      if (this.autoReply) rec.resolve();
    });

  public addEventListener(_ev: "ready", cb: () => void): void {
    this._ready.push(cb);
  }

  public removeEventListener(_ev: "ready", cb: () => void): void {
    this._ready = this._ready.filter((c) => c !== cb);
  }

  /** Переподключение hajs: новый сокет, затем событие `ready`. */
  public reconnect(): FakeSocket {
    if (this.socket) this.socket.readyState = 3;
    this.socket = new FakeSocket();
    this.fireReady();
    return this.socket;
  }

  public fireReady(): void {
    for (const cb of this._ready) cb();
  }

  /**
   * Разрыв как в hajs 9.9.0 `_handleClose`: сокета нет, подписки в полёте
   * (resubscribe: false) отклонены `connectionLost()`; установленные снял сервер.
   */
  public drop(): void {
    if (this.socket) this.socket.readyState = 3;
    this.socket = undefined;
    for (const rec of this.subs) if (!rec.settled) rec.reject(CONNECTION_LOST);
  }

  /** Восстановление hajs: новый сокет (`_setSocket`), затем `ready`. */
  public reopen(): FakeSocket {
    this.socket = new FakeSocket();
    this.fireReady();
    return this.socket;
  }

  public emit(ev: Ev, index = this.subs.length - 1): void {
    this.subs[index].callback(ev);
  }
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0));
};

/** Событие сервера: `n` байт μ-law (тишина 0xFF). */
function chunk(n = 320): Ev {
  return { codec: "PCMU", sample_rate: 8000, frame_ms: 20, data: btoa("\xff".repeat(n)) };
}

describe("DownlinkPlayer", () => {
  let conn: FakeConn;
  let player: DownlinkPlayer;
  let changes: number;

  beforeEach(() => {
    FakeAudioContext.all = [];
    FakeAudioContext.allowResume = true;
    FakeAudioContext.nativeRate = true;
    vi.stubGlobal("window", { AudioContext: FakeAudioContext });
    conn = new FakeConn();
    changes = 0;
    player = new DownlinkPlayer(() => conn as never, () => changes++);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const ctx = (): FakeAudioContext => FakeAudioContext.all[0];

  it("подписка без авто-переподписки hajs, куски играют встык с запасом", async () => {
    await player.start();
    expect(conn.subs).toHaveLength(1);
    expect(conn.subs[0].msg).toEqual({ type: "elektronny_gorod/intercom_downlink" });
    expect(conn.subs[0].options).toEqual({ resubscribe: false });
    expect(player.active).toBe(true);

    ctx().currentTime = 2;
    conn.emit(chunk());
    conn.emit(chunk());
    const starts = ctx().sources.map((s) => s.startedAt);
    expect(starts[0]).toBeCloseTo(2 + JITTER_DEFAULTS.target);
    expect(starts[1]).toBeCloseTo(2 + JITTER_DEFAULTS.target + 0.04);
    expect(ctx().sources[0].buffer).toMatchObject({ length: 320, sampleRate: 8000 });
  });

  it("браузер не берёт буфер 8 кГц — апсемплинг в частоту контекста", async () => {
    FakeAudioContext.nativeRate = false;
    await player.start();
    conn.emit(chunk(160));
    expect(ctx().sources[0].buffer).toMatchObject({ length: 960, sampleRate: 48000 });
  });

  it("событие ended — воспроизведение останавливается, подписка снимается", async () => {
    await player.start();
    conn.emit(chunk());
    conn.emit({ ended: true });

    expect(player.active).toBe(false);
    expect(ctx().sources.every((s) => s.stopped)).toBe(true);
    expect(conn.subs[0].unsubscribed).toBe(true);
    conn.emit(chunk());
    expect(ctx().sources).toHaveLength(1);
  });

  it("stop() снимает подписку и глушит запланированное", async () => {
    await player.start();
    conn.emit(chunk());
    player.stop();

    expect(conn.subs[0].unsubscribed).toBe(true);
    expect(ctx().sources[0].stopped).toBe(true);
    expect(ctx().state).toBe("suspended");
  });

  it("ошибка подписки (нет активного вызова) — не активен, ошибка видна", async () => {
    conn.autoReply = false;
    const started = player.start();
    conn.subs[0].reject({ code: "no_active_call", message: "Нет активного вызова" });
    await started;
    expect(player.active).toBe(false);
    expect(player.lastError).toBe("Нет активного вызова");
  });

  describe("один владелец запуска", () => {
    it("два start() до ответа — одна подписка", async () => {
      conn.autoReply = false;
      const a = player.start();
      const b = player.start();
      expect(a).toBe(b);
      conn.subs[0].resolve();
      await Promise.all([a, b]);
      expect(conn.subs).toHaveLength(1);
      expect(player.active).toBe(true);
    });

    it("stop() во время ожидания подписки — поздняя подписка сразу снимается, звука нет", async () => {
      conn.autoReply = false;
      const started = player.start();
      player.stop();
      conn.subs[0].resolve();
      await started;
      await flush();

      expect(player.active).toBe(false);
      expect(conn.subs[0].unsubscribed).toBe(true);
      conn.emit(chunk());
      expect(ctx().sources).toHaveLength(0);
    });

    it("stop() и новый start() во время ожидания — старый запуск не перехватывает новый", async () => {
      conn.autoReply = false;
      const first = player.start();
      player.stop();
      const second = player.start();
      conn.subs[1].resolve();
      conn.subs[0].resolve();
      await Promise.all([first, second]);

      expect(player.active).toBe(true);
      expect(conn.subs[0].unsubscribed).toBe(true);
      expect(conn.subs[1].unsubscribed).toBe(false);
      conn.emit(chunk(), 0); // событие старой подписки игнорируется
      expect(ctx().sources).toHaveLength(0);
      conn.emit(chunk(), 1);
      expect(ctx().sources).toHaveLength(1);
    });
  });

  describe("подписка привязана к сокету соединения (как A-161)", () => {
    it("переподключение посреди разговора — одна подписка на новом сокете", async () => {
      await player.start();
      const old = conn.subs[0];
      const newSocket = conn.reconnect();
      await flush();

      expect(conn.subs).toHaveLength(2);
      expect(conn.subs[1].socket).toBe(newSocket);
      expect(old.unsubscribed).toBe(false); // подписку старого сокета снял сервер
      ctx().currentTime = 7;
      conn.emit(chunk(), 1);
      expect(ctx().sources[0].startedAt).toBeCloseTo(7 + JITTER_DEFAULTS.target);
    });

    it("ready на том же сокете или без сокета — подписка не дублируется", async () => {
      await player.start();
      conn.fireReady(); // сокет тот же
      conn.socket = undefined; // разрыв: нового сокета ещё нет
      conn.fireReady();
      await flush();
      expect(conn.subs).toHaveLength(1);
    });

    it("разрыв до ответа первой подписки — после восстановления подписка на новом сокете", async () => {
      conn.autoReply = false;
      const started = player.start();
      await flush();
      conn.drop();
      await started;
      await flush();
      expect(player.engaged).toBe(true); // разговор идёт, ждём связь

      conn.autoReply = true;
      const fresh = conn.reopen();
      await flush();
      expect(conn.subs).toHaveLength(2);
      expect(conn.subs[1].socket).toBe(fresh);
      expect(player.active).toBe(true);
      conn.emit(chunk(), 1);
      expect(ctx().sources).toHaveLength(1);
    });

    it("разрыв до ответа переподписки — после следующего восстановления подписка снова", async () => {
      await player.start();
      conn.autoReply = false;
      conn.drop();
      conn.reopen(); // переподписка ушла и висит
      await flush();
      expect(conn.subs).toHaveLength(2);
      conn.drop(); // снова разрыв до её ответа
      await flush();
      conn.autoReply = true;
      const third = conn.reopen();
      await flush();

      expect(conn.subs).toHaveLength(3);
      expect(conn.subs[2].socket).toBe(third);
      expect(player.active).toBe(true);
      conn.emit(chunk(), 2);
      expect(ctx().sources).toHaveLength(1);
    });

    it("ошибка сервера (не разрыв) — плеер останавливается с читаемой ошибкой", async () => {
      await player.start();
      conn.autoReply = false;
      conn.drop();
      conn.reopen();
      await flush();
      conn.subs[1].reject({ code: "no_active_call", message: "Нет активного вызова" });
      await flush();
      expect(player.active).toBe(false);
      expect(player.lastError).toBe("Нет активного вызова");
    });

    it("после stop() переподключение не подписывает заново", async () => {
      await player.start();
      player.stop();
      conn.reconnect();
      await flush();
      expect(conn.subs).toHaveLength(1);
    });
  });

  describe("жест и автоплей", () => {
    it("ответ не отсюда (нет жеста): контекст спит → blocked; prime() в жесте будит", async () => {
      FakeAudioContext.allowResume = false;
      await player.start();
      expect(player.blocked).toBe(true);
      conn.emit(chunk());
      expect(ctx().sources).toHaveLength(0); // не копим, пока звук заблокирован

      FakeAudioContext.allowResume = true; // тап по CTA — жест
      const before = changes;
      player.prime();
      expect(player.blocked).toBe(false);
      expect(changes).toBeGreaterThan(before);
      conn.emit(chunk());
      expect(ctx().sources).toHaveLength(1);
    });

    it("prime() в жесте «Ответить» до подписки — контекст уже запущен, CTA не нужен", async () => {
      player.prime();
      expect(ctx().state).toBe("running");
      FakeAudioContext.allowResume = false; // дальше жеста нет
      await player.start();
      expect(player.blocked).toBe(false);
      expect(FakeAudioContext.all).toHaveLength(1);
    });

    it("«Звук» глушит голос гостя через gain, а не отпиской", async () => {
      await player.start();
      player.setMuted(true);
      expect(ctx().gain.gain.value).toBe(0);
      expect(player.active).toBe(true);
      player.setMuted(false);
      expect(ctx().gain.gain.value).toBe(1);
    });

    it("dispose() закрывает контекст", async () => {
      await player.start();
      player.dispose();
      expect(ctx().closed).toBe(true);
      expect(player.blocked).toBe(false);
    });
  });

  describe("guest_audio_route (A-163)", () => {
    /** Ответили тапом (prime в жесте), подписка есть; свой контекст — первый. */
    async function answered(): Promise<FakeAudioContext> {
      player.prime();
      await player.start();
      const own = ctx();
      own.currentTime = 1;
      return own;
    }

    /** Захват открыт: контекст `call` создан; браузер его запустил к моменту `time`. */
    function captureOpen(time = 5): FakeAudioContext {
      const before = FakeAudioContext.all.length;
      player.setCapture(true);
      expect(FakeAudioContext.all).toHaveLength(before + 1);
      const call = FakeAudioContext.all[before];
      call.state = "running";
      call.currentTime = time;
      return call;
    }

    /** Интервалы [начало, конец) незаглушённых кусков контекста, по порядку. */
    function intervals(ac: FakeAudioContext): [number, number][] {
      return ac.sources
        .filter((s) => !s.stopped)
        .map((s): [number, number] => [s.startedAt!, s.startedAt! + s.buffer!.length / s.buffer!.sampleRate])
        .sort((a, b) => a[0] - b[0]);
    }

    function expectSequential(list: [number, number][]): void {
      for (let i = 1; i < list.length; i++) expect(list[i][0]).toBeGreaterThanOrEqual(list[i - 1][1] - 1e-9);
    }

    it("по умолчанию media: захват микрофона второго контекста не создаёт, голос в своём", async () => {
      const events: string[] = [];
      player.onEvent = (n) => events.push(n);
      const own = await answered();
      player.setCapture(true);
      conn.emit(chunk());

      expect(player.route).toBe("media");
      expect(FakeAudioContext.all).toHaveLength(1);
      expect(own.options).toBeUndefined(); // свой контекст — без опций, как до A-163
      expect(own.sources[0].startedAt).toBeCloseTo(1 + JITTER_DEFAULTS.target);
      expect(events.filter((e) => e.startsWith("dl_out"))).toEqual([]);
      expect(player.stats()).toMatchObject({
        route: "media", ctx_src: "own", after_capture: false, latency_hint: "interactive", ctx_rate: 48000,
      });
    });

    it("call: до захвата голос сразу в своём контексте; захват открыт — новый контекст «playback», голос встык в нём", async () => {
      player.setRoute("call");
      const events: string[] = [];
      player.onEvent = (n) => events.push(n);
      const own = await answered();
      expect(FakeAudioContext.all).toHaveLength(1); // без захвата второго контекста нет
      conn.emit(chunk()); // микрофона ещё нет — без ожидания
      expect(own.sources[0].startedAt).toBeCloseTo(1 + JITTER_DEFAULTS.target);

      const call = captureOpen(5);
      expect(call.options).toEqual({ latencyHint: "playback" });
      call.baseLatency = 0.0101;
      call.outputLatency = 0.042;
      conn.emit(chunk());

      expect(own.sources[0].stopped).toBe(false); // запас своего контекста доигрывает
      // Встык за запасом своего контекста (0,12 с от его «сейчас»), на часах `call`.
      expect(call.sources[0].startedAt).toBeCloseTo(5 + JITTER_DEFAULTS.target + 0.04);
      expect(events).toContain("dl_out_call");
      expect(player.stats()).toMatchObject({
        route: "call", ctx_src: "call", after_capture: true, latency_hint: "playback",
        ctx_rate: 48000, base_ms: 10, out_ms: 42, ctx: "running",
      });
    });

    it("call: контекст ещё не запущен браузером — голос в своём, без пропуска", async () => {
      player.setRoute("call");
      const own = await answered();
      player.setCapture(true);
      const call = FakeAudioContext.all[1];
      expect(call.state).toBe("suspended");
      conn.emit(chunk());
      expect(own.sources).toHaveLength(1);
      expect(call.sources).toHaveLength(0);
      expect(player.blocked).toBe(false);
    });

    it("call: микрофон выключили — контекст `call` закрыт, голос в своём; включили снова — новый контекст", async () => {
      player.setRoute("call");
      const events: string[] = [];
      player.onEvent = (n) => events.push(n);
      const own = await answered();
      const call = captureOpen();
      conn.emit(chunk());
      expect(call.sources).toHaveLength(1);

      player.setCapture(false);
      expect(call.sources[0].stopped).toBe(true);
      expect(call.closed).toBe(true);
      expect(events).toContain("dl_out_own");
      conn.emit(chunk());
      expect(own.sources).toHaveLength(1);
      expect(own.sources[0].startedAt).toBeCloseTo(1 + JITTER_DEFAULTS.target);
      expect(player.stats()).toMatchObject({ ctx_src: "own", latency_hint: "interactive" });

      const again = captureOpen(9);
      expect(again).not.toBe(call);
      conn.emit(chunk());
      expect(again.sources).toHaveLength(1);
      expect(player.stats()).toMatchObject({ ctx_src: "call", after_capture: true });
    });

    it("call: микрофон выключили, пока свой контекст доигрывает хвост — новые куски встают за хвостом (ревью R1)", async () => {
      player.setRoute("call");
      const own = await answered();
      for (let i = 0; i < 4; i++) conn.emit(chunk()); // пачка после задержки: свой 1,08…1,24
      own.currentTime = 1.04;
      const call = captureOpen(5); // захват поднялся сразу после автостарта
      conn.emit(chunk()); // в `call` 5,20…5,24, свой хвост доигрывает

      own.currentTime = 1.05;
      call.currentTime = 5.01;
      player.setCapture(false); // тап «Микрофон»: MicController.stop()
      own.currentTime = 1.08;
      conn.emit(chunk());

      const list = intervals(own);
      expect(list).toHaveLength(5);
      expectSequential(list);
      expect(list[4][0]).toBeCloseTo(1.24); // встык за хвостом, без лишней паузы
    });

    it("call: смена опции посреди разговора — `call` закрыт, свой продолжает за своим хвостом", async () => {
      player.setRoute("call");
      const own = await answered();
      for (let i = 0; i < 3; i++) conn.emit(chunk()); // свой 1,08…1,20
      const call = captureOpen(5);
      conn.emit(chunk()); // `call` 5,20…5,24
      player.setRoute("media");
      expect(call.closed).toBe(true);
      own.currentTime = 1.1;
      conn.emit(chunk());
      expectSequential(intervals(own));
      expect(intervals(own)[3][0]).toBeCloseTo(1.2);
    });

    it("call: отбой (ended) закрывает контекст `call`", async () => {
      player.setRoute("call");
      await answered();
      const call = captureOpen();
      conn.emit({ ended: true });
      expect(call.closed).toBe(true);
    });

    it("call: «Звук» глушит оба контекста, в том числе созданный уже при выключенном звуке", async () => {
      player.setRoute("call");
      await answered();
      player.setMuted(true);
      const call = captureOpen();
      expect(call.gain.gain.value).toBe(0);
      expect(ctx().gain.gain.value).toBe(0);
      player.setMuted(false);
      expect(call.gain.gain.value).toBe(1);
      expect(ctx().gain.gain.value).toBe(1);
    });

    it("call: dispose() закрывает и свой контекст, и контекст `call`", async () => {
      player.setRoute("call");
      const own = await answered();
      const call = captureOpen();
      conn.emit(chunk());
      player.dispose();
      expect(own.closed).toBe(true);
      expect(call.closed).toBe(true);
      expect(call.sources[0].stopped).toBe(true);
    });

    it("call: компактный вид (плеер не запущен) — захват контекста не создаёт", () => {
      player.setRoute("call");
      player.setCapture(true);
      expect(FakeAudioContext.all).toHaveLength(0);
    });
  });
});

describe("DownlinkPlayer: WS-команда подписки параметризуется (учебный вызов)", () => {
  beforeEach(() => {
    FakeAudioContext.all = [];
    FakeAudioContext.allowResume = true;
    FakeAudioContext.nativeRate = true;
    vi.stubGlobal("window", { AudioContext: FakeAudioContext });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("default downlink subscribe message is unchanged", async () => {
    const conn = new FakeConn();
    const player = new DownlinkPlayer(() => conn as never);
    await player.start();
    expect(conn.subs[0].msg).toEqual({ type: "elektronny_gorod/intercom_downlink" });
    expect(conn.subs[0].options).toEqual({ resubscribe: false });
  });

  it("custom downlink command is sent as is", async () => {
    const conn = new FakeConn();
    const player = new DownlinkPlayer(() => conn as never);
    const cmd = { type: "elektronny_gorod/test_call/guest_audio", test_call_id: "t1" };
    player.setCommand(cmd);
    await player.start();
    expect(conn.subs[0].msg).toEqual(cmd);
    expect(conn.subs[0].options).toEqual({ resubscribe: false });
  });
});

describe("resolveGuestAudioRoute", () => {
  const UA = {
    android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36",
    iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
    ipadDesktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15",
    windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
    mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
  };

  it("auto: call только на Android", () => {
    expect(resolveGuestAudioRoute("auto", UA.android)).toBe("call");
    for (const ua of [UA.iphone, UA.ipadDesktop, UA.windows, UA.mac, ""]) {
      expect(resolveGuestAudioRoute("auto", ua)).toBe("media");
    }
  });

  it("явные media и call не зависят от устройства", () => {
    expect(resolveGuestAudioRoute("media", UA.android)).toBe("media");
    expect(resolveGuestAudioRoute("call", UA.iphone)).toBe("call");
  });
});
