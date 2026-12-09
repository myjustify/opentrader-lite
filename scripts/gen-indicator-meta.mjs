/**
 * 从 lightweight-charts-indicators 里抽出指标的参数/绘图元数据，生成
 * src/indicators/meta.generated.ts。
 *
 * 为什么需要它：loader 的 loadIndicator(id) 只返回 { id, calculate, createRun }，
 * calculate() 的 metadata 只有 title/shorttitle/overlay —— 参数定义（inputConfig）
 * 和配色（plotConfig）都拿不到，所以设置对话框对所有内置指标都是空的。
 * 而主入口 index.mjs 有 19MB，为了读元数据把它拉进来不划算。
 *
 * 这里改用 lightweight-charts-indicators/sources 的指标源码文本：它导出的
 * inputConfig / plotConfig / defaultInputs / metadata 都是纯字面量，可以直接
 * 用 new Function 求值，不需要跑指标本身。
 *
 * 用法（依赖升级后重新生成）：
 *   node scripts/gen-indicator-meta.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../src/indicators/meta.generated.ts');

const { builtinSources } = await import('lightweight-charts-indicators/sources');

/** 从 `export const NAME = <literal>` 里把字面量文本抠出来（按括号配对，跳过字符串） */
function literalOf(src, name) {
  const head = new RegExp(`export\\s+const\\s+${name}\\s*=\\s*`);
  const m = head.exec(src);
  if (!m) return null;
  let i = m.index + m[0].length;
  const open = src[i];
  if (open !== '[' && open !== '{') return null;
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let quote = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return src.slice(m.index + m[0].length, i + 1);
    }
  }
  return null;
}

function evalLiteral(text) {
  if (!text) return null;
  try {
    // 纯字面量，没有变量引用，直接求值最省事
    return new Function(`"use strict";return (${text});`)();
  } catch {
    return null;
  }
}

/** 只保留我们真正会用到的字段，避免把 tooltip 之类的长文本一起打进来 */
function pickInput(i) {
  if (!i || !i.id) return null;
  const o = { id: String(i.id), type: String(i.type ?? 'float'), title: String(i.title ?? i.id) };
  if (i.defval !== undefined) o.defval = i.defval;
  if (i.min !== undefined) o.min = i.min;
  if (i.max !== undefined) o.max = i.max;
  if (i.step !== undefined) o.step = i.step;
  if (Array.isArray(i.options)) o.options = i.options.map((v) => (typeof v === 'number' ? v : String(v)));
  if (i.group) o.group = String(i.group);
  return o;
}

function pickPlot(p) {
  if (!p || !p.id) return null;
  const o = { id: String(p.id) };
  if (p.title) o.title = String(p.title);
  if (typeof p.color === 'string') o.color = p.color;
  const lw = p.lineWidth ?? p.linewidth;
  if (typeof lw === 'number') o.lineWidth = lw;
  if (typeof p.style === 'string') o.style = p.style;
  return o;
}

const table = {};
let nInputs = 0;
for (const [id, src] of Object.entries(builtinSources)) {
  const inputs = (evalLiteral(literalOf(src, 'inputConfig')) ?? []).map(pickInput).filter(Boolean);
  const plots = (evalLiteral(literalOf(src, 'plotConfig')) ?? []).map(pickPlot).filter(Boolean);
  const defaults = evalLiteral(literalOf(src, 'defaultInputs'));
  const meta = evalLiteral(literalOf(src, 'metadata'));
  if (!inputs.length && !plots.length) continue;
  const entry = {};
  if (inputs.length) {
    entry.inputs = inputs;
    nInputs += inputs.length;
  }
  if (plots.length) entry.plots = plots;
  if (defaults && typeof defaults === 'object') entry.defaults = defaults;
  if (meta?.overlay !== undefined) entry.overlay = Boolean(meta.overlay);
  table[id] = entry;
}

const body = `/* eslint-disable */
/**
 * 自动生成，勿手改。重新生成：
 *   node scripts/gen-indicator-meta.mjs
 *
 * 来源：lightweight-charts-indicators@${JSON.parse(await import('node:fs').then((fs) => fs.promises.readFile(resolve(here, '../node_modules/lightweight-charts-indicators/package.json'), 'utf8'))).version} 的 sources 入口（指标源码里的字面量）。
 * 只含参数定义（inputs）、绘图配置（plots）、默认参数（defaults）与是否主图（overlay）。
 */
export interface MetaInput {
  id: string;
  type: string;
  title: string;
  defval?: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: (string | number)[];
  group?: string;
}

export interface MetaPlot {
  id: string;
  title?: string;
  color?: string;
  lineWidth?: number;
  style?: string;
}

export interface MetaEntry {
  inputs?: MetaInput[];
  plots?: MetaPlot[];
  defaults?: Record<string, unknown>;
  overlay?: boolean;
}

export const INDICATOR_META: Record<string, MetaEntry> = ${JSON.stringify(table, null, 2)};

export function indicatorMeta(id: string): MetaEntry | undefined {
  return INDICATOR_META[id];
}
`;

writeFileSync(out, body, 'utf8');
const ids = Object.keys(table).length;
console.log(`写入 ${out}`);
console.log(`指标 ${ids} 个，参数 ${nInputs} 项，${(Buffer.byteLength(body) / 1024).toFixed(1)} KB`);
