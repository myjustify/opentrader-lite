/*
 * Live feed of the browser build: one combined Binance stream per page,
 * rebuilt when the set of watched symbols changes.
 *
 * The app's own live contract is narrow, and this module speaks it:
 *
 *   chart-aggregate  one 1-minute bar (plus today's daily bar) for a charted
 *                    symbol — the frontend buckets it to the chart's interval
 *   chart-quote      best bid / ask, for the chart's bid-ask line and level 1
 *   trade-tick       24-hour stats of a watchlist row, for its live cells
 *
 * Symbols travel as the app's full names ("BINANCE:BTCUSDT"); Binance's own
 * stream names are lower-case tickers.
 */
import { onNetConfig, wsUrl } from "./config";
import { tickerOf } from "./symbols";
import { emitBusEvent } from "./bus";

const RETRY_START_MS = 1000;
const RETRY_MAX_MS = 20_000;
/** Streams are rebuilt once the caller stops adding (a page load adds many). */
const REBUILD_DEBOUNCE_MS = 120;

/** Charted symbols by pane id ("main:0"). */
const chartPanes = new Map<string, string>();
/** Watchlist symbols (the app declares its own union of contributors). */
let watchSymbols: string[] = [];

let socket: WebSocket | null = null;
let opened = false;
let retry = RETRY_START_MS;
let retryTimer: number | undefined;
let rebuildTimer: number | undefined;
let currentStreams = "";
let stopped = false;

/** Symbols a stream is currently open for, to map a message back to its full name. */
const byTicker = new Map<string, string>();

function wantedStreams(): string[] {
  const tickers = new Set<string>();
  for (const sym of chartPanes.values()) tickers.add(tickerOf(sym));
  for (const sym of watchSymbols) tickers.add(tickerOf(sym));
  const out: string[] = [];
  for (const t of tickers) {
    const s = t.toLowerCase();
    // The chart needs its forming minute and its forming day; the daily family
    // reads `day` off the aggregate. Quotes come from the book ticker.
    out.push(`${s}@kline_1m`, `${s}@kline_1d`, `${s}@ticker`, `${s}@bookTicker`);
  }
  return out.sort();
}

function closeSocket(): void {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  const ws = socket;
  socket = null;
  opened = false;
  if (ws) {
    ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
    try {
      ws.close();
    } catch {
      /* already gone */
    }
  }
}

function scheduleRebuild(): void {
  if (stopped || rebuildTimer) return;
  rebuildTimer = window.setTimeout(() => {
    rebuildTimer = undefined;
    applyStreams();
  }, REBUILD_DEBOUNCE_MS);
}

function applyStreams(): void {
  if (stopped) return;
  const streams = wantedStreams();
  const key = streams.join("/");
  if (!streams.length) {
    currentStreams = "";
    byTicker.clear();
    closeSocket();
    return;
  }
  if (key === currentStreams && socket) return;
  currentStreams = key;
  byTicker.clear();
  for (const sym of [...chartPanes.values(), ...watchSymbols]) byTicker.set(tickerOf(sym), sym);
  connect(key);
}

function connect(streams: string): void {
  closeSocket();
  if (stopped) return;
  let ws: WebSocket;
  try {
    ws = new WebSocket(wsUrl(`/stream?streams=${streams}`));
  } catch {
    retryLater();
    return;
  }
  socket = ws;
  ws.onopen = () => {
    opened = true;
    retry = RETRY_START_MS;
  };
  ws.onmessage = (ev) => {
    let msg: { stream?: string; data?: Record<string, unknown> };
    try {
      msg = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    const data = msg.data;
    if (data) handle(data);
  };
  ws.onerror = () => {
    try {
      ws.close();
    } catch {
      /* noop */
    }
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    opened = false;
    retryLater();
  };
}

function retryLater(): void {
  if (stopped || retryTimer) return;
  retryTimer = window.setTimeout(() => {
    retryTimer = undefined;
    if (currentStreams) connect(currentStreams);
  }, retry);
  retry = Math.min(retry * 2, RETRY_MAX_MS);
}

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function handle(d: Record<string, unknown>): void {
  const ticker = String(d.s ?? "");
  const symbol = byTicker.get(ticker) ?? `BINANCE:${ticker}`;
  switch (d.e) {
    case "kline": {
      const k = d.k as Record<string, unknown> | undefined;
      if (!k) return;
      const bar = {
        time: Math.floor(Number(k.t) / 1000),
        open: num(k.o),
        high: num(k.h),
        low: num(k.l),
        close: num(k.c),
        volume: num(k.v),
      };
      const interval = String(k.i ?? "");
      if (interval === "1m") {
        // The daily family reads `day`; the minute family reads the bar. One
        // event serves both, so the chart's day bar is never a rolling 24 h.
        const day = lastDay.get(ticker) ?? null;
        emitBusEvent("chart-aggregate", { symbol, ...bar, day });
        lastMinute.set(ticker, bar);
      } else if (interval === "1d") {
        lastDay.set(ticker, bar);
        const minute = lastMinute.get(ticker);
        // Only a charted symbol's aggregate is sent, and only with its minute
        // bar: a daily chart needs the day bar, an intraday one the minute.
        if (minute) emitBusEvent("chart-aggregate", { symbol, ...minute, day: bar });
      }
      return;
    }
    case "24hrTicker": {
      emitBusEvent("trade-tick", {
        symbol,
        price: num(d.c),
        change: num(d.p),
        changePercent: num(d.P),
        extChangePercent: null,
        volume: num(d.v),
        source: "live",
        tradePrice: num(d.c),
        tradeTime: Math.floor(Number(d.E) / 1000),
        dayHigh: num(d.h),
        dayLow: num(d.l),
      });
      return;
    }
    case "bookTicker": {
      emitBusEvent("chart-quote", {
        symbol,
        time: Date.now(),
        bid: num(d.b),
        ask: num(d.a),
        bidSize: num(d.B),
        askSize: num(d.A),
        bidExchange: null,
        askExchange: null,
      });
      return;
    }
    default:
  }
}

/** Newest 1-minute and daily bars seen, so a kline of either size can carry both. */
const lastMinute = new Map<string, { time: number; open: number | null; high: number | null; low: number | null; close: number | null; volume: number | null }>();
const lastDay = new Map<string, { time: number; open: number | null; high: number | null; low: number | null; close: number | null; volume: number | null }>();

// ── The commands the app calls ───────────────────────────────────────────────

/** Chart slot declared by the frontend; `symbol` null clears it. */
export function setChartSubscription(pane: string, symbol: string | null): void {
  if (symbol) chartPanes.set(pane, symbol);
  else chartPanes.delete(pane);
  scheduleRebuild();
}

/** Replace this window's watchlist subscription with exactly `symbols`. */
export function setWatchlistSubscription(symbols: string[]): void {
  watchSymbols = symbols.slice();
  scheduleRebuild();
}

/** Stop every stream (page teardown). */
export function stopLive(): void {
  stopped = true;
  currentStreams = "";
  chartPanes.clear();
  watchSymbols = [];
  closeSocket();
}

// A change of network settings (Settings > Network) moves the feed to the new
// address at once: the socket is reopened with the streams it already had.
onNetConfig(() => {
  if (stopped) return;
  if (currentStreams) connect(currentStreams);
  else closeSocket();
});

export const liveConnected = (): boolean => opened;
