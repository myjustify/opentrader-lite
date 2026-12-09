import { For, Show, createMemo, createResource, createSignal, type Component } from 'solid-js';
import { feed } from '../data/feed';
import { Modal } from '../components/ui';

export const SymbolSearch: Component<{
  onPick: (symbol: string) => void;
  onClose: () => void;
  exclude?: string[];
}> = (props) => {
  const [q, setQ] = createSignal('');
  const [list] = createResource(() => feed.symbols());

  const rows = createMemo(() => {
    const all = list() ?? [];
    const query = q().trim().toUpperCase();
    const ex = new Set(props.exclude ?? []);
    const filtered = query
      ? all.filter((s) => s.symbol.includes(query) || s.base.includes(query))
      : all.filter((s) => s.quote === 'USDT');
    // 完全匹配、前缀匹配优先
    const scored = filtered
      .map((s) => {
        let score = 0;
        if (s.symbol === query) score = 100;
        else if (query && s.base === query) score = 90;
        else if (query && s.symbol.startsWith(query)) score = 60;
        else if (query && s.base.startsWith(query)) score = 50;
        if (s.quote === 'USDT') score += 5;
        return { s, score };
      })
      .sort((a, b) => b.score - a.score || a.s.symbol.localeCompare(b.s.symbol));
    return scored.filter((x) => !ex.has(x.s.symbol)).slice(0, 120).map((x) => x.s);
  });

  return (
    <Modal title="搜索交易对" onClose={props.onClose} width={520}>
      <input
        class="search-input"
        placeholder="输入币种或交易对，如 BTC、ETHUSDT"
        autofocus
        value={q()}
        onInput={(e) => setQ(e.currentTarget.value)}
      />
      <div class="search-list">
        <Show when={!list.loading} fallback={<div class="empty">正在加载交易对…</div>}>
          <Show when={rows().length} fallback={<div class="empty">没有匹配的交易对</div>}>
            <For each={rows()}>
              {(s) => (
                <button
                  class="search-row"
                  onClick={() => {
                    props.onPick(s.symbol);
                    props.onClose();
                  }}
                >
                  <span class="s-sym">{s.base}</span>
                  <span class="s-base">/ {s.quote}</span>
                  <span class="tag">{s.symbol}</span>
                </button>
              )}
            </For>
          </Show>
        </Show>
      </div>
    </Modal>
  );
};
