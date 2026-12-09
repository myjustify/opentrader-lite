import { For, Show, createSignal, type Component } from 'solid-js';
import type { StudyRow } from '../chart/controller';
import { Modal } from '../components/ui';

type Val = unknown;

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

  return (
    <Modal
      title={`${props.row.title} · 参数`}
      onClose={props.onClose}
      width={440}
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
        <For each={props.row.inputs}>
          {(i) => (
            <div class="field">
              <label title={i.id}>{i.title || i.id}</label>
              <Show
                when={i.options?.length}
                fallback={
                  <Show
                    when={numeric(i.type)}
                    fallback={
                      <Show
                        when={i.type === 'bool'}
                        fallback={
                          <input
                            value={String(vals()[i.id] ?? '')}
                            onInput={(e) => set(i.id, e.currentTarget.value)}
                          />
                        }
                      >
                        <select
                          value={String(vals()[i.id])}
                          onChange={(e) => set(i.id, e.currentTarget.value === 'true')}
                        >
                          <option value="true">是</option>
                          <option value="false">否</option>
                        </select>
                      </Show>
                    }
                  >
                    <input
                      type="number"
                      value={String(vals()[i.id] ?? 0)}
                      min={i.min}
                      max={i.max}
                      step={i.step ?? (i.type === 'int' ? 1 : 'any')}
                      onInput={(e) => set(i.id, Number(e.currentTarget.value))}
                    />
                  </Show>
                }
              >
                <select
                  value={String(vals()[i.id])}
                  onChange={(e) => {
                    const raw = e.currentTarget.value;
                    const hit = i.options!.find((o) => String(o) === raw);
                    set(i.id, hit ?? raw);
                  }}
                >
                  <For each={i.options}>{(o) => <option value={String(o)}>{String(o)}</option>}</For>
                </select>
              </Show>
            </div>
          )}
        </For>
      </Show>
    </Modal>
  );
};
