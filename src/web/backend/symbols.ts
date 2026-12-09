/*
 * Symbols: the app names a chart's instrument "<EXCHANGE>:<TICKER>"
 * ("NASDAQ:AAPL"), so the browser build names every Binance pair
 * "BINANCE:BTCUSDT". This module is the one place that reads that name, plus
 * the session and reference records the chart asks for before its first bar.
 */
import type { SymbolMeta } from "./binance";
import { quoteRank } from "./binance";

export const EXCHANGE = "BINANCE";

/** "BINANCE:BTCUSDT" → "BTCUSDT"; a bare ticker comes back upper-cased. */
export function tickerOf(symbol: string): string {
  const i = symbol.lastIndexOf(":");
  const t = i === -1 ? symbol : symbol.slice(i + 1);
  return t.trim().toUpperCase();
}

/** The chart's full name for a ticker. */
export function fullName(ticker: string): string {
  return `${EXCHANGE}:${tickerOf(ticker)}`;
}

/**
 * A 24/7 session. The app's session machinery (bar stamps, the status line,
 * the day dividers) is driven entirely by this record, so crypto declares one
 * open interval every day and every calendar day is a trading day — which is
 * what makes daily bars land on midnight UTC and intraday bars land on the
 * exchange's own grid.
 */
export function sessionFor(meta: SymbolMeta | null) {
  const precision = meta?.pricePrecision ?? 8;
  return {
    timezone: "UTC",
    session: "24x7",
    subsessions: [] as { id: string; description: string; session: string; corrections: string }[],
    holidays: "",
    corrections: "",
    pricescale: Math.pow(10, Math.min(precision, 9)),
    minmov: 1,
    variableTickSize: "",
    // Empty: the provider's own capabilities decide which intervals exist.
    intervals: [] as string[],
    barOrigin: null as number | null,
    pointValue: null as number | null,
  };
}

/** Reference record of a pair (the Symbol info dialog and scripts read it). */
export function tickerInfoFor(meta: SymbolMeta) {
  return {
    ticker: meta.symbol,
    name: `${meta.base} / ${meta.quote}`,
    exchange: EXCHANGE,
    industry: "Cryptocurrency",
    sector: "Digital assets",
    currency: meta.quote,
    description: `${meta.base} traded against ${meta.quote} on Binance spot.`,
    homepageUrl: null,
    totalEmployees: null,
    marketCap: null,
    figi: null,
    symbolType: "crypto",
    securityType: "crypto",
    iconUrl: null,
    sharesOutstanding: null,
    // Plugin-era fields a spot pair has no answer for. `volumeType` does: a
    // Binance kline's volume is in the base asset, which is what a script's
    // `syminfo.volumetype` then reports.
    root: null,
    isin: null,
    baseCurrency: meta.base,
    country: null,
    currentContract: null,
    expiration: null,
    volumeType: "base",
  };
}

export type SearchHit = {
  ticker: string;
  name: string;
  market: string;
  locale: string;
  exchange: string;
  type: string;
  /** Ranking aid: 0 = the ticker starts with the query, 1 = the base asset
   *  does, 2 = the pair merely contains it. */
  rank: number;
};

/**
 * Search the listed pairs. An empty query lists the most traded quote
 * currencies first (USDT pairs, then USDC, …), which is what the dialog shows
 * before typing.
 */
export function search(metas: Map<string, SymbolMeta>, query: string, limit = 60): SearchHit[] {
  const q = query.trim().toUpperCase();
  const out: SearchHit[] = [];
  for (const m of metas.values()) {
    if (!q) {
      // Ranked by quote currency, so the dialog opens on the pairs people chart.
      out.push({ ticker: m.symbol, name: `${m.base} / ${m.quote}`, market: "crypto", locale: "global", exchange: EXCHANGE, type: "crypto", rank: quoteRank(m.quote) });
      continue;
    }
    const sym = m.symbol;
    let rank: number;
    if (sym === q) rank = 0;
    else if (sym.startsWith(q)) rank = 1;
    else if (m.base === q) rank = 2;
    else if (m.base.startsWith(q)) rank = 3;
    else if (sym.includes(q)) rank = 4;
    else continue;
    out.push({ ticker: m.symbol, name: `${m.base} / ${m.quote}`, market: "crypto", locale: "global", exchange: EXCHANGE, type: "crypto", rank });
  }
  out.sort((a, b) => a.rank - b.rank || a.ticker.length - b.ticker.length || a.ticker.localeCompare(b.ticker));
  return out.slice(0, limit);
}
