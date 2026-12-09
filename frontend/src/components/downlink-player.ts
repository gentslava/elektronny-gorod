import { errorCode, errorText, isConnectionLost } from "../util/ha-ws.js";

/** Частота downlink: подписка `elektronny_gorod/intercom_downlink`
// → события с G.711 μ-law (base64) → декод → Web Audio. Не зависит от видеоплеера:
// гостя слышно и без картинки. Без Lit — реюзабельно и тестируемо, как MicController.
//
// Воспроизведение — AudioBufferSourceNode по расписанию AudioContext.currentTime, а
// не AudioWorklet: AudioWorklet доступен только в secure context, а голос гостя
// должен звучать и на HTTP-доступе к HA (микрофону HTTPS нужен, динамику — нет).
// Буферы планируются с небольшим запасом (JitterScheduler): TCP-доставка WebSocket
// не теряет пакеты, но приносит их пачками после задержек.

/** Частота downlink (PCMU 8 кГц), если событие её не назвало. */
const DEFAULT_SAMPLE_RATE = 8000;

/** G.711 μ-law → линейный int16 (ITU-T G.711, как audioop.ulaw2lin). */
export function mulawToPcm16(byte: number): number {
  const u = ~byte & 0xff;
  const exponent = (u >> 4) & 0x07;
  const mantissa = u & 0x0f;
  const magnitude = (((mantissa << 3) + 0x84) << exponent) - 0x84;
  return u & 0x80 ? 0 - magnitude : magnitude; // 0 - 0 = +0, не -0
}

/** Таблица декода: байт μ-law → отсчёт [-1, 1). */
export const MULAW_TABLE: Float32Array = (() => {
  const table = new Float32Array(256);
  for (let i = 0; i < 256; i++) table[i] = mulawToPcm16(i) / 32768;
  return table;
})();

export function decodeMulaw(bytes: Uint8Array): Float32Array {
  const out = new Float32Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = MULAW_TABLE[bytes[i]];
  return out;
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Линейная интерполяция в частоту контекста — когда браузер не берёт буфер 8 кГц. */
export function upsampleLinear(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to || input.length === 0) return input;
  const outLen = Math.max(1, Math.round((input.length * to) / from));
  const out = new Float32Array(outLen);
  const step = from / to;
  for (let i = 0; i < outLen; i++) {
    const pos = i * step;
    const j = Math.floor(pos);
    const frac = pos - j;
    const a = input[Math.min(j, input.length - 1)];
    const b = input[Math.min(j + 1, input.length - 1)];
    out[i] = a + (b - a) * frac;
  }
  return out;
}

export interface JitterOptions {
  /** Запас, с которым (пере)запускаем воспроизведение, с. */
  target: number;
  /** Предел накопленного запаса: сверх него пачку выбрасываем, догоняя живой звук, с. */
  max: number;
  /** Запас, ниже которого считаем, что опоздали, и перезапускаем с `target`, с. */
  min: number;
}

// 80 мс запаса: два события по 40 мс. Сервер шлёт пачки по 40 мс, поэтому меньший
// запас срывается от каждой задержки одного события; больший — лишняя задержка
// разговора. Потолок 250 мс: после затора TCP пачка старых кадров не растягивает
// задержку — лишнее выбрасывается, и звук возвращается к живому.
export const JITTER_DEFAULTS: JitterOptions = { target: 0.08, max: 0.25, min: 0.01 };

/** Расписание буферов: когда играть следующий кусок или «выбросить» (null). Чистая логика. */
export class JitterScheduler {
  private _next = 0;

  constructor(private readonly _opts: JitterOptions = JITTER_DEFAULTS) {}

  /** Кусок длительностью `duration` пришёл в момент `now` (время AudioContext). */
  public schedule(now: number, duration: number): number | null {
    const lead = this._next - now;
    if (lead < this._opts.min) {
      // Первый кусок, разрыв потока или опоздание — заново набираем запас.
      this._next = now + this._opts.target;
    } else if (lead > this._opts.max) {
      return null; // запас вырос после затора — догоняем живой звук
    }
    const at = this._next;
    this._next += duration;
    return at;
  }

  public reset(): void {
    this._next = 0;
  }

  /** Сколько звука уже запланировано вперёд от `now`, с (для диагностики). */
  public lead(now: number): number {
    return Math.max(0, this._next - now);
  }
}

/** Байт PCMU на кадр 20 мс при 8 кГц — единица счётчиков диагностики. */
const FRAME_BYTES = 160;

interface HaConn {
  // home-assistant-js-websocket: на каждом переподключении — НОВЫЙ WebSocket,
  // между разрывом и новым соединением — `undefined`.
  socket?: WebSocket;
  subscribeMessage: <T>(
    callback: (ev: T) => void,
    msg: Record<string, unknown>,
    options?: { resubscribe?: boolean },
  ) => Promise<() => Promise<void>>;
  addEventListener?: (ev: "ready", cb: () => void) => void;
  removeEventListener?: (ev: "ready", cb: () => void) => void;
}

/** Событие подписки: кусок голоса или конец разговора. */
export type DownlinkEvent =
  | { ended: true }
  | { codec: string; sample_rate?: number; frame_ms?: number; data: string };

/** Подписка, сделанная на конкретном сокете соединения. */
interface DownlinkSub {
  unsub: () => Promise<void>;
  socket: WebSocket;
}

/** Проигрывает голос гостя из WS-подписки. */
export class DownlinkPlayer {
  public active = false;
  public lastError = "";
  /** События для диагностики звонка (подписка, переподписка, AudioContext). */
  public onEvent?: (name: string) => void;
  // Счётчики диагностики, кадры по 20 мс: принято / запланировано / выброшено.
  private _rx = 0;
  private _played = 0;
  private _dropped = 0;

  private _muted = false;
  private _ac?: AudioContext;
  private _gain?: GainNode;
  private readonly _sched = new JitterScheduler();
  private readonly _sources = new Set<AudioBufferSourceNode>();
  private _nativeRate = true;
  // Подписка действительна только на сокете, где её сделали (как uplink, A-161):
  // разговор пережил переподключение → одна новая подписка на новом сокете.
  private _sub?: DownlinkSub;
  private _resubscribing?: Promise<void>;
  private _readyConn?: HaConn;
  // Единственный владелец запуска: stop() снимает метку, продолжение отменённого
  // запуска освобождает поздно полученную подписку; повторный start() во время
  // запуска возвращает тот же промис.
  private _run?: object;
  private _starting?: Promise<void>;

  constructor(
    private readonly _getConn: () => HaConn | undefined,
    private readonly _onChange: () => void = () => {},
  ) {}

  public get engaged(): boolean {
    return this.active || this._starting !== undefined;
  }

  /** Воспроизведение запрошено, но браузер не дал запустить звук без жеста. */
  public get blocked(): boolean {
    return this.engaged && this._ac?.state !== "running";
  }

  public get muted(): boolean {
    return this._muted;
  }

  /** Снимок для диагностики звонка: без содержимого звука. */
  public stats(): Record<string, unknown> {
    const ac = this._ac;
    return {
      sub: this._sub !== undefined,
      active: this.active,
      muted: this._muted,
      ctx: ac?.state ?? "none",
      buf_ms: ac ? Math.round(this._sched.lead(ac.currentTime) * 1000) : 0,
      rx: this._rx,
      played: this._played,
      dropped: this._dropped,
    };
  }

  public setMuted(muted: boolean): void {
    this._muted = muted;
    if (this._gain) this._gain.gain.value = muted ? 0 : 1;
  }

  /**
   * Вызывать синхронно в обработчике жеста («Ответить», CTA, «Звук»): создаёт или
   * будит AudioContext, пока у страницы есть активация. Вне жеста контекст может
   * остаться suspended — тогда `blocked` и карточка показывает CTA.
   */
  public prime(): void {
    const ac = this._ensureContext();
    if (ac && ac.state !== "running") {
      ac.resume().then(this._onChange, () => {
        this._emit("ctx_resume_err");
        this._onChange();
      });
    }
  }

  public start(): Promise<void> {
    if (this.active) return Promise.resolve();
    if (this._starting) return this._starting;
    const run = {};
    this._run = run;
    const starting = this._start(run).finally(() => {
      if (this._starting === starting) this._starting = undefined;
      this._onChange();
    });
    this._starting = starting;
    return starting;
  }

  public stop(): void {
    this._run = undefined;
    this._starting = undefined;
    this._resubscribing = undefined;
    this.active = false;
    this._dropSub();
    this._detachReady();
    this._silence();
    if (this._ac && this._ac.state === "running") {
      // Тишина между звонками: следующий ответ будит контекст в своём жесте.
      this._ac.suspend().catch(() => undefined);
    }
    this._onChange();
  }

  /** Карточку убрали со страницы: остановить и закрыть AudioContext. */
  public dispose(): void {
    this.stop();
    const ac = this._ac;
    this._ac = undefined;
    this._gain = undefined;
    if (ac) {
      ac.removeEventListener("statechange", this._onChange);
      ac.close().catch(() => undefined);
    }
  }

  private async _start(run: object): Promise<void> {
    this._rx = 0;
    this._played = 0;
    this._dropped = 0;
    const conn = this._getConn();
    if (!conn) {
      this._fail(run, "нет связи с Home Assistant");
      return;
    }
    // Без жеста (ответили на другом устройстве, страницу открыли позже) браузер
    // может не запустить звук — тогда `blocked`, тап по CTA вызовет prime().
    this.prime();
    // Слушаем `ready` до первой подписки: разрыв до её ответа — тоже часть разговора.
    this._attachReady(conn);
    let lost = false;
    try {
      await this._subscribe(conn, run);
    } catch (err) {
      if (!this._lostOrFail(run, err)) return;
      lost = true;
    }
    if (this._run !== run) return;
    if (!lost) this._emit("dl_sub");
    this.active = true;
    this.lastError = "";
    // Разрыв до ответа: hajs отклонил подписку и переподключится сам (`ready`).
    // Если сокет уже новый — `ready` прошёл раньше, подписываемся сразу.
    if (lost && conn.socket) this._onReady();
  }

  /**
   * Отказ подписки: разрыв соединения — разговор продолжается, ждём `ready`
   * (true); ответ сервера (`no_active_call` и др.) — плеер останавливается (false).
   */
  private _lostOrFail(run: object, err: unknown): boolean {
    this._emit(`dl_err_${errorCode(err)}`);
    if (isConnectionLost(err)) return true;
    this._fail(run, errorText(err));
    return false;
  }

  /** Подписаться на текущем сокете; отменённый запуск сразу отдаёт подписку назад. */
  private async _subscribe(conn: HaConn, run: object): Promise<void> {
    const unsub = await conn.subscribeMessage<DownlinkEvent>(
      (ev) => this._onEvent(ev, run),
      { type: "elektronny_gorod/intercom_downlink" },
      // Переподписку на новом сокете ведём сами — одна подписка на соединение.
      { resubscribe: false },
    );
    const socket = conn.socket;
    if (this._run !== run || !socket) {
      unsub().catch(() => undefined);
      return;
    }
    this._sub = { unsub, socket };
  }

  private _onEvent(ev: DownlinkEvent, run: object): void {
    if (this._run !== run) return;
    if ("ended" in ev) {
      this._emit("dl_ended");
      this.stop();
      return;
    }
    if (ev.codec !== "PCMU" || typeof ev.data !== "string") return;
    this._play(decodeMulaw(base64ToBytes(ev.data)), ev.sample_rate ?? DEFAULT_SAMPLE_RATE);
  }

  private _play(samples: Float32Array, rate: number): void {
    const ac = this._ac;
    const gain = this._gain;
    const frames = Math.round(samples.length / FRAME_BYTES);
    this._rx += frames;
    // Звук заблокирован — не копим: после тапа CTA играем с живого места.
    if (!ac || !gain || ac.state !== "running" || samples.length === 0) {
      this._dropped += frames;
      return;
    }
    const at = this._sched.schedule(ac.currentTime, samples.length / rate);
    if (at === null) {
      this._dropped += frames;
      return;
    }
    this._played += frames;
    const src = ac.createBufferSource();
    src.buffer = this._buffer(ac, samples, rate);
    src.connect(gain);
    src.onended = () => {
      this._sources.delete(src);
      src.disconnect();
    };
    this._sources.add(src);
    src.start(at);
  }

  private _buffer(ac: AudioContext, samples: Float32Array, rate: number): AudioBuffer {
    if (this._nativeRate) {
      try {
        const buf = ac.createBuffer(1, samples.length, rate);
        buf.getChannelData(0).set(samples);
        return buf;
      } catch {
        // Старый WebKit не создаёт буфер с частотой ниже 22,05 кГц.
        this._nativeRate = false;
      }
    }
    const up = upsampleLinear(samples, rate, ac.sampleRate);
    const buf = ac.createBuffer(1, up.length, ac.sampleRate);
    buf.getChannelData(0).set(up);
    return buf;
  }

  private _ensureContext(): AudioContext | undefined {
    if (this._ac) return this._ac;
    const Ctor = window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return undefined;
    const ac = new Ctor();
    const gain = ac.createGain();
    gain.gain.value = this._muted ? 0 : 1;
    gain.connect(ac.destination);
    ac.addEventListener("statechange", this._onChange);
    ac.addEventListener("statechange", () => this._emit(`ctx_${ac.state}`));
    this._ac = ac;
    this._gain = gain;
    return ac;
  }

  /** Соединение переподключилось: подписка прежнего сокета снята сервером. */
  private readonly _onReady = (): void => {
    const run = this._run;
    const conn = this._getConn();
    if (!run || !this.active || !conn?.socket || this._sub?.socket === conn.socket) return;
    if (this._resubscribing) return;
    this._sub = undefined; // мёртвая подписка старого сокета: снимать нечего
    this._sched.reset();
    this._emit("dl_resub");
    const pending = this._subscribe(conn, run)
      .then(() => this._emit("dl_sub"))
      .catch((err: unknown) => {
        this._lostOrFail(run, err); // разрыв — ждём следующий `ready`
      })
      .finally(() => {
        if (this._resubscribing === pending) this._resubscribing = undefined;
      });
    this._resubscribing = pending;
  };

  private _attachReady(conn: HaConn): void {
    if (this._readyConn === conn) return;
    this._detachReady();
    conn.addEventListener?.("ready", this._onReady);
    this._readyConn = conn;
  }

  private _detachReady(): void {
    this._readyConn?.removeEventListener?.("ready", this._onReady);
    this._readyConn = undefined;
  }

  private _dropSub(): void {
    const sub = this._sub;
    this._sub = undefined;
    // Подписку старого сокета сервер уже снял; живую — снимаем.
    if (sub && this._getConn()?.socket === sub.socket) sub.unsub().catch(() => undefined);
  }

  private _silence(): void {
    for (const src of this._sources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        /* ignore */
      }
    }
    this._sources.clear();
    this._sched.reset();
  }

  private _emit(name: string): void {
    try {
      this.onEvent?.(name);
    } catch {
      /* диагностика не мешает звуку */
    }
  }

  private _fail(run: object, msg: string): void {
    if (this._run !== run) return;
    this.lastError = msg;
    this.stop();
  }
}
