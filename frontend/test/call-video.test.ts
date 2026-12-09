import { describe, expect, it } from "vitest";

import { VideoWatch, type WatchedVideo, pickCameraEntity } from "../src/components/call-video.js";

const cfg = { camera: "camera.intercom_call", doorbell_camera: "camera.podyezd_2" };

describe("pickCameraEntity", () => {
  it("active (video=call) → камера вызова", () => {
    expect(pickCameraEntity("call", cfg)).toBe("camera.intercom_call");
  });

  it("ringing (video=doorbell) → камера домофона", () => {
    expect(pickCameraEntity("doorbell", cfg)).toBe("camera.podyezd_2");
  });

  it("doorbell без doorbell_camera → падает на camera", () => {
    expect(pickCameraEntity("doorbell", { camera: "camera.x" })).toBe("camera.x");
  });

  it("video=none → ничего", () => {
    expect(pickCameraEntity("none", cfg)).toBeUndefined();
  });
});

function video(over: Partial<WatchedVideo> = {}): WatchedVideo & { plays: number } {
  const v = {
    paused: false,
    readyState: 4,
    currentTime: 0,
    muted: false,
    plays: 0,
    play(): Promise<void> {
      v.plays++;
      v.paused = false;
      return Promise.resolve();
    },
    ...over,
  };
  return v;
}

describe("VideoWatch: LIVE только когда видео идёт (A-162)", () => {
  it("currentTime растёт — видео идёт", () => {
    const w = new VideoWatch();
    const v = video({ currentTime: 1 });
    expect(w.tick([v])).toBe(false); // первый взгляд — сравнивать не с чем
    v.currentTime = 2;
    expect(w.tick([v])).toBe(true);
  });

  it("первый кадр стоит (currentTime не растёт) — не LIVE", () => {
    const w = new VideoWatch();
    const v = video({ currentTime: 0.04 });
    w.tick([v]);
    expect(w.tick([v])).toBe(false);
  });

  it("пауза после loadeddata — будим play() без звука", () => {
    const w = new VideoWatch();
    const v = video({ paused: true, readyState: 2, muted: false });
    expect(w.tick([v])).toBe(false);
    expect(v.plays).toBe(1);
    expect(v.muted).toBe(true);
  });

  it("до loadeddata play() не трогаем", () => {
    const w = new VideoWatch();
    const v = video({ paused: true, readyState: 1 });
    w.tick([v]);
    expect(v.plays).toBe(0);
  });

  it("отказ play() не роняет сторожа", () => {
    const w = new VideoWatch();
    const v = video({ paused: true, readyState: 2, play: () => Promise.reject(new Error("NotAllowedError")) });
    expect(() => w.tick([v])).not.toThrow();
  });

  it("HLS идёт, пока WebRTC стоит на первом кадре — LIVE по любому идущему видео", () => {
    const w = new VideoWatch();
    const webrtc = video({ currentTime: 0.04 });
    const hls = video({ currentTime: 3 });
    w.tick([webrtc, hls]);
    hls.currentTime = 4;
    expect(w.tick([webrtc, hls])).toBe(true);
  });

  it("кадры стоят, а currentTime растёт (звук MediaStream идёт) — не LIVE", () => {
    const w = new VideoWatch();
    let frames = 120;
    const v = video({ currentTime: 5, getVideoPlaybackQuality: () => ({ totalVideoFrames: frames }) });
    w.tick([v]);
    v.currentTime = 6; // время идёт, кадров нет
    expect(w.tick([v])).toBe(false);
    frames = 145;
    v.currentTime = 7;
    expect(w.tick([v])).toBe(true);
  });

  it("браузер не считает кадры (счётчик 0) — признак currentTime", () => {
    const w = new VideoWatch();
    const v = video({ currentTime: 1, getVideoPlaybackQuality: () => ({ totalVideoFrames: 0 }) });
    w.tick([v]);
    v.currentTime = 2;
    expect(w.tick([v])).toBe(true);
  });

  it("reset — новое видео сравнивается заново", () => {
    const w = new VideoWatch();
    const v = video({ currentTime: 1 });
    w.tick([v]);
    w.reset();
    v.currentTime = 2;
    expect(w.tick([v])).toBe(false);
  });
});
