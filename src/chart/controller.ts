import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  AreaSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { DrawingManager } from 'lightweight-charts-drawing';
import type { Bar } from '../data/types';
import { IndicatorClient } from '../indicators/client';
import type { InputOut, PlotOut } from '../indicators/protocol';

export interface StudySpec {
  key: string;
  kind: 'builtin' | 'script';
  indicatorId?: string;
  source?: string;
  title: string;
  inputs: Record<string, unknown>;
  visible: boolean;
}

interface StudyRuntime {
  spec: StudySpec;
  overlay: boolean;
  paneIndex?: number;
  series: ISeriesApi<any>[];
  plots: PlotOut[];
  inputs: InputOut[];
  /** 曲线结构签名（id/样式/颜色）；一致说明只是数据变了，可以直接 setData */
  sig?: string;
  error?: string;
}

export interface StudyRow {
  key: string;
  title: string;
  overlay: boolean;
  error?: string;
  plots: PlotOut[];
  inputs: InputOut[];
  spec: StudySpec;
}

export interface ChartTheme {
  bg: string;
  grid: string;
  border: string;
  text: string;
  up: string;
  down: string;
  dim: string;
}

export interface ControllerHooks {
  onCrosshair?: (bar: Bar | null) => void;
  onStudies?: (rows: StudyRow[]) => void;
  onDirty?: () => void;
}

const time = (t: number) => t as UTCTimestamp;

export class ChartController {
  readonly chart: IChartApi;
  private candle: ISeriesApi<'Candlestick'>;
  private volume: ISeriesApi<'Histogram'>;
  private drawings: DrawingManager;
  private client = new IndicatorClient(2);
  private studies = new Map<string, StudyRuntime>();
  private bars: Bar[] = [];
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private hooks: ControllerHooks;
  private precision = 2;
  private minMove = 0.01;
  private theme: ChartTheme;
  private disposed = false;
  /** 传给指标计算的图表上下文：tickerid 影响脚本里的 syminfo，timeframe 影响周期归组 */
  private ctxSymbol = '';
  private ctxTimeframe = '15';

  constructor(host: HTMLElement, theme: ChartTheme, hooks: ControllerHooks = {}) {
    this.theme = theme;
    this.hooks = hooks;
    this.chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: theme.bg },
        textColor: theme.dim,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
        fontSize: 12,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: theme.grid },
        horzLines: { color: theme.grid },
      },
      rightPriceScale: { borderColor: theme.border, scaleMargins: { top: 0.06, bottom: 0.26 } },
      timeScale: { borderColor: theme.border, timeVisible: true, secondsVisible: false, rightOffset: 8 },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: theme.border, width: 1, style: 3, labelBackgroundColor: theme.border },
        horzLine: { color: theme.border, width: 1, style: 3, labelBackgroundColor: theme.border },
      },
      localization: { locale: 'zh-CN' },
    });

    this.candle = this.chart.addSeries(CandlestickSeries, {
      upColor: theme.up,
      downColor: theme.down,
      borderUpColor: theme.up,
      borderDownColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
      priceFormat: { type: 'price', precision: this.precision, minMove: this.minMove },
    });

    this.volume = this.chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'vol',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    this.volume.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    this.drawings = new DrawingManager(this.chart, this.candle, {
      magnet: 'weak',
      bars: () => this.bars as any,
      dragToPlace: true,
      clampToPane: true,
      timeInfo: () => ({ timeZone: 'UTC', intraday: true }),
    });
    this.drawings.on('gestureEnd', () => this.pushUndo());

    this.chart.subscribeCrosshairMove((param) => {
      if (!this.hooks.onCrosshair) return;
      if (!param.time) {
        this.hooks.onCrosshair(null);
        return;
      }
      const t = Number(param.time);
      const bar = this.bars.find((b) => b.time === t) ?? null;
      this.hooks.onCrosshair(bar);
    });
  }

  // ---------- 数据 ----------

  setSymbolInfo(precision: number, minMove: number) {
    this.precision = precision;
    this.minMove = minMove;
    this.candle.applyOptions({ priceFormat: { type: 'price', precision, minMove } });
  }

  /**
   * 指标计算要拿到当前图表上下文：timeframe 用 TradingView 写法（'15' / '240' / 'D'），
   * twap / vwap 这类按周期重置的指标直接读它；写死一个值会让它们在别的周期上算错。
   */
  setChartContext(symbol: string, timeframe: string) {
    this.ctxSymbol = symbol;
    this.ctxTimeframe = timeframe;
  }

  setData(bars: Bar[]) {
    this.bars = bars.slice();
    this.candle.setData(
      bars.map((b) => ({ time: time(b.time), open: b.open, high: b.high, low: b.low, close: b.close })),
    );
    this.volume.setData(
      bars.map((b) => ({
        time: time(b.time),
        value: b.volume,
        color: b.close >= b.open ? this.theme.up + '66' : this.theme.down + '66',
      })),
    );
    this.chart.timeScale().scrollToRealTime();
  }

  appendBar(bar: Bar) {
    const last = this.bars[this.bars.length - 1];
    if (last && bar.time === last.time) this.bars[this.bars.length - 1] = bar;
    else if (!last || bar.time > last.time) this.bars.push(bar);
    else return;
    this.candle.update({ time: time(bar.time), open: bar.open, high: bar.high, low: bar.low, close: bar.close });
    this.volume.update({
      time: time(bar.time),
      value: bar.volume,
      color: bar.close >= bar.open ? this.theme.up + '66' : this.theme.down + '66',
    });
  }

  prependBars(older: Bar[]) {
    if (!older.length) return;
    this.bars = older.concat(this.bars);
    this.candle.setData(
      this.bars.map((b) => ({ time: time(b.time), open: b.open, high: b.high, low: b.low, close: b.close })),
    );
    this.volume.setData(
      this.bars.map((b) => ({
        time: time(b.time),
        value: b.volume,
        color: b.close >= b.open ? this.theme.up + '66' : this.theme.down + '66',
      })),
    );
  }

  barCount() {
    return this.bars.length;
  }

  oldestTime() {
    return this.bars[0]?.time;
  }

  visibleBars() {
    return this.bars;
  }

  // ---------- 主题 ----------

  applyTheme(theme: ChartTheme) {
    this.theme = theme;
    this.chart.applyOptions({
      layout: { background: { type: ColorType.Solid, color: theme.bg }, textColor: theme.dim },
      grid: { vertLines: { color: theme.grid }, horzLines: { color: theme.grid } },
      rightPriceScale: { borderColor: theme.border },
      timeScale: { borderColor: theme.border },
    });
    this.candle.applyOptions({
      upColor: theme.up,
      downColor: theme.down,
      borderUpColor: theme.up,
      borderDownColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
    });
    // 重画成交量颜色
    this.volume.setData(
      this.bars.map((b) => ({
        time: time(b.time),
        value: b.volume,
        color: b.close >= b.open ? theme.up + '66' : theme.down + '66',
      })),
    );
    this.drawings.redraw();
  }

  // ---------- 指标 ----------

  hasStudy(key: string) {
    return this.studies.has(key);
  }

  studyList(): StudyRow[] {
    return [...this.studies.values()].map((s) => ({
      key: s.spec.key,
      title: s.spec.title,
      overlay: s.overlay,
      error: s.error,
      plots: s.plots,
      inputs: s.inputs,
      spec: s.spec,
    }));
  }

  async addStudy(spec: StudySpec) {
    // 同 key 覆盖（改完脚本重跑、改指标参数）时先把旧序列摘掉，
    // 否则旧曲线会留在图上，还会多出一个空 pane。
    const prev = this.studies.get(spec.key);
    if (prev) {
      this.clearSeries(prev);
      this.syncPanes();
    }
    this.studies.set(spec.key, { spec, overlay: true, series: [], plots: [], inputs: [] });
    await this.recalc(spec.key);
  }

  async updateStudy(key: string, patch: Partial<StudySpec>) {
    const st = this.studies.get(key);
    if (!st) return;
    st.spec = { ...st.spec, ...patch };
    if (patch.visible === false) {
      for (const s of st.series) s.applyOptions({ visible: false });
      return;
    }
    if (patch.visible === true) for (const s of st.series) s.applyOptions({ visible: true });
    if (patch.inputs || patch.source) await this.recalc(key);
  }

  removeStudy(key: string) {
    const st = this.studies.get(key);
    if (!st) return;
    this.clearSeries(st);
    this.studies.delete(key);
    this.syncPanes();
    this.emitStudies();
  }

  async recalc(key: string) {
    const st = this.studies.get(key);
    if (!st || this.disposed) return;
    if (!this.bars.length) return;
    try {
      const res = await this.client.calc({
        kind: st.spec.kind,
        indicatorId: st.spec.indicatorId,
        source: st.spec.source,
        bars: this.bars,
        inputs: st.spec.inputs,
        chart: {
          timeframe: this.ctxTimeframe,
          timezone: 'UTC',
          tickerid: this.ctxSymbol ? `BINANCE:${this.ctxSymbol}` : st.spec.title,
          mintick: this.minMove,
        },
      });
      if (this.disposed || !this.studies.has(key)) return;
      st.error = undefined;
      st.overlay = res.overlay;
      st.plots = res.plots;
      st.inputs = res.inputs;
      this.renderStudy(st);
    } catch (err) {
      st.error = err instanceof Error ? err.message : String(err);
      this.clearSeries(st);
      // 曲线已经摘掉了，对应的空窗格也要回收，否则报错一次就多一条空白带
      if (!st.overlay) this.syncPanes();
    }
    this.emitStudies();
  }

  async recalcAll() {
    for (const key of [...this.studies.keys()]) await this.recalc(key);
  }

  private renderStudy(st: StudyRuntime) {
    const sig = st.plots.map((p) => `${p.id}:${p.style}:${p.color}:${p.lineWidth}`).join('|');
    // 实时 K 线把数据推新了，但曲线的条数/样式/颜色都没变：只灌数据，
    // 不重建序列。否则每秒 removeSeries + addSeries 一次，曲线会闪、
    // 价格轴标签也会跟着跳。
    if (sig === st.sig && st.series.length === st.plots.length) {
      st.plots.forEach((plot, i) => {
        st.series[i].setData(plot.data.map((d) => ({ time: time(d.time), value: d.value })));
      });
      return;
    }
    // 副图指标重算（改参数、改脚本）时优先复用原来的窗格：clearSeries 之后那个
    // 窗格是空的，直接 addPane 会在末尾再挂一个，改一次参数就多出一条空白带。
    const reuse = st.overlay ? undefined : st.paneIndex;
    this.clearSeries(st);
    if (!st.plots.length) {
      if (!st.overlay) this.syncPanes();
      return;
    }
    let pane = 0;
    if (!st.overlay) {
      const panes = this.chart.panes();
      if (reuse !== undefined && reuse > 0 && reuse < panes.length && panes[reuse].getSeries().length === 0) {
        pane = reuse;
      } else {
        pane = panes.length;
        this.chart.addPane();
        const p = this.chart.panes()[pane];
        if (p) p.setHeight(Math.max(90, Math.round((this.chart.panes()[0]?.getHeight() ?? 400) * 0.28)));
      }
    }
    for (const plot of st.plots) {
      const opts: any = {
        color: plot.color,
        lineWidth: Math.min(4, Math.max(1, plot.lineWidth)) as 1 | 2 | 3 | 4,
        priceLineVisible: false,
        lastValueVisible: true,
        crosshairMarkerVisible: false,
        // 价格轴只留彩色数值（TradingView / opentrader 的做法），
        // 指标名放图例里；带上 title 会被价格轴宽度截断
        title: '',
      };
      let series: ISeriesApi<any>;
      if (plot.style === 'histogram') {
        series = this.chart.addSeries(
          HistogramSeries,
          { ...opts, base: 0, priceLineVisible: false },
          pane,
        );
      } else if (plot.style === 'area') {
        series = this.chart.addSeries(
          AreaSeries,
          { ...opts, topColor: plot.color + '55', bottomColor: plot.color + '05', lineColor: plot.color },
          pane,
        );
      } else {
        series = this.chart.addSeries(LineSeries, opts, pane);
      }
      series.setData(plot.data.map((d) => ({ time: time(d.time), value: d.value })));
      // 重建序列会丢掉 hidden 状态：隐藏中的指标改参数/重跑脚本后不该自己冒出来
      if (!st.spec.visible) series.applyOptions({ visible: false });
      st.series.push(series);
    }
    if (!st.overlay) st.paneIndex = pane;
    st.sig = sig;
  }

  private clearSeries(st: StudyRuntime) {
    for (const s of st.series) {
      try {
        this.chart.removeSeries(s);
      } catch {
        /* 已被移除 */
      }
    }
    st.series = [];
    st.paneIndex = undefined;
    st.sig = undefined;
  }

  /** 删掉没有序列的空 pane，并修正其他指标的 pane 记录。 */
  private syncPanes() {
    const panes = this.chart.panes();
    for (let i = panes.length - 1; i >= 1; i--) {
      if (panes[i].getSeries().length === 0) this.chart.removePane(i);
    }
    for (const st of this.studies.values()) {
      if (st.overlay || !st.series.length) continue;
      const idx = this.chart.panes().findIndex((p) => p.getSeries().some((s) => st.series.includes(s)));
      st.paneIndex = idx >= 0 ? idx : undefined;
    }
  }

  private emitStudies() {
    this.hooks.onStudies?.(this.studyList());
  }

  // ---------- 绘图 ----------

  setTool(kind: string | null) {
    this.drawings.setTool(kind as any);
  }

  activeTool() {
    return this.drawings.tool();
  }

  loadDrawings(json: string | undefined) {
    this.drawings.clear();
    this.undoStack = [];
    this.redoStack = [];
    if (json) {
      try {
        this.drawings.importJSON(json);
      } catch {
        /* 存档损坏时从空开始 */
      }
    }
    this.undoStack.push(this.drawings.exportJSON());
  }

  exportDrawings() {
    return this.drawings.exportJSON();
  }

  private pushUndo() {
    const snap = this.drawings.exportJSON();
    if (this.undoStack[this.undoStack.length - 1] === snap) return;
    this.undoStack.push(snap);
    if (this.undoStack.length > 80) this.undoStack.shift();
    this.redoStack = [];
    this.hooks.onDirty?.();
  }

  undo() {
    if (this.undoStack.length < 2) return;
    const current = this.undoStack.pop()!;
    this.redoStack.push(current);
    const prev = this.undoStack[this.undoStack.length - 1];
    this.drawings.importJSON(prev);
    this.hooks.onDirty?.();
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(next);
    this.drawings.importJSON(next);
    this.hooks.onDirty?.();
  }

  clearDrawings() {
    this.drawings.clear();
    this.pushUndo();
  }

  canUndo() {
    return this.undoStack.length > 1;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  // ---------- 生命周期 ----------

  fitContent() {
    this.chart.timeScale().fitContent();
  }

  destroy() {
    this.disposed = true;
    this.client.destroy();
    try {
      this.drawings.destroy();
    } catch {
      /* noop */
    }
    this.chart.remove();
  }
}
