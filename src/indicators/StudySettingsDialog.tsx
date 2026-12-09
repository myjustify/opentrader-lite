import { For, Show, createMemo, createSignal, type Component } from 'solid-js';
import type { StudyRow } from '../chart/controller';
import type { InputOut } from '../indicators/protocol';
import { Modal } from '../components/ui';

type Val = unknown;

/** PineScript / TradingView 的 price source 取值，inputConfig 里 type: 'source' 用 */
const SOURCES = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4', 'volume'];

export const StudySettingsDialog: Component<{
  row: StudyRow;
  onClose: () => void;
  onApply: (inputs: Record<string, unknown>) => void;
}> = (props) => {
  const init: Record<string, Val> = {};
  for (const i of props.row.inputs) init[i.id] = props.row.spec.inputs[i.id] ?? i.defval;
  const [vals, setVals] = createSignal<Record<string, Val>>({ ...init });

  const set = (id: string, v: Val) => setVals((prev) => ({ ...prev, [id]: v }));

  const numeric = (t: string) => t === 'int' || t === 'float' || t === 'price';

  /** 按 inputConfig 的 group 分节；没有 group 的归到无名组 */
  const groups = createMemo(() => {
    const out: { name: string; items: InputOut[] }[] = [];
    for (const i of props.row.inputs) {
      const name = i.group ?? '';
      const hit = out.find((g) => g.name === name);
      if (hit) hit.items.push(i);
      else out.push({ name, items: [i] });
    }
    return out;
  });

  const field = (i: InputOut) => {
    const v = vals()[i.id];
    // 枚举优先：options 里给了候选值就用下拉
    if (i.options?.length) {
      return (
        <select
          value={String(v)}
          onChange={(e) => {
            const raw = e.currentTarget.value;
            const hit = i.options!.find((o) => String(o) === raw);
            set(i.id, hit ?? raw);
          }}
        >
          <For each={i.options}>{(o) => <option value={String(o)}>{String(o)}</option>}</For>
        </select>
      );
    }
    if (i.type === 'bool') {
      return (
        <select value={String(v)} onChange={(e) => set(i.id, e.currentTarget.value === 'true')}>
          <option value="true">是</option>
          <option value="false">否</option>
        </select>
      );
    }
    if (i.type === 'source') {
      const list = SOURCES.includes(String(v)) ? SOURCES : [String(v), ...SOURCES];
      return (
        <select value={String(v)} onChange={(e) => set(i.id, e.currentTarget.value)}>
          <For each={list}>{(o) => <option value={o}>{o}</option>}</For>
        </select>
      );
    }
    if (i.type === 'color') {
      const cur = /^#[0-9a-f]{6}/i.test(String(v)) ? String(v).slice(0, 7) : '#2962ff';
      return <input type="color" value={cur} onInput={(e) => set(i.id, e.currentTarget.value)} />;
    }
    if (numeric(i.type)) {
      return (
        <input
          type="number"
          value={String(v ?? 0)}
          min={i.min}
          max={i.max}
          step={i.step ?? (i.type === 'int' ? 1 : 'any')}
          onInput={(e) => set(i.id, Number(e.currentTarget.value))}
        />
      );
    }
    return (
      <input value={String(v ?? '')} onInput={(e) => set(i.id, e.currentTarget.value)} />
    );
  };

  return (
    <Modal
      title={`${props.row.title} · 参数`}
      onClose={props.onClose}
      width={460}
      footer={
        <>
          <button class="btn ghost" onClick={props.onClose}>
            取消
          </button>
          <button
            class="btn primary"
            onClick={() => {
              props.onApply(vals());
              props.onClose();
            }}
          >
            应用
          </button>
        </>
      }
    >
      <Show when={props.row.inputs.length} fallback={<div class="empty">这个指标没有可调参数</div>}>
        <For each={groups()}>
          {(g) => (
            <div class="field-group">
              <Show when={g.name}>
                <div class="field-group-title">{g.name}</div>
              </Show>
              <For each={g.items}>
                {(i) => (
                  <div class="field">
                    <label title={i.id}>{i.title || i.id}</label>
                    {field(i)}
                  </div>
                )}
              </For>
            </div>
          )}
        </For>
      </Show>
    </Modal>
  );
};
