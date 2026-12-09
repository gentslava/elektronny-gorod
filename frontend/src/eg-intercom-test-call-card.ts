// Карточка гостя учебного вызова: это устройство изображает домофон. «Позвонить» запускает
// учебный вызов на сенсор фазы панели, остальные устройства видят его как входящий.
// Голос гостя — MicController с `test_call/guest_mic`, голос жителя — DownlinkPlayer с
// `test_call/guest_audio` (маршрут media, контекст плеера создаётся в жесте «Позвонить»
// до захвата микрофона). Вызов начинается только по явному тапу: после переподключения WS
// карточка зовёт только `test_call/resume` со своим id, новый вызов не создаётся никогда.
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import "./components/eg-icon.js";
import { CallDiagnostics, DIAG_LOGGER, uaSummary } from "./components/call-diagnostics.js";
import { DownlinkPlayer } from "./components/downlink-player.js";
import { MicController } from "./components/mic-controller.js";
import { type Lang, langOf, t } from "./i18n.js";
import { egTokens, statusColor } from "./theme/tokens.js";
import { errorCode, isConnectionLost } from "./util/ha-ws.js";
import { setTestCallGuest, TEST_CALL_GUEST_PENDING, testCallGuest } from "./util/test-call-guest.js";

const PREFIX = "elektronny_gorod/test_call/";
const ERR_CALL_IN_PROGRESS = "call_in_progress";

interface HaConn {
  subscribeMessage: (
    cb: (ev: unknown) => void,
    msg: Record<string, unknown>,
    options?: { resubscribe?: boolean },
  ) => Promise<() => unknown>;
  sendMessagePromise: (msg: Record<string, unknown>) => Promise<unknown>;
  addEventListener?: (ev: string, cb: () => void) => void;
  removeEventListener?: (ev: string, cb: () => void) => void;
}

interface HassLike {
  connection?: unknown;
  callService: (domain: string, service: string, data?: Record<string, unknown>) => Promise<unknown>;
  locale?: { language?: string };
  language?: string;
}

interface CardConfig {
  /** Сенсор фазы вызова панели (`sensor.*_call_state`), как в карточке вызова. */
  call_state: string;
  name?: string;
}

/** `ringing` — до ответа жителя, включая соединение; `busy` — отказ старта. */
type GuestPhase = "idle" | "ringing" | "active" | "ended" | "busy";

interface PhaseEvent {
  test_call_id?: string;
  state?: string;
  reason?: string;
}

@customElement("eg-intercom-test-call-card")
export class EgIntercomTestCallCard extends LitElement {
  @property({ attribute: false }) public hass?: HassLike;

  @state() private _config?: CardConfig;
  @state() private _phase: GuestPhase = "idle";
  @state() private _reason?: string;
  @state() private _micActive = false;
  /** id идущего вызова: известен с первого события фазы. */
  @state() private _id?: string;

  /** Поколение подписки на фазы: устаревшие события и ответы игнорируются. */
  private _subGen = 0;
  private _unsub?: () => unknown;
  private _readyConn?: HaConn;

  private readonly _mic = new MicController(
    () => this.hass?.connection as never,
    () => {
      this._micActive = this._mic.engaged;
    },
  );
  private readonly _downlink = new DownlinkPlayer(
    () => this.hass?.connection as never,
    () => this.requestUpdate(),
  );
  // Диагностика: та же строка `eg-card diag`, но с `role: "guest"` и без идентификаторов.
  private readonly _diag = new CallDiagnostics(
    () => this._collectDiag(),
    (message) => this.hass?.callService("system_log", "write", { message, level: "info", logger: DIAG_LOGGER }),
  );

  public setConfig(config: CardConfig): void {
    if (!config?.call_state) {
      throw new Error("eg-intercom-test-call-card: укажите 'call_state'");
    }
    this._config = config;
  }

  public getCardSize(): number {
    return 4;
  }

  public static getStubConfig(): CardConfig {
    return { call_state: "" };
  }

  public override connectedCallback(): void {
    super.connectedCallback();
    this._adopt();
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("hass")) this._adopt();
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    // Удаление карточки вызов не завершает (только явный отбой, житель, настоящий звонок,
    // открытие двери или страховки): снимаются локальные звук, микрофон и подписки.
    // Флаг гостя остаётся с id вызова: вкладка по-прежнему гость, а вернувшаяся карточка
    // подхватит вызов по этому id. Флаг без id (`pending`) подхватить нечем — он снимается.
    if (this._phase === "ringing" || this._phase === "active") this._phase = "idle";
    this._subGen++;
    this._dropSub();
    this._mic.stop();
    this._downlink.dispose(); // закрывает и AudioContext, созданный в жесте
    this._readyConn?.removeEventListener?.("ready", this._onReady);
    this._readyConn = undefined;
    if (testCallGuest() === TEST_CALL_GUEST_PENDING) setTestCallGuest(undefined);
    this._id = undefined;
    this._diagStop("removed");
  }

  /** Карточку вернули в эту вкладку, пока флаг держит id вызова: вернуться к нему (только `resume`). */
  private _adopt(): void {
    const id = testCallGuest();
    if (!id || id === TEST_CALL_GUEST_PENDING || this._phase !== "idle" || !this._conn) return;
    this._id = id;
    this._phase = "ringing";
    this._diagStart("resume_card");
    this._conn.addEventListener?.("ready", this._onReady);
    this._readyConn = this._conn;
    void this._subscribe({ type: PREFIX + "resume", test_call_id: id });
  }

  private get _lang(): Lang {
    return langOf(this.hass);
  }

  private get _conn(): HaConn | undefined {
    return this.hass?.connection as HaConn | undefined;
  }

  // ---- жест «Позвонить» ----

  private _onCall = (): void => {
    if (!this._config || this._phase === "ringing" || this._phase === "active") return;
    // Синхронно в жесте и до захвата микрофона: контекст плеера (media) создаётся здесь,
    // иначе на Android он уйдёт в канал разговора.
    this._downlink.prime();
    this._id = undefined;
    this._reason = undefined;
    this._phase = "ringing";
    setTestCallGuest(TEST_CALL_GUEST_PENDING);
    this._diagStart("call_tap");
    this._conn?.addEventListener?.("ready", this._onReady);
    this._readyConn = this._conn;
    void this._subscribe({ type: PREFIX + "start", entity_id: this._config.call_state });
  };

  /** Подписка на фазы вызова (`start` или `resume`); прежняя снимается. */
  private async _subscribe(msg: Record<string, unknown>): Promise<void> {
    const conn = this._conn;
    if (!conn) return;
    const gen = ++this._subGen;
    this._dropSub();
    try {
      const unsub = await conn.subscribeMessage((ev) => this._onPhase(ev as PhaseEvent, gen), msg, {
        resubscribe: false,
      });
      if (gen !== this._subGen) void Promise.resolve(unsub()).catch(() => undefined);
      else this._unsub = unsub;
    } catch (err) {
      if (gen !== this._subGen) return;
      this._onSubscribeError(err, msg.type === PREFIX + "start");
    }
  }

  private _dropSub(): void {
    const unsub = this._unsub;
    this._unsub = undefined;
    if (unsub) void Promise.resolve(unsub()).catch(() => undefined);
  }

  private _onSubscribeError(err: unknown, starting: boolean): void {
    const code = errorCode(err);
    this._diagEvent(`sub_err_${code}`);
    if (starting && code === ERR_CALL_IN_PROGRESS) {
      this._finish("busy");
    } else if (starting || !isConnectionLost(err)) {
      this._finish("ended");
    }
    // Разрыв при `resume`: следующий `ready` повторит возврат к тому же вызову.
  }

  private _onPhase(ev: PhaseEvent, gen: number): void {
    if (gen !== this._subGen || !ev.test_call_id) return;
    if (this._id === undefined) {
      this._id = ev.test_call_id;
      setTestCallGuest(ev.test_call_id);
    } else if (ev.test_call_id !== this._id) {
      return;
    }
    switch (ev.state) {
      case "ringing":
      case "connecting":
        if (this._phase !== "active") this._phase = "ringing";
        break;
      case "active":
        if (this._phase !== "active") this._enterActive(ev.test_call_id);
        break;
      default:
        this._finish("ended", ev.reason);
    }
  }

  private _enterActive(id: string): void {
    this._phase = "active";
    this._diagEvent("active");
    this._downlink.setCommand({ type: PREFIX + "guest_audio", test_call_id: id });
    void this._downlink.start();
    this._mic.setCommand({ type: PREFIX + "guest_mic", test_call_id: id });
    void this._mic.start();
  }

  private _finish(phase: "ended" | "busy", reason?: string): void {
    this._subGen++; // события и ответы прежней подписки больше не нужны
    this._dropSub();
    this._mic.stop();
    this._downlink.stop();
    this._readyConn?.removeEventListener?.("ready", this._onReady);
    this._readyConn = undefined;
    this._phase = phase;
    this._reason = reason;
    this._id = undefined;
    setTestCallGuest(undefined);
    this._diagStop(reason ? `end_${reason}` : phase);
  }

  /** WS переподключён: вернуться к идущему вызову; нового вызова не создаём никогда. */
  private _onReady = (): void => {
    this._diagEvent("ws_ready");
    if (this._id && (this._phase === "ringing" || this._phase === "active")) {
      void this._subscribe({ type: PREFIX + "resume", test_call_id: this._id });
    }
  };

  private _hangup = (): void => {
    if (!this._id) return;
    this._diagEvent("hangup_tap");
    this._sendHangup(this._id);
  };

  private _sendHangup(id: string): void {
    this._conn
      ?.sendMessagePromise({ type: PREFIX + "hangup", test_call_id: id })
      .catch((err: unknown) => this._diagEvent(`hangup_${errorCode(err)}`));
  }

  private _toggleMic = (): void => {
    if (this._mic.engaged) this._mic.stop();
    else void this._mic.start();
  };

  // ---- диагностика ----

  private _diagStart(event: string): void {
    this._downlink.onEvent = (n) => this._diagEvent(n);
    this._mic.onEvent = (n) => this._diagEvent(n);
    this._diag.start(event);
  }

  private _diagEvent(event: string): void {
    this._diag.event(event);
  }

  private _diagStop(event: string): void {
    this._diag.stop(event);
    this._downlink.onEvent = undefined;
    this._mic.onEvent = undefined;
  }

  /** Снимок: состояния и счётчики, без идентификаторов вызова и сущностей. */
  private _collectDiag(): Record<string, unknown> {
    return {
      role: "guest",
      ph: this._phase,
      ua: uaSummary(navigator.userAgent ?? ""),
      dl: this._downlink.stats(),
      ul: this._mic.stats(),
    };
  }

  // ---- вид ----

  private _statusText(): string {
    const s = t(this._lang).testCall;
    switch (this._phase) {
      case "ringing":
        return s.ringing;
      case "active":
        return s.active;
      case "ended":
        return this._reason === "preempted" ? s.endedPreempted : s.ended;
      case "busy":
        return s.busy;
      default:
        return "";
    }
  }

  private _circle(icon: string, label: string, onClick: () => void, variant = "", caption = label): TemplateResult {
    return html`
      <button class="circle ${variant}" @click=${onClick} aria-label=${label}>
        <span class="ic"><eg-icon name=${icon}></eg-icon></span>
        <small>${caption}</small>
      </button>
    `;
  }

  protected override render(): TemplateResult {
    const s = t(this._lang);
    const tc = s.testCall;
    const live = this._phase === "ringing" || this._phase === "active";
    const badge = this._phase === "busy" ? "error" : this._phase === "idle" ? "idle" : this._phase;
    return html`
      <div class="card">
        <div class="head">
          <div class="ico"><eg-icon name="phone"></eg-icon></div>
          <div class="title">${tc.title}</div>
          ${this._config?.name ? html`<div class="name">${this._config.name}</div>` : nothing}
        </div>
        ${this._phase === "idle"
          ? nothing
          : html`<div class="badge" style="--badge:${statusColor(badge)}">
              <span class="dot"></span><span class="status">${this._statusText()}</span>
            </div>`}
        <div class="actions">
          ${live
            ? html`
                ${this._phase === "active"
                  ? this._circle(
                      this._micActive ? "mic" : "mic-off",
                      this._micActive ? s.action.micOff : s.action.micOn,
                      this._toggleMic,
                      "",
                      tc.mic,
                    )
                  : nothing}
                ${this._id ? this._circle("phone-off", tc.hangup, this._hangup, "reject") : nothing}
              `
            : this._circle("phone", tc.call, this._onCall, "accept")}
        </div>
      </div>
    `;
  }

  static override styles = [
    egTokens,
    css`
      :host {
        display: block;
      }
      .card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        padding: 24px 16px;
        box-sizing: border-box;
        border-radius: var(--eg-r-card);
        background: var(--eg-card);
        color: var(--eg-text);
        text-align: center;
      }
      .head {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
      }
      .ico {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-primary-bg);
        color: var(--eg-primary);
      }
      .ico eg-icon {
        --eg-icon-size: 28px;
      }
      .title {
        font-size: 18px;
        font-weight: 600;
      }
      .name {
        font-size: 14px;
        color: var(--eg-text-2);
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 5px 12px;
        border-radius: var(--eg-r-full);
        font-size: 13px;
        font-weight: 600;
        color: var(--badge, var(--eg-text-2));
        background: color-mix(in srgb, var(--badge, var(--eg-text-2)) 18%, transparent);
      }
      .badge .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--badge, var(--eg-text-2));
      }
      .actions {
        display: flex;
        justify-content: center;
        gap: 28px;
      }
      .circle {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        border: none;
        background: none;
        cursor: pointer;
        color: var(--eg-text);
        font: inherit;
        padding: 0;
      }
      .circle .ic {
        width: 68px;
        height: 68px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-elevated);
        color: var(--eg-text);
      }
      .circle .ic eg-icon {
        --eg-icon-size: 28px;
      }
      .circle small {
        font-size: 12px;
        font-weight: 500;
        color: var(--eg-text-2);
      }
      .circle.accept .ic {
        background: var(--eg-success);
        color: var(--eg-on-fill);
      }
      .circle.reject .ic {
        background: var(--eg-error);
        color: var(--eg-on-fill);
      }
    `,
  ];
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "eg-intercom-test-call-card",
  name: "EG Intercom — Test call (guest) / ЭГ Домофон — Учебный вызов (гость)",
  description:
    "Training call: this device plays the doorbell guest, other devices ring as for a real call. "
    + "Учебный вызов: это устройство изображает гостя у домофона, остальные получают вызов как настоящий.",
  preview: false,
});
