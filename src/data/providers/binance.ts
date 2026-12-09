/*
 * Binance frontend presentation adapter — the source-specific normalization the
 * datafeed facade can't express generically. Mirrors the browser backend in
 * src/web/backend: to add a source, write a sibling adapter and switch the
 * active one in ./index.ts.
 *
 * Crypto differs from an equity listing in ways the generic layer must not
 * guess:
 *   • one exchange (Binance spot), so every symbol's prefix is "BINANCE";
 *   • the ticker is the whole pair ("BTCUSDT"), not a company code, and the
 *     readable name is "BTC / USDT";
 *   • there is one security type ("crypto"), so the Type chip has nothing to
 *     filter and the dialog shows no filter row.
 */
import type { SymbolSearchResult } from "../../bindings";
import type { SymbolRow, TypeFilter } from "../symbol-search";

/** Bare tickers with no "EXCHANGE:" prefix default to this exchange. */
export const defaultExchange = "BINANCE";

/** The one exchange's display name. */
export function exchangeName(code: string | null | undefined): string {
  if (!code) return "";
  return code.toUpperCase() === "BINANCE" ? "Binance" : code;
}

/** Exchange prefix of a symbol's full name (always "BINANCE" here). */
export function exchangeCode(code: string | null | undefined): string {
  return code ? code.toUpperCase().replace(/\s+/g, "") : defaultExchange;
}

/** "BTCUSDT" → "BTC / USDT" when the pair is a known quote currency, else the
 *  ticker as served. */
const QUOTES = ["USDT", "USDC", "FDUSD", "TUSD", "BUSD", "BTC", "ETH", "BNB", "EUR", "TRY", "BRL", "DAI"];
export function pairName(ticker: string): string {
  const t = ticker.toUpperCase();
  for (const q of QUOTES) if (t.length > q.length && t.endsWith(q)) return `${t.slice(0, -q.length)} / ${q}`;
  return t;
}

/** No security-type filter: a crypto exchange lists one type. */
export const typeFilters: TypeFilter[] = [{ label: "All types", code: null }];

/** Map one raw `search_tickers` result into a dialog row. */
export function searchResultToRow(r: SymbolSearchResult): SymbolRow {
  const ex = exchangeName(r.exchange) || "Binance";
  return {
    symbolName: `${exchangeCode(r.exchange)}:${r.ticker}`,
    ticker: r.ticker,
    description: r.name ?? pairName(r.ticker),
    marketType: "crypto",
    exchange: ex,
    exchangeTooltip: `${ex} — spot`,
    primaryExchange: true,
    category: "crypto",
  };
}

/** A saved Type filter in this adapter's values (there is only one type). */
export function migrateTypeCode(code: string): string {
  return code;
}

import type { FrontendProvider } from "./index";

export const binance: FrontendProvider = {
  name: "binance",
  defaultExchange,
  exchangeName,
  exchangeCode,
  searchResultToRow,
  typeFilters,
  migrateTypeCode,
};
