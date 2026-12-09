/** 全应用统一的时间单位是 UNIX 秒（lightweight-charts 的 UTCTimestamp）。 */

export type Interval = '1m' | '3m' | '5m' | '15m' | '30m' | '1h' | '2h' | '4h' | '6h' | '12h' | '1d' | '1w';

export interface Bar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SymbolInfo {
  /** Binance 交易对，如 BTCUSDT */
  symbol: string;
  base: string;
  quote: string;
  /** 最小价格变动 */
  tickSize: number;
  pricePrecision: number;
  qtyPrecision: number;
}

export interface Ticker {
  symbol: string;
  last: number;
  changePercent: number;
  quoteVolume: number;
}

export const INTERVALS: { id: Interval; label: string; seconds: number }[] = [
  { id: '1m', label: '1分', seconds: 60 },
  { id: '5m', label: '5分', seconds: 300 },
  { id: '15m', label: '15分', seconds: 900 },
  { id: '30m', label: '30分', seconds: 1800 },
  { id: '1h', label: '1时', seconds: 3600 },
  { id: '4h', label: '4时', seconds: 14400 },
  { id: '1d', label: '1日', seconds: 86400 },
  { id: '1w', label: '1周', seconds: 604800 },
];

export const intervalSeconds = (i: Interval): number =>
  INTERVALS.find((x) => x.id === i)?.seconds ?? 60;

/** 常见计价货币，用于在列表里拆出基础币 */
export const QUOTES = ['USDT', 'FDUSD', 'USDC', 'BTC', 'ETH', 'BNB', 'TRY', 'EUR', 'BRL'];
