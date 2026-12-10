/*
 * Where the browser build's market data comes from, and how it gets there.
 *
 * A page cannot set the operating system's proxy: `fetch` and `WebSocket` take
 * no proxy argument, and an HTTP proxy's CONNECT tunnel is the browser's to
 * make. What a page CAN change is the address it asks, so this module owns the
 * three ways of doing that:
 *
 *   direct   ask Binance itself (data-api.binance.vision / data-stream.binance.vision,
 *            the public read-only mirrors; api.binance.com is unreachable from
 *            some networks)
 *   prefix   ask a reverse proxy: its base URL, then the full upstream URL
 *            ("https://proxy.example/b/https://data-api.binance.vision/api/v3/…")
 *   dev      ask this page's own origin (/binance-rest, /binance-ws), which the
 *            Vite dev server forwards with the machine's HTTPS_PROXY — the only
 *            way a browser app can ride a local proxy such as Clash
 *
 * Persisted in localStorage under `otl:net`, so a reload keeps the setting.
 */

export type NetMode = "direct" | "prefix" | "dev";

export type NetConfig = {
  /** REST base, no trailing slash. */
  rest: string;
  /** WebSocket base, no trailing slash. */
  ws: string;
  mode: NetMode;
  /** Reverse-proxy base for `mode: "prefix"`. */
  proxyUrl: string;
};

/** Binance's public read-only mirrors, overridable per deployment via the
 *  build's `.env.local` (VITE_BINANCE_REST_UPSTREAM / VITE_BINANCE_WS_UPSTREAM). */
const ENV_REST = (import.meta.env.VITE_BINANCE_REST_UPSTREAM as string | undefined)?.trim();
const ENV_WS = (import.meta.env.VITE_BINANCE_WS_UPSTREAM as string | undefined)?.trim();

export const DEFAULT_NET: NetConfig = {
  rest: ENV_REST || "https://data-api.binance.vision",
  ws: ENV_WS || "wss://data-stream.binance.vision",
  // A dev build starts on the dev server's forwarder: it is the same origin
  // (so no CORS surprise), it rides the machine's HTTPS_PROXY when one is set
  // (Clash, a corporate proxy) and it is plain direct when none is. A built
  // site has no dev server behind it, so it asks Binance itself.
  mode: import.meta.env.DEV ? "dev" : "direct",
  proxyUrl: "",
};

const KEY = "otl:net";

let cfg: NetConfig = { ...DEFAULT_NET };
const listeners = new Set<(c: NetConfig) => void>();

function read(): NetConfig {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_NET };
    const p = JSON.parse(raw) as Partial<NetConfig>;
    return {
      rest: typeof p.rest === "string" && p.rest ? p.rest : DEFAULT_NET.rest,
      ws: typeof p.ws === "string" && p.ws ? p.ws : DEFAULT_NET.ws,
      mode: p.mode === "prefix" || p.mode === "dev" || p.mode === "direct" ? p.mode : DEFAULT_NET.mode,
      proxyUrl: typeof p.proxyUrl === "string" ? p.proxyUrl : "",
    };
  } catch {
    return { ...DEFAULT_NET };
  }
}

cfg = read();

export function netConfig(): NetConfig {
  return cfg;
}

/** Replace the configuration (a partial patch) and persist it. */
export function setNetConfig(patch: Partial<NetConfig>): NetConfig {
  cfg = { ...cfg, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cfg));
  } catch {
    /* private mode: the setting lasts this session */
  }
  for (const fn of listeners) fn(cfg);
  return cfg;
}

/** Called whenever the configuration changes (the live feed reconnects). */
export function onNetConfig(fn: (c: NetConfig) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const trim = (s: string) => s.replace(/\/+$/, "");

/** Full URL of a REST path (`/api/v3/klines?…`). */
export function restUrl(path: string): string {
  if (cfg.mode === "dev") return `/binance-rest${path}`;
  const full = trim(cfg.rest) + path;
  if (cfg.mode === "prefix" && cfg.proxyUrl.trim()) return `${trim(cfg.proxyUrl.trim())}/${full}`;
  return full;
}

/** Full URL of a WebSocket path (`/ws/btcusdt@kline_1m`). */
export function wsUrl(path: string): string {
  if (cfg.mode === "dev") {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${location.host}/binance-ws${path}`;
  }
  const full = trim(cfg.ws) + path;
  if (cfg.mode === "prefix" && cfg.proxyUrl.trim()) {
    const p = trim(cfg.proxyUrl.trim());
    if (/^(wss?|https?):\/\//.test(p)) return `${p.replace(/^http/, "ws")}/${full}`;
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${location.host}/${p.replace(/^\/+/, "")}/${full}`;
  }
  return full;
}

/** Reachability probe: milliseconds, or the error. */
export async function testConnection(timeoutMs = 8000): Promise<{ ms: number; url: string }> {
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = restUrl("/api/v3/ping");
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await res.json();
    return { ms: Math.round(performance.now() - started), url };
  } finally {
    clearTimeout(timer);
  }
}
