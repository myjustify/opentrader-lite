/*
 * exchangeInfo's `permissions` field is the trap here: Binance lists ordinary
 * spot pairs with an EMPTY array, not ["SPOT"]. A filter that treats an empty
 * array as "not spot" empties the whole catalogue — symbol search, ticker info
 * and the chart's price precision all break at once, with no error.
 */
import { describe, expect, it } from "vitest";
import { parseSymbolMeta } from "../backend/binance";

const symbol = (over: Record<string, unknown> = {}) => ({
  symbol: "BTCUSDT",
  status: "TRADING",
  baseAsset: "BTC",
  quoteAsset: "USDT",
  isSpotTradingAllowed: true,
  permissions: [] as string[],
  filters: [
    { filterType: "PRICE_FILTER", tickSize: "0.01000000" },
    { filterType: "LOT_SIZE", stepSize: "0.00001000" },
  ],
  ...over,
});

describe("exchangeInfo → spot metadata", () => {
  it("keeps a plain spot pair with empty permissions", () => {
    const map = parseSymbolMeta([symbol()]);
    expect(map.size).toBe(1);
    expect(map.get("BTCUSDT")).toMatchObject({
      symbol: "BTCUSDT",
      base: "BTC",
      quote: "USDT",
      tickSize: 0.01,
      pricePrecision: 2,
      stepSize: 0.00001,
      qtyPrecision: 5,
    });
  });

  it("keeps a pair whose permissions explicitly include SPOT", () => {
    expect(parseSymbolMeta([symbol({ permissions: ["SPOT", "MARGIN"] })]).size).toBe(1);
  });

  it("drops a leverage-only token whose non-empty permissions omit SPOT", () => {
    expect(parseSymbolMeta([symbol({ permissions: ["LEVERAGED"] })]).size).toBe(0);
  });

  it("drops a pair that is not trading or not spot-tradable", () => {
    expect(parseSymbolMeta([symbol({ status: "BREAK" })]).size).toBe(0);
    expect(parseSymbolMeta([symbol({ isSpotTradingAllowed: false })]).size).toBe(0);
  });

  it("derives price precision from the tick size, not a fixed default", () => {
    const map = parseSymbolMeta([
      symbol({ symbol: "A", filters: [{ filterType: "PRICE_FILTER", tickSize: "0.0001" }] }),
      symbol({ symbol: "B", filters: [{ filterType: "PRICE_FILTER", tickSize: "1" }] }),
    ]);
    expect(map.get("A")?.pricePrecision).toBe(4);
    expect(map.get("B")?.pricePrecision).toBe(0);
  });
});
