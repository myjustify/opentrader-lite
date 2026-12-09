import { OVERLAY_SPECS } from 'lightweight-charts-drawing';

export interface ToolDef {
  kind: string;
  name: string;
}

export interface ToolGroup {
  id: string;
  name: string;
  tools: ToolDef[];
}

/** 只保留库里真实存在的工具，避免升级后出现死条目。 */
const AVAILABLE = new Set(
  (Array.isArray(OVERLAY_SPECS) ? OVERLAY_SPECS : Object.values(OVERLAY_SPECS)).map((s: any) => s.kind as string),
);

const G = (id: string, name: string, tools: [string, string][]): ToolGroup => ({
  id,
  name,
  tools: tools.filter(([kind]) => AVAILABLE.has(kind)).map(([kind, n]) => ({ kind, name: n })),
});

export const TOOL_GROUPS: ToolGroup[] = [
  G('trend', '趋势线', [
    ['trend-line', '趋势线'],
    ['ray', '射线'],
    ['info-line', '信息线'],
    ['extended-line', '延长线'],
    ['trend-angle', '趋势角度'],
    ['horizontal-line', '水平线'],
    ['horizontal-ray', '水平射线'],
    ['vertical-line', '垂直线'],
    ['cross-line', '十字线'],
  ]),
  G('channel', '通道', [
    ['parallel-channel', '平行通道'],
    ['regression-trend', '回归趋势'],
    ['flat-top-bottom', '平顶/平底'],
    ['disjoint-channel', '分离通道'],
  ]),
  G('pitchfork', '叉线', [
    ['pitchfork', '安德鲁斯叉'],
    ['schiff-pitchfork', '希夫叉'],
    ['modified-schiff-pitchfork', '修正希夫叉'],
    ['inside-pitchfork', '内部分叉'],
  ]),
  G('fib', '斐波那契', [
    ['fib-retracement', '斐波那契回撤'],
    ['trend-based-fib-extension', '趋势型扩展'],
    ['fib-channel', '斐波那契通道'],
    ['fib-time-zone', '斐波那契时间周期'],
    ['fib-speed-resistance-fan', '斐波那契扇形'],
    ['trend-based-fib-time', '趋势型时间'],
    ['fib-circles', '斐波那契圆'],
    ['fib-spiral', '斐波那契螺旋'],
    ['fib-speed-resistance-arcs', '斐波那契弧'],
    ['fib-wedge', '斐波那契楔形'],
    ['pitchfan', '叉线扇形'],
  ]),
  G('gann', '江恩', [
    ['gann-box', '江恩箱'],
    ['gann-square-fixed', '江恩固定方格'],
    ['gann-square', '江恩方格'],
    ['gann-fan', '江恩扇形'],
  ]),
  G('pattern', '形态', [
    ['xabcd-pattern', 'XABCD 形态'],
    ['cypher-pattern', '赛福形态'],
    ['head-and-shoulders', '头肩形态'],
    ['abcd-pattern', 'ABCD 形态'],
    ['triangle-pattern', '三角形形态'],
    ['three-drives-pattern', '三推形态'],
  ]),
  G('elliott', '艾略特波浪', [
    ['elliott-impulse', '推动浪'],
    ['elliott-correction', '调整浪'],
    ['elliott-triangle', '三角形'],
    ['elliott-double-combo', '双重组合'],
    ['elliott-triple-combo', '三重组合'],
  ]),
  G('forecast', '预测与测量', [
    ['long-position', '多头仓位'],
    ['short-position', '空头仓位'],
    ['position-forecast', '仓位预测'],
    ['price-range', '价格区间'],
    ['date-range', '日期区间'],
    ['date-and-price-range', '日期与价格区间'],
    ['ghost-feed', '幽灵数据'],
    ['sector', '扇形区间'],
  ]),
  G('brush', '画笔与形状', [
    ['brush', '画笔'],
    ['highlighter', '荧光笔'],
    ['arrow', '箭头'],
    ['arrow-marker', '箭头标记'],
    ['arrow-mark-up', '向上标记'],
    ['arrow-mark-down', '向下标记'],
    ['rectangle', '矩形'],
    ['rotated-rectangle', '旋转矩形'],
    ['ellipse', '椭圆'],
    ['circle', '圆'],
    ['path', '路径'],
    ['polyline', '折线'],
    ['curve', '曲线'],
    ['arc', '圆弧'],
    ['double-curve', '双曲线'],
    ['triangle', '三角形'],
  ]),
  G('note', '注释', [
    ['text', '文本'],
    ['note', '便签'],
    ['pin', '图钉'],
    ['comment', '评论'],
    ['price-note', '价格标注'],
    ['signpost', '路标'],
    ['callout', '气泡标注'],
    ['price-label', '价格标签'],
    ['flag-mark', '旗标'],
    ['table', '表格'],
    ['image', '图片'],
    ['font-icon', '图标'],
  ]),
  G('cycle', '周期', [
    ['cyclic-lines', '循环线'],
    ['sine-line', '正弦线'],
    ['time-cycles', '时间周期'],
    ['bar-pattern', 'K 线形态'],
  ]),
  G('volume', '成交量类', [
    ['anchored-vwap', '锚定 VWAP'],
    ['fixed-range-volume-profile', '区间成交量分布'],
    ['anchored-volume-profile', '锚定成交量分布'],
  ]),
];

export const TOOL_NAMES = new Map<string, string>();
for (const g of TOOL_GROUPS) for (const t of g.tools) TOOL_NAMES.set(t.kind, t.name);

export const TOTAL_TOOLS = TOOL_GROUPS.reduce((n, g) => n + g.tools.length, 0);
