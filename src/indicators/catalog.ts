/**
 * 精选指标清单。id 全部来自 lightweight-charts-indicators 的注册表
 * （group === 'standard'，共 118 个），worker 里用 loadIndicator(id) 按需加载，
 * 所以主包不会因为这张表变大。
 */
export type StudyCategory = '均线' | '通道' | '趋势' | '震荡' | '成交量' | '波动';

export interface CatalogEntry {
  id: string;
  name: string;
  category: StudyCategory;
  overlay: boolean;
}

export const CATALOG: CatalogEntry[] = [
  // 均线
  { id: 'sma', name: '简单移动平均 SMA', category: '均线', overlay: true },
  { id: 'ema', name: '指数移动平均 EMA', category: '均线', overlay: true },
  { id: 'wma', name: '加权移动平均 WMA', category: '均线', overlay: true },
  { id: 'smma', name: '平滑移动平均 SMMA', category: '均线', overlay: true },
  { id: 'vwma', name: '成交量加权均线 VWMA', category: '均线', overlay: true },
  { id: 'hma', name: '赫尔移动平均 HMA', category: '均线', overlay: true },
  { id: 'kama', name: '考夫曼自适应均线 KAMA', category: '均线', overlay: true },
  { id: 'alma', name: 'Arnaud Legoux 均线', category: '均线', overlay: true },
  { id: 'twap', name: '时间加权均价 TWAP', category: '均线', overlay: true },
  { id: 'ma-ribbon', name: '均线彩带', category: '均线', overlay: true },
  { id: 'ma-cross', name: '均线交叉', category: '均线', overlay: true },
  { id: 'vwap', name: '成交量加权均价 VWAP', category: '均线', overlay: true },

  // 通道
  { id: 'bb', name: '布林带 Bollinger Bands', category: '通道', overlay: true },
  { id: 'keltner', name: '肯特纳通道', category: '通道', overlay: true },
  { id: 'donchian', name: '唐奇安通道', category: '通道', overlay: true },
  { id: 'envelope', name: '包络线 Envelope', category: '通道', overlay: true },
  { id: 'linreg-channel', name: '线性回归通道', category: '通道', overlay: true },
  { id: 'pivot-points-standard', name: '标准枢轴点', category: '通道', overlay: true },
  { id: 'median', name: '中位线 Median', category: '通道', overlay: true },

  // 趋势
  { id: 'supertrend', name: '超级趋势 SuperTrend', category: '趋势', overlay: true },
  { id: 'parabolic-sar', name: '抛物线转向 SAR', category: '趋势', overlay: true },
  { id: 'ichimoku', name: '一目均衡表', category: '趋势', overlay: true },
  { id: 'williams-alligator', name: '威廉鳄鱼线', category: '趋势', overlay: true },
  { id: 'chandelier', name: '吊灯止损', category: '趋势', overlay: true },
  { id: 'chande-kroll-stop', name: '钱德克罗止损', category: '趋势', overlay: true },
  { id: 'zigzag', name: 'ZigZag 折线', category: '趋势', overlay: true },
  { id: 'adx', name: '平均趋向指数 ADX', category: '趋势', overlay: false },
  { id: 'aroon', name: '阿隆指标 Aroon', category: '趋势', overlay: false },
  { id: 'vortex', name: '涡旋指标 Vortex', category: '趋势', overlay: false },
  { id: 'trend-strength', name: '趋势强度指数', category: '趋势', overlay: false },

  // 震荡
  { id: 'rsi', name: '相对强弱 RSI', category: '震荡', overlay: false },
  { id: 'macd', name: 'MACD', category: '震荡', overlay: false },
  { id: 'stoch', name: '随机指标 KD', category: '震荡', overlay: false },
  { id: 'stoch-rsi', name: '随机 RSI', category: '震荡', overlay: false },
  { id: 'cci', name: '顺势指标 CCI', category: '震荡', overlay: false },
  { id: 'williams-r', name: '威廉指标 %R', category: '震荡', overlay: false },
  { id: 'momentum', name: '动量 Momentum', category: '震荡', overlay: false },
  { id: 'roc', name: '变动率 ROC', category: '震荡', overlay: false },
  { id: 'trix', name: '三重指数平滑 TRIX', category: '震荡', overlay: false },
  { id: 'ultimate-osc', name: '终极震荡指标', category: '震荡', overlay: false },
  { id: 'awesome-oscillator', name: '动量震荡 AO', category: '震荡', overlay: false },
  { id: 'fisher-transform', name: '费雪变换', category: '震荡', overlay: false },
  { id: 'tsi', name: '真实强度指数 TSI', category: '震荡', overlay: false },
  { id: 'smi-ergodic-osc', name: 'SMI 遍历震荡', category: '震荡', overlay: false },

  // 成交量
  { id: 'obv', name: '能量潮 OBV', category: '成交量', overlay: false },
  { id: 'mfi', name: '资金流量 MFI', category: '成交量', overlay: false },
  { id: 'cvd', name: '累计成交量差 CVD', category: '成交量', overlay: false },
  { id: 'volume-delta', name: '成交量差 Delta', category: '成交量', overlay: false },
  { id: 'chaikin-mf', name: '蔡金资金流', category: '成交量', overlay: false },
  { id: 'accumulation-distribution', name: '累积/派发线', category: '成交量', overlay: false },
  { id: 'volume-osc', name: '成交量震荡', category: '成交量', overlay: false },

  // 波动
  { id: 'atr', name: '平均真实波幅 ATR', category: '波动', overlay: false },
  { id: 'stdev', name: '标准差', category: '波动', overlay: false },
  { id: 'hist-volatility', name: '历史波动率', category: '波动', overlay: false },
  { id: 'bb-bandwidth', name: '布林带宽度', category: '波动', overlay: false },
  { id: 'ulcer-index', name: '溃疡指数', category: '波动', overlay: false },
];

export const CATEGORIES: StudyCategory[] = ['均线', '通道', '趋势', '震荡', '成交量', '波动'];

export function catalogEntry(id: string): CatalogEntry | undefined {
  return CATALOG.find((c) => c.id === id);
}
