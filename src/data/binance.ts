/**
 * Binance 现货公开数据。
 *
 * 国内 api.binance.com 不可达，默认走官方公共数据镜像 data-api.binance.vision
 * （只读行情，不需要 API key）。两个地址都可在设置里改。
 */
import type { Bar, Interval, SymbolInfo, Ticker } from './types';
import { QUOTES } from './types';
import { restUrl, wsUrl } from './net';

async function getJSON<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(restUrl(path), { signal });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Binance ${res.status}: ${body.slice(0, 160) || res.statusText}`);
  }
  return (await res.json()) as T;
}

type RawSymbol = {
  symbol: string;
  status: string;
  baseAsset: string;
  quoteAsset: string;
  isSpotTradingAllowed?: boolean;
  filters: { filterType: string; tickSize?: string; stepSize?: string }[];
};

let symbolsCache: SymbolInfo[] | null = null;

/** 全部可交易现货交易对（首次约 1MB，之后走内存缓存）。 */
export async function loadSymbols(signal?: AbortSignal): Promise<SymbolInfo[]> {
  if (symbolsCache) return symbolsCache;
  const data = await getJSON<{ symbols: RawSymbol[] }>('/api/v3/exchangeInfo', signal);
  const out: SymbolInfo[] = [];
  for (const s of data.symbols) {
    if (s.status !== 'TRADING') continue;
    if (s.isSpotTradingAllowed === false) continue;
    const pf = s.filters.find((f) => f.filterType === 'PRICE_FILTER');
    const lf = s.filters.find((f) => f.filterType === 'LOT_SIZE');
    const tick = Number(pf?.tickSize ?? '0.00000001');
    out.push({
      symbol: s.symbol,
      base: s.baseAsset,
      quote: s.quoteAsset,
      tickSize: tick,
      pricePrecision: decimalsOf(tick),
      qtyPrecision: decimalsOf(Number(lf?.stepSize ?? '1')),
    });
  }
  // 常见计价货币优先，其次按字母序
  const qRank = (q: string) => {
    const i = QUOTES.indexOf(q);
    return i === -1 ? 99 : i;
  };
  out.sort((a, b) => qRank(a.quote) - qRank(b.quote) || a.symbol.localeCompare(b.symbol));
  symbolsCache = out;
  return out;
}

function decimalsOf(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 8;
  const s = step.toFixed(10).replace(/0+$/, '');
  const dot = s.indexOf('.');
  return dot === -1 ? 0 : s.length - dot - 1;
}

type RawKline = [
  number, // open time ms
  string, // open
  string, // high
  string, // low
  string, // close
  string, // volume
  number, // close time
  string, // quote volume
  number, // trades
  string, // taker base
  string, // taker quote
  string, // ignore
];

/**
 * 一段 K 线。`endTime` 存在时取它之前（含）的最后一根，用于向历史翻页。
 * Binance 单次最多 1000 根，返回按时间升序。
 */
export async function fetchKlines(
  symbol: string,
  interval: Interval,
  opts: { endTime?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<Bar[]> {
  const limit = Math.min(opts.limit ?? 1000, 1000);
  const q = new URLSearchParams({ symbol, interval, limit: String(limit) });
  if (opts.endTime) q.set('endTime', String(Math.floor(opts.endTime)));
  const rows = await getJSON<RawKline[]>(`/api/v3/klines?${q}`, signal);
  return rows.map((r) => ({
    time: Math.floor(r[0] / 1000),
    open: Number(r[1]),
    high: Number(r[2]),
    low: Number(r[3]),
    close: Number(r[4]),
    volume: Number(r[5]),
  }));
}

type RawTicker = { symbol: string; lastPrice: string; priceChangePercent: string; quoteVolume: string };

/** 24 小时行情快照。传空数组则取全市场（较重，不建议频繁调用）。 */
export async function fetchTickers(symbols: string[], signal?: AbortSignal): Promise<Ticker[]> {
  const q = symbols.length
    ? `?symbols=${encodeURIComponent(JSON.stringify(symbols))}`
    : '';
  const rows = await getJSON<RawTicker[] | RawTicker>(`/api/v3/ticker/24hr${q}`, signal);
  const list = Array.isArray(rows) ? rows : [rows];
  return list.map((r) => ({
    symbol: r.symbol,
    last: Number(r.lastPrice),
    changePercent: Number(r.priceChangePercent),
    quoteVolume: Number(r.quoteVolume),
  }));
}

export type KlineUpdate = { bar: Bar; closed: boolean };

/**
 * 订阅单交易对的 K 线流。返回取消函数。
 * 断线后按 1s、2s、4s… 退避重连（上限 15s），调用方无需处理。
 */
export function subscribeKline(
  symbol: string,
  interval: Interval,
  onUpdate: (u: KlineUpdate) => void,
  onState?: (connected: boolean) => void,
): () => void {
  let ws: WebSocket | null = null;
  let closed = false;
  let retry = 1000;
  let timer: number | undefined;

  const url = wsUrl(`/ws/${symbol.toLowerCase()}@kline_${interval}`);

  const connect = () => {
    if (closed) return;
    try {
      ws = new WebSocket(url);
    } catch {
      schedule();
      return;
    }
    ws.onopen = () => {
      retry = 1000;
      onState?.(true);
    };
    ws.onmessage = (ev) => {
      let msg: any;
      try {
        msg = JSON.parse(ev.data as string);
      } catch {
        return;
      }
      if (msg?.e !== 'kline' || !msg.k) return;
      const k = msg.k;
      onUpdate({
        bar: {
          time: Math.floor(k.t / 1000),
          open: Number(k.o),
          high: Number(k.h),
          low: Number(k.l),
          close: Number(k.c),
          volume: Number(k.v),
        },
        closed: Boolean(k.x),
      });
    };
    ws.onerror = () => {
      try {
        ws?.close();
      } catch {
        /* noop */
      }
    };
    ws.onclose = () => {
      // 主动 unsubscribe 造成的关闭：它的 close 事件可能晚于「下一个订阅」的 open 才到，
      // 这里再报 false 就会把新连接刚设好的「实时」状态刷掉。
      if (closed) return;
      onState?.(false);
      schedule();
    };
  };

  const schedule = () => {
    if (closed) return;
    timer = window.setTimeout(connect, retry);
    retry = Math.min(retry * 2, 15000);
  };

  connect();

  return () => {
    closed = true;
    if (timer) window.clearTimeout(timer);
    try {
      ws?.close();
    } catch {
      /* noop */
    }
    onState?.(false);
  };
}
