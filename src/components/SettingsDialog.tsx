import { Show, createSignal, type Component } from 'solid-js';
import { Modal, toast } from '../components/ui';
import { DEFAULT_NET, testConnection, type NetConfig, type ProxyMode } from '../data/net';
import { patchSettings, settings, type ColorScheme, type Theme } from '../stores/settings';

const MODES: { id: ProxyMode; label: string; hint: string }[] = [
  { id: 'direct', label: '直连', hint: '请求直接发到上游地址' },
  { id: 'prefix', label: '代理前缀', hint: '请求发到「前缀 + 完整上游 URL」，适用于自建反代' },
  { id: 'query', label: '查询参数', hint: '请求发到「前缀?url=编码后的上游 URL」，适用于 CORS 代理' },
  { id: 'dev', label: '本地开发代理', hint: '走 /binance-rest、/binance-ws，由 Vite 用 HTTPS_PROXY 转发' },
];

export const SettingsDialog: Component<{ onClose: () => void; onNetSaved: () => void }> = (props) => {
  const [theme, setTheme] = createSignal<Theme>(settings.theme);
  const [colors, setColors] = createSignal<ColorScheme>(settings.colors);
  const [showWl, setShowWl] = createSignal(settings.showWatchlist);
  const [net, setNet] = createSignal<NetConfig>({ ...settings.net });
  const [testing, setTesting] = createSignal(false);
  const [testResult, setTestResult] = createSignal<{ ok: boolean; text: string } | null>(null);

  const setNetField = (patch: Partial<NetConfig>) => {
    setNet((n) => ({ ...n, ...patch }));
    setTestResult(null);
  };

  const doTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const r = await testConnection(net());
      setTestResult({ ok: true, text: `连通，耗时 ${r.ms} ms` });
    } catch (e) {
      setTestResult({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setTesting(false);
    }
  };

  const save = () => {
    const netChanged = JSON.stringify(net()) !== JSON.stringify(settings.net);
    patchSettings({
      theme: theme(),
      colors: colors(),
      showWatchlist: showWl(),
      net: net(),
    });
    document.documentElement.dataset.theme = theme();
    document.documentElement.dataset.colors = colors();
    if (netChanged) props.onNetSaved();
    toast('设置已保存');
    props.onClose();
  };

  return (
    <Modal
      title="设置"
      onClose={props.onClose}
      width={520}
      footer={
        <>
          <button class="btn ghost" onClick={() => setNet({ ...DEFAULT_NET })}>
            恢复默认网络
          </button>
          <div style={{ flex: 1 }} />
          <button class="btn ghost" onClick={props.onClose}>
            取消
          </button>
          <button class="btn primary" onClick={save}>
            保存
          </button>
        </>
      }
    >
      <div class="flyout-title">外观</div>
      <div class="field">
        <label>主题</label>
        <select value={theme()} onChange={(e) => setTheme(e.currentTarget.value as Theme)}>
          <option value="dark">深色</option>
          <option value="light">浅色</option>
        </select>
      </div>
      <div class="field">
        <label>涨跌配色</label>
        <select value={colors()} onChange={(e) => setColors(e.currentTarget.value as ColorScheme)}>
          <option value="cn">红涨绿跌</option>
          <option value="western">绿涨红跌</option>
        </select>
      </div>
      <div class="field">
        <label>显示自选栏</label>
        <select value={String(showWl())} onChange={(e) => setShowWl(e.currentTarget.value === 'true')}>
          <option value="true">显示</option>
          <option value="false">隐藏</option>
        </select>
      </div>

      <div class="flyout-sep" style={{ margin: '12px 0' }} />
      <div class="flyout-title">行情数据与代理</div>

      <div class="field">
        <label>REST 地址</label>
        <input
          style={{ width: '260px', 'text-align': 'left' }}
          value={net().rest}
          onInput={(e) => setNetField({ rest: e.currentTarget.value.trim() })}
        />
      </div>
      <div class="field">
        <label>WebSocket 地址</label>
        <input
          style={{ width: '260px', 'text-align': 'left' }}
          value={net().ws}
          onInput={(e) => setNetField({ ws: e.currentTarget.value.trim() })}
        />
      </div>
      <div class="field">
        <label>连接方式</label>
        <select value={net().proxyMode} onChange={(e) => setNetField({ proxyMode: e.currentTarget.value as ProxyMode })}>
          {MODES.map((m) => (
            <option value={m.id}>{m.label}</option>
          ))}
        </select>
      </div>
      <Show when={net().proxyMode === 'prefix' || net().proxyMode === 'query'}>
        <div class="field">
          <label>代理前缀</label>
          <input
            style={{ width: '260px', 'text-align': 'left' }}
            placeholder="https://your-proxy.example.com"
            value={net().proxyUrl}
            onInput={(e) => setNetField({ proxyUrl: e.currentTarget.value.trim() })}
          />
        </div>
      </Show>

      <div style={{ 'font-size': '11.5px', color: 'var(--text-faint)', 'line-height': 1.7, 'margin-top': '6px' }}>
        {MODES.find((m) => m.id === net().proxyMode)?.hint}
      </div>

      <div style={{ display: 'flex', gap: '8px', 'align-items': 'center', 'margin-top': '12px' }}>
        <button class="btn" disabled={testing()} onClick={doTest}>
          {testing() ? '测试中…' : '测试连接'}
        </button>
        <Show when={testResult()}>
          {(r) => (
            <span style={{ 'font-size': '12px', color: r().ok ? 'var(--down)' : 'var(--danger)' }}>{r().text}</span>
          )}
        </Show>
      </div>

      <div
        style={{
          'margin-top': '14px',
          padding: '10px 12px',
          background: 'var(--panel-2)',
          'border-radius': '6px',
          'font-size': '11.5px',
          color: 'var(--text-dim)',
          'line-height': 1.7,
        }}
      >
        浏览器页面无法修改操作系统的代理设置。想用系统代理，请在终端里设置{' '}
        <code style={{ 'font-family': 'var(--mono)' }}>HTTPS_PROXY=http://127.0.0.1:7890</code> 后重启{' '}
        <code style={{ 'font-family': 'var(--mono)' }}>npm run dev</code>，并把上面的连接方式选为「本地开发代理」。
        也可以用「代理前缀」指向你自己的反代或 CORS 代理。
      </div>
    </Modal>
  );
};
