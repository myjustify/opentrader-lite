export interface UserScript {
  id: string;
  name: string;
  source: string;
}

const KEY = 'otl.scripts.v1';

const SAMPLE_MA = `//@version=6
indicator('双均线交叉', { overlay: true })

fast = input.int(12, '快线周期', { minval: 1 })
slow = input.int(26, '慢线周期', { minval: 1 })

fastMa = ta.ema(close, fast)
slowMa = ta.ema(close, slow)

plot(fastMa, '快线', { color: color.orange })
plot(slowMa, '慢线', { color: color.blue })
`;

const SAMPLE_RSI = `//@version=6
indicator('自定义 RSI')

len = input.int(14, '周期', { minval: 1 })
r = ta.rsi(close, len)

plot(r, 'RSI', { color: color.purple })
hline(70, '超买', { color: color.red })
hline(30, '超卖', { color: color.green })
`;

const SAMPLE_BB = `//@version=6
indicator('布林带通道', { overlay: true })

len = input.int(20, '周期')
mult = input.float(2.0, '倍数')

basis = ta.sma(close, len)
dev = mult * ta.stdev(close, len)

plot(basis, '中轨', { color: color.gray })
plot(basis + dev, '上轨', { color: color.blue })
plot(basis - dev, '下轨', { color: color.blue })
`;

const DEFAULTS: UserScript[] = [
  { id: 's-ma', name: '双均线交叉', source: SAMPLE_MA },
  { id: 's-rsi', name: '自定义 RSI', source: SAMPLE_RSI },
  { id: 's-bb', name: '布林带通道', source: SAMPLE_BB },
];

export function loadScripts(): UserScript[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS.map((s) => ({ ...s }));
    const list = JSON.parse(raw) as UserScript[];
    return Array.isArray(list) && list.length ? list : DEFAULTS.map((s) => ({ ...s }));
  } catch {
    return DEFAULTS.map((s) => ({ ...s }));
  }
}

export function saveScripts(list: UserScript[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* noop */
  }
}

export function newScript(): UserScript {
  const id = `s-${Date.now().toString(36)}`;
  return {
    id,
    name: '未命名脚本',
    source: `//@version=6
indicator('我的指标', { overlay: true })

len = input.int(20, '周期')
plot(ta.sma(close, len), '均线', { color: color.orange })
`,
  };
}
