// eg-intercom-call-card — экран входящего вызова и разговора с домофоном «Электронный
// город» (Lit+TS). Одна карточка на ВСЕ домофоны: показывает активный вызов (любой из
// списка) или единую заглушку «Нет вызова» в простое. Облик нативный HA (theme-токены,
// mdi, M3, a11y). Состояние — по sensor.*_call_state. Вёрстка — по production-макетам
// (pencil/design.pen), см. call-card-ux-production.md + plan-call-card-reverstka.md.
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import "./eg-event-history-card.js";
import "./eg-intercom-test-call-card.js";
import { type ActionKind, type CallPhase, type CallView, deriveView, toPhase } from "./state-machine.js";
import { pickCameraEntity } from "./components/call-video.js";
import { type StageState, mountsPlayer, resolveStageState } from "./components/call-stage.js";
import "./components/call-stage.js";
import "./components/open-control.js";
import "./components/eg-icon.js";
import {
  MicController,
  type MicBannerReason,
  type MicPermission,
  micBannerReason,
  shouldAutoStartMic,
} from "./components/mic-controller.js";
import { DownlinkPlayer, resolveGuestAudioRoute, type GuestAudioRouteOption } from "./components/downlink-player.js";
import {
  CallDiagnostics,
  DIAG_LOGGER,
  installPeerConnectionTracker,
  peerConnectionFor,
  streamKinds,
  summarizeRtcStats,
  uaSummary,
  videoDiag,
  videoOwner,
} from "./components/call-diagnostics.js";
import { findVideos } from "./components/call-video.js";
import { isCoarsePointer, type OpenAction, resolveOpenAction } from "./util/open-action.js";
import { egTokens, statusColor } from "./theme/tokens.js";
import { type Lang, langOf, t } from "./i18n.js";
import { TEST_CALL_GUEST_EVENT, TEST_CALL_GUEST_PENDING, testCallGuest } from "./util/test-call-guest.js";

interface HassLike {
  states: Record<string, { state: string; attributes: Record<string, unknown> }>;
  connection?: unknown;
  callService: (domain: string, service: string, data?: Record<string, unknown>) => Promise<unknown>;
  locale?: { language?: string };
  language?: string;
}

interface DoorbellCfg {
  call_state: string;
  doorbell_camera?: string;
  lock?: string;
  name?: string;
  address?: string;
}

interface CardConfig {
  /** Камера активного вызова (видео+звук гостя), общая для всех домофонов. */
  camera?: string;
  /** Список домофонов; карточка показывает активный вызов любого из них. */
  doorbells?: DoorbellCfg[];
  // legacy: один домофон через поля верхнего уровня
  call_state?: string;
  doorbell_camera?: string;
  lock?: string;
  name?: string;
  address?: string;
  open_action?: string;
  mic?: boolean;
  mic_autostart?: boolean;
  timer?: "auto" | "stopwatch" | "off";
  idle_text?: string;
  /** "compact" — одна строка (мини-превью + имя/статус + быстрые кнопки). */
  layout?: "compact" | "full";
  /** Снимки звонка в журнал HA (по умолчанию включено; `false` — выключить). */
  diagnostics?: boolean;
  /**
   * Канал голоса гостя (A-163): `call` — при включённом микрофоне голос играет в канале
   * разговора, которым управляют кнопки громкости; `media` — как медиа. По умолчанию
   * `auto`: `call` на Android, `media` на остальных устройствах.
   */
  guest_audio_route?: GuestAudioRouteOption;
}

const GUEST_AUDIO_ROUTES: readonly GuestAudioRouteOption[] = ["auto", "media", "call"];

interface HaConnEvents {
  addEventListener?: (ev: string, cb: () => void) => void;
  removeEventListener?: (ev: string, cb: () => void) => void;
}

/** Ждать getStats не дольше, мс: снимок не должен застревать. */
const DIAG_STATS_TIMEOUT_MS = 500;
/** События `<video>`, которые пишутся в диагностику звонка. */
const DIAG_VIDEO_EVENTS = ["pause", "playing", "waiting", "stalled", "error", "emptied"];

type OpenStatus = "idle" | "opening" | "opened" | "error";

/** Фазы, при которых вызов «активен» и карточка показывает экран (не idle). */
const LIVE_PHASES: ReadonlySet<CallPhase> = new Set(["ringing", "connecting", "active", "error"]);

const DISMISS_MS = 6000;
const OPEN_RESET_MS = 3000;
/** Окно ответа на входящий (домофон отменяет вызов ~через 30с). Domain-timing — локально. */
const ANSWER_WINDOW_MS = 30000;
/** Сколько держать экран «Вызов завершён» после завершения, мс. */
const ENDED_MS = 2500;

@customElement("eg-intercom-call-card")
export class EgIntercomCallCard extends LitElement {
  @property({ attribute: false }) public hass?: HassLike;

  @state() private _config: CardConfig = {};
  /** Голос гостя выключен пользователем (кнопка «Звук»); видео всегда без звука. */
  @state() private _muted = false;
  /** Браузер не дал запустить голос гостя без жеста (ответ не отсюда) → CTA/тап будят. */
  @state() private _audioBlocked = false;
  /** Компактный превью: видео реально идёт (сторож eg-call-video). */
  @state() private _compactVideoLive = false;
  @state() private _micActive = false;
  @state() private _micPerm: MicPermission = "unknown";
  @state() private _openStatus: OpenStatus = "idle";
  @state() private _now = Date.now();
  /** Момент начала звонка (для окна ответа на ringing). */
  @state() private _ringingSince = 0;
  /** call_state-сущности, чей error уже «погашен» по таймеру (показываем idle). */
  @state() private _errDismissed = new Set<string>();
  /** Домофон, чей экран «Вызов завершён» держим (пусто = нет). */
  @state() private _endedEntity = "";
  /** Замороженная длительность завершённого вызова «MM:SS». */
  @state() private _endedDuration = "";

  private _doorbells: DoorbellCfg[] = [];
  private _openAction: OpenAction = "hold";
  private _prevKey = ""; // "<call_state>|<phase>" активного домофона — для детекта переходов
  /** Карточку отсоединяли: при возврате согласовать звук, таймеры и диагностику с фазой. */
  private _detached = false;
  /** Звук и микрофон сняты, потому что вкладка — гость; при уходе гостя их надо вернуть. */
  private _guestHeld = false;
  /** Поколение входа в разговор: выход из него и отсоединение отменяют продолжение `_enterActive`. */
  private _activeGen = 0;
  private _tick?: number;
  private _errHide?: number;
  private _openReset?: number;
  private _endedHide?: number;
  private _prevPhases = new Map<string, CallPhase>();
  private readonly _mic = new MicController(
    () => this.hass?.connection as never,
    () => {
      this._micActive = this._mic.engaged;
      this.requestUpdate();
    },
  );
  // Диагностика звонка (ADR-0018): снимки в журнал HA, пока идёт вызов.
  private readonly _diag = new CallDiagnostics(
    () => this._collectDiag(),
    (message) => this.hass?.callService("system_log", "write", { message, level: "info", logger: DIAG_LOGGER }),
  );
  private readonly _diagVideos = new WeakSet<HTMLVideoElement>();
  private _diagConn?: HaConnEvents;
  // Голос гостя по HA-WS (ADR-0018): не зависит от видеоплеера.
  private readonly _downlink = new DownlinkPlayer(
    () => this.hass?.connection as never,
    () => {
      this._audioBlocked = this._downlink.blocked;
      this.requestUpdate();
    },
  );

  constructor() {
    super();
    // Захват микрофона открыт/закрыт — плеер голоса гостя знает об этом всегда
    // (диагностика `after_capture`), а отдельный контекст создаёт только в `call`.
    this._mic.onCapture = (open) => this._downlink.setCapture(open);
  }

  public setConfig(config: CardConfig): void {
    const list = config?.doorbells
      ?? (config?.call_state
        ? [{ call_state: config.call_state, doorbell_camera: config.doorbell_camera, lock: config.lock, name: config.name, address: config.address }]
        : []);
    if (!list.length || list.some((d) => !d.call_state)) {
      throw new Error("eg-intercom-call-card: укажите 'doorbells' (с call_state) или 'call_state'");
    }
    const route = config.guest_audio_route ?? "auto";
    if (!GUEST_AUDIO_ROUTES.includes(route)) {
      throw new Error("eg-intercom-call-card: guest_audio_route — 'auto', 'media' или 'call'");
    }
    this._config = config;
    this._doorbells = list;
    this._downlink.setRoute(resolveGuestAudioRoute(route, typeof navigator === "undefined" ? "" : navigator.userAgent), route);
    if (config.diagnostics === false) {
      // Выключили посреди звонка — запись прекращается сразу, без последнего снимка.
      this._diagStop("", false);
    } else if (typeof window !== "undefined") {
      installPeerConnectionTracker();
    }
    this._openAction = resolveOpenAction(config.open_action, isCoarsePointer());
  }

  public getCardSize(): number {
    return 8;
  }

  public static getStubConfig(): CardConfig {
    return { camera: "", doorbells: [{ call_state: "", doorbell_camera: "", lock: "" }] };
  }

  /**
   * HA (`hui-card`, `hui-conditional-base`) скрывает карточку `removeChild` и
   * показывает тот же элемент `appendChild`. На отсоединении звук, микрофон и
   * диагностика снимаются; на возврате — поднимаются заново по текущей фазе.
   */
  public override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener(TEST_CALL_GUEST_EVENT, this._onGuestFlag);
    if (!this._detached) return;
    this._detached = false;
    if (this._endedEntity) this._clearEnded(); // таймер удержания «завершён» снят при уходе
    this._prevKey = "";
    this._syncPhase(true);
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener(TEST_CALL_GUEST_EVENT, this._onGuestFlag);
    this._detached = true;
    this._activeGen++; // недождавшийся вход в разговор не запустит микрофон у снятой карточки
    this._diagStop("card_removed");
    this._mic.stop();
    this._downlink.dispose();
    this._stopTick();
    if (this._errHide) clearTimeout(this._errHide);
    if (this._openReset) clearTimeout(this._openReset);
    if (this._endedHide) clearTimeout(this._endedHide);
  }

  /** Учебный вызов: атрибут `test` сенсора активного домофона. */
  private get _isTestCall(): boolean {
    const a = this._active;
    return !!a && this.hass?.states[a.call_state]?.attributes?.["test"] === true;
  }

  /**
   * Эта вкладка — гость учебного вызова: флаг окна `pending` (id ещё не известен) или равен
   * `call_id` активного учебного вызова. Устаревший id прошлого вызова вкладку гостем не делает.
   */
  private get _isGuestTab(): boolean {
    if (!this._isTestCall) return false;
    const flag = testCallGuest();
    if (flag === undefined) return false;
    const a = this._active;
    const id = a ? this.hass?.states[a.call_state]?.attributes?.["call_id"] : undefined;
    return flag === TEST_CALL_GUEST_PENDING || flag === id;
  }

  /** Данные сервисов answer/hangup: `call_id` несёт только учебный вызов. */
  private _callServiceData(): Record<string, unknown> | undefined {
    if (!this._isTestCall) return undefined;
    const a = this._active;
    const id = a ? this.hass?.states[a.call_state]?.attributes?.["call_id"] : undefined;
    return typeof id === "string" ? { call_id: id } : undefined;
  }

  /** Флаг гостя сменился: если вкладка стала гостем посреди разговора — снять звук и микрофон. */
  private _onGuestFlag = (): void => {
    if (this._phase === "active") {
      if (this._isGuestTab) {
        this._guestHeld = true;
        this._activeGen++;
        this._mic.stop();
        this._downlink.stop();
      } else if (this._guestHeld && !this._detached) {
        // Гость ушёл (отказ «занято», отбой), а разговор идёт: вернуть звук и микрофон жителя.
        this._guestHeld = false;
        void this._enterActive(true);
      }
    }
    this.requestUpdate();
  };

  private _phaseOf(d: DoorbellCfg): CallPhase {
    const st = this.hass?.states[d.call_state]?.state;
    return toPhase(st);
  }

  /** Активный домофон: живой (ringing/connecting/active/error) или удерживаемый «завершён». */
  private get _active(): DoorbellCfg | undefined {
    const live = this._doorbells.find(
      (d) => LIVE_PHASES.has(this._phaseOf(d)) && !this._errDismissed.has(d.call_state),
    );
    if (live) return live;
    if (this._endedEntity) return this._doorbells.find((d) => d.call_state === this._endedEntity);
    return undefined;
  }

  private get _phase(): CallPhase {
    const a = this._active;
    if (!a) return "idle";
    const real = this._phaseOf(a);
    if (LIVE_PHASES.has(real)) return real;
    return a.call_state === this._endedEntity ? "ended" : "idle";
  }

  /** Имя домофона (короткое): config name → атрибут intercom_name → дефолт. */
  private get _intercomName(): string {
    const a = this._active;
    if (a?.name) return a.name;
    const attrs = a ? this.hass?.states[a.call_state]?.attributes : undefined;
    const fromAttr = attrs?.["intercom_name"];
    const full = typeof fromAttr === "string" ? fromAttr.replace(/\s+/g, " ").trim() : "";
    return full || this._config.name || t(this._lang).nameFallback;
  }

  /** Адрес (вторая строка шапки) — из конфига домофона/карты; иначе скрыт. */
  private get _address(): string {
    return this._active?.address ?? this._config.address ?? "";
  }

  /** Язык карточки (ru/en) по hass.locale. */
  private get _lang(): Lang {
    return langOf(this.hass);
  }

  private get _startedAtMs(): number | undefined {
    const a = this._active;
    const v = a ? this.hass?.states[a.call_state]?.attributes?.["started_at"] : undefined;
    if (typeof v !== "string") return undefined;
    const t = Date.parse(v);
    return Number.isNaN(t) ? undefined : t;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("hass")) return;
    for (const d of this._doorbells) {
      const ph = this._phaseOf(d);
      const prev = this._prevPhases.get(d.call_state);
      this._prevPhases.set(d.call_state, ph);
      // снять «погашенный error» с домофонов, которые уже вышли из error
      if (this._errDismissed.has(d.call_state) && ph !== "error") {
        this._errDismissed.delete(d.call_state);
      }
      // живой звонок → ended: подержать экран «Вызов завершён» (скрытой карточке — незачем)
      if (ph === "ended" && prev !== undefined && LIVE_PHASES.has(prev) && prev !== "error" && !this._detached) {
        this._enterEnded(d);
      }
      // удерживаемый ended снова ожил → снять удержание
      if (this._endedEntity === d.call_state && LIVE_PHASES.has(ph)) {
        this._clearEnded();
      }
    }
    // Скрытой карточке HA (`hui-card`) продолжает присваивать hass. Переходы фаз
    // ресурсов у неё не поднимают: звук, микрофон, таймеры и диагностику согласует
    // connectedCallback по фазе на момент показа.
    if (!this._detached) this._syncPhase(false);
  }

  /** Фаза сменилась (или карточку вернули, `resume`) — согласовать звук и таймеры. */
  private _syncPhase(resume: boolean): void {
    const a = this._active;
    const key = a ? `${a.call_state}|${this._phase}` : "idle";
    if (key !== this._prevKey) {
      this._prevKey = key;
      this._onPhase(this._phase, a, resume);
    }
  }

  private _enterEnded(d: DoorbellCfg): void {
    this._endedDuration = this._durationOf(d);
    this._endedEntity = d.call_state;
    if (this._endedHide) clearTimeout(this._endedHide);
    this._endedHide = window.setTimeout(() => this._clearEnded(), ENDED_MS);
  }

  private _clearEnded = (): void => {
    if (this._endedHide) {
      clearTimeout(this._endedHide);
      this._endedHide = undefined;
    }
    this._endedEntity = "";
    this.requestUpdate();
  };

  /** Длительность вызова «MM:SS» на момент завершения (из started_at). */
  private _durationOf(d: DoorbellCfg): string {
    const v = this.hass?.states[d.call_state]?.attributes?.["started_at"];
    if (typeof v !== "string") return "";
    const start = Date.parse(v);
    if (Number.isNaN(start)) return "";
    return this._mmss(Math.max(0, Math.floor((Date.now() - start) / 1000)));
  }

  private _onPhase(phase: CallPhase, active: DoorbellCfg | undefined, resume = false): void {
    if (phase === "active") this._diagStart("phase_active");
    else if (phase === "connecting") this._diagEvent("phase_connecting");
    else if (phase !== "ringing") this._diagStop(`phase_${phase}`);
    if (phase === "active") {
      void this._enterActive(resume);
    } else if (phase === "ringing") {
      this._ringingSince = Date.now();
      this._startTick(); // тикаем для отсчёта окна ответа
    } else {
      this._exitActive();
    }
    if (phase === "error" && active) {
      this._scheduleErrDismiss(active.call_state);
    }
    if (phase === "idle" || phase === "ringing") {
      this._openStatus = "idle";
    }
  }

  /** Вход в разговор. `resume` — карточку вернули посреди разговора: выбор «Звук» сохраняется. */
  private async _enterActive(resume = false): Promise<void> {
    const gen = ++this._activeGen;
    this._guestHeld = this._isGuestTab;
    // Продолжение после await годно, только пока это тот же вход в разговор у
    // присоединённой карточки: иначе микрофон запустился бы у снятого элемента.
    const current = (): boolean => gen === this._activeGen && this.isConnected && this._phase === "active";
    if (!resume) this._muted = false;
    // Голос гостя — отдельной подпиской, а не из видео. Компактный превью молчит,
    // как и раньше: рядом обычно полная карточка, двойной звук не нужен.
    if (this._config.layout !== "compact" && !this._isGuestTab) {
      this._downlink.setMuted(this._muted);
      void this._downlink.start();
    }
    this._startTick();
    if (this._isGuestTab) return; // эту вкладку занимает гость: плеер и микрофон здесь дали бы эхо
    if (this._config.mic === false) return; // микрофон отключён конфигом — не захватываем (privacy)
    this._micPerm = await this._mic.queryPermission();
    if (!current()) return;
    const autoStart =
      this._config.mic_autostart !== false
      && shouldAutoStartMic(this._micPerm, this._mic.secure, this._mic.hasGrantedBefore());
    if (autoStart) {
      await this._mic.start();
      if (!current()) return;
      // permission-статус мог стать «granted» после успешного захвата — обновим
      // для корректного скрытия баннера/индикатора.
      this._micPerm = await this._mic.queryPermission();
    }
  }

  private _exitActive(): void {
    this._guestHeld = false;
    this._activeGen++;
    this._mic.stop();
    this._downlink.stop();
    this._stopTick();
    this._audioBlocked = false;
  }

  /** Включить голос гостя (тап по видео / CTA / кнопка «Звук выкл.») — это жест. */
  private _unmute = (): void => {
    this._downlink.prime();
    this._muted = false;
    this._downlink.setMuted(false);
  };

  private _startTick(): void {
    this._stopTick();
    this._now = Date.now();
    this._tick = window.setInterval(() => {
      this._now = Date.now();
    }, 1000);
  }

  private _stopTick(): void {
    if (this._tick) {
      clearInterval(this._tick);
      this._tick = undefined;
    }
  }

  private _scheduleErrDismiss(entity: string): void {
    if (this._errHide) clearTimeout(this._errHide);
    this._errHide = window.setTimeout(() => {
      this._errDismissed = new Set(this._errDismissed).add(entity);
      this.requestUpdate();
    }, DISMISS_MS);
  }

  // ---- действия (answer/hangup — глобальные сервисы; контроллер резолвит активный вызов) ----
  private _answer = (): void => {
    // Жест «Ответить» — единственный надёжный момент разбудить звук (iOS/Android
    // WebView): голос гостя придёт позже, уже вне жеста.
    if (this._config.layout !== "compact") this._downlink.prime();
    this._diagStart("answer_tap");
    const data = this._callServiceData();
    void (data
      ? this.hass?.callService("elektronny_gorod", "answer", data)
      : this.hass?.callService("elektronny_gorod", "answer"));
  };

  private _hangup = (): void => {
    this._diagEvent("hangup_tap");
    const data = this._callServiceData();
    void (data
      ? this.hass?.callService("elektronny_gorod", "hangup", data)
      : this.hass?.callService("elektronny_gorod", "hangup"));
  };

  private _toggleMute = (): void => {
    this._downlink.prime();
    this._muted = !this._muted;
    this._downlink.setMuted(this._muted);
  };

  private _toggleMic = async (): Promise<void> => {
    // Запуск в полёте — тоже «включён»: второй тап выключает, а не запускает второй захват.
    if (this._mic.engaged) {
      this._mic.stop();
    } else {
      await this._mic.start();
    }
    this._micPerm = await this._mic.queryPermission();
  };

  private _open = async (): Promise<void> => {
    if (this._isTestCall) return; // учебный вызов дверь не открывает, в том числе из начатого жеста
    const lock = this._active?.lock;
    if (!lock || !this.hass) return;
    this._openStatus = "opening";
    try {
      await this.hass.callService("lock", "unlock", { entity_id: lock });
      this._openStatus = "opened";
    } catch {
      this._openStatus = "error";
    }
    if (this._openReset) clearTimeout(this._openReset);
    this._openReset = window.setTimeout(() => {
      this._openStatus = "idle";
      this.requestUpdate();
    }, OPEN_RESET_MS);
  };

  /** Свернуть карточку (звонок продолжается на фоне) — «✕» в шапке. */
  private _dismiss = (): void => {
    this.dispatchEvent(new CustomEvent("eg-dismiss", { bubbles: true, composed: true }));
  };

  /** Повторить (error/connection_lost) — уточняется в Slice 4. */
  private _retry = (): void => {
    this._answer();
  };

  private _timerText(): string {
    const start = this._startedAtMs;
    if (start === undefined) return "";
    const sec = Math.max(0, Math.floor((this._now - start) / 1000));
    return this._mmss(sec);
  }

  private _mmss(sec: number): string {
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  /** Окно ответа на входящий: сколько осталось и доля [0..1] для полосы.
   *  Формат countdown — m:ss (минуты без ведущего нуля, как в макете «0:24»). */
  private _answerWindow(): { text: string; fraction: number } {
    if (!this._ringingSince) return { text: "", fraction: 0 };
    const remaining = Math.max(0, ANSWER_WINDOW_MS - (this._now - this._ringingSince));
    const sec = Math.ceil(remaining / 1000);
    const text = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
    return { text, fraction: remaining / ANSWER_WINDOW_MS };
  }

  /** Состояние видео-области: завершён / связь прервана / камера недоступна / ждём видео / живое. */
  private _stageState(view: CallView, cam: string | undefined, phase: CallPhase): StageState {
    return resolveStageState({
      ended: phase === "ended",
      isError: view.isError,
      // По выбранной сущности, а не по фазе: без `doorbell_camera` превью звонка
      // — тоже камера вызова, и её плеер так же ждёт `STREAM`.
      callCamera: cam !== undefined && cam === this._config.camera,
      answered: phase === "active",
      cam: cam ? this.hass?.states[cam] : undefined,
    });
  }

  /** Причина баннера микрофона (или "none"): active + мик не захвачен + есть повод. */
  private get _micBanner(): MicBannerReason {
    if (this._config.mic === false || this._phase !== "active" || this._micActive || this._isGuestTab) return "none";
    return micBannerReason(this._mic.secure, this._micPerm, this._mic.hasGrantedBefore());
  }

  /** Микрофон недоступен принципиально (нет HTTPS / запрещён) — красный индикатор. */
  private get _micBlocked(): boolean {
    return !this._mic.secure || this._micPerm === "denied";
  }

  protected override render(): TemplateResult {
    const active = this._active;
    if (!active) return this._renderIdle();

    const phase = this._phase;
    const view = deriveView(phase);
    const cam = pickCameraEntity(view.video, {
      camera: this._config.camera,
      doorbell_camera: active.doorbell_camera,
    });

    if (this._config.layout === "compact") return this._renderCompact(active, phase, view, cam);

    const stageState = this._stageState(view, cam, phase);

    return html`
      <ha-card class="phase-${phase}">
        <div class="content">
          ${this._renderHeader()}
          ${this._renderStatus(view, phase)}
          <div class="stage">
            <eg-call-stage
              .hass=${this.hass}
              .uiLang=${this._lang}
              .entity=${cam}
              .live=${stageState === "live"}
              .soundOff=${phase === "active" && this._muted && !this._audioBlocked}
              .stageState=${stageState}
              .audioBlocked=${this._audioBlocked}
              @unmute=${this._unmute}
              @video-live=${this._onDiagVideoLive}
              @video-diag=${this._onDiagVideo}
            ></eg-call-stage>
          </div>
          <div class="controls">
            ${(() => {
              const mb = this._micBanner;
              return mb !== "none" ? this._renderMicBanner(mb) : nothing;
            })()}
            ${this._isGuestTab
              ? html`<div class="guest-notice" role="status">${t(this._lang).testCall.guestNotice}</div>`
              : nothing}
            <div class="open-area">
              ${view.showOpen ? this._renderOpen() : nothing}
            </div>
            ${this._renderActions(view)}
          </div>
        </div>
      </ha-card>
    `;
  }

  private _renderHeader(): TemplateResult {
    const addr = this._address;
    return html`
      <header>
        <div class="hgroup">
          <span class="name" title=${this._intercomName}>${this._intercomName}</span>
          ${addr ? html`<span class="addr">${addr}</span>` : nothing}
        </div>
        <button class="close" @click=${this._dismiss} aria-label=${t(this._lang).minimize}>
          <eg-icon name="x"></eg-icon>
        </button>
      </header>
    `;
  }

  private _renderStatus(view: CallView, phase: CallPhase): TemplateResult {
    const showTimer = view.showTimer && this._config.timer !== "off";
    const win = view.showAnswerWindow ? this._answerWindow() : null;
    return html`
      <div class="statusrow">
        <div class="strow">
          <span class="badge" style="--badge:${statusColor(phase)}">
            <span class="dot" aria-hidden="true"></span>
            <span>${(t(this._lang).status as Partial<Record<CallPhase, string>>)[phase] ?? ""}</span>
          </span>
          ${this._isTestCall ? html`<span class="test-label">${t(this._lang).testCall.title}</span>` : nothing}
          ${win
            ? html`<span class="countdown"><eg-icon name="timer"></eg-icon>${win.text}</span>`
            : showTimer
              ? html`<span class="timer">${this._timerText()}</span>`
              : phase === "ended" && this._endedDuration
                ? html`<span class="timer ended-dur">${this._endedDuration}</span>`
                : nothing}
        </div>
        ${win
          ? html`<div class="window"><div class="fill" style="width:${win.fraction * 100}%"></div></div>`
          : nothing}
      </div>
    `;
  }

  private _doorbellNames(): string[] {
    return this._doorbells
      .map((d) => {
        const attr = this.hass?.states[d.call_state]?.attributes?.["intercom_name"];
        return d.name ?? (typeof attr === "string" ? attr : "");
      })
      .filter(Boolean);
  }

  private _renderIdle(): TemplateResult {
    const names = this._doorbellNames();
    return html`
      <ha-card class="idle">
        <div class="idle-box" role="status">
          <div class="idle-ico"><eg-icon name="door-closed"></eg-icon></div>
          <div class="idle-title">${this._config.idle_text ?? t(this._lang).idle.title}</div>
          <div class="idle-sub">${t(this._lang).idle.sub}</div>
          ${names.length
            ? html`<div class="idle-chips">
                ${names.map(
                  (n) => html`<span class="chip"><eg-icon name="door-open"></eg-icon>${n}</span>`,
                )}
              </div>`
            : nothing}
        </div>
      </ha-card>
    `;
  }

  /** Компактная строка (layout: compact) — узел aSs3Z: мини-превью + имя/статус + быстрые кнопки. */
  private _renderCompact(
    entity: DoorbellCfg,
    phase: CallPhase,
    view: CallView,
    cam: string | undefined,
  ): TemplateResult {
    const stageState = this._stageState(view, cam, phase);
    return html`
      <ha-card class="compact phase-${phase}">
        <div class="cx-thumb">
          ${mountsPlayer(stageState)
            ? html`<eg-call-video
                .hass=${this.hass}
                .entity=${cam}
                @video-live=${this._onCompactVideoLive}
                @video-diag=${this._onDiagVideo}
              ></eg-call-video>`
            : nothing}
          ${stageState === "live" && this._compactVideoLive
            ? html`<span class="cx-live">LIVE</span>`
            : nothing}
        </div>
        <div class="cx-info">
          <span class="cx-name" title=${this._intercomName}>${this._intercomName}</span>
          ${this._isTestCall ? html`<span class="test-label">${t(this._lang).testCall.title}</span>` : nothing}
          ${this._isGuestTab ? html`<span class="test-label" role="status">${t(this._lang).testCall.guestNotice}</span>` : nothing}
          <span class="cx-status" style="--badge:${statusColor(phase)}">
            <span class="cx-dot" aria-hidden="true"></span>
            <span>${this._compactStatus(phase)}</span>
          </span>
        </div>
        <div class="cx-btns">
          ${view.showOpen && entity.lock
            ? this._quickBtn("key-round", t(this._lang).open.slide, this._open, "q-open", this._isTestCall)
            : nothing}
          ${this._tabActions(view).map((a) => this._quickAction(a))}
        </div>
      </ha-card>
    `;
  }

  private _onCompactVideoLive = (e: CustomEvent<{ live: boolean }>): void => {
    this._compactVideoLive = e.detail.live;
    this._onDiagVideoLive(e);
  };

  // ---- диагностика звонка (ADR-0018) ----
  private get _diagEnabled(): boolean {
    return this._config.diagnostics !== false;
  }

  private _diagStart(event: string): void {
    if (!this._diagEnabled) return;
    if (!this._diag.running) {
      this._downlink.onEvent = (n) => this._diagEvent(n);
      this._mic.onEvent = (n) => this._diagEvent(n);
      const conn = this.hass?.connection as HaConnEvents | undefined;
      conn?.addEventListener?.("ready", this._onDiagWsReady);
      conn?.addEventListener?.("disconnected", this._onDiagWsDisconnected);
      this._diagConn = conn;
      document.addEventListener("visibilitychange", this._onDiagVisibility);
      window.addEventListener("pagehide", this._onDiagPageHide);
    }
    this._diag.start(event);
  }

  private _diagEvent(event: string): void {
    if (this._diagEnabled) this._diag.event(event);
  }

  /** Конец диагностики: `final` — с последним снимком, иначе (опцию выключили) — сразу тишина. */
  private _diagStop(event: string, final = true): void {
    // Выключение опции гасит и снимок, который ещё собирается после stop():
    // cancel() меняет эпоху записи независимо от того, идёт ли репортёр.
    if (!final) this._diag.cancel();
    else if (this._diag.running) this._diag.stop(event);
    else return;
    this._downlink.onEvent = undefined;
    this._mic.onEvent = undefined;
    this._diagConn?.removeEventListener?.("ready", this._onDiagWsReady);
    this._diagConn?.removeEventListener?.("disconnected", this._onDiagWsDisconnected);
    this._diagConn = undefined;
    document.removeEventListener("visibilitychange", this._onDiagVisibility);
    window.removeEventListener("pagehide", this._onDiagPageHide);
  }

  private _onDiagWsReady = (): void => this._diagEvent("ws_ready");
  private _onDiagWsDisconnected = (): void => this._diagEvent("ws_disconnected");
  private _onDiagVisibility = (): void => this._diagEvent(`vis_${document.visibilityState}`);
  private _onDiagPageHide = (): void => this._diagStop("pagehide");

  private _onDiagVideoLive = (e: CustomEvent<{ live: boolean }>): void => {
    this._diagEvent(e.detail.live ? "video_live" : "video_stall");
  };

  private _onDiagVideo = (e: CustomEvent<{ name: string }>): void => {
    this._diagEvent(e.detail.name);
  };

  /** Снимок звонка: состояния и счётчики, без адресов и идентификаторов. */
  private async _collectDiag(): Promise<Record<string, unknown>> {
    const root = this.shadowRoot;
    const videos = root ? findVideos(root) : [];
    for (const v of videos) {
      if (this._diagVideos.has(v)) continue;
      this._diagVideos.add(v);
      const by = videoOwner(v);
      for (const type of DIAG_VIDEO_EVENTS) v.addEventListener(type, () => this._diagEvent(`v_${type}_${by}`));
    }
    let rtc: Record<string, unknown> | undefined;
    for (const v of videos) {
      const pc = peerConnectionFor(v);
      if (!pc) continue;
      rtc = { conn: pc.connectionState, ice: pc.iceConnectionState };
      try {
        const report = await Promise.race([
          pc.getStats(),
          new Promise<undefined>((r) => setTimeout(() => r(undefined), DIAG_STATS_TIMEOUT_MS)),
        ]);
        if (report) Object.assign(rtc, summarizeRtcStats(report.values() as Iterable<Record<string, unknown>>));
      } catch {
        rtc.stats_error = true;
      }
      break;
    }
    return {
      ph: this._phase,
      vis: document.visibilityState,
      ua: uaSummary(navigator.userAgent ?? ""),
      stream: root ? streamKinds(root) : [],
      video: videos.map(videoDiag),
      rtc,
      dl: this._downlink.stats(),
      ul: this._mic.stats(),
    };
  }

  private _quickAction(kind: ActionKind): TemplateResult | typeof nothing {
    const s = t(this._lang).action;
    switch (kind) {
      case "accept":
        return this._quickBtn("phone", s.accept, this._answer, "q-accept");
      case "reject":
      case "cancel":
      case "hangup":
        return this._quickBtn("phone-off", s.hangup, this._hangup, "q-reject");
      case "close":
        return this._quickBtn("x", s.close, this._clearEnded, "");
      default:
        return nothing; // mic/sound/connecting/retry — не в компакте
    }
  }

  private _quickBtn(
    icon: string,
    label: string,
    onClick: () => void,
    cls: string,
    disabled = false,
  ): TemplateResult {
    return html`
      <button
        class="q-btn ${cls}"
        @click=${onClick}
        aria-label=${label}
        ?disabled=${disabled}
        title=${disabled ? t(this._lang).testCall.openDisabled : nothing}
      >
        <eg-icon name=${icon}></eg-icon>
      </button>
    `;
  }

  private _compactStatus(phase: CallPhase): string {
    const s = t(this._lang).compact;
    if (phase === "ringing") return `${s.call} · ${this._answerWindow().text}`;
    if (phase === "active") return `${s.talk} · ${this._timerText()}`;
    if (phase === "connecting") return s.connecting;
    if (phase === "ended") return this._endedDuration ? `${s.ended} · ${this._endedDuration}` : s.ended;
    if (phase === "error") return s.error;
    return "";
  }

  /** Баннер микрофона (между видео и слайдером) — узел iUNo1. Текст/CTA по причине:
   *  no_https — только HTTPS поможет (без кнопки); denied — снять запрет в браузере;
   *  prompt — нужен разовый тап-запрос. */
  private _renderMicBanner(reason: Exclude<MicBannerReason, "none">): TemplateResult {
    const c = t(this._lang).micBanner[reason] as { title: string; sub: string; cta?: string };
    return html`
      <div class="mic-banner" role="alert">
        <eg-icon name="mic-off"></eg-icon>
        <div class="mb-text">
          <span class="mb-title">${c.title}</span>
          <span class="mb-sub">${c.sub}</span>
        </div>
        ${c.cta ? html`<button class="mb-btn" @click=${this._toggleMic}>${c.cta}</button>` : nothing}
      </div>
    `;
  }

  private _renderOpen(): TemplateResult {
    return html`
      <eg-open-control
        .mode=${this._openAction}
        .status=${this._openStatus}
        .uiLang=${this._lang}
        ?disabled=${!this._active?.lock || this._isTestCall}
        title=${this._isTestCall ? t(this._lang).testCall.openDisabled : nothing}
        @open=${this._open}
      ></eg-open-control>
    `;
  }

  /** Круглая кнопка действия: обёртка .ic (68) + lucide-иконка (28) + подпись. */
  private _circle(
    icon: string,
    label: string,
    onClick: () => void,
    variant = "",
  ): TemplateResult {
    return html`
      <button class="circle ${variant}" @click=${onClick} aria-label=${label}>
        <span class="ic"><eg-icon name=${icon}></eg-icon></span>
        <small>${label}</small>
      </button>
    `;
  }

  /** Действия вкладки: гостю учебного вызова не нужны «Принять», микрофон и звук (их ведёт карточка гостя). */
  private _tabActions(view: CallView): ActionKind[] {
    if (!this._isGuestTab) return view.actions;
    return view.actions.filter((a) => a !== "accept" && a !== "mic" && a !== "sound");
  }

  /** Ряд действий — из view.actions (порядок = слева-направо). */
  private _renderActions(view: CallView): TemplateResult {
    return html`<div class="actions">${this._tabActions(view).map((a) => this._renderAction(a))}</div>`;
  }

  private _renderAction(kind: ActionKind): TemplateResult | typeof nothing {
    const s = t(this._lang).action;
    switch (kind) {
      case "accept":
        return this._circle("phone", s.accept, this._answer, "accept");
      case "reject":
        return this._circle("phone-off", s.reject, this._hangup, "reject");
      case "cancel":
        return this._circle("phone-off", s.cancel, this._hangup, "reject");
      case "connecting":
        return this._spinnerBtn(s.connecting);
      case "mic":
        return this._config.mic === false ? nothing : this._renderMic();
      case "sound":
        return this._audioBlocked
          ? this._circle("volume-x", s.soundOff, this._unmute, "warn")
          : this._circle(this._muted ? "volume-x" : "volume-2", s.sound, this._toggleMute);
      case "hangup":
        return this._circle("phone-off", s.hangup, this._hangup, "reject");
      case "retry":
        return this._circle("refresh-cw", s.retry, this._retry, "retry");
      case "close":
        return this._circle("x", s.close, this._clearEnded);
      default:
        return nothing;
    }
  }

  /** «Соединяем…» — неинтерактивная кнопка со спиннером (elevated, приглушённая). */
  private _spinnerBtn(label: string): TemplateResult {
    return html`
      <div class="circle spinner-btn" role="status" aria-label=${label} aria-busy="true">
        <span class="ic"><eg-icon class="spin" name="loader-circle"></eg-icon></span>
        <small>${label}</small>
      </div>
    `;
  }

  /** Микрофон: тумблер; при denied/нет-HTTPS — красный индикатор «Нет доступа» (iUNo1). */
  private _renderMic(): TemplateResult {
    const s = t(this._lang).action;
    if (this._micBlocked) {
      return this._circle("mic-off", s.micNoAccess, this._toggleMic, "mic-blocked");
    }
    const icon = this._micActive ? "mic" : "mic-off";
    const aria = this._micActive ? s.micOff : s.micOn;
    return html`<button class="circle" @click=${this._toggleMic} aria-label=${aria}>
      <span class="ic"><eg-icon name=${icon}></eg-icon></span><small>${s.mic}</small>
    </button>`;
  }

  static override styles = [
    egTokens,
    css`
      :host {
        display: block;
        height: 100%;
        /* адаптив по собственной ширине карточки (телефон / планшет / десктоп / панель) */
        container-type: inline-size;
      }
      ha-card {
        height: 100%;
        box-sizing: border-box;
        background: var(--eg-card);
        border-radius: var(--eg-r-card);
      }
      .content {
        display: flex;
        flex-direction: column;
        gap: 20px;
        /* заполняем высоту карточки; вертикальный экран → верт. отступы вдвое больше
           горизонтальных (16), с учётом safe-area панели/телефона */
        min-height: 100%;
        padding: max(32px, env(safe-area-inset-top)) 16px max(32px, env(safe-area-inset-bottom));
        box-sizing: border-box;
      }
      /* Адаптивный масштаб контента: телефон = 1, на большом экране крупнее
         (настенная панель/десктоп — «читаемо с ~1м», UX §10). Наследуется в
         дочерние компоненты (open-control) через --eg-scale. */
      .content,
      ha-card.idle {
        --eg-scale: 1;
      }
      @container (min-width: 700px) {
        .content,
        ha-card.idle {
          --eg-scale: 1.35;
        }
      }
      @container (min-width: 1100px) {
        .content,
        ha-card.idle {
          --eg-scale: 1.7;
        }
      }
      @container (min-width: 1600px) {
        .content,
        ha-card.idle {
          --eg-scale: 2;
        }
      }
      /* шапка/статус/видео — сверху, фиксированной высоты */
      header,
      .statusrow,
      .stage {
        flex: none;
      }
      /* зона контролов заполняет остаток: слайдер по центру, кнопки — по нижней кромке */
      .controls {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      .controls .open-area {
        flex: 1;
        align-items: center;
      }
      .controls .actions {
        margin-top: auto;
      }
      /* ---- широкий контейнер (планшет / настенная панель / десктоп): 2 колонки.
         Порог 760px: видео + контролы РЯДОМ вертикально компактнее вертикального
         стека, поэтому на невысоких экранах ничего не переполняется (у стека
         video 16:9 + баннер + слайдер + кнопки не влезают по высоте). */
      @container (min-width: 760px) {
        .content {
          display: grid;
          /* Узкая колонка контролов фикс. ширины → видео (1fr) получает
             максимум ширины, а значит и высоты (оно всегда 16:9). Кнопки/
             слайдер — базового размера (.controls сбрасывает --eg-scale в 1):
             на десктопе (мышь, близко) укрупнённые touch-таргеты не нужны. */
          grid-template-columns: 1fr 320px;
          grid-template-areas:
            "header header"
            "status status"
            "stage controls";
          column-gap: 28px;
          row-gap: 20px;
          align-items: start;
          /* grid default align-content = stretch → строки растягивались (дыры);
             start = контент сверху, строка stage/controls по высоте видео */
          align-content: start;
          padding: 24px;
        }
        header {
          grid-area: header;
        }
        .statusrow {
          grid-area: status;
        }
        .stage {
          grid-area: stage;
          align-self: start;
        }
        /* Колонка контролов = высоте видео (align-self: stretch). Flex-поток
           (из базового .controls): баннер сверху, слайдер по центру свободного
           места, кнопки по нижней кромке — без наложения при любой высоте видео
           (в т.ч. на узком 760–900, где видео невысокое). */
        .controls {
          grid-area: controls;
          align-self: stretch;
          /* Базовый размер контролов на широком экране: --eg-scale укрупняет
             текст/оверлеи для читаемости, но кнопки/слайдер от него раздувались
             до ~2× («как для слепых» на десктопе). Здесь сбрасываем в 1. */
          --eg-scale: 1;
        }
      }
      /* ≥900px: видео уже выше стека контролов → абсолютное позиционирование,
         слайдер строго по ЦЕНТРУ видео, кнопки по нижней кромке, баннер сверху.
         На 760–900 остаётся flex-поток (выше) — иначе слайдер/кнопки налезали
         бы друг на друга на невысоком видео. */
      @container (min-width: 900px) {
        .controls {
          position: relative;
          display: block;
        }
        .controls .mic-banner {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
        }
        .controls .open-area {
          position: absolute;
          top: 50%;
          left: 0;
          right: 0;
          transform: translateY(-50%);
        }
        .controls .actions {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
        }
      }
      /* ---- шапка: имя + адрес + свернуть ---- */
      header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .hgroup {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
      }
      .name {
        font-size: calc(22px * var(--eg-scale, 1));
        font-weight: 700;
        line-height: 1.15;
        color: var(--eg-text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .addr {
        font-size: calc(13px * var(--eg-scale, 1));
        color: var(--eg-text-2);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .close {
        flex: none;
        width: calc(44px * var(--eg-scale, 1));
        height: calc(44px * var(--eg-scale, 1));
        border: none;
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        color: var(--eg-text-2);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .close eg-icon {
        --eg-icon-size: calc(20px * var(--eg-scale, 1));
      }
      /* ---- статус-строка: бейдж + таймер/countdown + окно ответа ---- */
      .statusrow {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .strow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: calc(7px * var(--eg-scale, 1));
        padding: calc(5px * var(--eg-scale, 1)) calc(12px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 600;
        color: var(--badge, var(--eg-text-2));
        background: color-mix(in srgb, var(--badge, var(--eg-text-2)) 18%, transparent);
      }
      .badge .dot {
        width: calc(8px * var(--eg-scale, 1));
        height: calc(8px * var(--eg-scale, 1));
        border-radius: 50%;
        background: var(--badge, var(--eg-text-2));
      }
      .countdown {
        display: inline-flex;
        align-items: center;
        gap: calc(6px * var(--eg-scale, 1));
        font-size: calc(15px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
      .countdown eg-icon {
        --eg-icon-size: calc(15px * var(--eg-scale, 1));
      }
      .timer {
        font-family: var(--eg-mono);
        font-size: calc(17px * var(--eg-scale, 1));
        font-weight: 600;
        color: var(--eg-text);
        font-variant-numeric: tabular-nums;
      }
      .timer.ended-dur {
        color: var(--eg-text-3);
        font-weight: 500;
      }
      .window {
        width: 100%;
        height: 4px;
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        overflow: hidden;
      }
      .window .fill {
        height: 100%;
        border-radius: var(--eg-r-full);
        background: var(--eg-warning);
        transition: width 1s linear;
      }
      /* ---- баннер «нет доступа к микрофону» ---- */
      .test-label {
        color: var(--eg-warning);
        font-weight: 600;
      }
      .guest-notice {
        padding: calc(12px * var(--eg-scale, 1));
        border-radius: var(--eg-r-md);
        background: var(--eg-warning-bg);
        text-align: center;
      }
      .mic-banner {
        display: flex;
        align-items: center;
        gap: calc(12px * var(--eg-scale, 1));
        padding: calc(12px * var(--eg-scale, 1));
        border-radius: var(--eg-r-md);
        background: var(--eg-warning-bg);
      }
      .mic-banner > eg-icon {
        --eg-icon-size: calc(20px * var(--eg-scale, 1));
        color: var(--eg-warning);
      }
      .mb-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1;
        min-width: 0;
      }
      .mb-title {
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 600;
        color: var(--eg-warning);
      }
      .mb-sub {
        font-size: calc(12px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
      .mb-btn {
        flex: none;
        border: 1px solid var(--eg-warning);
        background: transparent;
        color: var(--eg-warning);
        font: inherit;
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 600;
        border-radius: var(--eg-r-full);
        padding: calc(6px * var(--eg-scale, 1)) calc(14px * var(--eg-scale, 1));
        cursor: pointer;
      }
      /* ---- видео-стейдж ---- */
      .stage {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        border-radius: var(--eg-r-md);
        overflow: hidden;
        background: var(--eg-elevated);
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .spin {
          animation: none;
        }
      }
      /* ---- зона «Открыть» ---- */
      .open-area {
        display: flex;
        justify-content: center;
      }
      .open-area eg-open-control {
        width: 100%;
      }
      /* ---- ряд действий: круги top-align (как в макете), gap 28 ---- */
      .actions {
        display: flex;
        gap: calc(28px * var(--eg-scale, 1));
        justify-content: center;
        align-items: flex-start;
        flex-wrap: wrap;
      }
      .circle {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: calc(8px * var(--eg-scale, 1));
        border: none;
        background: none;
        cursor: pointer;
        color: var(--eg-text);
        font: inherit;
        padding: 0;
      }
      .circle .ic {
        width: calc(68px * var(--eg-scale, 1));
        height: calc(68px * var(--eg-scale, 1));
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-elevated);
        color: var(--eg-text);
      }
      .circle .ic eg-icon {
        --eg-icon-size: calc(28px * var(--eg-scale, 1));
      }
      .circle small {
        font-size: calc(12px * var(--eg-scale, 1));
        font-weight: 500;
        color: var(--eg-text-2);
      }
      .circle[disabled] {
        cursor: not-allowed;
        opacity: 0.5;
      }
      /* Все кнопки ряда — единый стиль: круг 68, иконка 28, подпись fs12/fw500/text-2.
         Акцент действия — только ЦВЕТОМ круга (см. call-card-ux-production.md §6/§9). */
      .circle.accept .ic {
        background: var(--eg-success);
        color: var(--eg-on-fill);
      }
      .circle.reject .ic {
        background: var(--eg-error);
        color: var(--eg-on-fill);
      }
      .circle.retry .ic {
        background: var(--eg-primary);
        color: var(--eg-on-fill);
      }
      /* audio_blocked: «Звук выкл.» — warning-иконка на elevated */
      .circle.warn .ic {
        color: var(--eg-warning);
      }
      .circle.warn small {
        color: var(--eg-warning);
      }
      /* микрофон недоступен: красный индикатор «Нет доступа» (iUNo1) */
      .circle.mic-blocked .ic {
        background: var(--eg-error-bg);
        color: var(--eg-error);
      }
      .circle.mic-blocked small {
        color: var(--eg-error);
      }
      /* «Соединяем…» — неинтерактивно, приглушённый крутящийся loader */
      .spinner-btn {
        cursor: default;
      }
      .spinner-btn small {
        color: var(--eg-text-3);
      }
      .spinner-btn .ic eg-icon.spin {
        color: var(--eg-text-2);
        animation: spin 0.9s linear infinite;
      }
      /* ---- idle-заглушка (узел aSs3Z) ---- */
      ha-card.idle {
        height: 100%;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 18px;
      }
      .idle-box {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: calc(18px * var(--eg-scale, 1));
        text-align: center;
      }
      .idle-ico {
        width: calc(76px * var(--eg-scale, 1));
        height: calc(76px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .idle-ico eg-icon {
        --eg-icon-size: calc(36px * var(--eg-scale, 1));
        color: var(--eg-text-3);
      }
      .idle-title {
        font-size: calc(22px * var(--eg-scale, 1));
        font-weight: 700;
        color: var(--eg-text);
      }
      .idle-sub {
        font-size: calc(15px * var(--eg-scale, 1));
        color: var(--eg-text-2);
        max-width: 40ch;
      }
      .idle-chips {
        display: flex;
        flex-wrap: wrap;
        gap: calc(10px * var(--eg-scale, 1));
        justify-content: center;
        padding-top: calc(6px * var(--eg-scale, 1));
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: calc(7px * var(--eg-scale, 1));
        padding: calc(9px * var(--eg-scale, 1)) calc(16px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        color: var(--eg-text-2);
        font-size: calc(14px * var(--eg-scale, 1));
        font-weight: 500;
      }
      .chip eg-icon {
        --eg-icon-size: calc(16px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
      /* ---- компактная строка (layout: compact) — узел aSs3Z ---- */
      ha-card.compact {
        height: auto;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        box-sizing: border-box;
      }
      .cx-thumb {
        position: relative;
        width: 80px;
        height: 60px;
        flex: none;
        border-radius: 10px;
        overflow: hidden;
        background: #20262b;
      }
      .cx-thumb eg-call-video {
        position: absolute;
        inset: 0;
      }
      .cx-live {
        position: absolute;
        top: 6px;
        left: 6px;
        padding: 2px 6px;
        border-radius: var(--eg-r-full);
        background: rgba(211, 47, 47, 0.88);
        color: #fff;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 0.04em;
      }
      .cx-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .cx-name {
        font-size: 15px;
        font-weight: 700;
        color: var(--eg-text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cx-status {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--badge, var(--eg-text-2));
      }
      .cx-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--badge, var(--eg-text-2));
        flex: none;
      }
      .cx-btns {
        display: flex;
        gap: 8px;
        flex: none;
      }
      .q-btn {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-elevated);
        color: var(--eg-text);
      }
      .q-btn eg-icon {
        --eg-icon-size: 20px;
      }
      .q-btn.q-open {
        background: var(--eg-primary);
        color: var(--eg-on-fill);
      }
      .q-btn.q-accept {
        background: var(--eg-success);
        color: var(--eg-on-fill);
      }
      .q-btn.q-reject {
        background: var(--eg-error);
        color: var(--eg-on-fill);
      }
    `,
  ];
}

declare global {
  interface Window {
    customCards?: Array<{ type: string; name: string; description: string; preview?: boolean }>;
  }
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "eg-intercom-call-card",
  name: "EG Intercom — Call screen / ЭГ Домофон — Экран вызова",
  description:
    "Doorbell incoming call & talk: video+audio, open door, accept/hang up, mic — one card for all intercoms. "
    + "Входящий вызов и разговор с домофоном: видео+звук, открыть дверь, принять/завершить, микрофон.",
  preview: false,
});
