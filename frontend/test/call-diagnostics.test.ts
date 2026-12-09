// Диагностика звонка в журнал HA (ADR-0018): формат снимка без адресов, частота,
// склейка событий, остановка.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CallDiagnostics,
  DIAG_PREFIX,
  installPeerConnectionTracker,
  peerConnectionFor,
  scrub,
  summarizeRtcStats,
  uaSummary,
} from "../src/components/call-diagnostics.js";

const IP_OR_PORT = /\b(?:\d{1,3}\.){3}\d{1,3}\b|\b[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7}\b|"port"|"address"|"ip"|"url"/i;

describe("uaSummary", () => {
  it("Android WebView приложения HA", () => {
    const ua = "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 Home Assistant/2026.11.1";
    expect(uaSummary(ua)).toBe("android/chrome131/webview/ha-app");
  });

  it("iOS WKWebView приложения HA", () => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Home Assistant/2026.11";
    expect(uaSummary(ua)).toBe("ios/safari/webview/ha-app");
  });

  it("десктопный Chrome и Firefox", () => {
    expect(uaSummary("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toBe("mac/chrome131");
    expect(uaSummary("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0")).toBe("windows/firefox133");
  });
});

describe("summarizeRtcStats: без адресов и портов", () => {
  const report = [
    { id: "T1", type: "transport", selectedCandidatePairId: "CP1" },
    { id: "CP1", type: "candidate-pair", state: "succeeded", nominated: true, localCandidateId: "L1", remoteCandidateId: "R1", currentRoundTripTime: 0.0423 },
    { id: "L1", type: "local-candidate", candidateType: "relay", protocol: "udp", relayProtocol: "tcp", address: "198.51.100.7", port: 51000, url: "turn:turn.example.org:3478" },
    { id: "R1", type: "remote-candidate", candidateType: "host", protocol: "udp", address: "192.168.1.10", ip: "192.168.1.10", port: 40000 },
    { id: "IV", type: "inbound-rtp", kind: "video", bytesReceived: 1000, framesDecoded: 50, keyFramesDecoded: 2, pliCount: 1, packetsLost: 3 },
    { id: "IA", type: "inbound-rtp", kind: "audio", bytesReceived: 400, packetsReceived: 20 },
  ];

  it("тип выбранной пары, входящие видео и звук", () => {
    expect(summarizeRtcStats(report)).toEqual({
      pair: { state: "succeeded", local: "relay/udp/tcp", remote: "host/udp", rtt_ms: 42 },
      in_video: { bytesReceived: 1000, framesDecoded: 50, keyFramesDecoded: 2, pliCount: 1, packetsLost: 3 },
      in_audio: { bytesReceived: 400, packetsReceived: 20 },
    });
  });

  it("ни IP, ни портов, ни URL в выводе", () => {
    expect(JSON.stringify(summarizeRtcStats(report))).not.toMatch(IP_OR_PORT);
  });

  it("Firefox: выбранная пара по флагу selected", () => {
    const ff = [
      { id: "CP", type: "candidate-pair", selected: true, state: "succeeded", localCandidateId: "L", remoteCandidateId: "R" },
      { id: "L", type: "local-candidate", candidateType: "srflx", protocol: "udp" },
      { id: "R", type: "remote-candidate", candidateType: "host", protocol: "tcp" },
    ];
    expect(summarizeRtcStats(ff).pair).toMatchObject({ local: "srflx/udp", remote: "host/tcp" });
  });
});

describe("scrub", () => {
  it("убирает запрещённые ключи и строки-адреса на любой глубине", () => {
    const out = scrub({
      ok: 1,
      address: "x",
      nested: { port: 1, place_id: "p", note: "10.0.0.5", list: ["fe80::1:2", "fine", "http://h"] },
      entity_id: "camera.x",
    });
    expect(out).toEqual({ ok: 1, nested: { note: "[scrubbed]", list: ["[scrubbed]", "fine", "[scrubbed]"] } });
  });
});

describe("peerConnectionFor", () => {
  it("находит peer connection по общему входящему треку видео", () => {
    const track = { id: "t" };
    class FakePc {
      public connectionState = "connected";
      public getReceivers(): { track: unknown }[] {
        return [{ track }];
      }
    }
    const win = { RTCPeerConnection: FakePc } as unknown as Window;
    installPeerConnectionTracker(win);
    const Ctor = (win as unknown as { RTCPeerConnection: new () => FakePc }).RTCPeerConnection;
    const other = new Ctor();
    other.getReceivers = () => [{ track: { id: "other" } }];
    const pc = new Ctor();
    expect(pc).toBeInstanceOf(FakePc);
    expect(peerConnectionFor({ srcObject: { getTracks: () => [track] } }, win)).toBe(pc);
    expect(peerConnectionFor({ srcObject: null }, win)).toBeUndefined();
  });
});

describe("CallDiagnostics: частота, склейка, остановка", () => {
  let sent: string[];
  let now: number;
  let collect: ReturnType<typeof vi.fn>;
  let diag: CallDiagnostics;

  beforeEach(() => {
    vi.useFakeTimers();
    now = 0;
    sent = [];
    collect = vi.fn(() => ({ ph: "active", dl: { sub: true } }));
    diag = new CallDiagnostics(collect, (m) => {
      sent.push(m);
    }, { intervalMs: 2000, minGapMs: 500 }, () => now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const advance = async (ms: number): Promise<void> => {
    now += ms;
    await vi.advanceTimersByTimeAsync(ms);
  };
  const parsed = (): Record<string, unknown>[] => sent.map((m) => JSON.parse(m.slice(DIAG_PREFIX.length)));

  it("старт пишет сразу, дальше раз в 2 с", async () => {
    diag.start("answer_tap");
    await advance(0);
    await advance(2000);
    await advance(2000);
    expect(sent).toHaveLength(3);
    expect(sent[0].startsWith(DIAG_PREFIX)).toBe(true);
    expect(parsed()[0]).toMatchObject({ seq: 1, t: 0, ev: ["answer_tap"], ph: "active" });
    expect(parsed()[2]).toMatchObject({ seq: 3, t: 4, ev: [] });
  });

  it("пачка событий чаще 0,5 с — одна запись", async () => {
    diag.start("start");
    await advance(100);
    diag.event("v_pause_webrtc");
    diag.event("v_playing_webrtc");
    diag.event("v_playing_webrtc"); // дубль подряд не повторяется
    diag.event("dl_sub");
    await advance(400);
    expect(sent).toHaveLength(2);
    expect(parsed()[1].ev).toEqual(["v_pause_webrtc", "v_playing_webrtc", "dl_sub"]);
  });

  it("не больше двух записей в секунду при шквале событий", async () => {
    diag.start("start");
    for (let i = 0; i < 100; i++) {
      diag.event(`e${i % 2}`);
      await advance(10);
    }
    expect(sent.length).toBeLessThanOrEqual(3); // 1 с: старт + не больше двух
  });

  it("stop пишет последний снимок с событием и выключает таймеры", async () => {
    diag.start("start");
    await advance(2000);
    diag.stop("phase_ended");
    await advance(0);
    const count = sent.length;
    expect(parsed()[count - 1].ev).toEqual(["phase_ended"]);
    await advance(10000);
    diag.event("late");
    await advance(1000);
    expect(sent).toHaveLength(count);
    expect(diag.running).toBe(false);
  });

  it("cancel: ни последнего снимка, ни уже собиравшегося, ни тиков", async () => {
    let release!: () => void;
    collect.mockImplementationOnce(() => new Promise((r) => (release = () => r({ ph: "active" }))));
    diag.start("start"); // первый снимок ждёт сбора
    await advance(0);
    diag.cancel();
    release();
    await advance(5000);
    diag.event("late");
    await advance(1000);
    expect(sent).toHaveLength(0);
    expect(diag.running).toBe(false);
  });

  it("cancel после stop гасит ещё собиравшийся последний снимок", async () => {
    diag.start("start");
    await advance(0);
    let release!: () => void;
    collect.mockImplementationOnce(() => new Promise((r) => (release = () => r({ ph: "ended" }))));
    diag.stop("phase_ended");
    await advance(0); // последний снимок уже собирается
    diag.cancel();
    release();
    await advance(0);
    expect(sent).toHaveLength(1); // только стартовый
  });

  it("cancel в том же стеке, что stop, гасит ещё не начатый последний снимок", async () => {
    diag.start("start");
    await advance(0);
    diag.stop("phase_ended");
    diag.cancel();
    await advance(0);
    expect(sent).toHaveLength(1);
  });

  it("событие, ждущее срока, не даёт второй записи, если его отправил тик", async () => {
    diag.start("start"); // запись 1 в 0 мс
    await advance(1500);
    diag.event("a"); // запись 2 в 1500 мс
    await advance(100);
    diag.event("b"); // срок на 2000 мс
    await advance(400); // в 2000 мс тик забирает «b»
    await advance(100);
    expect(parsed().map((p) => p.ev)).toEqual([["start"], ["a"], ["b"]]);
  });

  it("последняя запись stop() остаётся последней, даже если прежний снимок ещё собирается", async () => {
    let release!: () => void;
    collect.mockImplementationOnce(() => ({ ph: "active" }));
    collect.mockImplementationOnce(() => new Promise((r) => (release = () => r({ ph: "active", rtc: {} }))));
    diag.start("start");
    await advance(2000); // тиковый снимок ждёт getStats
    diag.stop("phase_ended");
    await advance(0);
    release();
    await advance(0);
    const events = parsed().map((p) => p.ev);
    expect(events[events.length - 1]).toEqual(["phase_ended"]);
    expect(parsed().map((p) => p.seq)).toEqual([1, 2, 3]);
  });

  it("ошибка сбора и отправки не ломает репортёр", async () => {
    collect.mockImplementationOnce(() => {
      throw new Error("boom");
    });
    const failing = new CallDiagnostics(collect, () => Promise.reject(new Error("offline")), undefined, () => now);
    failing.start("start");
    await advance(0);
    expect(failing.running).toBe(true);
    failing.stop();
  });
});
