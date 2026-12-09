/**
 * 指标计算 worker：内置指标用 loader 按需加载单个指标代码，用户脚本用
 * executeScript 执行。主线程只负责超时看门狗（client.ts）。
 */
import { loadIndicator } from 'lightweight-charts-indicators/loader';
import * as S from 'oakscriptjs/script';
import { executeScript } from 'oakscriptjs/script';
import { indicatorMeta, type MetaEntry } from './meta.generated';
import type { CalcRequest, CalcResponse, InputOut, PlotOut } from './protocol';

const ctx = self as unknown as {
  postMessage(m: CalcResponse): void;
  onmessage: ((e: MessageEvent<CalcRequest>) => void) | null;
};

const PALETTE = ['#2962ff', '#f0a020', '#089981', '#f23645', '#9c27b0', '#00bcd4', '#e91e63', '#4caf50'];

/** lci 的 metadata 只给 title，没有配色，按指标 id 定一个固定的调色板起点，避免不同指标撞成同色。 */
function paletteOffset(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0;
  return h % PALETTE.length;
}

/** 脚本 API 的全部导出（除宿主专用的 executeScript），作为隐式全局注入。 */
const SCRIPT_NAMES = Object.keys(S as Record<string, unknown>).filter(
  (k) => k !== 'default' && k !== 'executeScript' && /^[A-Za-z_$][\w$]*$/.test(k),
);
const SCRIPT_VALUES = SCRIPT_NAMES.map((n) => (S as Record<string, unknown>)[n]);

const compiled = new Map<string, (...a: unknown[]) => void>();

/** 行首不能当变量名的关键字（`if`/`for`/`return` 等） */
const RESERVED = new Set([
  'if', 'else', 'for', 'while', 'do', 'return', 'function', 'const', 'let', 'var', 'class',
  'import', 'export', 'switch', 'case', 'default', 'break', 'continue', 'new', 'delete',
  'typeof', 'void', 'in', 'of', 'instanceof', 'try', 'catch', 'finally', 'throw',
  'await', 'async', 'yield', 'this', 'super',
]);

/**
 * PineScript 的 `x = expr` 是「声明」，`x := expr` 才是「重新赋值」；
 * 但函数体在严格模式下跑，裸赋值会抛 ReferenceError。逐行改写：
 *   x = expr  → let x = expr
 *   x := expr → x = expr
 * 只认行首单个标识符，跳过 for / 解构 / 复合赋值 / 比较运算；
 * 同一脚本里已声明过的名字不再重复加 let（用户自己写 let/const 也能混用）。
 */
function pineAssignments(src: string): string {
  const declared = new Set<string>();
  for (const m of src.matchAll(/^[ \t]*(?:let|const|var|function|class)[ \t]+([A-Za-z_$][\w$]*)/gm)) declared.add(m[1]);
  return src
    .split('\n')
    .map((line) => {
      const m = /^([ \t]*)([A-Za-z_$][\w$]*)([ \t]*)(:?=)(?![=>])/.exec(line);
      if (!m) return line;
      const name = m[2];
      if (RESERVED.has(name)) return line;
      const rest = line.slice(m[0].length);
      const head = `${m[1]}let ${name}${m[3]}=${rest}`;
      const plain = `${m[1]}${name}${m[3]}=${rest}`;
      if (m[4] === ':=') {
        if (declared.has(name)) return plain;
        declared.add(name);
        return head;
      }
      // 已声明：保持原样（这就是一次普通的重新赋值）
      if (declared.has(name)) return line;
      declared.add(name);
      return head;
    })
    .join('\n');
}

function compile(source: string) {
  const hit = compiled.get(source);
  if (hit) return hit;
  // 去掉 oakscriptjs 的 import 行（这些名字已经作为参数注入）和 export 前缀
  const stripped = source
    .replace(/^[ \t]*import\b[^\n]*?from[ \t]*["']oakscriptjs[^"']*["'][ \t]*;?[ \t]*$/gm, '')
    .replace(/^[ \t]*export\s+(?=(?:const|let|var|function|class)\b)/gm, '');
  const body = pineAssignments(stripped);
  // 语法错误在这里抛出，带行号（严格模式指令与首行同行，保证行号不错位）
  const fn = new Function(...SCRIPT_NAMES, `"use strict";${body}`);
  compiled.set(source, fn as (...a: unknown[]) => void);
  if (compiled.size > 40) compiled.delete(compiled.keys().next().value as string);
  return fn as (...a: unknown[]) => void;
}

type RawPlotMeta = { id?: string; title?: string; color?: string; linewidth?: number; lineWidth?: number; style?: unknown };

function normalizeStyle(style: unknown): string {
  const s = typeof style === 'string' ? style : '';
  if (s.includes('hist') || s.includes('column')) return 'histogram';
  if (s.includes('area')) return 'area';
  if (s.includes('stepline')) return 'stepline';
  return 'line';
}

function toInputs(result: any, run: any): InputOut[] {
  const out: InputOut[] = [];
  const fromMeta = Array.isArray(result?.metadata?.inputs) ? result.metadata.inputs : [];
  for (const i of fromMeta) {
    if (!i?.name) continue;
    out.push({
      id: String(i.name),
      title: String(i.title ?? i.name),
      type: String(i.type ?? 'float'),
      defval: i.defval,
      min: i.minval,
      max: i.maxval,
      step: i.step,
      options: Array.isArray(i.options) ? i.options : undefined,
    });
  }
  if (!out.length) {
    for (const c of run?.inputConfig ?? []) {
      if (!c?.id) continue;
      out.push({
        id: String(c.id),
        title: String(c.title ?? c.id),
        type: String(c.type ?? 'float'),
        defval: c.defval,
        min: c.min,
        max: c.max,
        step: c.step,
        options: Array.isArray(c.options) ? c.options : undefined,
      });
    }
  }
  return out;
}

/**
 * 内置指标的可调参数：calculate() 的返回值里没有 inputConfig（metadata 只有
 * title/shorttitle/overlay），而 loader 又不透出模块本身。这份表是从指标源码里
 * 预抽出来的，见 scripts/gen-indicator-meta.mjs。
 */
function inputsFromMeta(meta?: MetaEntry): InputOut[] {
  return (meta?.inputs ?? []).map((i) => ({
    id: i.id,
    title: i.title || i.id,
    type: i.type,
    defval: i.defval,
    min: i.min,
    max: i.max,
    step: i.step,
    options: i.options,
    group: i.group,
  }));
}

function toResponse(id: number, result: any, run: any, offset = 0, meta?: MetaEntry): CalcResponse {
  const metaInfo = result?.metadata ?? {};
  const plotsRaw: Record<string, any[]> = result?.plots ?? {};
  // 颜色来源：内置指标按 plotConfig 的 id 精确匹配，脚本按 plotConfig 的 id
  const metaPlots: RawPlotMeta[] = Array.isArray(metaInfo.plots) ? metaInfo.plots : [];
  const byId = new Map<string, RawPlotMeta>();
  for (const p of run?.plotConfig ?? []) if (p?.id) byId.set(p.id, p as RawPlotMeta);
  for (const p of meta?.plots ?? []) if (p.id && !byId.has(p.id)) byId.set(p.id, p as RawPlotMeta);

  const ids = Object.keys(plotsRaw);
  const plots: PlotOut[] = [];
  ids.forEach((pid, i) => {
    const data = (plotsRaw[pid] ?? [])
      .map((p) => ({ time: Number(p.time), value: Number(p.value) }))
      .filter((p) => Number.isFinite(p.time) && Number.isFinite(p.value));
    if (!data.length) return;
    // 保证时间严格递增（lightweight-charts 的硬要求）
    data.sort((a, b) => a.time - b.time);
    const cleaned: { time: number; value: number }[] = [];
    for (const p of data) if (!cleaned.length || p.time > cleaned[cleaned.length - 1].time) cleaned.push(p);

    const m = byId.get(pid) ?? metaPlots[i] ?? {};
    // plotConfig 里 color: 'transparent' 的输出只参与填充，画成线就是一条看不见的曲线
    if (m.color === 'transparent') return;
    // 恒定值的序列（RSI 的 70/30、MACD 的 0 轴这类参考线）要留着 ——
    // 早期版本把它们当噪音丢掉，结果副图里一条参考线都看不到。
    plots.push({
      id: pid,
      // 没声明 title 就留空，由 controller 用指标名（spec.title）兜底，
      // 这样内置指标的价格轴标签显示中文名而不是「输出 1」
      title: m.title ?? '',
      color: typeof m.color === 'string' && m.color.startsWith('#') ? m.color : PALETTE[(offset + i) % PALETTE.length],
      lineWidth: Number(m.lineWidth ?? m.linewidth ?? 1) || 1,
      style: normalizeStyle(m.style),
      data: cleaned,
    });
  });

  return {
    id,
    ok: true,
    overlay: Boolean(metaInfo.overlay),
    title: String(metaInfo.title ?? run?.metadata?.title ?? 'Study'),
    plots,
    inputs: run ? toInputs(result, run) : inputsFromMeta(meta),
    warnings: Array.isArray(run?.warnings) ? run.warnings : [],
  };
}

async function handle(req: CalcRequest): Promise<CalcResponse> {
  if (req.kind === 'builtin') {
    const ind = await loadIndicator(req.indicatorId!);
    if (!ind) throw new Error(`未知指标：${req.indicatorId}`);
    const result = ind.calculate(req.bars as any, req.inputs ?? {}, req.chart as any);
    return toResponse(req.id, result, null, paletteOffset(req.indicatorId!), indicatorMeta(req.indicatorId!));
  }
  const fn = compile(req.source ?? '');
  const run = executeScript(() => fn(...SCRIPT_VALUES), req.bars as any, req.inputs ?? {}, req.chart as any);
  return toResponse(req.id, run.result, run);
}

/**
 * oakscriptjs 的执行上下文是模块级单例（官方文档明确要求宿主串行调用），
 * 内置指标和用户脚本共用同一份上下文。并发 recalc 会让 plot 配置、inputs
 * 互相串味（典型症状：某个指标的曲线挂上了另一个指标的标题/颜色）。
 * 这里用一条 promise 链把消息排队。
 */
let queue: Promise<unknown> = Promise.resolve();

ctx.onmessage = (e) => {
  const req = e.data;
  queue = queue.then(async () => {
    try {
      ctx.postMessage(await handle(req));
    } catch (err) {
      const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
      ctx.postMessage({ id: req.id, ok: false, error: msg });
    }
  });
};
