import { errorCode, errorText, isConnectionLost } from "../util/ha-ws.js";
import { DOWNLINK_COMMAND, type WsCommand } from "./ws-command.js";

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

  /**
   * Перенести расписание на часы другого AudioContext: уже запланированный запас
   * доигрывает прежний контекст, новые куски встают встык за ним.
   */
  public rebase(from: number, to: number): void {
    this._next = to + Math.max(0, this._next - from);
  }

  /** Следующий кусок — не раньше `at` (хвост, уже запланированный в том же контексте). */
  public floor(at: number): void {
    if (at > this._next) this._next = at;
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

/**
 * Куда играет голос гостя (A-163, ADR-0018 Revised 2026-12-09). `media` — свой
 * AudioContext, разбуженный в тапе «Принять» (как до A-163). `call` — пока микрофон
 * захвачен, голос гостя играет в отдельном AudioContext, созданном после захвата
 * с `latencyHint: "playback"`. Другие параметры вывода — чтобы Chromium открыл
 * новый поток, а не отдал уже открытый MEDIA-поток своего контекста: на Android
 * новый поток в режиме разговора получает канал разговора, и кнопки громкости
 * регулируют его (живой тест 2026-12-09). Без захвата `call` играет как `media`.
 */
export type GuestAudioRoute = "media" | "call";

/** Значение опции карточки `guest_audio_route`: `auto` выбирает канал по устройству. */
export type GuestAudioRouteOption = GuestAudioRoute | "auto";

/**
 * Канал голоса гостя по опции и User-Agent. `auto` — `call` на Android (кнопки громкости
 * регулируют голос гостя), `media` везде ещё: на iPhone `call` даёт очень тихий звук
 * (iOS отдаёт контекст, созданный после захвата микрофона, в тихий тракт разговора),
 * на macOS и Windows оба работают (живой тест 2026-12-09).
 */
export function resolveGuestAudioRoute(route: GuestAudioRouteOption, userAgent: string): GuestAudioRoute {
  if (route !== "auto") return route;
  return /Android/i.test(userAgent) ? "call" : "media";
}

/** Параметры вывода контекста голоса гостя в режиме `call` (см. GuestAudioRoute). */
export const CALL_LATENCY_HINT: AudioContextLatencyCategory = "playback";

/** Вывод голоса гостя: AudioContext, его gain и запланированные в нём куски. */
interface Output {
  ac: AudioContext;
  gain: GainNode;
  src: "own" | "call";
  /** `latencyHint`, с которым создан контекст. */
  hint: AudioContextLatencyCategory;
  /** Контекст создан, когда микрофон уже был захвачен. */
  afterCapture: boolean;
  sources: Set<AudioBufferSourceNode>;
  /** Конец последнего запланированного куска, по часам `ac` (0 — ничего не запланировано). */
  end: number;
}

/** мс из секунд AudioContext (`baseLatency`/`outputLatency`), если браузер их даёт. */
function ms(sec: number | undefined): number | undefined {
  return typeof sec === "number" && Number.isFinite(sec) ? Math.round(sec * 1000) : undefined;
}

/** Тип аудиосессии страницы (Safari/WKWebView 16.4+), иначе `undefined`. */
function audioSessionType(): string | undefined {
  try {
    const nav = typeof navigator === "undefined"
      ? undefined
      : (navigator as Navigator & { audioSession?: { type?: unknown } });
    const type = nav?.audioSession?.type;
    return typeof type === "string" ? type : undefined;
  } catch {
    return undefined;
  }
}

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
  private _route: GuestAudioRoute = "media";
  private _routeCfg: GuestAudioRouteOption = "media";
  // Свой контекст (будится в жесте) и контекст режима `call` (живёт, пока захват открыт).
  private _own?: Output;
  private _captureOpen = false;
  private _call?: Output;
  // Вывод, на часах которого сейчас расписание `_sched`.
  private _last?: Output;
  private readonly _sched = new JitterScheduler();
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
    private _command: WsCommand = DOWNLINK_COMMAND,
  ) {}

  /** Сменить WS-команду подписки (только вне `engaged`: живая подписка её не меняет). */
  public setCommand(command: WsCommand): void {
    this._command = command;
  }

  public get engaged(): boolean {
    return this.active || this._starting !== undefined;
  }

  /** Воспроизведение запрошено, но браузер не дал запустить звук без жеста. */
  public get blocked(): boolean {
    return this.engaged && this._output()?.ac.state !== "running";
  }

  public get route(): GuestAudioRoute {
    return this._route;
  }

  public get muted(): boolean {
    return this._muted;
  }

  /** Снимок для диагностики звонка: без содержимого звука. */
  public stats(): Record<string, unknown> {
    const out = this._output();
    const ac = out?.ac;
    const clock = (this._last ?? out)?.ac;
    return {
      sub: this._sub !== undefined,
      active: this.active,
      muted: this._muted,
      ctx: ac?.state ?? "none",
      buf_ms: clock ? Math.round(this._sched.lead(clock.currentTime) * 1000) : 0,
      rx: this._rx,
      played: this._played,
      dropped: this._dropped,
      // A-163: какой вывод играет голос гостя — для живой проверки кнопок громкости.
      route: this._route,
      route_cfg: this._routeCfg,
      ctx_src: out?.src ?? "none",
      after_capture: out?.afterCapture ?? false,
      latency_hint: out?.hint,
      ctx_rate: ac?.sampleRate,
      base_ms: ms(ac?.baseLatency),
      out_ms: ms(ac?.outputLatency),
      as_type: audioSessionType(),
    };
  }

  public setMuted(muted: boolean): void {
    this._muted = muted;
    for (const out of [this._own, this._call]) if (out) out.gain.gain.value = muted ? 0 : 1;
  }

  /** Опция карточки `guest_audio_route`; смена посреди разговора — со следующего куска. */
  public setRoute(route: GuestAudioRoute, configured: GuestAudioRouteOption = route): void {
    this._route = route;
    this._routeCfg = configured;
    this._syncCall();
  }

  /**
   * Захват микрофона открыт (getUserMedia вернул живую дорожку) или закрывается.
   * В режиме `call` открытие создаёт контекст голоса гостя, закрытие — закрывает
   * его: следующий кусок играет в своём контексте.
   */
  public setCapture(open: boolean): void {
    if (this._captureOpen === open) return;
    this._captureOpen = open;
    this._syncCall();
    this._onChange();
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
      this._syncCall(); // запуск не удался — контекст `call` не нужен
      this._onChange();
    });
    this._starting = starting;
    this._syncCall(); // захват уже открыт (карточку вернули посреди разговора)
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
    this._syncCall(); // разговор кончился — контекст `call` закрывается
    const own = this._own?.ac;
    if (own && own.state === "running") {
      // Тишина между звонками: следующий ответ будит контекст в своём жесте.
      own.suspend().catch(() => undefined);
    }
    this._onChange();
  }

  /** Карточку убрали со страницы: остановить и закрыть AudioContext. */
  public dispose(): void {
    this.stop();
    const ac = this._own?.ac;
    this._own = undefined;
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
      this._command,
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
    const out = this._output();
    const frames = Math.round(samples.length / FRAME_BYTES);
    this._rx += frames;
    // Звук заблокирован — не копим: после тапа CTA играем с живого места.
    if (!out || out.ac.state !== "running" || samples.length === 0) {
      this._dropped += frames;
      return;
    }
    if (out !== this._last) this._moveTo(out);
    const ac = out.ac;
    const duration = samples.length / rate;
    const at = this._sched.schedule(ac.currentTime, duration);
    if (at === null) {
      this._dropped += frames;
      return;
    }
    this._played += frames;
    out.end = Math.max(out.end, at + duration);
    const src = ac.createBufferSource();
    src.buffer = this._buffer(ac, samples, rate);
    src.connect(out.gain);
    src.onended = () => {
      out.sources.delete(src);
      src.disconnect();
    };
    out.sources.add(src);
    src.start(at);
  }

  /**
   * Вывод голоса гостя сейчас: контекст `call`, пока он есть и идёт; иначе (режим
   * `media`, микрофона нет, не запустился, выключен, контекст ещё не запущен) — свой.
   */
  private _output(): Output | undefined {
    if (this._call && this._call.ac.state === "running") return this._call;
    return this._own;
  }

  /** Контекст `call` нужен, пока идёт разговор в режиме `call` с открытым захватом. */
  private _syncCall(): void {
    const want = this._route === "call" && this._captureOpen && this.engaged;
    if (want && !this._call) this._openCall();
    else if (!want && this._call) this._closeCall();
  }

  private _openCall(): void {
    const Ctor = window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ac = new Ctor({ latencyHint: CALL_LATENCY_HINT });
    ac.addEventListener("statechange", () => this._emit(`call_ctx_${ac.state}`));
    this._call = this._makeOutput(ac, "call", CALL_LATENCY_HINT, true);
  }

  /** Захват закрыт: заглушить куски в контексте `call` и закрыть его. */
  private _closeCall(): void {
    const out = this._call;
    if (!out) return;
    this._call = undefined;
    this._silenceOutput(out);
    out.ac.close().catch(() => undefined);
    if (this._last === out) {
      // Запас в контексте `call` заглушён — следующий кусок заново набирает target
      // (не раньше хвоста своего контекста, см. _moveTo).
      this._last = undefined;
      this._sched.reset();
      this._emit("dl_out_own");
    }
  }

  /**
   * Расписание переходит на другой вывод: живой прежний доигрывает свой запас, а
   * новые куски встают и за ним, и за хвостом, ещё запланированным в самом `next`
   * (свой контекст доигрывает, когда микрофон выключили сразу после перехода).
   */
  private _moveTo(next: Output): void {
    const prev = this._last;
    this._last = next;
    if (prev) {
      if (prev.ac.state === "running") this._sched.rebase(prev.ac.currentTime, next.ac.currentTime);
      else this._sched.reset();
      this._emit(`dl_out_${next.src}`);
    }
    this._sched.floor(next.end);
  }

  private _makeOutput(
    ac: AudioContext,
    src: Output["src"],
    hint: AudioContextLatencyCategory,
    afterCapture: boolean,
  ): Output {
    const gain = ac.createGain();
    gain.gain.value = this._muted ? 0 : 1;
    gain.connect(ac.destination);
    return { ac, gain, src, hint, afterCapture, sources: new Set(), end: 0 };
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
    if (this._own) return this._own.ac;
    const Ctor = window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return undefined;
    const ac = new Ctor();
    // Без опций — как до A-163; `interactive` — значение latencyHint по умолчанию.
    this._own = this._makeOutput(ac, "own", "interactive", this._captureOpen);
    ac.addEventListener("statechange", this._onChange);
    ac.addEventListener("statechange", () => this._emit(`ctx_${ac.state}`));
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
    for (const out of [this._own, this._call]) if (out) this._silenceOutput(out);
    this._last = undefined;
    this._sched.reset();
  }

  private _silenceOutput(out: Output): void {
    for (const src of out.sources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        /* ignore */
      }
    }
    out.sources.clear();
    out.end = 0;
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
