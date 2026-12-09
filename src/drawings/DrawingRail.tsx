import { For, Show, createSignal, onCleanup, type Component } from 'solid-js';
import { Icon, type IconName } from '../components/Icons';
import { TOOL_GROUPS, type ToolGroup } from './tools';

const GROUP_ICON: Record<string, IconName> = {
  trend: 'trend',
  channel: 'channel',
  pitchfork: 'pitchfork',
  fib: 'fib',
  gann: 'gann',
  pattern: 'pattern',
  elliott: 'elliott',
  forecast: 'forecast',
  brush: 'brush',
  note: 'note',
  cycle: 'cycle',
  volume: 'volume',
};

export const DrawingRail: Component<{
  activeTool: () => string | null;
  onTool: (kind: string | null) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}> = (props) => {
  const [open, setOpen] = createSignal<{ group: ToolGroup; top: number } | null>(null);

  const close = () => setOpen(null);
  const onDocDown = (e: MouseEvent) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el?.closest('.flyout') && !el?.closest('.rail')) close();
  };
  document.addEventListener('mousedown', onDocDown);
  onCleanup(() => document.removeEventListener('mousedown', onDocDown));

  const toggle = (group: ToolGroup, e: MouseEvent) => {
    if (open()?.group.id === group.id) {
      close();
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const top = Math.min(rect.top - 6, window.innerHeight - 420);
    setOpen({ group, top: Math.max(8, top) });
  };

  const activeGroup = () => {
    const kind = props.activeTool();
    if (!kind) return null;
    return TOOL_GROUPS.find((g) => g.tools.some((t) => t.kind === kind)) ?? null;
  };

  return (
    <>
      <div class="rail">
        <button
          class={`rail-btn ${props.activeTool() === null ? 'on' : ''}`}
          title="光标 / 选择"
          onClick={() => props.onTool(null)}
        >
          <Icon name="cursor" />
        </button>
        <div class="rail-sep" />
        <For each={TOOL_GROUPS}>
          {(g) => (
            <button
              class={`rail-btn ${activeGroup()?.id === g.id ? 'on' : ''}`}
              title={g.name}
              onClick={(e) => toggle(g, e)}
            >
              <Icon name={GROUP_ICON[g.id] ?? 'brush'} />
            </button>
          )}
        </For>
        <div class="rail-sep" />
        <button class="rail-btn" title="撤销 (Ctrl+Z)" disabled={!props.canUndo()} onClick={props.onUndo}>
          <Icon name="undo" />
        </button>
        <button class="rail-btn" title="重做 (Ctrl+Shift+Z)" disabled={!props.canRedo()} onClick={props.onRedo}>
          <Icon name="redo" />
        </button>
        <button class="rail-btn" title="清除全部绘图" onClick={props.onClear}>
          <Icon name="trash" />
        </button>
      </div>

      <Show when={open()}>
        {(state) => (
          <div class="flyout" style={{ position: 'fixed', left: '52px', top: `${state().top}px`, 'z-index': 60 }}>
            <div class="flyout-title">{state().group.name}</div>
            <For each={state().group.tools}>
              {(t) => (
                <button
                  class={`flyout-item ${props.activeTool() === t.kind ? 'on' : ''}`}
                  onClick={() => {
                    props.onTool(t.kind);
                    close();
                  }}
                >
                  <span>{t.name}</span>
                  <Show when={props.activeTool() === t.kind}>
                    <span class="kbd">
                      <Icon name="check" size={12} />
                    </span>
                  </Show>
                </button>
              )}
            </For>
          </div>
        )}
      </Show>
    </>
  );
};
