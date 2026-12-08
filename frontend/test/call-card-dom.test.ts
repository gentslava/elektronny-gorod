// @vitest-environment happy-dom
// Настоящий рендер карточки (EgIntercomCallCard → EgCallStage / _renderCompact) в DOM:
// когда монтируется плеер камеры вызова и с какими capabilities (A-155).
import { afterEach, beforeAll, describe, expect, it } from "vitest";

type Attrs = Record<string, unknown>;
type StateObj = { entity_id: string; state: string; attributes: Attrs };

/**
 * `ha-camera-stream` фронтенда в части, которая здесь важна: capabilities
 * читаются, только когда сменилась сущность (или камера вернулась из
 * `unavailable`). Смену `supported_features` у той же сущности плеер не видит.
 */
class FakeCameraStream extends HTMLElement {
  public capReads: number[] = [];
  private _stateObj?: StateObj;

  set stateObj(next: StateObj) {
    const old = this._stateObj;
    this._stateObj = next;
    const entityChanged = old?.entity_id !== next.entity_id;
    const becameAvailable = !entityChanged && old?.state === "unavailable" && next.state !== "unavailable";
    if ((entityChanged || becameAvailable) && next.state !== "unavailable") {
      this.capReads.push(Number(next.attributes["supported_features"] ?? 0));
    }
  }

  get stateObj(): StateObj | undefined {
    return this._stateObj;
  }
}

const CALL_CAM = "camera.test_intercom_call";
const DOORBELL_CAM = "camera.test_doorbell";
const SENSOR = "sensor.test_call_state";

interface Snapshot {
  phase: string;
  callId?: string;
  features?: number;
  videoUnavailable?: boolean;
}

function hass(s: Snapshot): unknown {
  return {
    states: {
      [CALL_CAM]: {
        entity_id: CALL_CAM,
        state: "idle",
        attributes: {
          supported_features: s.features ?? 0,
          video_unavailable: s.videoUnavailable ?? false,
        },
      },
      [DOORBELL_CAM]: {
        entity_id: DOORBELL_CAM,
        state: "idle",
        attributes: { supported_features: 2 },
      },
      [SENSOR]: {
        entity_id: SENSOR,
        state: s.phase,
        attributes: { intercom_name: "Test", call_id: s.callId ?? "c1" },
      },
    },
    locale: { language: "ru" },
    callService: async () => undefined,
  };
}

type Card = HTMLElement & { setConfig(c: unknown): void; hass: unknown };

function find(root: ParentNode, selector: string): Element | undefined {
  const direct = root.querySelector(selector);
  if (direct) return direct;
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) {
      const nested = find(el.shadowRoot, selector);
      if (nested) return nested;
    }
  }
  return undefined;
}

function text(root: ParentNode): string {
  let out = "";
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) out += text(el.shadowRoot);
  }
  return out + ((root as Element).textContent ?? "");
}

async function flush(): Promise<void> {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
}

function player(card: Card): FakeCameraStream | undefined {
  return find(card.shadowRoot!, "ha-camera-stream") as FakeCameraStream | undefined;
}

let card: Card | undefined;

async function mount(layout: "full" | "compact", first: Snapshot, extra: Attrs = {}): Promise<Card> {
  card = document.createElement("eg-intercom-call-card") as Card;
  card.setConfig({
    camera: CALL_CAM,
    call_state: SENSOR,
    mic: false,
    mic_autostart: false,
    layout,
    ...extra,
  });
  card.hass = hass(first);
  document.body.append(card);
  await flush();
  return card;
}

async function show(c: Card, ...snapshots: Snapshot[]): Promise<void> {
  // Несколько состояний до рендера Lit — как пачка WS-сообщений.
  for (const s of snapshots) c.hass = hass(s);
  await flush();
}

beforeAll(async () => {
  customElements.define("ha-camera-stream", FakeCameraStream);
  await import("../src/eg-intercom-call-card.js");
});

afterEach(() => {
  card?.remove();
  card = undefined;
});

describe.each(["full", "compact"] as const)("плеер камеры вызова (%s)", (layout) => {
  it("без doorbell_camera: превью звонка не монтирует плеер, ответ в одной пачке — свежие capabilities", async () => {
    const c = await mount(layout, { phase: "ringing" });
    expect(player(c)).toBeUndefined();

    await show(c, { phase: "active" }, { phase: "active", features: 2 });

    const p = player(c);
    expect(p?.stateObj?.entity_id).toBe(CALL_CAM);
    expect(p?.capReads).toEqual([2]);
  });

  it("до STREAM плеера нет, с STREAM — есть, на ended снят, следующий вызов — новый плеер", async () => {
    const c = await mount(layout, { phase: "active" });
    expect(player(c)).toBeUndefined();

    await show(c, { phase: "active", features: 2 });
    const first = player(c);
    expect(first?.capReads).toEqual([2]);

    await show(c, { phase: "ended" });
    expect(player(c)).toBeUndefined();

    await show(c, { phase: "active", callId: "c2" }, { phase: "active", callId: "c2", features: 2 });
    const second = player(c);
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
    expect(second?.capReads).toEqual([2]);
  });

  it("мост не поднялся: «Видео недоступно» вместо вечной «Загрузки видео…»", async () => {
    const c = await mount(layout, { phase: "active" });
    if (layout === "full") expect(text(c.shadowRoot!)).toContain("Загрузка видео…");

    await show(c, { phase: "active", videoUnavailable: true });

    expect(player(c)).toBeUndefined();
    if (layout === "full") {
      const shown = text(c.shadowRoot!);
      expect(shown).toContain("Видео недоступно");
      expect(shown).not.toContain("Загрузка видео…");
    }
  });

  it("с doorbell_camera: превью домофона, ответ в одной пачке — плеер камеры вызова со свежими capabilities", async () => {
    const c = await mount(layout, { phase: "ringing" }, { doorbell_camera: DOORBELL_CAM });
    const preview = player(c);
    expect(preview?.stateObj?.entity_id).toBe(DOORBELL_CAM);

    await show(c, { phase: "active" }, { phase: "active", features: 2 });

    const p = player(c);
    expect(p?.stateObj?.entity_id).toBe(CALL_CAM);
    expect(p?.capReads[p.capReads.length - 1]).toBe(2);
  });
});
