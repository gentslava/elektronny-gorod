// Микрофон вызова: getUserMedia → AudioWorklet (Float32→Int16 PCM) → бинарный фрейм
// по авторизованному HA-WebSocket (handler_id-префикс) → WS-команда
// `elektronny_gorod/intercom_uplink` → SIP RTP-uplink в домофон (ADR-0013, #1).
// Порт проверенной логики из www/eg-intercom-mic-card.js (slot-leak guard сохранён).
// Чистая логика gate-решения вынесена в shouldAutoStartMic (юнит-тест).

import { errorText, isConnectionLost } from "../util/ha-ws.js";
import { sameCommand, UPLINK_COMMAND, type WsCommand } from "./ws-command.js";

export type MicPermission = "granted" | "denied" | "prompt" | "unknown";

/**
 * Можно ли авто-захватить микрофон при входе в `active`.
 *
 * `granted` — очевидно да. Но Permissions API для микрофона во многих браузерах
 * возвращает `prompt` даже когда origin реально разрешён (нет активного захвата
 * и/или разрешение не persistent — Firefox, часть Chromium в PWA/WebView). Чтобы
 * не требовать ручной тап на КАЖДЫЙ звонок, доверяем persisted-флагу
 * `grantedBefore`: если пользователь уже успешно включал микрофон на этом origin,
 * getUserMedia пройдёт молча (без попапа) → авто-стартуем и на `prompt`.
 * При `denied` и на insecure-origin — никогда (там getUserMedia не сработает).
 */
export function shouldAutoStartMic(
  perm: MicPermission,
  secure: boolean,
  grantedBefore = false,
): boolean {
  if (!secure || perm === "denied") return false;
  return perm === "granted" || grantedBefore;
}

/** Причина баннера «нет доступа к микрофону» — для разного копирайта/CTA. */
export type MicBannerReason = "none" | "no_https" | "denied" | "prompt";

/**
 * Что показать пользователю, когда микрофон в `active` не захвачен:
 * - `no_https` — origin не secure: помочь может только HTTPS, «разрешить» бесполезно.
 * - `denied` — доступ запрещён: разрешить в настройках браузера.
 * - `prompt` — доступ ещё не запрашивали И раньше не разрешали: нужен тап-запрос.
 * - `none` — баннер не нужен (granted / уже разрешали раньше → авто-старт молча).
 */
export function micBannerReason(
  secure: boolean,
  perm: MicPermission,
  grantedBefore: boolean,
): MicBannerReason {
  if (!secure) return "no_https";
  if (perm === "denied") return "denied";
  if (perm === "prompt" && !grantedBefore) return "prompt";
  return "none";
}

interface HaConn {
  // home-assistant-js-websocket: на каждом переподключении — НОВЫЙ WebSocket,
  // между разрывом и новым соединением — `undefined`.
  socket?: WebSocket;
  sendMessagePromise: (msg: Record<string, unknown>) => Promise<unknown>;
}

/** Подписка uplink: binary-handler HA, зарегистрированный на конкретном сокете. */
interface UplinkSub {
  handlerId: number;
  sampleRate: number;
  socket: WebSocket;
  /** Команда, которой зарегистрирован handler: другая команда — другая подписка. */
  command: WsCommand;
}

interface AudioCtxRefs {
  ac: AudioContext;
  stream: MediaStream;
  node: AudioWorkletNode;
  src: MediaStreamAudioSourceNode;
}

/** Освободить захват (в т.ч. частично собранный незавершённым запуском). Идемпотентно. */
function releaseCapture(c: Partial<AudioCtxRefs>): void {
  try {
    if (c.node) {
      c.node.port.onmessage = null;
      c.node.disconnect();
    }
    c.src?.disconnect();
  } catch {
    /* ignore */
  }
  try {
    c.stream?.getTracks().forEach((t) => t.stop());
  } catch {
    /* ignore */
  }
  try {
    c.ac?.close().catch(() => undefined);
  } catch {
    /* ignore */
  }
  c.node = undefined;
  c.src = undefined;
  c.stream = undefined;
  c.ac = undefined;
}

/** Управляет захватом микрофона и его отправкой в HA. Без Lit — реюзабельно/тестируемо. */
export class MicController {
  public active = false;
  public lastError = "";
  /** События для диагностики звонка (запуск, подписка, переподписка, ошибки). */
  public onEvent?: (name: string) => void;
  /**
   * Захват открыт (`true`: getUserMedia вернул живую дорожку) или закрывается
   * (`false`, до остановки дорожек). В режиме `guest_audio_route: call` голос гостя
   * играет в контексте, созданном по этому сигналу (A-163).
   */
  public onCapture?: (open: boolean) => void;
  private _sent = 0;
  /** Открытие захвата объявлено через onCapture, закрытие — ещё нет. */
  private _captureAnnounced = false;

  private _ctx?: AudioCtxRefs;
  // Slot-leak guard (S-UP-02): один binary-handler на соединение, переиспользуем
  // handler_id; toggle ON/OFF останавливает/запускает только локальный захват.
  // Handler HA живёт ровно столько, сколько WebSocket, на котором его
  // зарегистрировали (A-161): после переподключения прежний handler_id на новом
  // сокете — «non-existing handler», домофон слышит тишину. Поэтому подписка
  // помнит свой сокет и годна, только пока это `connection.socket`.
  private _sub?: UplinkSub;
  private _subscribing?: Promise<UplinkSub>;
  private _wUrl?: string;
  // Единственный владелец запуска (ревью A-161, R1/R2): метка текущего запуска и
  // его промис. stop() снимает метку — продолжение отменённого запуска видит, что
  // оно уже не владелец, и освобождает поздно полученные ресурсы. Повторный
  // start() во время запуска возвращает тот же промис: второго захвата нет.
  private _run?: object;
  private _starting?: Promise<void>;
  // Ресурсы незавершённого запуска (дорожка, AudioContext): stop() освобождает их
  // сразу, не дожидаясь, пока запуск дождётся ответа подписки или worklet-а.
  private _startRes?: Partial<AudioCtxRefs>;

  // Persisted-флаг «на этом origin микрофон уже успешно разрешали» — снимает
  // необходимость ручного тапа на каждый звонок, когда Permissions API упорно
  // возвращает `prompt` (см. shouldAutoStartMic).
  private static readonly _GRANT_KEY = "eg-intercom-mic-granted";

  constructor(
    private readonly _getConn: () => HaConn | undefined,
    private readonly _onChange: () => void = () => {},
    private _command: WsCommand = UPLINK_COMMAND,
  ) {}

  /** Сменить WS-команду подписки; следующий кадр подпишется заново, даже на том же сокете. */
  public setCommand(command: WsCommand): void {
    this._command = command;
    if (this._sub && !sameCommand(this._sub.command, command)) this._sub = undefined;
  }

  /** Разрешал ли пользователь микрофон на этом origin ранее (persistent). */
  public hasGrantedBefore(): boolean {
    try {
      return typeof localStorage !== "undefined"
        && localStorage.getItem(MicController._GRANT_KEY) === "1";
    } catch {
      return false;
    }
  }

  /** Запомнить успешный захват — чтобы следующие звонки авто-стартовали молча. */
  public markGranted(): void {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(MicController._GRANT_KEY, "1");
      }
    } catch {
      /* ignore (private mode / disabled storage) */
    }
  }

  public async queryPermission(): Promise<MicPermission> {
    try {
      const perms = (navigator as Navigator & {
        permissions?: { query: (d: { name: PermissionName }) => Promise<PermissionStatus> };
      }).permissions;
      const status = await perms?.query({ name: "microphone" as PermissionName });
      return (status?.state as MicPermission) ?? "unknown";
    } catch {
      return "unknown";
    }
  }

  public get secure(): boolean {
    return typeof window !== "undefined" && window.isSecureContext === true;
  }

  /** Снимок для диагностики звонка: без содержимого звука. */
  public stats(): Record<string, unknown> {
    const conn = this._getConn();
    return {
      active: this.active,
      engaged: this.engaged,
      handler: this._sub !== undefined,
      sub: conn !== undefined && this._sub !== undefined && this._sub.socket === conn.socket,
      sent: this._sent,
    };
  }

  /** Захват идёт или запускается: для кнопки это «микрофон включён». */
  public get engaged(): boolean {
    return this.active || this._starting !== undefined;
  }

  public start(): Promise<void> {
    if (this.active) return Promise.resolve();
    if (this._starting) return this._starting;
    const run = {};
    this._run = run;
    this._sent = 0;
    this._emit("ul_start");
    const starting = this._start(run).finally(() => {
      if (this._starting !== starting) return;
      this._starting = undefined;
      // Запуск закончился (в т.ч. отказом до первого await): кнопка и баннер
      // должны увидеть, что микрофон больше не «запускается».
      this._onChange();
    });
    this._starting = starting;
    this._onChange(); // кнопка сразу «включён»: второй тап выключает
    return starting;
  }

  private async _start(run: object): Promise<void> {
    const conn = this._getConn();
    if (!conn) {
      this._fail("нет связи с Home Assistant");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this._fail("микрофон недоступен (нужен HTTPS-origin)");
      return;
    }
    // Ресурсы этого запуска видны и stop() (`_startRes`): выключение освобождает
    // дорожку сразу. Полученное уже после отмены освобождает сам запуск.
    const res: Partial<AudioCtxRefs> = {};
    this._startRes = res;
    const cancelled = (): boolean => {
      if (this._run === run) return false;
      releaseCapture(res);
      return true;
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      res.stream = stream;
      if (cancelled()) return;
      this._capture(true); // дорожка живая: Android уже в режиме разговора
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ac = new Ctor();
      res.ac = ac;
      const sampleRate = ac.sampleRate;

      // Переподписка посреди разговора могла начаться до stop() — дождёмся её,
      // чтобы не зарегистрировать на том же сокете второй handler. Подписка,
      // полученная уже после stop(), остаётся для следующего запуска на этом сокете.
      await this._subscribing?.catch(() => undefined);
      if (cancelled()) return;
      if (!this._validSub(conn, sampleRate)) {
        try {
          await this._subscribe(conn, sampleRate);
        } catch (err) {
          // Разрыв до ответа — разговор идёт: захват поднимаем, а подписку
          // сделает первый кадр на новом сокете (как переподписку в разговоре).
          if (!isConnectionLost(err)) throw err;
          this._emit("ul_lost");
        }
      }
      if (cancelled()) return;

      await ac.audioWorklet.addModule(this._workletUrl());
      if (cancelled()) return;
      const capture = new AudioWorkletNode(ac, "eg-pcm-int16", { numberOfOutputs: 0 });
      res.node = capture;
      capture.port.onmessage = (e: MessageEvent<Int16Array>) => {
        this._sendFrame(e.data, sampleRate, capture);
      };
      const src = ac.createMediaStreamSource(stream);
      res.src = src;
      src.connect(capture);

      if (this._startRes === res) this._startRes = undefined; // владелец теперь _ctx
      this._ctx = { ac, stream, node: capture, src };
      this._emit("ul_on");
      this.active = true;
      this.lastError = "";
      this.markGranted(); // origin разрешён → следующие звонки авто-стартуют молча
      this._onChange();
    } catch (err) {
      if (cancelled()) return;
      this._capture(false); // до остановки дорожек
      releaseCapture(res);
      this._fail(errorText(err));
    }
  }

  public stop(): void {
    if (this.engaged) this._emit("ul_stop");
    this._capture(false); // до остановки дорожек
    this._run = undefined; // незавершённый запуск больше не владелец
    this._starting = undefined;
    if (this._startRes) releaseCapture(this._startRes);
    this._startRes = undefined;
    const c = this._ctx;
    this._ctx = undefined;
    if (c) releaseCapture(c);
    this.active = false;
    if (this._wUrl) {
      try {
        URL.revokeObjectURL(this._wUrl);
      } catch {
        /* ignore */
      }
      this._wUrl = undefined;
    }
    this._onChange();
  }

  /** Подписка, годная для текущего сокета соединения, иначе `undefined`. */
  private _validSub(conn: HaConn, sampleRate: number): UplinkSub | undefined {
    const sub = this._sub;
    if (!sub || !conn.socket || sub.socket !== conn.socket || sub.sampleRate !== sampleRate
      || !sameCommand(sub.command, this._command)) {
      return undefined;
    }
    return sub;
  }

  /** Зарегистрировать binary-handler на текущем соединении (одна подписка за раз). */
  private _subscribe(conn: HaConn, sampleRate: number): Promise<UplinkSub> {
    const command = this._command;
    const pending = (async (): Promise<UplinkSub> => {
      try {
        const res = (await conn.sendMessagePromise({
          ...command,
          sample_rate: sampleRate,
        })) as { handler_id: number };
        // Сокет берём ПОСЛЕ ответа: результат доставил именно он (hajs отвергает
        // команды, оставшиеся в полёте при разрыве, а сокет меняется только
        // отдельным событием переподключения — не между ответом и продолжением).
        const sub = { handlerId: res.handler_id, sampleRate, socket: conn.socket!, command };
        this._sub = sub;
        this._emit("ul_sub");
        return sub;
      } finally {
        this._subscribing = undefined;
      }
    })();
    this._subscribing = pending;
    return pending;
  }

  /**
   * Кадр worklet-а → бинарный фрейм в текущий сокет. Шлём только с handler_id,
   * полученным на этом сокете; сокет сменился (переподключение посреди
   * разговора) → одна переподписка, кадры до её ответа отбрасываются.
   */
  private _sendFrame(i16: Int16Array, sampleRate: number, node: AudioWorkletNode): void {
    const conn = this._getConn();
    const socket = conn?.socket;
    if (!conn || !socket || socket.readyState !== 1) return;
    const sub = this._validSub(conn, sampleRate);
    if (!sub) {
      if (!this._subscribing) {
        this._emit("ul_resub");
        this._subscribe(conn, sampleRate).catch((err: unknown) => {
          // Разрыв до ответа — не конец разговора: следующий кадр на новом сокете
          // подпишется снова. Отказ сервера — микрофон останавливается.
          if (isConnectionLost(err)) this._emit("ul_lost");
          else if (this._ctx?.node === node) this._fail(errorText(err));
        });
      }
      return;
    }
    const frame = new Uint8Array(1 + i16.byteLength);
    frame[0] = sub.handlerId;
    frame.set(new Uint8Array(i16.buffer), 1);
    socket.send(frame);
    this._sent++;
  }

  private _emit(name: string): void {
    try {
      this.onEvent?.(name);
    } catch {
      /* диагностика не мешает микрофону */
    }
  }

  /** Сообщить об открытии или закрытии захвата — один раз на каждое изменение. */
  private _capture(open: boolean): void {
    if (this._captureAnnounced === open) return;
    this._captureAnnounced = open;
    try {
      this.onCapture?.(open);
    } catch {
      /* голос гостя не мешает микрофону */
    }
  }

  private _fail(msg: string): void {
    this._emit("ul_err");
    this.lastError = msg;
    this.stop();
  }

  private _workletUrl(): string {
    if (this._wUrl) return this._wUrl;
    const code = `
      class EgPcmInt16 extends AudioWorkletProcessor {
        process(inputs) {
          const ch = inputs[0] && inputs[0][0];
          if (ch && ch.length) {
            const i16 = new Int16Array(ch.length);
            for (let i = 0; i < ch.length; i++) {
              const s = Math.max(-1, Math.min(1, ch[i]));
              i16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
            }
            this.port.postMessage(i16, [i16.buffer]);
          }
          return true;
        }
      }
      registerProcessor("eg-pcm-int16", EgPcmInt16);`;
    this._wUrl = URL.createObjectURL(new Blob([code], { type: "application/javascript" }));
    return this._wUrl;
  }
}
