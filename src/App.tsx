import { For, Show, createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { ChartController, type ChartTheme, type StudyRow } from './chart/controller';
import { feed } from './data/feed';
import { INTERVALS, intervalTv, type Bar, type Interval, type Ticker } from './data/types';
import { applyTheme, patchSettings, settings } from './stores/settings';
import { Icon } from './components/Icons';
import { ToastHost, toast } from './components/ui';
import { SettingsDialog } from './components/SettingsDialog';
import { DrawingRail } from './drawings/DrawingRail';
import { Watchlist } from './watchlist/Watchlist';
import { SymbolSearch } from './watchlist/SymbolSearch';
import { IndicatorDialog } from './indicators/IndicatorDialog';
import { StudySettingsDialog } from './indicators/StudySettingsDialog';
import { loadStudySpecs, saveStudySpecs } from './indicators/store';
import { ScriptPanel } from './scripts/ScriptPanel';
import type { CatalogEntry } from './indicators/catalog';
import { TOTAL_TOOLS } from './drawings/tools';

function themeOf(): ChartTheme {
  const dark = settings.theme === 'dark';
  const cn = settings.colors === 'cn';
  return {
    bg: dark ? '#0f0f0f' : '#ffffff',
    grid: dark ? 'rgba(242, 242, 242, 0.2)' : '#f0f3fa',
    border: dark ? '#2e2e2e' : '#e0e3eb',
    text: dark ? '#dbdbdb' : '#0f0f0f',
    dim: dark ? '#8c8c8c' : '#707070',
    up: cn ? '#f23645' : '#089981',
    down: cn ? '#089981' : '#f23645',
  };
}

const fmt = (v: number | undefined, digits: number) =>
  v === undefined || !Number.isFinite(v)
    ? '—'
    : v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** 指标值量级差异很大（RSI≈55、MACD≈-12.3、成交量≈1e6），按量级选小数位 */
const fmtStudy = (v: number | undefined) => {
  if (v === undefined || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1000) return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (a >= 1) return v.toFixed(2);
  return v.toFixed(4);
};

/** 取某时间点上的指标值；时间戳按秒对齐，找不到就退回最后一个点 */
function plotAt(p: { data: { time: number; value: number }[] }, time: number | undefined) {
  const d = p.data;
  if (!d.length) return undefined;
  if (time === undefined) return d[d.length - 1]?.value;
  for (let i = d.length - 1; i >= 0; i--) {
    if (d[i].time === time) return d[i].value;
    if (d[i].time < time) return d[i].value;
  }
  return d[0]?.value;
}

export default function App() {
  let host!: HTMLDivElement;
  let ctrl: ChartController | null = null;

  const [ready, setReady] = createSignal(false);
  const [loading, setLoading] = createSignal(true);
  const [status, setStatus] = createSignal('');
  const [live, setLive] = createSignal(false);
  const [barCount, setBarCount] = createSignal(0);
  const [hover, setHover] = createSignal<Bar | null>(null);
  const [lastBar, setLastBar] = createSignal<Bar | null>(null);
  const [studies, setStudies] = createSignal<StudyRow[]>([]);
  const [activeTool, setActiveTool] = createSignal<string | null>(null);
  const [tickers, setTickers] = createSignal<Record<string, Ticker | undefined>>({});
  const [undoTick, setUndoTick] = createSignal(0);

  const [showSearch, setShowSearch] = createSignal(false);
  const [showIndicators, setShowIndicators] = createSignal(false);
  const [showSettings, setShowSettings] = createSignal(false);
  const [showScripts, setShowScripts] = createSignal(false);
  const [editStudy, setEditStudy] = createSignal<StudyRow | null>(null);

  let unsubLive: (() => void) | null = null;
  let loadingOlder = false;
  let tickerTimer: number | undefined;
  let reqSeq = 0;
  let onKey: ((e: KeyboardEvent) => void) | null = null;
  /** 指标复原完成前不写 localStorage（否则首次 recalcAll 的空列表会覆盖存档） */
  let studiesRestored = false;
  /** 上次落盘的 spec 序列化结果，实时重算不该每次都写 localStorage */
  let lastSavedSpecs = '';
  /** 实时推送触发的指标重算节流 */
  let recalcTimer: number | undefined;
  let recalcRunning = false;

  const scopeKey = () => settings.symbol;

  // ---------- 数据加载 ----------

  /** 上次会话留在图表上的指标：首次加载完 K 线后按 spec 重新挂回去 */
  async function restoreStudies() {
    if (!ctrl) return;
    for (const spec of loadStudySpecs()) {
      if (ctrl.hasStudy(spec.key)) continue;
      await ctrl.addStudy(spec);
    }
    setStudies(ctrl.studyList());
    lastSavedSpecs = JSON.stringify(ctrl.studyList().map((r) => r.spec));
    saveStudySpecs(ctrl.studyList().map((r) => r.spec));
  }

  async function loadChart() {
    if (!ctrl) return;
    const seq = ++reqSeq;
    setLoading(true);
    setStatus('加载 K 线…');
    try {
      const [bars] = await Promise.all([feed.ensure(settings.symbol, settings.interval, 1000)]);
      if (seq !== reqSeq || !ctrl) return;
      const info = feed.info(settings.symbol);
      ctrl.setSymbolInfo(info?.pricePrecision ?? 2, info?.tickSize ?? 0.01);
      ctrl.setChartContext(settings.symbol, intervalTv(settings.interval));
      ctrl.setData(bars);
      setBarCount(bars.length);
      setLastBar(bars[bars.length - 1] ?? null);
      ctrl.loadDrawings(settings.drawings[scopeKey()]);
      setUndoTick((n) => n + 1);
      await ctrl.recalcAll();
      setStudies(ctrl.studyList());
      setStatus('');
      startLive();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus(`加载失败：${msg}`);
      toast(`行情加载失败：${msg}`, 'err');
    } finally {
      if (seq === reqSeq) setLoading(false);
    }
  }

  function startLive() {
    unsubLive?.();
    if (!ctrl) return;
    unsubLive = feed.subscribe(
      settings.symbol,
      settings.interval,
      (bar) => {
        ctrl?.appendBar(bar);
        setLastBar(bar);
        setBarCount(ctrl?.barCount() ?? 0);
        // 指标得跟着新 K 线走，否则曲线会停在加载那一刻
        scheduleRecalc();
      },
      (connected) => setLive(connected),
    );
  }

  /** 实时推送每秒来一两次，重算按 1s 节流，避免把 worker 打满 */
  function scheduleRecalc() {
    if (recalcTimer || !ctrl || !studies().length) return;
    recalcTimer = window.setTimeout(async () => {
      recalcTimer = undefined;
      if (recalcRunning) return scheduleRecalc();
      recalcRunning = true;
      try {
        await ctrl?.recalcAll();
      } finally {
        recalcRunning = false;
      }
    }, 1000);
  }

  async function loadOlder() {
    if (loadingOlder || !ctrl) return;
    loadingOlder = true;
    setStatus('加载更早数据…');
    try {
      const { bars } = await feed.older(settings.symbol, settings.interval);
      if (bars.length && ctrl) {
        ctrl.prependBars(bars);
        setBarCount(ctrl.barCount());
        await ctrl.recalcAll();
      }
    } catch {
      /* 翻页失败不打断浏览 */
    } finally {
      loadingOlder = false;
      setStatus('');
    }
  }

  // ---------- 初始化 ----------

  onMount(async () => {
    applyTheme();
    ctrl = new ChartController(host, themeOf(), {
      onCrosshair: (bar) => setHover(bar),
      onStudies: (rows) => {
        setStudies(rows);
        // 复原过程中不写盘，避免首次 recalcAll 的空列表把存档冲掉；
        // 实时重算会每秒回调一次，spec 没变就不重复写 localStorage
        if (!studiesRestored) return;
        const json = JSON.stringify(rows.map((r) => r.spec));
        if (json === lastSavedSpecs) return;
        lastSavedSpecs = json;
        saveStudySpecs(rows.map((r) => r.spec));
      },
      onDirty: () => {
        if (!ctrl) return;
        patchSettings({
          drawings: { ...settings.drawings, [scopeKey()]: ctrl.exportDrawings() },
        });
        setUndoTick((n) => n + 1);
      },
    });

    ctrl.chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range && range.from < 4) void loadOlder();
    });

    setReady(true);
    await feed.symbols().catch(() => undefined);
    await loadChart();
    await restoreStudies();
    studiesRestored = true;
    refreshTickers();

    tickerTimer = window.setInterval(refreshTickers, 5000);

    const onKeyDown = (e: KeyboardEvent) => {
      // 事件目标可能是 document / window（无 closest），也可能已被卸载
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.closest('.monaco-editor'))) return;
      if (el?.isContentEditable) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) ctrl?.redo();
        else ctrl?.undo();
        setUndoTick((n) => n + 1);
      }
      if (e.key === 'Escape') {
        ctrl?.setTool(null);
        setActiveTool(null);
      }
    };
    // onMount 的回调是 async 的，await 之后 owner 已经丢了，这里不能再调 onCleanup
    // （会触发 "cleanups created outside a createRoot" 警告且永远不执行）。
    // 统一交给组件顶层的 onCleanup 解绑。
    onKey = onKeyDown;
    window.addEventListener('keydown', onKeyDown);
  });

  onCleanup(() => {
    if (onKey) window.removeEventListener('keydown', onKey);
    if (recalcTimer) window.clearTimeout(recalcTimer);
    unsubLive?.();
    if (tickerTimer) window.clearInterval(tickerTimer);
    ctrl?.destroy();
  });

  async function refreshTickers() {
    const list = [...new Set([settings.symbol, ...settings.watchlist])];
    try {
      const rows = await feed.tickers(list);
      const map: Record<string, Ticker | undefined> = {};
      for (const r of rows) map[r.symbol] = r;
      setTickers(map);
    } catch {
      /* 报价失败静默 */
    }
  }

  // ---------- 交互 ----------

  function pickSymbol(sym: string) {
    if (sym === settings.symbol) return;
    if (ctrl) {
      patchSettings({
        drawings: { ...settings.drawings, [scopeKey()]: ctrl.exportDrawings() },
        symbol: sym,
      });
    } else {
      patchSettings({ symbol: sym });
    }
    if (!settings.watchlist.includes(sym)) {
      patchSettings({ watchlist: [sym, ...settings.watchlist] });
    }
    void loadChart();
    void refreshTickers();
  }

  function pickInterval(iv: Interval) {
    if (iv === settings.interval) return;
    patchSettings({ interval: iv });
    void loadChart();
  }

  function armTool(kind: string | null) {
    ctrl?.setTool(kind);
    setActiveTool(ctrl?.activeTool() ?? null);
  }

  async function addStudy(entry: CatalogEntry) {
    if (!ctrl) return;
    const key = `b:${entry.id}`;
    if (ctrl.hasStudy(key)) {
      toast('这个指标已经在图表上了');
      return;
    }
    await ctrl.addStudy({
      key,
      kind: 'builtin',
      indicatorId: entry.id,
      title: entry.name,
      inputs: {},
      visible: true,
    });
    const row = ctrl.studyList().find((r) => r.key === key);
    // 有些指标只返回线段/蜡烛重着色，挂上去什么也看不见 —— 宁可报错也不要静默加个空壳
    if (row?.error) toast(`${entry.name}：${row.error}`, 'err');
    else if (!row?.plots.length) toast(`${entry.name}：没有可显示的输出`, 'err');
    else toast(`已添加 ${entry.name}`);
    setStudies(ctrl.studyList());
  }

  async function runScript(source: string, name: string) {
    if (!ctrl) return { ok: false, message: '图表还没准备好' };
    const key = `s:${name}`;
    await ctrl.addStudy({ key, kind: 'script', source, title: name, inputs: {}, visible: true });
    const row = ctrl.studyList().find((r) => r.key === key);
    setStudies(ctrl.studyList());
    if (!row) return { ok: false, message: '执行失败' };
    if (row.error) return { ok: false, message: row.error };
    return {
      ok: true,
      message: `✓ 已添加到图表：${row.plots.length} 条输出，${row.overlay ? '主图' : '副图'}`,
    };
  }

  // 主题/配色变化时重绘图表
  createEffect(() => {
    const t = themeOf();
    settings.theme;
    settings.colors;
    if (ready() && ctrl) ctrl.applyTheme(t);
  });

  // ---------- 视图 ----------

  const shown = () => hover() ?? lastBar();
  const digits = () => Math.min(8, Math.max(2, feed.info(settings.symbol)?.pricePrecision ?? 2));
  const canUndo = () => (undoTick(), ctrl?.canUndo() ?? false);
  const canRedo = () => (undoTick(), ctrl?.canRedo() ?? false);
  const changePct = () => {
    const b = shown();
    if (!b || !b.open) return 0;
    return ((b.close - b.open) / b.open) * 100;
  };

  return (
    <div class="app">
      <div class="topbar">
        <div class="brand">
          <div class="brand-mark" />
          OpenTrader Lite
        </div>

        <button class="symbol-btn" onClick={() => setShowSearch(true)}>
          <span>{settings.symbol.replace(/USDT$/, '')}</span>
          <span class="quote">/USDT</span>
          <span class="caret">
            <Icon name="chevron" size={14} />
          </span>
        </button>

        <div class="topbar-sep" />

        <div class="intervals">
          <For each={INTERVALS}>
            {(iv) => (
              <button class={settings.interval === iv.id ? 'on' : ''} onClick={() => pickInterval(iv.id)}>
                {iv.label}
              </button>
            )}
          </For>
        </div>

        <div class="topbar-sep" />

        <button class={`tbtn ${studies().length ? 'on' : ''}`} onClick={() => setShowIndicators(true)}>
          <Icon name="indicator" size={20} />
          <span class="label">指标</span>
          <Show when={studies().length}>
            <span style={{ opacity: 0.7 }}>{studies().length}</span>
          </Show>
        </button>

        <button class={`tbtn ${showScripts() ? 'on' : ''}`} onClick={() => setShowScripts((v) => !v)}>
          <Icon name="code" size={20} />
          <span class="label">脚本</span>
        </button>

        <div class="spacer" />

        <button
          class="tbtn"
          title="撤销 (Ctrl+Z)"
          disabled={!canUndo()}
          onClick={() => {
            ctrl?.undo();
            setUndoTick((n) => n + 1);
          }}
        >
          <Icon name="undo" size={20} />
        </button>

        <button
          class="tbtn"
          title="重做 (Ctrl+Shift+Z)"
          disabled={!canRedo()}
          onClick={() => {
            ctrl?.redo();
            setUndoTick((n) => n + 1);
          }}
        >
          <Icon name="redo" size={20} />
        </button>

        <button class="tbtn" title="适应窗口" onClick={() => ctrl?.fitContent()}>
          <Icon name="fit" size={20} />
        </button>

        <div class="topbar-sep" />

        <button class="tbtn" title="设置" onClick={() => setShowSettings(true)}>
          <Icon name="settings" size={20} />
        </button>

        <button
          class="tbtn"
          title="切换主题"
          onClick={() => {
            const next = settings.theme === 'dark' ? 'light' : 'dark';
            patchSettings({ theme: next });
            document.documentElement.dataset.theme = next;
          }}
        >
          <Icon name={settings.theme === 'dark' ? 'sun' : 'moon'} size={20} />
        </button>
      </div>

      <div class="main">
        {/* 左侧绘图工具条（对齐 opentrader .drawing-toolbar-side） */}
        <DrawingRail
          activeTool={activeTool}
          onTool={armTool}
          onUndo={() => {
            ctrl?.undo();
            setUndoTick((n) => n + 1);
          }}
          onRedo={() => {
            ctrl?.redo();
            setUndoTick((n) => n + 1);
          }}
          onClear={() => {
            if (window.confirm('清除当前交易对的全部绘图？')) {
              ctrl?.clearDrawings();
              setUndoTick((n) => n + 1);
            }
          }}
          canUndo={() => (undoTick(), ctrl?.canUndo() ?? false)}
          canRedo={() => (undoTick(), ctrl?.canRedo() ?? false)}
        />

        {/* 中间 chart-pane：图表 + 底栏 */}
        <div class="chart-pane">
          <div class="chart-wrap">
          <div class="chart-host" ref={host} />

          <div class="chart-legend">
            <div class="legend-main">
              <span class="sym">{settings.symbol.replace(/USDT$/, '')}/USDT</span>
              <span class="tf">{INTERVALS.find((i) => i.id === settings.interval)?.label}</span>
              <span class="px" style={{ color: changePct() >= 0 ? 'var(--up)' : 'var(--down)' }}>
                {fmt(shown()?.close, digits())}
              </span>
            </div>
            <div class="legend-ohlc">
              <span>
                开 <b>{fmt(shown()?.open, digits())}</b>
              </span>
              <span>
                高 <b>{fmt(shown()?.high, digits())}</b>
              </span>
              <span>
                低 <b>{fmt(shown()?.low, digits())}</b>
              </span>
              <span>
                收 <b class={changePct() >= 0 ? 'up' : 'down'}>{fmt(shown()?.close, digits())}</b>
              </span>
              <span>
                量 <b>{shown()?.volume ? shown()!.volume.toFixed(2) : '—'}</b>
              </span>
            </div>

            {/* 指标图例接在 OHLC 之后，同一列往下排（对齐 opentrader 的 .ot-legend-stack） */}
            <For each={studies().filter((s) => !s.error && s.spec.visible)}>
              {(s) => (
                <div class="study-legend">
                  <span class="name">{s.title}</span>
                  <For each={s.plots.slice(0, 4)}>
                    {(p) => (
                      <span class="plot">
                        <span class="dot" style={{ background: p.color }} />
                        <Show when={s.plots.length > 1}>
                          <span class="pname">{p.title}</span>
                        </Show>
                        <b>{fmtStudy(plotAt(p, shown()?.time))}</b>
                      </span>
                    )}
                  </For>
                </div>
              )}
            </For>
          </div>

          <Show when={status()}>
            <div class="chart-status">{status()}</div>
          </Show>
        </div>

          {/* 脚本抽屉：夹在图表与底栏之间（对齐 .oak-panel） */}
          <Show when={showScripts()}>
            <ScriptPanel onClose={() => setShowScripts(false)} onRun={runScript} />
          </Show>

          {/* 底栏 BottomBar：39px，贴在 chart-pane 底部 */}
          <div class="statusbar">
            <span>
              <span class={`dot-live ${live() ? '' : 'off'}`} />
              {live() ? '实时' : '离线'}
            </span>
            <span>{barCount()} 根 K 线</span>
            <span>{TOTAL_TOOLS} 个绘图工具</span>
            <span class="hint">
              {activeTool() ? '在图表上点击放置，Esc 取消' : '滚轮缩放 · 拖拽平移 · 向左拖加载更早'}
            </span>
            <div class="right">
              <Show when={settings.net.proxyMode !== 'direct'}>
                <span>
                  <Icon name="wifi" size={13} /> {settings.net.proxyMode === 'dev' ? '本地代理' : '代理'}
                </span>
              </Show>
              <span>Binance 现货</span>
            </div>
          </div>
        </div>

        {/* 右侧栏 RightRail：面板在左，45px tab 条在最右 */}
        <div class="right-rail">
          <Show when={settings.showWatchlist}>
            <div class="rail-panel">
              <Watchlist
                symbols={settings.watchlist}
                active={settings.symbol}
                tickers={tickers()}
                onSelect={pickSymbol}
                onRemove={(s) =>
                  patchSettings({ watchlist: settings.watchlist.filter((x) => x !== s) })
                }
                onAdd={() => setShowSearch(true)}
              />
            </div>
          </Show>

          <div class="right-rail-tabs">
            <button
              class={`right-rail-tab ${settings.showWatchlist ? 'on' : ''}`}
              title="自选列表"
              onClick={() => patchSettings({ showWatchlist: !settings.showWatchlist })}
            >
              <Icon name="list" size={22} />
            </button>
            <button
              class={`right-rail-tab ${studies().length ? 'on' : ''}`}
              title="指标"
              onClick={() => setShowIndicators(true)}
            >
              <Icon name="indicator" size={22} />
            </button>
            <button
              class={`right-rail-tab ${showScripts() ? 'on' : ''}`}
              title="PineScript 脚本"
              onClick={() => setShowScripts((v) => !v)}
            >
              <Icon name="code" size={22} />
            </button>
            <div class="spacer" />
            <button class="right-rail-tab" title="设置" onClick={() => setShowSettings(true)}>
              <Icon name="settings" size={22} />
            </button>
          </div>
        </div>
      </div>

      <Show when={showSearch()}>
        <SymbolSearch
          onClose={() => setShowSearch(false)}
          onPick={pickSymbol}
          exclude={[]}
        />
      </Show>

      <Show when={showIndicators()}>
        <IndicatorDialog
          onClose={() => setShowIndicators(false)}
          onAdd={addStudy}
          studies={studies()}
          onRemove={(key) => {
            ctrl?.removeStudy(key);
            setStudies(ctrl?.studyList() ?? []);
          }}
          onToggle={(key, visible) => {
            void ctrl?.updateStudy(key, { visible });
            setStudies(ctrl?.studyList() ?? []);
          }}
          onSettings={(key) => {
            const row = ctrl?.studyList().find((r) => r.key === key) ?? null;
            // 关掉列表再开参数框，避免两层 scrim 叠在一起把背景压得死黑
            setShowIndicators(false);
            setEditStudy(row);
          }}
        />
      </Show>

      <Show when={editStudy()}>
        {(row) => (
          <StudySettingsDialog
            row={row()}
            onClose={() => setEditStudy(null)}
            onApply={(inputs) => {
              void ctrl?.updateStudy(row().key, { inputs });
              setStudies(ctrl?.studyList() ?? []);
            }}
          />
        )}
      </Show>

      <Show when={showSettings()}>
        <SettingsDialog
          onClose={() => setShowSettings(false)}
          onNetSaved={() => {
            feed.clearCache();
            void loadChart();
            void refreshTickers();
          }}
        />
      </Show>

      <ToastHost />
    </div>
  );
}
