import { For, Show, createMemo, createSignal, type Component } from 'solid-js';
import { CATALOG, CATEGORIES, type CatalogEntry, type StudyCategory } from '../indicators/catalog';
import type { StudyRow } from '../chart/controller';
import { Modal } from '../components/ui';
import { Icon } from '../components/Icons';

export const IndicatorDialog: Component<{
  onClose: () => void;
  onAdd: (entry: CatalogEntry) => void;
  studies: StudyRow[];
  onRemove: (key: string) => void;
  onToggle: (key: string, visible: boolean) => void;
  onSettings: (key: string) => void;
}> = (props) => {
  const [tab, setTab] = createSignal<'add' | 'active'>('add');
  const [q, setQ] = createSignal('');
  const [cat, setCat] = createSignal<StudyCategory | 'all'>('all');

  const rows = createMemo(() => {
    const query = q().trim().toLowerCase();
    return CATALOG.filter((c) => {
      if (cat() !== 'all' && c.category !== cat()) return false;
      if (!query) return true;
      return c.name.toLowerCase().includes(query) || c.id.includes(query);
    });
  });

  const has = (id: string) => props.studies.some((s) => s.spec.indicatorId === id);

  return (
    <Modal title="指标" onClose={props.onClose} width={560}>
      <div style={{ display: 'flex', gap: '6px', 'margin-bottom': '10px' }}>
        <button class={`tbtn ${tab() === 'add' ? 'on' : ''}`} onClick={() => setTab('add')}>
          添加指标
        </button>
        <button class={`tbtn ${tab() === 'active' ? 'on' : ''}`} onClick={() => setTab('active')}>
          图表上 ({props.studies.length})
        </button>
      </div>

      <Show when={tab() === 'add'}>
        <input
          class="search-input"
          placeholder="搜索指标，如 RSI、布林带"
          value={q()}
          onInput={(e) => setQ(e.currentTarget.value)}
        />
        <div style={{ display: 'flex', gap: '4px', 'flex-wrap': 'wrap', margin: '10px 0' }}>
          <button class={`tbtn ${cat() === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>
            全部
          </button>
          <For each={CATEGORIES}>
            {(c) => (
              <button class={`tbtn ${cat() === c ? 'on' : ''}`} onClick={() => setCat(c)}>
                {c}
              </button>
            )}
          </For>
        </div>
        <div style={{ 'max-height': '44vh', 'overflow-y': 'auto' }}>
          <For each={rows()}>
            {(c) => (
              <div
                class="ind-row"
                classList={{ clickable: !has(c.id) }}
                onClick={() => !has(c.id) && props.onAdd(c)}
              >
                <div class="name">
                  {c.name}
                  <div class="sub">
                    {c.category} · {c.overlay ? '主图' : '副图'}
                  </div>
                </div>
                <button
                  class="icon-btn"
                  title={has(c.id) ? '已添加' : '添加到图表'}
                  disabled={has(c.id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    props.onAdd(c);
                  }}
                  style={has(c.id) ? { opacity: 0.35 } : undefined}
                >
                  <Icon name={has(c.id) ? 'check' : 'plus'} size={14} />
                </button>
              </div>
            )}
          </For>
          <Show when={!rows().length}>
            <div class="empty">没有匹配的指标</div>
          </Show>
        </div>
      </Show>

      <Show when={tab() === 'active'}>
        <Show when={props.studies.length} fallback={<div class="empty">图表上还没有指标</div>}>
          <For each={props.studies}>
            {(s) => (
              <div class="ind-row">
                <div class="name">
                  {s.title}
                  <div class="sub">
                    <Show when={s.error} fallback={`${s.plots.length} 条输出 · ${s.overlay ? '主图' : '副图'}`}>
                      <span style={{ color: 'var(--danger)' }}>{s.error}</span>
                    </Show>
                  </div>
                </div>
                <button
                  class="icon-btn"
                  title={s.spec.visible ? '隐藏' : '显示'}
                  onClick={() => props.onToggle(s.key, !s.spec.visible)}
                >
                  <Icon name={s.spec.visible ? 'eye' : 'eyeOff'} size={14} />
                </button>
                <button class="icon-btn" title="参数" onClick={() => props.onSettings(s.key)}>
                  <Icon name="settings" size={14} />
                </button>
                <button class="icon-btn" title="移除" onClick={() => props.onRemove(s.key)}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
            )}
          </For>
        </Show>
      </Show>
    </Modal>
  );
};
