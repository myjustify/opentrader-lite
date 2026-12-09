/**
 * 指标计算 worker：内置指标用 loader 按需加载单个指标代码，用户脚本用
 * executeScript 执行。主线程只负责超时看门狗（client.ts）。
 */
import { loadIndicator } from 'lightweight-charts-indicators/loader';
import * as S from 'oakscriptjs/script';
import { executeScript } from 'oakscriptjs/script';
import type { CalcRequest, CalcResponse, InputOut, PlotOut } from './protocol';

const ctx = self as unknown as {
  postMessage(m: CalcResponse): void;
  onmessage: ((e: MessageEvent<CalcRequest>) => void) | null;
};

const PALETTE = ['#2962ff', '#f0a020', '#089981', '#f23645', '#9c27b0', '#00bcd4', '#e91e63', '#4caf50'];

/** 脚本 API 的全部导出（除宿主专用的 executeScript），作为隐式全局注入。 */
const SCRIPT_NAMES = Object.keys(S as Record<string, unknown>).filter(
  (k) => k !== 'default' && k !== 'executeScript' && /^[A-Za-z_$][\w$]*$/.test(k),
);
const SCRIPT_VALUES = SCRIPT_NAMES.map((n) => (S as Record<string, unknown>)[n]);

const compiled = new Map<string, (...a: unknown[]) => void>();

function compile(source: string) {
  const hit = compiled.get(source);
  if (hit) return hit;
  // 去掉 oakscriptjs 的 import 行（这些名字已经作为参数注入）和 export 前缀
  const body = source
    .replace(/^[ \t]*import\b[^\n]*?from[ \t]*["']oakscriptjs[^"']*["'][ \t]*;?[ \t]*$/gm, '')
    .replace(/^[ \t]*export\s+(?=(?:const|let|var|function|class)\b)/gm, '');
  // 语法错误在这里抛出，带行号
  const fn = new Function(...SCRIPT_NAMES, `"use strict";\n${body}`);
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

function toResponse(id: number, result: any, run: any): CalcResponse {
  const meta = result?.metadata ?? {};
  const plotsRaw: Record<string, any[]> = result?.plots ?? {};
  // 颜色来源：内置指标的 metadata.plots（按声明顺序）或脚本的 plotConfig（按 id）
  const metaPlots: RawPlotMeta[] = Array.isArray(meta.plots) ? meta.plots : [];
  const byId = new Map<string, RawPlotMeta>();
  for (const p of run?.plotConfig ?? []) if (p?.id) byId.set(p.id, p as RawPlotMeta);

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
    // 恒定值的序列（典型是 70/30 这类参考带）画成平线没有信息量，丢掉
    let flat = cleaned.length > 1;
    if (flat) {
      const v0 = cleaned[0].value;
      for (const p of cleaned) {
        if (p.value !== v0) {
          flat = false;
          break;
        }
      }
    }
    if (flat) return;
    plots.push({
      id: pid,
      title: m.title ?? `输出 ${i + 1}`,
      color: typeof m.color === 'string' && m.color.startsWith('#') ? m.color : PALETTE[i % PALETTE.length],
      lineWidth: Number(m.lineWidth ?? m.linewidth ?? 1) || 1,
      style: normalizeStyle(m.style),
      data: cleaned,
    });
  });

  return {
    id,
    ok: true,
    overlay: Boolean(meta.overlay),
    title: String(meta.title ?? run?.metadata?.title ?? 'Study'),
    plots,
    inputs: toInputs(result, run),
    warnings: Array.isArray(run?.warnings) ? run.warnings : [],
  };
}

async function handle(req: CalcRequest): Promise<CalcResponse> {
  if (req.kind === 'builtin') {
    const ind = await loadIndicator(req.indicatorId!);
    if (!ind) throw new Error(`未知指标：${req.indicatorId}`);
    const result = ind.calculate(req.bars as any, req.inputs ?? {}, req.chart as any);
    return toResponse(req.id, result, null);
  }
  const fn = compile(req.source ?? '');
  const run = executeScript(() => fn(...SCRIPT_VALUES), req.bars as any, req.inputs ?? {}, req.chart as any);
  return toResponse(req.id, run.result, run);
}

ctx.onmessage = async (e) => {
  const req = e.data;
  try {
    ctx.postMessage(await handle(req));
  } catch (err) {
    const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    ctx.postMessage({ id: req.id, ok: false, error: msg });
  }
};
