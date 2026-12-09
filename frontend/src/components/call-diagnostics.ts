// Диагностика звонка в журнал HA (ADR-0018, приёмка A-162): пока идёт вызов, карточка
// каждые 2 с и на ключевых событиях пишет компактный снимок через сервис
// `system_log.write` (level info, logger `custom_components.elektronny_gorod.card`).
// В снимке нет IP-адресов, портов, URL, токенов и идентификаторов: собираются только
// состояния и счётчики, а итог дополнительно проходит scrub(). Отключается опцией
// карточки `diagnostics: false`.

/** Logger, под которым снимки попадают в журнал HA. */
export const DIAG_LOGGER = "custom_components.elektronny_gorod.card";
/** Префикс строки журнала — по нему снимки ищутся grep-ом. */
export const DIAG_PREFIX = "eg-card diag ";

export interface DiagOptions {
  /** Период снимков, мс. */
  intervalMs: number;
  /** Минимальный зазор между записями: события чаще копятся в одну запись, мс. */
  minGapMs: number;
}

// 2 с — шаг, на котором видно, как плеер переключается между HLS и WebRTC и
// когда пошёл звук; 0,5 с между записями — не больше двух строк в секунду даже
// при пачке событий (pause/play/waiting).
export const DIAG_DEFAULTS: DiagOptions = { intervalMs: 2000, minGapMs: 500 };
/** Предел событий, копящихся до следующей записи. */
const MAX_PENDING = 20;

// ---- сбор: чистые функции (юнит-тест) ----

/** Платформа/браузер/WebView кратко, без полной строки User-Agent. */
export function uaSummary(ua: string): string {
  const platform = /Android/i.test(ua)
    ? "android"
    : /iPhone|iPad|iPod/i.test(ua)
      ? "ios"
      : /Macintosh|Mac OS X/i.test(ua)
        ? "mac"
        : /Windows/i.test(ua)
          ? "windows"
          : /Linux|X11/i.test(ua)
            ? "linux"
            : "other";
  const browser = /Edg\//.test(ua)
    ? `edge${major(ua, /Edg\/(\d+)/)}`
    : /Firefox\//.test(ua)
      ? `firefox${major(ua, /Firefox\/(\d+)/)}`
      : /Chrome\//.test(ua)
        ? `chrome${major(ua, /Chrome\/(\d+)/)}`
        : /Safari\//.test(ua) || /AppleWebKit/.test(ua)
          ? `safari${major(ua, /Version\/(\d+)/)}`
          : "other";
  const parts = [platform, browser];
  if (/; wv\)/.test(ua) || (/iPhone|iPad/.test(ua) && !/Safari\//.test(ua))) parts.push("webview");
  if (/Home ?Assistant/i.test(ua)) parts.push("ha-app");
  return parts.join("/");
}

function major(ua: string, re: RegExp): string {
  return re.exec(ua)?.[1] ?? "";
}

type StatLike = Record<string, unknown>;

/**
 * Сводка WebRTC getStats без адресов: состояние выбранной пары кандидатов (тип
 * host/srflx/prflx/relay и протокол), входящие видео и звук. Поля address/ip/port/
 * url кандидатов не читаются.
 */
export function summarizeRtcStats(report: Iterable<StatLike>): Record<string, unknown> {
  const byId = new Map<string, StatLike>();
  const all: StatLike[] = [];
  for (const s of report) {
    all.push(s);
    if (typeof s.id === "string") byId.set(s.id, s);
  }
  const transport = all.find((s) => s.type === "transport" && typeof s.selectedCandidatePairId === "string");
  const pair = (transport && byId.get(transport.selectedCandidatePairId as string))
    ?? all.find((s) => s.type === "candidate-pair" && (s.selected === true || (s.nominated === true && s.state === "succeeded")));
  const out: Record<string, unknown> = {};
  if (pair) {
    const local = byId.get(pair.localCandidateId as string);
    const remote = byId.get(pair.remoteCandidateId as string);
    out.pair = {
      state: pair.state,
      local: candidateKind(local),
      remote: candidateKind(remote),
      rtt_ms: typeof pair.currentRoundTripTime === "number" ? Math.round(pair.currentRoundTripTime * 1000) : undefined,
    };
  }
  for (const s of all) {
    if (s.type !== "inbound-rtp") continue;
    const kind = s.kind ?? s.mediaType;
    if (kind === "video") {
      out.in_video = pick(s, ["bytesReceived", "packetsReceived", "packetsLost", "framesReceived", "framesDecoded", "framesDropped", "keyFramesDecoded", "pliCount", "nackCount", "freezeCount"]);
    } else if (kind === "audio") {
      out.in_audio = pick(s, ["bytesReceived", "packetsReceived", "packetsLost"]);
    }
  }
  return out;
}

function candidateKind(c: StatLike | undefined): string | undefined {
  if (!c) return undefined;
  const type = typeof c.candidateType === "string" ? c.candidateType : "?";
  const proto = typeof c.protocol === "string" ? c.protocol : "?";
  const relay = typeof c.relayProtocol === "string" ? `/${c.relayProtocol}` : "";
  return `${type}/${proto}${relay}`;
}

function pick(s: StatLike, keys: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of keys) if (typeof s[k] === "number") out[k] = s[k] as number;
  return out;
}

/** Ключи, которые в снимок не попадают ни на каком уровне вложенности. */
const FORBIDDEN_KEY = /(^|_)(address|ip|port|url|token|candidate|place|account|call_?id|entity)/i;
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;
const IPV6 = /\b[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}\b/i;

/** Последняя защита: убрать запрещённые ключи и строки, похожие на адреса. */
export function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEY.test(k) || v === undefined) continue;
      out[k] = scrub(v);
    }
    return out;
  }
  if (typeof value === "string" && (IPV4.test(value) || IPV6.test(value) || /:\/\//.test(value))) return "[scrubbed]";
  return value;
}

/** Элементы под корнем, включая открытые shadow root вложенных компонентов. */
export function findDeep(root: ParentNode, selector: string): Element[] {
  const out: Element[] = [...root.querySelectorAll(selector)];
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) out.push(...findDeep(el.shadowRoot, selector));
  }
  return out;
}

const PLAYER_KINDS: [string, string][] = [
  ["ha-web-rtc-player", "webrtc"],
  ["ha-hls-player", "hls"],
  ["webrtc-camera", "webrtc-camera"],
];

/** Какие плееры сейчас в DOM (по тегам; поля компонентов HA не читаются). */
export function streamKinds(root: ParentNode): string[] {
  return PLAYER_KINDS.filter(([tag]) => findDeep(root, tag).length > 0).map(([, kind]) => kind);
}

/** Чей это `<video>`: тег хоста его shadow root (webrtc/hls/...). */
export function videoOwner(v: Element): string {
  const host = (v.getRootNode() as ShadowRoot).host;
  const tag = host?.localName ?? "?";
  return PLAYER_KINDS.find(([t]) => t === tag)?.[1] ?? tag;
}

/** Состояние `<video>` без src и адресов. */
export function videoDiag(v: HTMLVideoElement): Record<string, unknown> {
  const q = typeof v.getVideoPlaybackQuality === "function" ? v.getVideoPlaybackQuality() : undefined;
  return {
    by: videoOwner(v),
    paused: v.paused,
    muted: v.muted,
    rs: v.readyState,
    ct: Math.round((v.currentTime || 0) * 10) / 10,
    frames: q?.totalVideoFrames,
    dropped: q?.droppedVideoFrames,
    w: v.videoWidth || undefined,
    h: v.videoHeight || undefined,
  };
}

// ---- WebRTC: какой RTCPeerConnection принадлежит видео ----

const PC_REGISTRY = "__egCallPeerConnections";

type PcRegistry = Set<WeakRef<RTCPeerConnection>>;

/**
 * Запомнить RTCPeerConnection, которые страница создаёт дальше: глобальный
 * конструктор заменяется подклассом исходного (`instanceof` исходного сохраняется,
 * медиаметоды не переопределены). Плеер HA свой peer connection не отдаёт, а связать
 * его с `<video>` можно только по общим трекам — без полей компонентов HA. Ставится
 * один раз на страницу при первой карточке с включённой диагностикой и живёт до
 * перезагрузки страницы: снимать общий хук нельзя, пока им могут пользоваться
 * другие карточки и чужие обёртки. Сам он ничего не отправляет — только WeakRef.
 */
export function installPeerConnectionTracker(win: Window = window): void {
  const w = win as unknown as Record<string, unknown>;
  const Orig = w.RTCPeerConnection as (new (...args: unknown[]) => RTCPeerConnection) | undefined;
  if (w[PC_REGISTRY] || typeof Orig !== "function" || typeof WeakRef !== "function") return;
  const registry: PcRegistry = new Set();
  const Tracked = class RTCPeerConnection extends Orig {
    constructor(...args: unknown[]) {
      super(...args);
      registry.add(new WeakRef(this));
    }
  };
  w.RTCPeerConnection = Tracked;
  w[PC_REGISTRY] = registry;
}

/** Peer connection, чьи входящие треки показывает это видео, иначе undefined. */
export function peerConnectionFor(video: { srcObject?: unknown }, win: Window = window): RTCPeerConnection | undefined {
  const registry = (win as unknown as Record<string, unknown>)[PC_REGISTRY] as PcRegistry | undefined;
  const stream = video.srcObject as { getTracks?: () => unknown[] } | null | undefined;
  if (!registry || !stream || typeof stream.getTracks !== "function") return undefined;
  const tracks = new Set(stream.getTracks());
  for (const ref of registry) {
    const pc = ref.deref();
    if (!pc || pc.connectionState === "closed") {
      registry.delete(ref);
      continue;
    }
    if (pc.getReceivers().some((r) => tracks.has(r.track))) return pc;
  }
  return undefined;
}

// ---- репортёр ----

/**
 * Пишет снимки, пока идёт звонок: раз в `intervalMs` и на событиях. События чаще
 * `minGapMs` копятся и уходят одной записью. Ошибки сбора и отправки глотаются —
 * диагностика не мешает звонку.
 */
export class CallDiagnostics {
  private _timer?: ReturnType<typeof setInterval>;
  private _flushTimer?: ReturnType<typeof setTimeout>;
  private _pending: string[] = [];
  private _lastSent = Number.NEGATIVE_INFINITY;
  private _seq = 0;
  private _t0 = 0;
  // Эпоха записи: cancel() её меняет, и снимок, собиравшийся до отмены, не уходит.
  private _epoch = 0;
  // Записи идут строго по очереди: снимок, ждущий getStats, не обгонит следующий,
  // и последняя запись `stop()` остаётся последней в журнале.
  private _chain: Promise<void> = Promise.resolve();

  constructor(
    private readonly _collect: () => Promise<Record<string, unknown>> | Record<string, unknown>,
    private readonly _send: (message: string) => Promise<unknown> | void,
    private readonly _opts: DiagOptions = DIAG_DEFAULTS,
    private readonly _now: () => number = () => Date.now(),
  ) {}

  public get running(): boolean {
    return this._timer !== undefined;
  }

  public start(event = "start"): void {
    if (this.running) {
      this.event(event);
      return;
    }
    this._t0 = this._now();
    this._seq = 0;
    this._lastSent = Number.NEGATIVE_INFINITY;
    this._timer = setInterval(() => this._tick(), this._opts.intervalMs);
    this.event(event);
  }

  public event(name: string): void {
    if (!this.running) return;
    if (this._pending[this._pending.length - 1] !== name && this._pending.length < MAX_PENDING) {
      this._pending.push(name);
    }
    const wait = this._lastSent + this._opts.minGapMs - this._now();
    if (wait <= 0) {
      this._flush();
    } else if (!this._flushTimer) {
      this._flushTimer = setTimeout(() => {
        this._flushTimer = undefined;
        this._flush();
      }, wait);
    }
  }

  /** Последний снимок с событием и выключение. */
  public stop(event = "stop"): void {
    if (!this.running) return;
    clearInterval(this._timer);
    this._timer = undefined;
    if (this._flushTimer) clearTimeout(this._flushTimer);
    this._flushTimer = undefined;
    this._pending.push(event);
    this._flush();
  }

  /** Выключить без последнего снимка: опцию `diagnostics` сняли посреди звонка. */
  public cancel(): void {
    if (this._timer) clearInterval(this._timer);
    this._timer = undefined;
    if (this._flushTimer) clearTimeout(this._flushTimer);
    this._flushTimer = undefined;
    this._pending = [];
    this._epoch++;
  }

  private _tick(): void {
    if (this._now() - this._lastSent < this._opts.minGapMs) return;
    this._flush();
  }

  private _flush(): void {
    // Пакет событий мог ждать своего срока, а его уже отправил тик или stop().
    if (this._flushTimer) clearTimeout(this._flushTimer);
    this._flushTimer = undefined;
    const events = this._pending;
    this._pending = [];
    this._lastSent = this._now();
    const seq = ++this._seq;
    const t = (this._lastSent - this._t0) / 1000;
    const epoch = this._epoch; // запись принадлежит эпохе, в которой её поставили в очередь
    this._chain = this._chain.then(() => this._emit(events, seq, t, epoch));
  }

  private async _emit(events: string[], seq: number, t: number, epoch: number): Promise<void> {
    if (epoch !== this._epoch) return;
    let data: Record<string, unknown>;
    try {
      data = await this._collect();
    } catch {
      data = { collect_error: true };
    }
    if (epoch !== this._epoch) return;
    const snapshot = scrub({ seq, t: Math.round(t * 10) / 10, ev: events, ...data });
    try {
      await this._send(DIAG_PREFIX + JSON.stringify(snapshot));
    } catch {
      /* нет связи с HA — снимок теряется, звонок важнее */
    }
  }
}
