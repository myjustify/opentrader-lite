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

/**
 * `tv` 是 TradingView 的周期写法，指标库用它做周期归组（twap / vwap 这类要按
 * 周期重置的指标直接读 chart.timeframe）。分钟用纯数字，日线以上用 D/W。
 */
export const INTERVALS: { id: Interval; label: string; seconds: number; tv: string }[] = [
  { id: '1m', label: '1分', seconds: 60, tv: '1' },
  { id: '5m', label: '5分', seconds: 300, tv: '5' },
  { id: '15m', label: '15分', seconds: 900, tv: '15' },
  { id: '30m', label: '30分', seconds: 1800, tv: '30' },
  { id: '1h', label: '1时', seconds: 3600, tv: '60' },
  { id: '4h', label: '4时', seconds: 14400, tv: '240' },
  { id: '1d', label: '1日', seconds: 86400, tv: 'D' },
  { id: '1w', label: '1周', seconds: 604800, tv: 'W' },
];

export const intervalSeconds = (i: Interval): number =>
  INTERVALS.find((x) => x.id === i)?.seconds ?? 60;

export const intervalTv = (i: Interval): string => INTERVALS.find((x) => x.id === i)?.tv ?? '15';

/** 常见计价货币，用于在列表里拆出基础币 */
export const QUOTES = ['USDT', 'FDUSD', 'USDC', 'BTC', 'ETH', 'BNB', 'TRY', 'EUR', 'BRL'];
