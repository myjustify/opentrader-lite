import type { Bar } from '../data/types';

export interface CalcRequest {
  id: number;
  kind: 'builtin' | 'script';
  /** kind === 'builtin' 时的注册表 id，如 'rsi' */
  indicatorId?: string;
  /** kind === 'script' 时的脚本文本 */
  source?: string;
  bars: Bar[];
  inputs?: Record<string, unknown>;
  chart?: Record<string, unknown>;
}

export interface PlotOut {
  id: string;
  title: string;
  color: string;
  lineWidth: number;
  /** 'line' | 'histogram' | 'area' | 'stepline' */
  style: string;
  data: { time: number; value: number }[];
}

export interface InputOut {
  id: string;
  title: string;
  type: string;
  defval: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: (string | number)[];
  /** 参数分组（来自指标 inputConfig 的 group），对话框按它分节 */
  group?: string;
}

export interface CalcOk {
  id: number;
  ok: true;
  overlay: boolean;
  title: string;
  plots: PlotOut[];
  inputs: InputOut[];
  warnings: string[];
}

export interface CalcErr {
  id: number;
  ok: false;
  error: string;
}

export type CalcResponse = CalcOk | CalcErr;
