/*
 * The browser build's bridge (src/web/server.ts): every command the desktop app
 * sends over Tauri IPC is answered in the page, and the events a server would
 * push come from the local bus. These tests pin the two contracts the layer
 * above depends on — the error shape and the event delivery.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("the in-page backend bridge", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("answers a command this build implements", async () => {
    const { call } = await import("../server");
    expect(await call("get_data_provider")).toBe("binance");
  });

  it("reports a command it does not implement as an error string, not a rejection", async () => {
    const { call } = await import("../server");
    // A string, not an Error: `typedError` in bindings.ts turns a thrown string
    // into the `{status:"error"}` reply the callers read, and rethrows an Error.
    await expect(call("broker_positions")).rejects.toBe("not available in this build: broker_positions");
  });

  it("delivers a bus event to its listener, and stops after the unsubscribe", async () => {
    const { onServerEvent } = await import("../server");
    const { emitBusEvent } = await import("../backend/bus");
    const seen: unknown[] = [];
    const off = onServerEvent("chart-quote", (payload) => seen.push(payload));
    emitBusEvent("chart-quote", { symbol: "BINANCE:BTCUSDT" });
    off();
    emitBusEvent("chart-quote", { symbol: "BINANCE:ETHUSDT" });
    expect(seen).toEqual([{ symbol: "BINANCE:BTCUSDT" }]);
  });
});
