/**
 * 数据门面：缓存、翻页、实时订阅都在这里，UI 只跟它打交道。
 * 换数据源时只需要替换 binance.ts 的四个函数。
 */
import {
  fetchKlines,
  fetchTickers,
  loadSymbols,
  subscribeKline,
} from './binance';
import type { Bar, Interval, SymbolInfo, Ticker } from './types';

const MAX_CACHED = 16;

export class Feed {
  private bars = new Map<string, Bar[]>();
  private moreHistory = new Map<string, boolean>();
  private pending = new Map<string, Promise<Bar[]>>();
  private symbolList: SymbolInfo[] | null = null;
  private symbolIndex = new Map<string, SymbolInfo>();

  private key(symbol: string, interval: Interval) {
    return `${symbol}|${interval}`;
  }

  async symbols(): Promise<SymbolInfo[]> {
    if (this.symbolList) return this.symbolList;
    const list = await loadSymbols();
    this.symbolList = list;
    for (const s of list) this.symbolIndex.set(s.symbol, s);
    return list;
  }

  info(symbol: string): SymbolInfo | undefined {
    return this.symbolIndex.get(symbol);
  }

  /** 首次加载：取最近 count 根。已有缓存时直接返回。 */
  async ensure(symbol: string, interval: Interval, count = 1000): Promise<Bar[]> {
    const k = this.key(symbol, interval);
    const cached = this.bars.get(k);
    if (cached && cached.length) return cached;
    const running = this.pending.get(k);
    if (running) return running;

    const job = fetchKlines(symbol, interval, { limit: count })
      .then((rows) => {
        this.bars.set(k, rows);
        this.moreHistory.set(k, rows.length >= count);
        this.trim();
        return rows;
      })
      .finally(() => this.pending.delete(k));
    this.pending.set(k, job);
    return job;
  }

  /** 向历史翻页：取当前最老一根之前的 1000 根。 */
  async older(symbol: string, interval: Interval): Promise<{ bars: Bar[]; more: boolean }> {
    const k = this.key(symbol, interval);
    const cached = this.bars.get(k) ?? [];
    if (!cached.length) {
      const bars = await this.ensure(symbol, interval);
      return { bars, more: this.moreHistory.get(k) ?? true };
    }
    if (this.moreHistory.get(k) === false) return { bars: [], more: false };

    const oldest = cached[0].time;
    const rows = await fetchKlines(symbol, interval, {
      endTime: oldest * 1000 - 1,
      limit: 1000,
    });
    const fresh = rows.filter((r) => r.time < oldest);
    if (fresh.length) {
      const merged = fresh.concat(cached);
      this.bars.set(k, merged);
      this.trim();
    }
    const more = fresh.length >= 1000;
    this.moreHistory.set(k, more);
    return { bars: fresh, more };
  }

  cached(symbol: string, interval: Interval): Bar[] {
    return this.bars.get(this.key(symbol, interval)) ?? [];
  }

  /** 实时 K 线。返回取消函数。 */
  subscribe(
    symbol: string,
    interval: Interval,
    onBar: (bar: Bar, closed: boolean) => void,
    onState?: (connected: boolean) => void,
  ): () => void {
    const k = this.key(symbol, interval);
    return subscribeKline(
      symbol,
      interval,
      ({ bar, closed }) => {
        const list = this.bars.get(k);
        if (list && list.length) {
          const last = list[list.length - 1];
          if (bar.time === last.time) list[list.length - 1] = bar;
          else if (bar.time > last.time) list.push(bar);
        }
        onBar(bar, closed);
      },
      onState,
    );
  }

  async tickers(symbols: string[]): Promise<Ticker[]> {
    if (!symbols.length) return [];
    return fetchTickers(symbols);
  }

  /** 换数据源/代理后清空缓存，避免旧数据混用。 */
  clearCache() {
    this.bars.clear();
    this.moreHistory.clear();
    this.symbolList = null;
    this.symbolIndex.clear();
  }

  /** 缓存键太多时丢掉最久未用的（Map 保持插入序）。 */
  private trim() {
    while (this.bars.size > MAX_CACHED) {
      const first = this.bars.keys().next().value as string | undefined;
      if (!first) break;
      this.bars.delete(first);
      this.moreHistory.delete(first);
    }
  }
}

export const feed = new Feed();
