import { For, Show, type Component } from 'solid-js';
import type { Ticker } from '../data/types';
import { Icon } from '../components/Icons';

const fmtPrice = (v: number | undefined) => {
  if (v === undefined || !Number.isFinite(v)) return '—';
  if (v >= 1000) return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (v >= 1) return v.toFixed(3);
  if (v >= 0.01) return v.toFixed(5);
  return v.toFixed(8);
};

export const Watchlist: Component<{
  symbols: string[];
  active: string;
  tickers: Record<string, Ticker | undefined>;
  onSelect: (s: string) => void;
  onRemove: (s: string) => void;
  onAdd: () => void;
}> = (props) => {
  return (
    <div class="watchlist">
      <div class="wl-head">
        <span class="wl-title">自选</span>
        <div class="spacer" />
        <button class="wl-add" title="添加交易对" onClick={props.onAdd}>
          <Icon name="plus" size={16} />
        </button>
      </div>
      <div class="wl-columns">
        <span>Symbol</span>
        <span class="num">Last</span>
        <span class="num">Chg%</span>
      </div>
      <div class="wl-list">
        <Show when={props.symbols.length} fallback={<div class="empty">还没有自选<br />点右上角 + 添加</div>}>
          <For each={props.symbols}>
            {(sym) => {
              const t = () => props.tickers[sym];
              const chg = () => t()?.changePercent ?? 0;
              return (
                <div class={`wl-row ${props.active === sym ? 'on' : ''}`} onClick={() => props.onSelect(sym)}>
                  <div class="wl-sym">
                    {sym.replace(/USDT$/, '')}
                    <small>/USDT</small>
                  </div>
                  <div class="wl-price">{fmtPrice(t()?.last)}</div>
                  <div class={`wl-chg ${chg() >= 0 ? 'up' : 'down'}`}>
                    {chg() >= 0 ? '+' : ''}
                    {chg().toFixed(2)}%
                  </div>
                  <button
                    class="wl-remove"
                    title="移除"
                    onClick={(e) => {
                      e.stopPropagation();
                      props.onRemove(sym);
                    }}
                  >
                    <Icon name="close" size={12} />
                  </button>
                </div>
              );
            }}
          </For>
        </Show>
      </div>
    </div>
  );
};
