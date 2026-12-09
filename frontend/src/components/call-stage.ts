// Видео-область экрана вызова: chromeless-плеер (eg-call-video) + оверлеи
// (LIVE-бейдж, таймстамп, чип «Звук вкл.», CTA «включить звук») + плейсхолдеры
// (камера недоступна / связь прервана) + tap-to-unmute. Облик — по макетам
// pencil/design.pen (компонент CallVideo + узлы camera_unavailable/connection_lost).
// Единственные хардкод-цвета — scrim и красный LIVE (разрешённые исключения).
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { egTokens } from "../theme/tokens.js";
import { type Lang, t } from "../i18n.js";
import "./call-video.js";
import "./eg-icon.js";

interface HassLike {
  states: Record<string, { state: string; attributes: Record<string, unknown> }>;
  connection?: unknown;
}

export type StageState = "live" | "video_pending" | "camera_off" | "connection_lost" | "ended";
export type StageContent =
  | "video"
  | "placeholder-pending"
  | "placeholder-camera"
  | "placeholder-connection"
  | "dimmed";

/** `CameraEntityFeature.STREAM` ядра HA. */
const STREAM_FEATURE = 2;

type CamStateLike = { state: string; attributes: Record<string, unknown> };

/** Камера объявила поток: у камеры вызова это значит «media вызова готово» (A-155). */
export function streamPublished(cam: CamStateLike | undefined): boolean {
  const features = cam?.attributes?.["supported_features"];
  return typeof features === "number" && (features & STREAM_FEATURE) !== 0;
}

/** Камера вызова отметила, что видео этого звонка не придёт (мост не поднялся, A-155). */
export function videoUnavailable(cam: CamStateLike | undefined): boolean {
  return cam?.attributes?.["video_unavailable"] === true;
}

export interface StageInput {
  /** Фаза завершена — показываем «Вызов завершён». */
  ended: boolean;
  /** Терминальная ошибка вызова. */
  isError: boolean;
  /** Выбрана камера вызова — и в разговоре, и как превью без `doorbell_camera`. */
  callCamera: boolean;
  /** Разговор идёт (фаза `active`). */
  answered: boolean;
  /** Состояние выбранной камеры из hass.states. */
  cam: CamStateLike | undefined;
}

/**
 * Состояние видео-области (чистая — юнит-тест).
 *
 * Камера вызова вне разговора доступна и в `idle` (A-155), поэтому её плеер
 * монтируется не по доступности, а по опубликованному `STREAM` — для любой фазы,
 * где выбрана камера вызова, включая превью без `doorbell_camera`. Плеер камеры
 * вызова появляется только с готовым media и читает capabilities уже с ним; бит
 * снимается лишь на конце звонка, когда плеера нет. Без `STREAM`: в разговоре —
 * «Загрузка видео…», пока камера не отметила, что видео не будет; до ответа и
 * при отметке — «Видео недоступно».
 */
export function resolveStageState(input: StageInput): StageState {
  if (input.ended) return "ended";
  if (input.isError) return "connection_lost";
  if (!input.cam || input.cam.state === "unavailable") return "camera_off";
  if (input.callCamera && !streamPublished(input.cam)) {
    return input.answered && !videoUnavailable(input.cam) ? "video_pending" : "camera_off";
  }
  return "live";
}

/** Что рендерить в видео-области по состоянию стейджа (чистая — юнит-тест). */
export function pickStageContent(state: StageState): StageContent {
  switch (state) {
    case "video_pending":
      return "placeholder-pending";
    case "camera_off":
      return "placeholder-camera";
    case "connection_lost":
      return "placeholder-connection";
    case "ended":
      // Плеер снят: после отбоя живой поток не держим (A-155).
      return "dimmed";
    default:
      return "video";
  }
}

/** Монтировать ли плеер камеры — общий ответ для full и compact. */
export function mountsPlayer(state: StageState): boolean {
  return pickStageContent(state) === "video";
}

@customElement("eg-call-stage")
export class EgCallStage extends LitElement {
  @property({ attribute: false }) public hass?: HassLike;
  @property() public entity?: string;
  /** Плеер смонтирован с живым потоком; LIVE — только когда кадры реально идут. */
  @property({ type: Boolean }) public live = false;
  /** Показать чип «Звук выкл.» (звук выключен пользователем) — подсказка, почему тихо. */
  @property({ type: Boolean }) public soundOff = false;
  /** Таймстамп потока (bottom-left), пусто = скрыт. */
  @property() public stageState: StageState = "live";
  /** Звук гостя заблокирован браузером (нет жеста) — CTA + тап по всему видео будят его. */
  @property({ type: Boolean }) public audioBlocked = false;
  /** Язык (ru/en) — прокидывается картой. */
  @property() public uiLang: Lang = "ru";

  /** Сторож eg-call-video: видео действительно идёт (прибавляются кадры). */
  @state() private _videoLive = false;
  /** Прогресс видео измерим (есть `<video>`); MJPEG-`img` — ни LIVE, ни «Загрузка». */
  @state() private _videoMeasurable = true;

  private _unmute = (): void => {
    this.dispatchEvent(new CustomEvent("unmute", { bubbles: true, composed: true }));
  };

  private _onVideoLive = (e: CustomEvent<{ live: boolean; measurable?: boolean }>): void => {
    this._videoLive = e.detail.live;
    this._videoMeasurable = e.detail.measurable !== false;
  };

  protected override willUpdate(changed: PropertyValues): void {
    // Плеер снят или камера другая — прежних кадров больше нет.
    if (changed.has("entity") || pickStageContent(this.stageState) !== "video") {
      this._videoLive = false;
      this._videoMeasurable = true;
    }
  }

  protected override render(): TemplateResult {
    const s = t(this.uiLang);
    const content = pickStageContent(this.stageState);
    // CTA звука и над заглушками: голос гостя не зависит от видео, и без картинки
    // его тоже бывает нужно разбудить касанием.
    if (content === "placeholder-pending") {
      return html`${this._placeholder("loader-circle", "muted", t(this.uiLang).video.loading, "")}${this._audioCta()}`;
    }
    if (content === "placeholder-camera") {
      return html`${this._placeholder("video-off", "muted", s.stage.cameraOff.title, s.stage.cameraOff.sub)}${this._audioCta()}`;
    }
    if (content === "placeholder-connection") {
      return html`${this._placeholder("wifi-off", "err", s.stage.connectionLost.title, s.stage.connectionLost.sub)}${this._audioCta()}`;
    }
    return html`
      ${content === "video"
        ? html`<eg-call-video
            .hass=${this.hass}
            .uiLang=${this.uiLang}
            .entity=${this.entity}
            @video-live=${this._onVideoLive}
          ></eg-call-video>`
        : html`<div class="dim" aria-hidden="true"></div>`}
      <div class="top">
        ${this.live && this._videoLive
          ? html`<span class="live"><span class="live-dot" aria-hidden="true"></span>LIVE</span>`
          : this.live && this._videoMeasurable
            ? html`<span class="chip pending"><eg-icon class="spin" name="loader-circle"></eg-icon>${s.video.loading}</span>`
            : nothing}
        ${this.soundOff
          ? html`<span class="chip"><eg-icon name="volume-x"></eg-icon>${s.stage.soundOffChip}</span>`
          : nothing}
      </div>
      ${this._audioCta()}
    `;
  }

  /** Звук гостя заблокирован: CTA внизу и прозрачный tap-слой поверх всей области. */
  private _audioCta(): TemplateResult | typeof nothing {
    if (!this.audioBlocked) return nothing;
    const s = t(this.uiLang);
    return html`
      <button class="tap" @click=${this._unmute} aria-label=${s.stage.unmuteAria}></button>
      <span class="cta" aria-hidden="true">
        <eg-icon name="volume-x"></eg-icon>${s.stage.unmuteCta}
      </span>
    `;
  }

  private _placeholder(icon: string, tone: string, title: string, sub: string): TemplateResult {
    return html`
      <div class="fallback ${tone}" role="img" aria-label=${title}>
        <eg-icon name=${icon}></eg-icon>
        <span class="fb-title">${title}</span>
        ${sub ? html`<span class="fb-sub">${sub}</span>` : nothing}
      </div>
    `;
  }

  static override styles = [
    egTokens,
    css`
      :host {
        position: absolute;
        inset: 0;
        display: block;
      }
      eg-call-video {
        position: absolute;
        inset: 0;
      }
      .dim {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.5);
      }
      /* верхний ряд оверлеев: LIVE (слева) + чип звука (справа) */
      .top {
        position: absolute;
        top: calc(12px * var(--eg-scale, 1));
        left: calc(12px * var(--eg-scale, 1));
        right: calc(12px * var(--eg-scale, 1));
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        pointer-events: none;
      }
      .live {
        display: inline-flex;
        align-items: center;
        gap: calc(6px * var(--eg-scale, 1));
        padding: calc(3px * var(--eg-scale, 1)) calc(9px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: rgba(211, 47, 47, 0.88);
        color: #fff;
        font-size: calc(10px * var(--eg-scale, 1));
        font-weight: 600;
        letter-spacing: 0.04em;
      }
      .live-dot {
        width: calc(6px * var(--eg-scale, 1));
        height: calc(6px * var(--eg-scale, 1));
        border-radius: 50%;
        background: #fff;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: calc(6px * var(--eg-scale, 1));
        padding: calc(5px * var(--eg-scale, 1)) calc(10px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: rgba(0, 0, 0, 0.63);
        color: #fff;
        font-size: calc(11px * var(--eg-scale, 1));
      }
      .chip eg-icon {
        --eg-icon-size: calc(14px * var(--eg-scale, 1));
      }
      .chip .spin {
        animation: eg-stage-spin 1s linear infinite;
      }
      @keyframes eg-stage-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .chip .spin {
          animation: none;
        }
      }
      /* CTA «включить звук» + прозрачный tap-слой поверх всего видео */
      .tap {
        position: absolute;
        inset: 0;
        border: none;
        background: transparent;
        cursor: pointer;
        z-index: 2;
      }
      /* CTA — в НИЖНЕЙ части видео (не перекрывает лицо звонящего), UX §8/§13 */
      .cta {
        position: absolute;
        left: 50%;
        bottom: calc(16px * var(--eg-scale, 1));
        transform: translateX(-50%);
        display: inline-flex;
        align-items: center;
        gap: calc(8px * var(--eg-scale, 1));
        padding: calc(10px * var(--eg-scale, 1)) calc(18px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: var(--eg-scrim);
        color: #fff;
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 500;
        white-space: nowrap;
        z-index: 3;
        pointer-events: none;
      }
      .cta eg-icon {
        --eg-icon-size: calc(18px * var(--eg-scale, 1));
      }
      /* плейсхолдеры (камера недоступна / связь прервана) */
      .fallback {
        position: absolute;
        inset: 0;
        background: var(--eg-card);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: calc(6px * var(--eg-scale, 1));
        text-align: center;
        padding: calc(12px * var(--eg-scale, 1));
        box-sizing: border-box;
      }
      .fallback eg-icon {
        --eg-icon-size: calc(36px * var(--eg-scale, 1));
        color: var(--eg-text-3);
      }
      .fallback.err eg-icon {
        color: var(--eg-error);
      }
      .fb-title {
        font-size: calc(15px * var(--eg-scale, 1));
        color: var(--eg-text);
      }
      .fb-sub {
        font-size: calc(12px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
    `,
  ];
}
