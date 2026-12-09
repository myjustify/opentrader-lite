/*
 * Where a request is sent, per network mode (src/web/backend/config.ts).
 *
 * A browser cannot be told to use a proxy, so the only lever this build has is
 * the address it asks. Three shapes, and each one is a string this module
 * builds: a wrong one fails as a 404 or a refused handshake that looks like
 * "Binance is down" rather than "the URL is wrong". So they are pinned here.
 *
 * The module keeps one mutable configuration, so each case re-imports it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

/** A fresh copy of the module, with `location` in place (Node has none). */
async function load(patch: Record<string, unknown> = {}) {
  vi.resetModules();
  vi.stubGlobal("location", { protocol: "http:", host: "localhost:1430" });
  const cfg = await import("../backend/config");
  cfg.setNetConfig(patch);
  return cfg;
}

describe("the network configuration", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks Binance itself in direct mode, and strips a trailing slash", async () => {
    const { restUrl, wsUrl } = await load({ mode: "direct", rest: "https://data-api.binance.vision/", proxyUrl: "" });
    expect(restUrl("/api/v3/ping")).toBe("https://data-api.binance.vision/api/v3/ping");
    expect(wsUrl("/stream?streams=a")).toBe("wss://data-stream.binance.vision/stream?streams=a");
  });

  it("asks its own origin in dev mode, on the protocol the page was served with", async () => {
    const http = await load({ mode: "dev" });
    expect(http.restUrl("/api/v3/ping")).toBe("/binance-rest/api/v3/ping");
    expect(http.wsUrl("/stream")).toBe("ws://localhost:1430/binance-ws/stream");

    vi.unstubAllGlobals();
    vi.resetModules();
    vi.stubGlobal("location", { protocol: "https:", host: "chart.example" });
    const https = await import("../backend/config");
    https.setNetConfig({ mode: "dev" });
    expect(https.wsUrl("/stream")).toBe("wss://chart.example/binance-ws/stream");
  });

  it("puts the reverse proxy in front of the full upstream URL", async () => {
    const { restUrl, wsUrl } = await load({ mode: "prefix", proxyUrl: "https://proxy.example/b/" });
    expect(restUrl("/api/v3/klines?symbol=BTCUSDT")).toBe(
      "https://proxy.example/b/https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT",
    );
    // The proxy's own scheme follows the upstream one: a wss upstream through an
    // https proxy is still wss.
    expect(wsUrl("/stream")).toBe("wss://proxy.example/b/wss://data-stream.binance.vision/stream");
  });

  it("resolves a proxy given as a path against the page's own origin", async () => {
    const { restUrl, wsUrl } = await load({ mode: "prefix", proxyUrl: "/binance" });
    expect(restUrl("/api/v3/ping")).toBe("/binance/https://data-api.binance.vision/api/v3/ping");
    expect(wsUrl("/stream")).toBe("ws://localhost:1430/binance/wss://data-stream.binance.vision/stream");
  });

  it("falls back to direct when the proxy is chosen but no address was typed", async () => {
    const { restUrl } = await load({ mode: "prefix", proxyUrl: "   " });
    expect(restUrl("/api/v3/ping")).toBe("https://data-api.binance.vision/api/v3/ping");
  });

  it("merges a patch, reports it, and tells its listeners until they unsubscribe", async () => {
    const { netConfig, setNetConfig, onNetConfig } = await load({ mode: "direct" });
    const seen: string[] = [];
    const off = onNetConfig((c) => seen.push(c.mode));

    setNetConfig({ mode: "prefix" });
    expect(netConfig().mode).toBe("prefix");
    // A patch keeps what it did not mention.
    expect(netConfig().rest).toBe("https://data-api.binance.vision");

    off();
    setNetConfig({ mode: "dev" });
    expect(seen).toEqual(["prefix"]);
  });
});
