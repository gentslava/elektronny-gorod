import { describe, expect, it } from "vitest";

import {
  type StageState,
  mountsPlayer,
  pickStageContent,
  resolveStageState,
  streamPublished,
} from "../src/components/call-stage.js";
import { pickCameraEntity } from "../src/components/call-video.js";
import { type CallPhase, deriveView } from "../src/state-machine.js";

describe("pickStageContent", () => {
  it("live → видео", () => {
    expect(pickStageContent("live")).toBe("video");
  });
  it("video_pending → плейсхолдер ожидания видео", () => {
    expect(pickStageContent("video_pending")).toBe("placeholder-pending");
  });
  it("camera_off → плейсхолдер камеры", () => {
    expect(pickStageContent("camera_off")).toBe("placeholder-camera");
  });
  it("connection_lost → плейсхолдер связи", () => {
    expect(pickStageContent("connection_lost")).toBe("placeholder-connection");
  });
  it("ended → затемнение без живого плеера", () => {
    expect(pickStageContent("ended")).toBe("dimmed");
  });
});

describe("streamPublished", () => {
  it("бит STREAM в supported_features", () => {
    expect(streamPublished({ state: "idle", attributes: { supported_features: 2 } })).toBe(true);
    expect(streamPublished({ state: "idle", attributes: { supported_features: 3 } })).toBe(true);
  });
  it("без бита, без атрибута или без сущности — нет", () => {
    expect(streamPublished({ state: "idle", attributes: { supported_features: 0 } })).toBe(false);
    expect(streamPublished({ state: "idle", attributes: { supported_features: 1 } })).toBe(false);
    expect(streamPublished({ state: "idle", attributes: {} })).toBe(false);
    expect(streamPublished(undefined)).toBe(false);
  });
});

// Сущности — как их видит карточка: камера вызова доступна вне разговора (A-155)
// и объявляет STREAM только при готовом media вызова.
const CALL = "camera.intercom_call";
const DOORBELL = "camera.podyezd";
type States = Record<string, { state: string; attributes: Record<string, unknown> }>;
const callIdle = { state: "idle", attributes: { supported_features: 0 } };
const callReady = { state: "idle", attributes: { supported_features: 2 } };
const doorbell = { state: "idle", attributes: { supported_features: 2 } };

/** То же сведение, что делает карточка: фаза → видео → сущность → стейдж. */
function stageFor(
  phase: CallPhase,
  states: States,
  doorbellCamera: string | null = DOORBELL,
): { cam?: string; stage: StageState } {
  const view = deriveView(phase);
  const cam = pickCameraEntity(view.video, {
    camera: CALL,
    doorbell_camera: doorbellCamera ?? undefined,
  });
  const stage = resolveStageState({
    ended: phase === "ended",
    isError: view.isError,
    callCamera: cam !== undefined && cam === CALL,
    answered: phase === "active",
    cam: cam ? states[cam] : undefined,
  });
  return { cam, stage };
}

/** Плеер какой камеры смонтирован: full и compact решают через mountsPlayer. */
function mounted(
  phase: CallPhase,
  states: States,
  doorbellCamera: string | null = DOORBELL,
): string | undefined {
  const { cam, stage } = stageFor(phase, states, doorbellCamera);
  return mountsPlayer(stage) ? cam : undefined;
}

describe("плеер камеры вызова (full и compact)", () => {
  it("idle — плеера вызова нет", () => {
    expect(mounted("idle", { [CALL]: callIdle, [DOORBELL]: doorbell })).toBeUndefined();
  });

  it("ringing и connecting — превью домофона, камера вызова не монтируется", () => {
    for (const phase of ["ringing", "connecting"] as const) {
      expect(mounted(phase, { [CALL]: callIdle, [DOORBELL]: doorbell })).toBe(DOORBELL);
    }
  });

  it("превью домофона не зависит от готовности камеры вызова", () => {
    const plainDoorbell = { state: "idle", attributes: {} };
    expect(mounted("ringing", { [DOORBELL]: plainDoorbell })).toBe(DOORBELL);
  });

  it("active без опубликованного STREAM — ждём видео, плеер не монтируется", () => {
    expect(stageFor("active", { [CALL]: callIdle }).stage).toBe("video_pending");
    expect(mounted("active", { [CALL]: callIdle })).toBeUndefined();
  });

  it("active со STREAM — плеер камеры вызова", () => {
    expect(stageFor("active", { [CALL]: callReady }).stage).toBe("live");
    expect(mounted("active", { [CALL]: callReady })).toBe(CALL);
  });

  it("без doorbell_camera превью — камера вызова: до ответа плеера нет, «Видео недоступно»", () => {
    for (const phase of ["ringing", "connecting"] as const) {
      expect(stageFor(phase, { [CALL]: callIdle }, null)).toEqual({
        cam: CALL,
        stage: "camera_off",
      });
      expect(mounted(phase, { [CALL]: callIdle }, null)).toBeUndefined();
    }
    expect(mounted("active", { [CALL]: callIdle }, null)).toBeUndefined();
    expect(mounted("active", { [CALL]: callReady }, null)).toBe(CALL);
  });

  it("active, видео не придёт (мост не поднялся) — «Видео недоступно», а не ожидание", () => {
    const noVideo = { state: "idle", attributes: { supported_features: 0, video_unavailable: true } };
    expect(stageFor("active", { [CALL]: noVideo }).stage).toBe("camera_off");
    expect(mounted("active", { [CALL]: noVideo })).toBeUndefined();
  });

  it("ended и error снимают плеер, даже если STREAM ещё опубликован", () => {
    expect(mounted("ended", { [CALL]: callReady })).toBeUndefined();
    expect(mounted("error", { [CALL]: callReady })).toBeUndefined();
    expect(stageFor("ended", { [CALL]: callReady }).stage).toBe("ended");
    expect(stageFor("error", { [CALL]: callReady }).stage).toBe("connection_lost");
  });

  it("unavailable и отсутствующая камера — по-прежнему отказ", () => {
    expect(stageFor("active", { [CALL]: { state: "unavailable", attributes: {} } }).stage).toBe(
      "camera_off",
    );
    expect(stageFor("active", {}).stage).toBe("camera_off");
    expect(stageFor("ringing", {}).stage).toBe("camera_off");
  });

  it("звонок за звонком: между вызовами плеер снят, следующий монтируется заново", () => {
    const sequence: Array<[CallPhase, States]> = [
      ["active", { [CALL]: callReady }],
      ["ended", { [CALL]: callIdle }],
      ["idle", { [CALL]: callIdle }],
      ["ringing", { [CALL]: callIdle, [DOORBELL]: doorbell }],
      ["active", { [CALL]: callIdle }],
      ["active", { [CALL]: callReady }],
    ];
    expect(sequence.map(([phase, states]) => mounted(phase, states))).toEqual([
      CALL,
      undefined,
      undefined,
      DOORBELL,
      undefined,
      CALL,
    ]);
  });
});
