// Видео вызова: HA-native плеер `ha-camera-stream` (WebRTC/HLS — как HA), без жёсткой
// зависимости от сторонних карточек. Fallback на `webrtc-camera`, если она уже
// установлена у пользователя. Видео всегда без звука (ADR-0018): голос гостя идёт
// отдельной WS-подпиской, а muted-автоплей браузеры разрешают без жеста — видео
// стартует само и не дублирует звук. call-screen-display-design.md.
//
// Сторож кадров: раз в секунду смотрим на `<video>` внутри плеера. Пауза после
// `loadeddata` — будим `play()` (muted-play разрешён); идёт ли картинка — по росту
// currentTime, это и есть «LIVE» (событие `video-live`). Плеер HA убирает HLS, как
// только WebRTC отдал `loadeddata`, а это ещё не воспроизведение (A-162).
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import type { VideoSource } from "../state-machine.js";
import { type Lang, t } from "../i18n.js";
import "./eg-icon.js";

interface HassLike {
  states: Record<string, { state: string; attributes: Record<string, unknown> }>;
  connection?: unknown;
}

interface CamConfig {
  camera?: string;
  doorbell_camera?: string;
}

/** Какую камеру показывать: активный вызов (видео+звук) / домофон (ringing) / нет. */
export function pickCameraEntity(video: VideoSource, cfg: CamConfig): string | undefined {
  if (video === "call") return cfg.camera;
  if (video === "doorbell") return cfg.doorbell_camera ?? cfg.camera;
  return undefined;
}

type Provider = "pending" | "ha" | "webrtc" | "none";

/** То, что сторож читает и трогает у `<video>` (HTMLVideoElement подходит). */
export interface WatchedVideo {
  paused: boolean;
  readyState: number;
  currentTime: number;
  muted: boolean;
  play: () => Promise<void> | void;
  /** Счётчик показанных кадров (Media Playback Quality), если браузер его ведёт. */
  getVideoPlaybackQuality?: () => { totalVideoFrames: number };
}

/** Что сторож знает о видео: идёт ли и можно ли это измерить. */
export interface VideoProgress {
  live: boolean;
  /** false — картинка без `<video>` (MJPEG-`img` плеера HA): прогресс не измерить. */
  measurable: boolean;
}

function videoFrames(v: WatchedVideo): number | undefined {
  try {
    const q = v.getVideoPlaybackQuality?.();
    return typeof q?.totalVideoFrames === "number" ? q.totalVideoFrames : undefined;
  } catch {
    return undefined;
  }
}

/** `HTMLMediaElement.HAVE_CURRENT_DATA`: кадр есть (после `loadeddata`). */
const HAVE_CURRENT_DATA = 2;
/** Период сторожа кадров, мс: LIVE появляется через 1–2 с идущего видео. */
const WATCH_INTERVAL_MS = 1000;

function errName(err: unknown): string {
  const name = err && typeof err === "object" && "name" in err ? (err as { name: unknown }).name : undefined;
  return typeof name === "string" && /^[A-Za-z]{1,40}$/.test(name) ? name : "Error";
}

/** Есть ли `img` под корнем, включая открытые shadow root (MJPEG плеера HA). */
function hasImage(root: ParentNode): boolean {
  if (root.querySelector("img")) return true;
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot && hasImage(el.shadowRoot)) return true;
  }
  return false;
}

/** Все `<video>` под корнем, включая открытые shadow root вложенных плееров. */
export function findVideos(root: ParentNode): HTMLVideoElement[] {
  const out: HTMLVideoElement[] = [...root.querySelectorAll("video")];
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) out.push(...findVideos(el.shadowRoot));
  }
  return out;
}

/**
 * Сторож кадров (чистая логика — юнит-тест). `tick` будит паузу после
 * `loadeddata` и отвечает, идёт ли видео: хоть одно не на паузе и у него
 * прибавились показанные кадры. `currentTime` MediaStream растёт и при замёрзшем
 * видео, пока идёт звуковая дорожка, поэтому он — только запасной признак для
 * браузера, который кадры не считает (счётчик стоит на нуле).
 */
export class VideoWatch {
  private _last = new WeakMap<WatchedVideo, { t: number; f: number | undefined }>();

  /** `onEvent` — для диагностики звонка: `play_nudge`, `play_err_<имя ошибки>`. */
  constructor(private readonly _onEvent: (name: string) => void = () => {}) {}

  public tick(videos: WatchedVideo[]): boolean {
    let advancing = false;
    for (const v of videos) {
      if (v.paused && v.readyState >= HAVE_CURRENT_DATA) {
        v.muted = true; // muted-play браузер разрешает без жеста
        this._onEvent("play_nudge");
        const failed = (err: unknown): void => this._onEvent(`play_err_${errName(err)}`);
        try {
          const p = v.play();
          if (p && typeof p.catch === "function") p.catch(failed);
        } catch (err) {
          failed(err);
        }
      }
      const prev = this._last.get(v);
      const frames = videoFrames(v);
      this._last.set(v, { t: v.currentTime, f: frames });
      if (v.paused || prev === undefined) continue;
      const counted = frames !== undefined && prev.f !== undefined && (frames > 0 || prev.f > 0);
      if (counted ? frames > prev.f! : v.currentTime > prev.t) advancing = true;
    }
    return advancing;
  }

  public reset(): void {
    this._last = new WeakMap();
  }
}

@customElement("eg-call-video")
export class EgCallVideo extends LitElement {
  @property({ attribute: false }) public hass?: HassLike;
  @property() public entity?: string;
  /** Язык (ru/en) — прокидывается стейджем. */
  @property() public uiLang: Lang = "ru";

  @state() private _provider: Provider = "pending";
  private _webrtcEl?: HTMLElement & { setConfig: (c: unknown) => void; hass?: unknown };
  private readonly _watch = new VideoWatch((name) =>
    this.dispatchEvent(new CustomEvent("video-diag", { detail: { name }, bubbles: true, composed: true })),
  );
  private _watchTimer?: number;
  private _live = false;
  private _measurable = true;

  public override connectedCallback(): void {
    super.connectedCallback();
    void this._resolveProvider();
    this._watchTimer = window.setInterval(() => this._checkVideo(), WATCH_INTERVAL_MS);
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this._watchTimer) clearInterval(this._watchTimer);
    this._watchTimer = undefined;
    this._setLive(false, true);
  }

  private _checkVideo(): void {
    const playing = this._provider === "ha" || this._provider === "webrtc";
    const videos = findVideos(this.renderRoot);
    // Нет `<video>`, но есть `img` — плеер HA показывает MJPEG: кадры не измерить.
    const measurable = videos.length > 0 || !hasImage(this.renderRoot);
    this._setLive(playing && this._watch.tick(videos), measurable);
  }

  private _setLive(live: boolean, measurable: boolean): void {
    if (live === this._live && measurable === this._measurable) return;
    this._live = live;
    this._measurable = measurable;
    this.dispatchEvent(new CustomEvent<VideoProgress>("video-live", { detail: { live, measurable }, bubbles: true, composed: true }));
  }

  private async _resolveProvider(): Promise<void> {
    if (customElements.get("ha-camera-stream")) {
      this._provider = "ha";
      return;
    }
    // Подгрузить HA card helpers — тянет hui-image → ha-camera-stream.
    try {
      await (window as unknown as { loadCardHelpers?: () => Promise<unknown> }).loadCardHelpers?.();
    } catch {
      /* ignore */
    }
    if (customElements.get("ha-camera-stream")) {
      this._provider = "ha";
    } else if (customElements.get("webrtc-camera")) {
      this._provider = "webrtc"; // fallback: у пользователя уже стоит AlexxIT/WebRTC
    } else {
      this._provider = "none";
    }
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has("entity")) {
      // Другая камера — другое видео: LIVE заново по её кадрам.
      this._watch.reset();
      this._setLive(false, true);
    }
    if (this._provider === "webrtc") this._syncWebrtc(changed);
  }

  private _syncWebrtc(changed: PropertyValues): void {
    const host = this.renderRoot.querySelector("#webrtc-host");
    if (!host || !this.entity || !this.hass) return;
    if (changed.has("entity") || changed.has("_provider") || !this._webrtcEl) {
      host.replaceChildren();
      const el = document.createElement("webrtc-camera") as HTMLElement & {
        setConfig: (c: unknown) => void;
        hass?: unknown;
      };
      el.setConfig({ entity: this.entity, muted: true });
      el.hass = this.hass;
      host.appendChild(el);
      this._webrtcEl = el;
    } else {
      this._webrtcEl.hass = this.hass;
    }
  }

  protected override render(): TemplateResult {
    const s = t(this.uiLang).video;
    if (!this.entity || !this.hass) {
      return this._frame("video-off", s.noVideo);
    }
    const stateObj = this.hass.states[this.entity];
    if (!stateObj) {
      return this._frame("video-off", s.cameraUnavailable);
    }
    switch (this._provider) {
      case "pending":
        return this._frame("video-off", s.loading);
      case "ha":
        // Без controls: chromeless-поверхность — весь UI наш (LIVE/чип/CTA/tap-to-unmute
        // в call-stage). controls в Chrome/FF = клик по видео → пауза живого звонка +
        // дубль нативной панели. См. call-card-ux-production.md §13.1.
        return html`
          <ha-camera-stream
            .hass=${this.hass}
            .stateObj=${stateObj}
            .muted=${true}
          ></ha-camera-stream>
        `;
      case "webrtc":
        return html`<div id="webrtc-host"></div>`;
      default:
        return this._frame("video-off", s.playerUnavailable);
    }
  }

  private _frame(icon: string, text: string): TemplateResult {
    return html`
      <div class="frame" role="img" aria-label=${text}>
        <eg-icon name=${icon}></eg-icon>
        <span>${text}</span>
      </div>
      ${nothing}
    `;
  }

  static override styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
    ha-camera-stream,
    #webrtc-host {
      display: block;
      width: 100%;
      height: 100%;
    }
    /* реальный плеер заполняет область (object-fit самого видео — по потоку) */
    .frame {
      width: 100%;
      height: 100%;
      background: var(--secondary-background-color);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: var(--secondary-text-color);
      text-align: center;
      padding: 8px;
      box-sizing: border-box;
    }
    .frame eg-icon {
      --eg-icon-size: 40px;
    }
    .frame span {
      font-size: 0.85rem;
    }
  `;
}
