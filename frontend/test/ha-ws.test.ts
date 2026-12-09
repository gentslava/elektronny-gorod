// Ошибки home-assistant-js-websocket 9.9.0: разрыв против ответа сервера, читаемый текст.
import { describe, expect, it } from "vitest";

import { errorCode, errorText, isConnectionLost } from "../src/util/ha-ws.js";

const CONNECTION_LOST = { type: "result", success: false, error: { code: 3, message: "Connection lost" } };

describe("ha-ws: ошибки hajs", () => {
  it("разрыв — и голый код 3, и результат connectionLost()", () => {
    expect(isConnectionLost(3)).toBe(true);
    expect(isConnectionLost(CONNECTION_LOST)).toBe(true);
    expect(isConnectionLost({ code: "no_active_call", message: "x" })).toBe(false);
    expect(isConnectionLost(new Error("x"))).toBe(false);
    expect(isConnectionLost(undefined)).toBe(false);
  });

  it("текст ошибки читаемый, без [object Object]", () => {
    expect(errorText({ code: "no_active_call", message: "Нет активного вызова" })).toBe("Нет активного вызова");
    expect(errorText(CONNECTION_LOST)).toBe("Connection lost");
    expect(errorText(3)).toBe("Connection lost");
    expect(errorText(new Error("boom"))).toBe("boom");
    expect(errorText({})).toBe("неизвестная ошибка");
  });

  it("код для диагностики без текста", () => {
    expect(errorCode({ code: "no_active_call", message: "x" })).toBe("no_active_call");
    expect(errorCode(CONNECTION_LOST)).toBe("connection_lost");
    expect(errorCode({ code: "bad code with spaces" })).toBe("error");
  });
});
