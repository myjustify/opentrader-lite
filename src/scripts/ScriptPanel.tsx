import { For, Show, createEffect, createSignal, onCleanup, onMount, type Component } from 'solid-js';
import { loadMonaco } from './monaco';
import { loadScripts, newScript, saveScripts, type UserScript } from './store';
import { Icon } from '../components/Icons';
import { settings } from '../stores/settings';

type Line = { text: string; kind: 'info' | 'err' | 'ok' };

export const ScriptPanel: Component<{
  onClose: () => void;
  onRun: (source: string, name: string) => Promise<{ ok: boolean; message: string }>;
}> = (props) => {
  const [scripts, setScripts] = createSignal<UserScript[]>(loadScripts());
  const [activeId, setActiveId] = createSignal(scripts()[0]?.id ?? '');
  const [lines, setLines] = createSignal<Line[]>([
    { text: '脚本 API 与 PineScript v6 兼容：indicator / input / plot / ta / hline / color 等直接可用。', kind: 'info' },
  ]);
  const [busy, setBusy] = createSignal(false);
  const [ready, setReady] = createSignal(false);

  let host!: HTMLDivElement;
  let editor: any = null;
  let monacoRef: any = null;

  const active = () => scripts().find((s) => s.id === activeId());

  const pushLine = (text: string, kind: Line['kind'] = 'info') =>
    setLines((l) => [...l.slice(-40), { text, kind }]);

  const commitEditor = () => {
    if (!editor) return;
    const id = activeId();
    const value = editor.getValue();
    setScripts((list) => list.map((s) => (s.id === id ? { ...s, source: value } : s)));
  };

  const persist = () => {
    commitEditor();
    saveScripts(scripts());
  };

  const switchTo = (id: string) => {
    persist();
    setActiveId(id);
    const s = scripts().find((x) => x.id === id);
    if (s && editor) editor.setValue(s.source);
  };

  onMount(async () => {
    const monaco = await loadMonaco();
    monacoRef = monaco;
    editor = monaco.editor.create(host, {
      value: active()?.source ?? '',
      language: 'pine',
      theme: settings.theme === 'light' ? 'otl-light' : 'otl-dark',
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 12.5,
      lineHeight: 19,
      scrollBeyondLastLine: false,
      tabSize: 2,
      renderLineHighlight: 'line',
      fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace',
      padding: { top: 8 },
      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => run());
    setReady(true);
  });

  // 主题切换后跟着换编辑器的 vs / vs-dark
  createEffect(() => {
    const want = settings.theme === 'light' ? 'otl-light' : 'otl-dark';
    if (ready() && monacoRef) monacoRef.editor.setTheme(want);
  });

  onCleanup(() => {
    persist();
    editor?.dispose();
  });

  const run = async () => {
    if (busy()) return;
    commitEditor();
    saveScripts(scripts());
    const s = active();
    if (!s) return;
    setBusy(true);
    pushLine(`▶ 运行「${s.name}」…`);
    try {
      const r = await props.onRun(editor.getValue(), s.name);
      pushLine(r.message, r.ok ? 'ok' : 'err');
    } catch (e) {
      pushLine(e instanceof Error ? e.message : String(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  const addScript = () => {
    persist();
    const s = newScript();
    setScripts((l) => [...l, s]);
    setActiveId(s.id);
    if (editor) editor.setValue(s.source);
    saveScripts(scripts());
  };

  const removeActive = () => {
    const s = active();
    if (!s) return;
    const rest = scripts().filter((x) => x.id !== s.id);
    const list = rest.length ? rest : [newScript()];
    setScripts(list);
    setActiveId(list[0].id);
    if (editor) editor.setValue(list[0].source);
    saveScripts(list);
    props.onRun; // 保持引用
  };

  const rename = () => {
    const s = active();
    if (!s) return;
    const name = window.prompt('脚本名称', s.name);
    if (!name) return;
    setScripts((list) => list.map((x) => (x.id === s.id ? { ...x, name } : x)));
    saveScripts(scripts());
  };

  return (
    <div class="drawer">
      <div class="drawer-head">
        <div class="drawer-tabs">
          <For each={scripts()}>
            {(s) => (
              <button
                class={`script-tab ${s.id === activeId() ? 'on' : ''}`}
                onClick={() => switchTo(s.id)}
                onDblClick={rename}
                title="双击重命名"
              >
                {s.name}
              </button>
            )}
          </For>
          <button class="icon-btn" title="新建脚本" onClick={addScript}>
            <Icon name="plus" size={14} />
          </button>
        </div>
        <button class="tbtn" onClick={removeActive} title="删除当前脚本">
          <Icon name="trash" size={14} />
        </button>
        <button class="tbtn" onClick={run} disabled={busy()}>
          <Icon name="code" size={14} />
          {busy() ? '运行中…' : '运行 (⌘⏎)'}
        </button>
        <button class="tbtn" onClick={props.onClose} title="收起">
          <Icon name="chevron" size={14} />
        </button>
      </div>
      <div class="editor-host" ref={host} />
      <div class="console">
        <For each={lines()}>{(l) => <div class={`console-line ${l.kind === 'err' ? 'err' : l.kind === 'ok' ? 'ok' : ''}`}>{l.text}</div>}</For>
      </div>
      <Show when={!ready()}>
        <div class="editor-loading">正在加载编辑器…</div>
      </Show>
    </div>
  );
};
