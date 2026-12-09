// Подписка uplink-микрофона живёт ровно столько, сколько HA-WebSocket, на котором
// её сделали (A-161). home-assistant-js-websocket при переподключении ставит в
// `connection.socket` НОВЫЙ WebSocket (между ними — `undefined`), а binary-handler
// прежнего соединения HA уже снял. Фейк соединения ведёт себя так же.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MicController } from "../src/components/mic-controller.js";

class FakeSocket {
  public readyState = 1;
  public readonly sent: Uint8Array[] = [];
  public send(data: Uint8Array): void {
    this.sent.push(data);
  }
}

type SubscribeReply = { handler_id: number };

class FakeConn {
  public socket?: FakeSocket = new FakeSocket();
  public readonly subscribes: { socket?: FakeSocket; msg: Record<string, unknown> }[] = [];
  /** Ответы на очередные подписки: число — handler_id, функция — свой промис. */
  public replies: (number | (() => Promise<SubscribeReply>))[] = [];

  public sendMessagePromise = (msg: Record<string, unknown>): Promise<unknown> => {
    this.subscribes.push({ socket: this.socket, msg });
    const next = this.replies.shift();
    if (typeof next === "function") return next();
    return Promise.resolve({ handler_id: next ?? 99 });
  };

  /** Переподключение: старый сокет закрыт, на его месте новый (как `_setSocket`). */
  public reconnect(): FakeSocket {
    if (this.socket) this.socket.readyState = 3;
    this.socket = new FakeSocket();
    return this.socket;
  }
}

class FakeWorkletNode {
  public static last?: FakeWorkletNode;
  public port: { onmessage: ((e: MessageEvent<Int16Array>) => void) | null } = { onmessage: null };
  constructor() {
    FakeWorkletNode.last = this;
  }
  public disconnect(): void {}
}

class FakeAudioContext {
  public sampleRate = 48000;
  public audioWorklet = { addModule: async (): Promise<void> => {} };
  public createMediaStreamSource(): { connect: () => void; disconnect: () => void } {
    return { connect: () => {}, disconnect: () => {} };
  }
  public close(): Promise<void> {
    return Promise.resolve();
  }
}

/** Кадр от worklet-а (как `port.postMessage(i16)`). */
function emitFrame(): void {
  const node = FakeWorkletNode.last;
  node?.port.onmessage?.({ data: new Int16Array([1, -1]) } as MessageEvent<Int16Array>);
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Чем hajs 9.9.0 отклоняет команды в полёте при закрытии сокета (`connectionLost()`). */
const CONNECTION_LOST = { type: "result", success: false, error: { code: 3, message: "Connection lost" } };

function deferred(): { promise: Promise<SubscribeReply>; resolve: (v: SubscribeReply) => void; reject: (e: unknown) => void } {
  let resolve!: (v: SubscribeReply) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<SubscribeReply>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("MicController: подписка uplink привязана к сокету соединения (A-161)", () => {
  let conn: FakeConn;
  let mic: MicController;

  beforeEach(() => {
    FakeWorkletNode.last = undefined;
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => {} }] }) },
    });
    vi.stubGlobal("window", { AudioContext: FakeAudioContext, isSecureContext: true });
    vi.stubGlobal("AudioWorkletNode", FakeWorkletNode);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:worklet");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    conn = new FakeConn();
    mic = new MicController(() => conn as never);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("новый start() после переподключения подписывается заново и шлёт кадры с новым handler_id в новый сокет", async () => {
    conn.replies = [1, 2];
    const oldSocket = conn.socket!;
    await mic.start();
    mic.stop();

    const newSocket = conn.reconnect();
    await mic.start();
    emitFrame();

    expect(conn.subscribes.map((s) => s.socket)).toEqual([oldSocket, newSocket]);
    expect(newSocket.sent).toHaveLength(1);
    expect(newSocket.sent[0][0]).toBe(2);
    expect(oldSocket.sent).toHaveLength(0);
  });

  it("тот же сокет: повторный start() переиспользует handler (slot-leak guard)", async () => {
    conn.replies = [1, 2];
    await mic.start();
    mic.stop();
    await mic.start();
    emitFrame();

    expect(conn.subscribes).toHaveLength(1);
    expect(conn.socket!.sent).toHaveLength(1);
    expect(conn.socket!.sent[0][0]).toBe(1);
  });

  it("переподключение посреди разговора: одна переподписка, кадры уходят в новый сокет с новым handler_id", async () => {
    const second = deferred();
    conn.replies = [1, () => second.promise];
    const oldSocket = conn.socket!;
    await mic.start();
    emitFrame();
    expect(oldSocket.sent.map((f) => f[0])).toEqual([1]);

    // Разрыв: hajs держит socket=undefined до нового соединения — кадры некуда слать.
    oldSocket.readyState = 3;
    conn.socket = undefined;
    emitFrame();
    expect(conn.subscribes).toHaveLength(1);

    const newSocket = new FakeSocket();
    conn.socket = newSocket;
    emitFrame();
    emitFrame();
    emitFrame();
    // Пока handler нового соединения не получен — ни одного кадра и ровно одна подписка.
    expect(conn.subscribes.map((s) => s.socket)).toEqual([oldSocket, newSocket]);
    expect(newSocket.sent).toHaveLength(0);

    second.resolve({ handler_id: 2 });
    await flush();
    emitFrame();

    expect(mic.active).toBe(true);
    expect(newSocket.sent.map((f) => f[0])).toEqual([2]);
    expect(oldSocket.sent).toHaveLength(1);
  });

  it("разрыв до ответа переподписки посреди разговора — микрофон жив, после восстановления кадры идут", async () => {
    const pending = deferred();
    conn.replies = [1, () => pending.promise, 3];
    await mic.start();
    conn.reconnect();
    emitFrame(); // переподписка на втором сокете
    expect(conn.subscribes).toHaveLength(2);

    conn.socket = undefined; // hajs `_handleClose`: сокета нет, команда в полёте отклонена
    pending.reject(CONNECTION_LOST);
    await flush();
    expect(mic.active).toBe(true);
    expect(mic.lastError).toBe("");

    const third = new FakeSocket();
    conn.socket = third;
    emitFrame(); // первый кадр на новом сокете — новая подписка
    await flush();
    emitFrame();
    expect(conn.subscribes).toHaveLength(3);
    expect(third.sent.map((f) => f[0])).toEqual([3]);
  });

  it("разрыв до ответа первой подписки — захват поднимается и подписывается на новом сокете", async () => {
    const pending = deferred();
    conn.replies = [() => pending.promise, 2];
    const started = mic.start();
    await flush();
    conn.socket = undefined;
    pending.reject(CONNECTION_LOST);
    await started;
    expect(mic.active).toBe(true);

    const fresh = new FakeSocket();
    conn.socket = fresh;
    emitFrame();
    await flush();
    emitFrame();
    expect(fresh.sent.map((f) => f[0])).toEqual([2]);
  });

  it("ошибка подписки на start(): микрофон не активен и кадры не уходят", async () => {
    conn.replies = [() => Promise.reject({ code: "no_active_call", message: "Нет активного вызова" })];
    await mic.start();
    emitFrame();

    expect(mic.active).toBe(false);
    expect(mic.lastError).toBe("Нет активного вызова");
    expect(conn.socket!.sent).toHaveLength(0);
  });

  it("ошибка переподписки посреди разговора: микрофон останавливается, кадры не уходят", async () => {
    conn.replies = [1, () => Promise.reject({ code: "no_active_call", message: "Нет активного вызова" })];
    await mic.start();
    const newSocket = conn.reconnect();
    emitFrame();
    await flush();
    emitFrame();

    expect(mic.active).toBe(false);
    expect(mic.lastError).not.toBe("");
    expect(newSocket.sent).toHaveLength(0);
  });
});

// Один владелец запуска захвата (ревью A-161, R1/R2): stop() отменяет незавершённый
// start(), поздно полученные ресурсы освобождаются; параллельные start() не создают
// второй захват и второй handler. Проверяется только через публичные start()/stop().
describe("MicController: один владелец запуска захвата", () => {
  let conn: FakeConn;
  let mic: MicController;
  let tracks: { stopped: boolean; stop: () => void }[];
  let nodes: FakeWorkletNode[];
  let contexts: { closed: boolean }[];

  beforeEach(() => {
    tracks = [];
    nodes = [];
    contexts = [];
    vi.stubGlobal("navigator", {
      mediaDevices: {
        getUserMedia: async () => {
          const t = { stopped: false, stop(): void { this.stopped = true; } };
          tracks.push(t);
          return { getTracks: () => [t] };
        },
      },
    });
    class TrackedContext extends FakeAudioContext {
      public closed = false;
      constructor() {
        super();
        contexts.push(this);
      }
      public override close(): Promise<void> {
        this.closed = true;
        return Promise.resolve();
      }
    }
    class TrackedNode extends FakeWorkletNode {
      constructor() {
        super();
        nodes.push(this);
      }
    }
    vi.stubGlobal("window", { AudioContext: TrackedContext, isSecureContext: true });
    vi.stubGlobal("AudioWorkletNode", TrackedNode);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:worklet");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    conn = new FakeConn();
    mic = new MicController(() => conn as never);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function emitAll(): void {
    for (const node of nodes) node.port.onmessage?.({ data: new Int16Array([1, -1]) } as MessageEvent<Int16Array>);
  }

  it("R1: stop() во время ожидания подписки — захват не оживает, ресурсы освобождены", async () => {
    const reply = deferred();
    conn.replies = [() => reply.promise];
    const started = mic.start();
    await flush();
    expect(conn.subscribes).toHaveLength(1);

    mic.stop(); // карточку убрали со страницы, пока ответ подписки в полёте
    reply.resolve({ handler_id: 1 });
    await started;
    emitAll();

    expect(mic.active).toBe(false);
    expect(tracks.every((t) => t.stopped)).toBe(true);
    expect(contexts.every((c) => c.closed)).toBe(true);
    expect(conn.socket!.sent).toHaveLength(0);
  });

  it("R1: после отменённого запуска следующий start() на том же сокете переиспользует handler", async () => {
    const reply = deferred();
    conn.replies = [() => reply.promise, 2];
    const started = mic.start();
    await flush();
    mic.stop();
    reply.resolve({ handler_id: 1 });
    await started;

    await mic.start();
    emitAll();

    expect(conn.subscribes).toHaveLength(1);
    expect(mic.active).toBe(true);
    expect(conn.socket!.sent.map((f) => f[0])).toEqual([1]);
  });

  it("stop() во время ожидания подписки освобождает дорожку и контекст сразу, не дожидаясь ответа", async () => {
    const reply = deferred();
    conn.replies = [() => reply.promise];
    const started = mic.start();
    await flush(); // getUserMedia отдал дорожку, подписка в полёте
    expect(tracks).toHaveLength(1);

    mic.stop();
    expect(tracks[0].stopped).toBe(true);
    expect(contexts.every((c) => c.closed)).toBe(true);
    reply.resolve({ handler_id: 1 });
    await started;
  });

  it("отказ до первого await (нет getUserMedia) — карточка узнаёт, что запуск кончился", async () => {
    vi.stubGlobal("navigator", {});
    const seen: boolean[] = [];
    const m = new MicController(() => conn as never, () => seen.push(m.engaged));
    await m.start();
    await flush();
    expect(m.engaged).toBe(false);
    expect(seen[seen.length - 1]).toBe(false);
    expect(m.lastError).not.toBe("");
  });

  it("R2: два start() до ответа подписки — один захват и одна подписка; stop() глушит всё", async () => {
    const reply = deferred();
    conn.replies = [() => reply.promise, 2];
    const a = mic.start();
    const b = mic.start();
    await flush();
    reply.resolve({ handler_id: 1 });
    await Promise.all([a, b]);

    expect(conn.subscribes).toHaveLength(1);
    expect(tracks).toHaveLength(1);
    expect(nodes).toHaveLength(1);
    expect(mic.active).toBe(true);

    mic.stop();
    emitAll();
    expect(tracks.every((t) => t.stopped)).toBe(true);
    expect(conn.socket!.sent).toHaveLength(0);
  });

  describe("onCapture: сигнал «захват открыт/закрыт» для голоса гостя (A-163)", () => {
    it("true — сразу после getUserMedia с живой дорожкой, false — при stop() до остановки дорожек", async () => {
      const seen: { open: boolean; tracksLive: boolean }[] = [];
      mic.onCapture = (open) => seen.push({ open, tracksLive: tracks.some((t) => !t.stopped) });
      const reply = deferred();
      conn.replies = [() => reply.promise];
      const started = mic.start();
      await flush();
      // Подписка uplink ещё в полёте, а захват уже открыт.
      expect(seen).toEqual([{ open: true, tracksLive: true }]);
      reply.resolve({ handler_id: 1 });
      await started;

      mic.stop();
      mic.stop(); // повторный stop() второго сигнала не даёт
      expect(seen).toEqual([{ open: true, tracksLive: true }, { open: false, tracksLive: true }]);
      expect(tracks.every((t) => t.stopped)).toBe(true);
    });

    it("отказ getUserMedia — сигнала нет", async () => {
      const seen: boolean[] = [];
      mic.onCapture = (open) => seen.push(open);
      vi.stubGlobal("navigator", {
        mediaDevices: { getUserMedia: async () => Promise.reject(new Error("NotAllowedError")) },
      });
      await mic.start();
      expect(seen).toEqual([]);
    });

    it("сбой после захвата (отказ подписки) — открытие и закрытие", async () => {
      const seen: boolean[] = [];
      mic.onCapture = (open) => seen.push(open);
      conn.replies = [() => Promise.reject({ code: "no_active_call", message: "Нет активного вызова" })];
      await mic.start();
      expect(seen).toEqual([true, false]);
      expect(mic.active).toBe(false);
    });
  });
});

describe("MicController: WS-команда подписки параметризуется (учебный вызов)", () => {
  let conn: FakeConn;
  let mic: MicController;
  const T1 = { type: "elektronny_gorod/test_call/guest_mic", test_call_id: "t1" };
  const T2 = { type: "elektronny_gorod/test_call/guest_mic", test_call_id: "t2" };

  beforeEach(() => {
    FakeWorkletNode.last = undefined;
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => {} }] }) },
    });
    vi.stubGlobal("window", { AudioContext: FakeAudioContext, isSecureContext: true });
    vi.stubGlobal("AudioWorkletNode", FakeWorkletNode);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:worklet");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    conn = new FakeConn();
    mic = new MicController(() => conn as never);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("default uplink subscribe message is unchanged", async () => {
    await mic.start();
    expect(conn.subscribes[0].msg).toEqual({ type: "elektronny_gorod/intercom_uplink", sample_rate: 48000 });
  });

  it("custom command carries its params", async () => {
    mic.setCommand(T1);
    await mic.start();
    expect(conn.subscribes[0].msg).toEqual({ ...T1, sample_rate: 48000 });
  });

  it("second test call on the same socket subscribes again", async () => {
    conn.replies = [1, 2];
    mic.setCommand(T1);
    await mic.start();
    mic.stop();
    mic.setCommand(T2);
    await mic.start();
    emitFrame();

    expect(conn.subscribes).toHaveLength(2);
    expect(conn.subscribes[1].msg).toEqual({ ...T2, sample_rate: 48000 });
    expect(conn.socket!.sent).toHaveLength(1);
    expect(conn.socket!.sent[0][0]).toBe(2);
  });

  it("same command keeps the subscription", async () => {
    mic.setCommand(T1);
    await mic.start();
    mic.stop();
    mic.setCommand({ ...T1 });
    await mic.start();
    emitFrame();
    expect(conn.subscribes).toHaveLength(1);
    expect(conn.socket!.sent).toHaveLength(1);
  });

  it("same command in a different key order keeps the subscription", async () => {
    mic.setCommand({ type: T1.type, test_call_id: "t1" });
    await mic.start();
    mic.stop();
    mic.setCommand({ test_call_id: "t1", type: T1.type });
    await mic.start();
    emitFrame();
    expect(conn.subscribes).toHaveLength(1);
    expect(conn.socket!.sent).toHaveLength(1);
  });
});
