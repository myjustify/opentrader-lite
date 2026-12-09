/*
 * Binance spot public market data, for the browser build.
 *
 * Read-only endpoints only (no API key): exchangeInfo, klines, ticker/24hr,
 * bookTicker. Everything is fetched through ./config, so the same code runs
 * direct, behind a reverse proxy, or through the dev server's forwarder.
 */
import { restUrl } from "./config";

const MAX_KLINES = 1000;

export type Bar = { time: number; open: number; high: number; low: number; close: number; volume: number };

export type SymbolMeta = {
  symbol: string;
  base: string;
  quote: string;
  /** Price tick (PRICE_FILTER.tickSize). */
  tickSize: number;
  /** Decimals of the tick: 0.01 → 2. */
  pricePrecision: number;
  /** Step of a quantity (LOT_SIZE.stepSize). */
  stepSize: number;
  qtyPrecision: number;
};

async function getJSON<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(restUrl(path), { signal });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // A string, not an Error: the bridge (`typedError` in bindings.ts) turns a
    // thrown string into the `{status:"error"}` reply the callers read, and
    // keeps an Error as a rejection they would have to catch themselves.
    throw `Binance ${res.status}: ${body.slice(0, 200) || res.statusText}`;
  }
  return (await res.json()) as T;
}

function decimalsOf(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 8;
  const s = step.toFixed(12).replace(/0+$/, "");
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

type RawSymbol = {
  symbol: string;
  status: string;
  baseAsset: string;
  quoteAsset: string;
  isSpotTradingAllowed?: boolean;
  permissions?: string[];
  filters: { filterType: string; tickSize?: string; stepSize?: string }[];
};

/** Tradeable spot pairs from exchangeInfo, keyed by symbol. Exported for its
 *  test: a wrong filter here silently empties the symbol picker, the ticker
 *  info and the chart's price precision all at once. */
export function parseSymbolMeta(raw: RawSymbol[]): Map<string, SymbolMeta> {
  const out = new Map<string, SymbolMeta>();
  for (const s of raw) {
    if (s.status !== "TRADING") continue;
    if (s.isSpotTradingAllowed === false) continue;
    // Binance lists ordinary spot pairs with an EMPTY permissions array. Only a
    // non-empty list that omits SPOT means a margin/leverage-only token. Testing
    // `permissions && !includes("SPOT")` would drop every spot pair on the site.
    if (s.permissions?.length && !s.permissions.includes("SPOT")) continue;
    const pf = s.filters.find((f) => f.filterType === "PRICE_FILTER");
    const lf = s.filters.find((f) => f.filterType === "LOT_SIZE");
    const tick = Number(pf?.tickSize ?? "0.00000001") || 1e-8;
    const step = Number(lf?.stepSize ?? "1") || 1;
    out.set(s.symbol, {
      symbol: s.symbol,
      base: s.baseAsset,
      quote: s.quoteAsset,
      tickSize: tick,
      pricePrecision: decimalsOf(tick),
      stepSize: step,
      qtyPrecision: decimalsOf(step),
    });
  }
  return out;
}

let metaPromise: Promise<Map<string, SymbolMeta>> | null = null;

/** Every tradable spot pair, keyed by symbol. One request (~1 MB), then memory. */
export function symbolMeta(): Promise<Map<string, SymbolMeta>> {
  if (metaPromise) return metaPromise;
  metaPromise = getJSON<{ symbols: RawSymbol[] }>("/api/v3/exchangeInfo")
    .then((data) => parseSymbolMeta(data.symbols))
    .catch((e) => {
      // Let the next call try again rather than caching a network failure forever.
      metaPromise = null;
      throw e;
    });
  return metaPromise;
}

/** Metadata of one symbol, or null when Binance does not list it. */
export async function metaOf(symbol: string): Promise<SymbolMeta | null> {
  const all = await symbolMeta();
  return all.get(symbol) ?? null;
}

/** A quote currency's rank in the symbol picker: USDT first, then the usual
 *  pairs, then everything else alphabetically. */
const QUOTE_RANK = ["USDT", "USDC", "FDUSD", "TUSD", "BTC", "ETH", "BNB", "EUR", "TRY", "BRL"];
export function quoteRank(quote: string): number {
  const i = QUOTE_RANK.indexOf(quote);
  return i === -1 ? QUOTE_RANK.length : i;
}

type RawKline = [number, string, string, string, string, string, number, ...unknown[]];

function toBar(r: RawKline): Bar {
  return {
    time: Math.floor(r[0] / 1000),
    open: Number(r[1]),
    high: Number(r[2]),
    low: Number(r[3]),
    close: Number(r[4]),
    volume: Number(r[5]),
  };
}

/**
 * One Binance kline request. `endTime` (ms) is inclusive; the newest `limit`
 * bars at or before it come back, oldest first.
 */
async function klinesOnce(symbol: string, interval: string, limit: number, endTime?: number, signal?: AbortSignal): Promise<Bar[]> {
  const q = new URLSearchParams({ symbol, interval, limit: String(Math.min(limit, MAX_KLINES)) });
  if (endTime !== undefined) q.set("endTime", String(Math.floor(endTime)));
  const rows = await getJSON<RawKline[]>(`/api/v3/klines?${q}`, signal);
  return rows.map(toBar);
}

/**
 * The newest `count` bars, paging back 1000 at a time. `before` (UNIX seconds)
 * ends the series strictly before that bar, for the scroll-back pager.
 */
export async function klines(
  symbol: string,
  interval: string,
  count: number,
  opts: { before?: number | null; signal?: AbortSignal } = {},
): Promise<Bar[]> {
  const want = Math.max(1, Math.min(count, 200_000));
  let endTime = opts.before != null ? opts.before * 1000 - 1 : undefined;
  const pages: Bar[][] = [];
  let got = 0;
  // A page that comes back empty or without progress means the history ends there.
  while (got < want) {
    const limit = Math.min(MAX_KLINES, want - got);
    const page = await klinesOnce(symbol, interval, limit, endTime, opts.signal);
    if (!page.length) break;
    pages.unshift(page);
    got += page.length;
    if (page.length < limit) break;
    endTime = page[0].time * 1000 - 1;
    if (endTime <= 0) break;
  }
  const all = pages.flat();
  // Pages can overlap by a bar when a boundary bar is returned twice.
  const seen = new Set<number>();
  return all.filter((b) => (seen.has(b.time) ? false : (seen.add(b.time), true)));
}

/** Bars between two UNIX-second instants (inclusive start, exclusive end). */
export async function klinesBetween(
  symbol: string,
  interval: string,
  fromSec: number,
  toSec: number,
  signal?: AbortSignal,
): Promise<Bar[]> {
  const span = Math.max(1, toSec - fromSec);
  const perBar = intervalSeconds(interval);
  const count = Math.ceil(span / perBar) + 2;
  const bars = await klines(symbol, interval, count, { before: toSec, signal });
  return bars.filter((b) => b.time >= fromSec && b.time < toSec);
}

/** Seconds in one Binance interval id ("1m", "4h", "1d", "1w", "1M"). */
export function intervalSeconds(id: string): number {
  const m = /^(\d+)([smhdwM])$/.exec(id);
  if (!m) return 60;
  const n = Number(m[1]);
  switch (m[2]) {
    case "s": return n;
    case "m": return n * 60;
    case "h": return n * 3600;
    case "d": return n * 86_400;
    case "w": return n * 7 * 86_400;
    default: return n * 30 * 86_400;
  }
}

/**
 * Binance's own minute grids — the only bar sizes `/api/v3/klines` accepts
 * (there is no 3-hour, 7-minute or 45-minute candle). Kept in the order of
 * `get_provider_capabilities`, so the interval picker offers exactly these and
 * the datafeed rebuilds any other size from the largest one that divides it.
 */
export const NATIVE_MINUTES = [1, 3, 5, 15, 30, 60, 120, 240, 360, 480, 720] as const;

/** Binance's id for a native size: minutes under an hour, whole hours above. */
const minuteId = (mins: number): string => (mins >= 60 && mins % 60 === 0 ? `${mins / 60}h` : `${mins}m`);

/**
 * The interval to request for `mins`-minute bars, and the size the reply's
 * bars really are.
 *
 * `bucket` is `mins` for a native size, so the bars need no work. For a size
 * Binance has no grid for it is the largest native size that divides `mins`
 * and the caller must merge `bucket`-minute bars into `mins` ones — the
 * datafeed normally does that itself (see `sessionBaseMinutes`), this is the
 * backstop for a size it hands over anyway.
 */
export function minuteInterval(mins: number): { interval: string; bucket: number } {
  if ((NATIVE_MINUTES as readonly number[]).includes(mins)) return { interval: minuteId(mins), bucket: mins };
  const base = NATIVE_MINUTES.filter((m) => m < mins && mins % m === 0).pop() ?? 1;
  return { interval: minuteId(base), bucket: base };
}

export type Ticker24 = {
  symbol: string;
  last: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  quoteVolume: number;
  change: number;
  changePercent: number;
  closeTime: number;
};

type RawTicker24 = {
  symbol: string;
  lastPrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
  priceChange: string;
  priceChangePercent: string;
  closeTime: number;
};

function toTicker(r: RawTicker24): Ticker24 {
  return {
    symbol: r.symbol,
    last: Number(r.lastPrice),
    open: Number(r.openPrice),
    high: Number(r.highPrice),
    low: Number(r.lowPrice),
    volume: Number(r.volume),
    quoteVolume: Number(r.quoteVolume),
    change: Number(r.priceChange),
    changePercent: Number(r.priceChangePercent),
    closeTime: r.closeTime,
  };
}

/** 24-hour rolling stats of one symbol. */
export async function ticker24(symbol: string, signal?: AbortSignal): Promise<Ticker24> {
  const r = await getJSON<RawTicker24>(`/api/v3/ticker/24hr?symbol=${encodeURIComponent(symbol)}`, signal);
  return toTicker(r);
}

/** 24-hour rolling stats of several symbols (one request). */
export async function tickers24(symbols: string[], signal?: AbortSignal): Promise<Ticker24[]> {
  if (!symbols.length) return [];
  const q = new URLSearchParams({ symbols: JSON.stringify(symbols) });
  const rows = await getJSON<RawTicker24[]>(`/api/v3/ticker/24hr?${q}`, signal);
  return (Array.isArray(rows) ? rows : [rows]).map(toTicker);
}
