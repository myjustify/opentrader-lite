/*
 * The browser build's backend.
 *
 * The desktop app talks to a Rust backend over Tauri IPC, and its web build to
 * an OpenTrader server over HTTP. This module answers the same command names
 * in the page instead, backed by Binance's public market data — so every
 * component above it (chart, watchlist, dialogs, drawings, indicators, alerts)
 * runs unchanged.
 *
 * Only the market-data and reference commands are implemented. Anything else
 * (broker, assistant, screener, plugins, community) rejects with the same
 * "command failed" shape the bridge uses, and the callers already treat those
 * as "not available" — none of them is on the chart's critical path.
 */
import { klines, metaOf, symbolMeta, ticker24, intervalSeconds, minuteInterval, NATIVE_MINUTES } from "./binance";
import { search, sessionFor, tickerInfoFor, tickerOf, EXCHANGE } from "./symbols";
import { liveConnected, setChartSubscription, setWatchlistSubscription } from "./live";
import { netConfig, restUrl, setNetConfig, testConnection } from "./config";

type Args = Record<string, unknown>;
type Handler = (args: Args) => Promise<unknown> | unknown;

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const int = (v: unknown, fallback = 0): number => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : fallback);

/** Bars a history request of `days` needs at `interval`. */
function barsFor(days: number, interval: string): number {
  const perBar = intervalSeconds(interval);
  return Math.max(1, Math.ceil((days * 86_400) / perBar));
}

type Bar = { time: number; open: number; high: number; low: number; close: number; volume: number };

/** Merge bars into `stepSec` buckets on the epoch grid (24/7 symbols have no
 *  session anchor to shift it). Used when Binance has no grid for the size the
 *  caller asked for. Exported for its test: it is the one piece of arithmetic
 *  here that a wrong answer silently renders as a plausible chart. */
export function bucketBars(bars: Bar[], stepSec: number): Bar[] {
  if (stepSec <= 1) return bars;
  const out: Bar[] = [];
  let cur: Bar | null = null;
  for (const b of bars) {
    const start = Math.floor(b.time / stepSec) * stepSec;
    if (!cur || cur.time !== start) {
      if (cur) out.push(cur);
      cur = { time: start, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume };
    } else {
      cur.high = Math.max(cur.high, b.high);
      cur.low = Math.min(cur.low, b.low);
      cur.close = b.close;
      cur.volume += b.volume;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Candles in the shape the app reads (nullable fields, `time` in seconds). */
const candles = (bars: Bar[]) =>
  bars.map((b) => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }));

/** Minute history of one pair: `days` calendar days of `intervalMin` bars. */
async function minuteHistory(symbol: string, days: number, intervalMin: number) {
  const mins = Math.max(1, intervalMin);
  const { interval, bucket } = minuteInterval(mins);
  // A size Binance has no grid for is fetched at the divisor and merged here.
  const count = Math.min(barsFor(days, interval), 20_000);
  const bars = await klines(tickerOf(symbol), interval, count);
  return { bars: candles(bucket === mins ? bars : bucketBars(bars, bucket * 60)), partial: false };
}

async function dailyHistory(symbol: string, days: number) {
  const bars = await klines(tickerOf(symbol), "1d", Math.min(days, 10_000));
  return { bars: candles(bars), partial: false };
}

const HANDLERS: Record<string, Handler> = {
  // ── Provider identity ──
  get_data_provider: () => "binance",
  get_provider_capabilities: () => ({
    name: "binance",
    resolutions: {
      // Binance serves 1-second bars only for a short window; the app's second
      // family stays off rather than showing a chart that stops after an hour.
      seconds: [],
      // Exactly Binance's own grids: a size the interval picker offers is one
      // `/api/v3/klines` accepts, and any other is rebuilt from a divisor.
      minutes: [...NATIVE_MINUTES],
      daily: true,
      weeklyMonthlyFromDaily: true,
    },
    maxBarsPerRequest: 1000,
    // No dividends, no pre/post market: the bottom bar hides ADJ and RTH/ETH.
    adjustedToggle: false,
    extendedHours: false,
    reference: { search: true, searchTypeFilter: false, snapshot: true, dividends: false, splits: false, news: false, icons: false },
    entitlements: null,
  }),

  // ── History ──
  get_daily_history: (a) => dailyHistory(str(a.symbol), int(a.days, 365)),
  get_minute_history: (a) => minuteHistory(str(a.symbol), int(a.days, 5), int(a.intervalMin, 1)),
  get_second_history: async (a) => {
    const mult = Math.max(1, int(a.mult, 1));
    // Binance's 1-second series is shallow: take what a few pages reach.
    const bars = await klines(tickerOf(str(a.symbol)), "1s", Math.min(barsFor(int(a.days, 1), "1s"), 5000));
    return { bars: candles(bucketBars(bars, mult)), partial: false };
  },
  get_second_history_tail: async (a) => {
    const mult = Math.max(1, int(a.mult, 1));
    const since = a.sinceSec == null ? null : int(a.sinceSec);
    const bars = await klines(tickerOf(str(a.symbol)), "1s", 1000);
    const fresh = since == null ? bars : bars.filter((b) => b.time > since);
    return candles(bucketBars(fresh, mult));
  },
  get_aggregates_before: async (a) => {
    const timespan = str(a.timespan, "minute");
    const mult = Math.max(1, int(a.mult, 1));
    const before = a.beforeSec == null ? null : int(a.beforeSec);
    const spanDays = Math.max(1, int(a.spanDays, 1));
    // Only the minute family pages through here (the daily family has its own
    // pager below); the others keep Binance's coarser ids as a fallback.
    if (timespan === "minute") {
      const { interval, bucket } = minuteInterval(mult);
      const bars = await klines(tickerOf(str(a.symbol)), interval, barsFor(spanDays, interval), { before });
      return candles(bucket === mult ? bars : bucketBars(bars, bucket * 60));
    }
    const interval = timespan === "second" ? `${mult}s` : timespan === "week" ? `${mult}w` : timespan === "day" ? `${mult}d` : `${mult}m`;
    const bars = await klines(tickerOf(str(a.symbol)), interval, barsFor(spanDays, interval), { before });
    return candles(bars);
  },
  get_daily_history_before: async (a) => {
    const before = a.beforeSec == null ? null : int(a.beforeSec);
    const spanDays = Math.max(1, int(a.spanDays, 30));
    const bars = await klines(tickerOf(str(a.symbol)), "1d", Math.min(spanDays, 1000), { before });
    return candles(bars);
  },
  // No trade-by-trade history on the public REST API: the tick-based views
  // (footprint, tick bars) report "not available" instead of inventing data.
  get_ticks: () => [],

  // ── Reference ──
  get_symbol_session: async (a) => {
    // The session of every pair here is the same 24/7 record; only the price
    // tick comes from the pair's own filters. So a failed exchangeInfo (the
    // 1 MB listing, fetched once) must not take the chart down with it: the
    // session is served anyway and the tick falls back to the record's default.
    const meta = await metaOf(tickerOf(str(a.symbol))).catch(() => null);
    return sessionFor(meta);
  },
  get_ticker_info: async (a) => {
    const ticker = tickerOf(str(a.symbol));
    const meta = await metaOf(ticker);
    if (!meta) throw `unknown symbol: ${ticker}`;
    return tickerInfoFor(meta);
  },
  get_ticker_snapshot: async (a) => {
    const ticker = tickerOf(str(a.symbol));
    const t = await ticker24(ticker);
    return {
      ticker,
      last: t.last,
      change: t.change,
      changePercent: t.changePercent,
      dayHigh: t.high,
      dayLow: t.low,
      dayVolume: t.volume,
      extChangePercent: null,
      // The frontend narrows this to "live" | "prev" (src/data/datafeed-rest.ts):
      // a 24/7 market always traded today, so its previous close is `last - change`.
      source: "live",
      updatedMs: Date.now(),
    };
  },
  search_tickers: async (a) => {
    const metas = await symbolMeta();
    return search(metas, str(a.query), 60).map((r) => ({
      ticker: r.ticker,
      name: r.name,
      market: "crypto",
      locale: "global",
      exchange: EXCHANGE,
      type: "crypto",
    }));
  },

  // ── Live ──
  set_chart_subscription: (a) => {
    setChartSubscription(str(a.pane, "main:0"), a.symbol == null ? null : str(a.symbol));
    return null;
  },
  set_watchlist_subscription: (a) => {
    const list = Array.isArray(a.symbols) ? (a.symbols as unknown[]).map((s) => str(s)) : [];
    setWatchlistSubscription(list);
    return null;
  },
  watch_ticks: () => null,
  // A `Reading` (see bindings): `source: null` means "no server time", which
  // makes the window run on this computer's clock — the honest answer here,
  // since the data comes straight from Binance rather than from a server of
  // ours whose clock we could compare with.
  server_clock: () => ({ now: null, offset: null, source: null }),

  // ── Settings / housekeeping ──
  get_proxy_settings: () => {
    const cfg = netConfig();
    // Only a reverse proxy is a proxy setting here. "dev" is the dev server's
    // own forwarder and "direct" is no proxy at all, so both read as off.
    const m = /^(wss?|https?):\/\/([^/:]+)(?::(\d+))?/.exec(cfg.proxyUrl);
    return {
      enabled: cfg.mode === "prefix",
      protocol: "http",
      host: m ? m[2] : cfg.proxyUrl,
      port: m?.[3] ?? "",
      username: "",
      password: "",
    };
  },
  set_proxy_settings: (a) => {
    const s = (a.settings ?? {}) as Record<string, unknown>;
    const enabled = Boolean(s.enabled);
    if (!enabled) {
      setNetConfig({ mode: "direct", proxyUrl: "" });
      return null;
    }
    const host = str(s.host).trim();
    if (!host) throw "a proxy host is required";
    const port = str(s.port).trim();
    const protocol = str(s.protocol, "http") === "socks5" ? "http" : str(s.protocol, "http");
    // A page cannot tunnel through an HTTP CONNECT proxy: it can only ask a
    // reverse proxy, so the host is read as that proxy's base address.
    const base = /^https?:\/\//.test(host) ? host : `${protocol}://${host}${port ? `:${port}` : ""}`;
    setNetConfig({ mode: "prefix", proxyUrl: base });
    return null;
  },
  reset_proxy_settings: () => {
    setNetConfig({ mode: "direct", proxyUrl: "" });
    return null;
  },
  clear_cache: () => null,
  // `BuildInfo` (Settings > About, the diagnostics report). The version is the
  // one vite.config.ts writes into the page.
  app_build_info: () => ({
    version: String((import.meta.env as Record<string, unknown>).VITE_APP_VERSION ?? "0.0.0"),
    buildDate: new Date().toISOString().slice(0, 10),
  }),
  // This build runs no plugin host and has no broker, assistant or screener.
  plugins_status: () => ({ port: 0, listening: false, error: "plugins are not available in this build", plugins: [] }),
  plugin_scripts: () => [],
  plugin_events: () => [],
  plugin_watchlists: () => [],
  plugin_symbol_fields: () => [],
  get_dividends: () => [],
  get_splits: () => [],
  get_latest_news: () => [],
  market_pass_set: () => null,
};

/** Commands the page answers with an empty result rather than an error, so a
 *  background refresh or a panel this build has no data for does not surface a
 *  toast. (Imported series are answered in src/web/local-series.ts, before this
 *  module is reached.) */
const SILENT: Record<string, unknown> = {
  economic_sources: [],
  economic_countries: [],
  search_economic: [],
  screener_fields: [],
  screener_values: [],
  screener_custom_fields: [],
};

/** Extra commands this build adds (not part of the desktop bridge). */
const EXTRA: Record<string, Handler> = {
  otl_test_connection: () => testConnection(),
  otl_net_config: () => netConfig(),
  otl_set_net_config: (a) => setNetConfig(a.patch as never),
  otl_live_state: () => ({ connected: liveConnected(), rest: restUrl("/api/v3/ping") }),
};

export async function localInvoke(cmd: string, args: Args): Promise<unknown> {
  const extra = EXTRA[cmd];
  if (extra) return extra(args);
  const handler = HANDLERS[cmd];
  if (handler) return handler(args);
  if (cmd in SILENT) return SILENT[cmd];
  throw `not available in this build: ${cmd}`;
}

/** True when this build answers `cmd` itself. */
export function handles(cmd: string): boolean {
  return cmd in EXTRA || cmd in HANDLERS || cmd in SILENT;
}
