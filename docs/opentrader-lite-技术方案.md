# opentrader-lite 技术方案

> 撰写时间：2026-12-09
> 依据：对 `/Users/dy/openResource/opentrader`（v0.6.0）与 `/Users/dy/openResource/lightweight-charts-drawing`（v0.11.2）源码的通读，以及两个仓库 `README.md` / `AGENTS.md` / `package.json` 的实际内容。

---

## 0. 结论摘要

1. **不要 fork opentrader 再删减。** 前端 17.7 万行 TS（不含测试）、Rust 3.1 万行、1241 个源文件、257 个测试文件，功能之间耦合在 store / undo / kv 持久化 / i18n 四条主线上，裁剪成本远高于重写。
2. **真正值得复用的是同作者的三件套，全部 MIT、全部在 npm 上**：
   - `lightweight-charts-drawing` 0.11.2 —— 86 个 TradingView 风格绘图工具（1.4 万行）
   - `lightweight-charts-indicators` 0.28.1 —— 1869 个指标（117 标准 + 1707 社区 + 45 K 线形态），PineScript v6 兼容
   - `oakscriptjs` 0.26.4 —— PineScript v6 兼容的脚本运行时（指标/策略/公式）
   三者合计约 2.5 万行，覆盖了"一个图表应用最难写的 70%"。
3. **opentrader 唯一不可复用的部分是数据**：所有行情只走 `api.opentrader.markets` 一个 Cloudflare Worker 网关，token 在构建时编译进产物（`src-tauri/build.rs` 从 `OPENTRADER_GATEWAY_TOKEN` 读取）。本机 `.env` 里只有 `OPENTRADER_SERVER`，**没有网关 token，所以源码构建出来图表是空的**。
4. **建议路线**：先做 Web 版（Vite + SolidJS + lightweight-charts + 上述三件套），数据源按市场分别接，跑通"看盘 + 指标 + 绘图"闭环后再考虑桌面壳（Tauri）和回测。

---

## 1. 目标与非目标

### 目标（v0.1 范围）
- 单窗口多标的图表：K 线、成交量、多周期切换（1m/5m/15m/1h/1d）
- 指标：从 1869 个里挑 30~50 个常用 + 用户自定义 PineScript 兼容脚本
- 绘图：86 个工具全量，含保存/恢复、撤销/重做
- 自选股列表 + 本地持久化
- 一套可替换的数据源适配层（换源不改 UI）

### 非目标（明确不做，避免范围失控）
- 实盘交易 / 券商插件（opentrader 的 Plugin API v12 + MT5/IBKR/NinjaTrader 是独立的大工程）
- 选股器全市场扫描（依赖全市场实时快照，免费源基本做不到）
- 告警推送、K 线回放、AI 助手、社区、i18n 全语种
- 多窗格布局系统（opentrader 的 pane/layout/sync 三套作用域逻辑非常复杂，v0.1 用单图 + 标签页替代）

---

## 2. 可复用资产盘点

| 包 | 版本 | 许可 | 能力 | 接入方式 | 风险 |
|---|---|---|---|---|---|
| `lightweight-charts` | 5.3.0 | Apache-2.0 | 图表内核（Canvas，~45KB gzip） | 直接依赖 | 上游 API 在 v5 有过大改（`addSeries(CandlestickSeries)` 新式写法），网上大量 v4 教程不适用 |
| `lightweight-charts-drawing` | 0.11.2 | MIT | 86 工具，TV 工厂默认值/命中/放置/拖拽规则 | `new DrawingManager(chart, series, opts)`，挂一个 series primitive | 只 import 类型，不会重复打包图表库；`bars` 选项要传带 volume 的取数函数，否则成交量类工具（VWAP/成交量分布）退化 |
| `lightweight-charts-indicators` | 0.28.1 | MIT | 1869 指标，`SMA.calculate(bars, {len})` 或 `indicatorRegistry.find(id).calculate(...)` | 直接依赖，跑在 Web Worker 里 | README 标注 oakscriptjs peer 为 `>=0.16 <0.18`，但 opentrader 实际锁定 0.26.4 并用 `overrides` 对齐 —— **文档与锁版本不一致，接入时必须实测** |
| `oakscriptjs` | 0.26.4 | MIT | PineScript v6 兼容运行时；`oakscriptjs/script` 写指标/策略，`oakscriptjs` 提供 `taCore` 数组 API | 直接依赖，放 Worker | 无运行时依赖，但用户脚本可能死循环 —— opentrader 用"每请求 deadline + 杀 worker 重启"兜底，这个必须照抄 |
| opentrader 的 `src/window/drawings/scene-svg.tsx` | — | MIT | 把 drawing core 的 scene 渲染成 SVG 的参考实现 | 抄思路，不必抄代码 | 只在你想自己控制渲染时才有意义（见 §5.3） |
| opentrader 的 `src/window/oakscript/engine.ts` | — | MIT | Worker 池 + 超时看门狗 + 编译缓存 | 抄架构（约 200 行核心逻辑） | 与 app 的 store 有耦合，需重写胶水层 |
| opentrader 的 `src/data/kv.ts` | — | MIT | Tauri store / 浏览器 localStorage 的统一持久化门面 | 抄思路 | 简单，可自行实现 |

**结论**：v0.1 直接 `npm i lightweight-charts lightweight-charts-drawing lightweight-charts-indicators oakscriptjs` 即可拿到全部核心能力。

---

## 3. 架构设计

### 3.1 分层

```
┌──────────────────────────────────────────────────────────┐
│ UI 壳（SolidJS）                                          │
│  ├ ChartPage      图表页（chart + 指标 + 绘图工具条）       │
│  ├ WatchlistPanel 自选列表                                │
│  └ ScriptPanel    PineScript 编辑器（Monaco）              │
├──────────────────────────────────────────────────────────┤
│ 领域层                                                    │
│  ├ chart-store    图表实例/周期/标的/布局                  │
│  ├ drawing-store  绘图状态 + 撤销栈 + 持久化               │
│  ├ study-store    指标实例/参数/序列映射                   │
│  └ undo-history   快照式撤销（按 gestureEnd 分组）          │
├──────────────────────────────────────────────────────────┤
│ 引擎层（Worker）                                          │
│  ├ indicator-worker  lightweight-charts-indicators 计算    │
│  └ script-worker     oakscriptjs 执行 + 超时看门狗         │
├──────────────────────────────────────────────────────────┤
│ 数据层                                                    │
│  ├ feed/          统一 DataFeed 接口（见 §3.3）            │
│  ├ sources/       binance / eastmoney / twelvedata ...    │
│  ├ aggregate/     tick→秒→分→时→日 聚合                    │
│  └ cache/         内存 LRU + IndexedDB 历史缓存            │
└──────────────────────────────────────────────────────────┘
```

### 3.2 目录结构（建议）

```
src/
  main.tsx
  app/             App.tsx、路由、主题
  chart/           ChartView.tsx、panes、series 装配
  indicators/      registry 白名单、参数表单、worker 客户端
  drawings/        toolbar、settings、persistence、undo 接线
  data/
    feed.ts        DataFeed 接口定义
    sources/       binance.ts / eastmoney.ts / twelvedata.ts
    aggregate.ts   周期聚合
    cache.ts
  stores/          chart / watchlist / settings
  i18n/            中文优先，字典 key 用英文原文（沿用 opentrader 思路）
```

### 3.3 数据层接口（关键设计）

opentrader 的 `src/data/datafeed.ts` 是这个项目最值得抄的一处抽象：**把"哪个厂商供的数据"彻底挡在图表之外**。精简版只需要四个方法：

```ts
export interface Bar { time: number; open: number; high: number; low: number; close: number; volume: number }

export interface DataFeed {
  searchSymbols(q: string): Promise<SymbolInfo[]>;
  getBars(symbol: string, interval: string, to: number, count: number): Promise<Bar[]>;  // 向历史翻页
  subscribeBars(symbol: string, interval: string, onBar: (b: Bar) => void): () => void;  // 实时增量
  getSymbolInfo(symbol: string): Promise<SymbolInfo>;  // 最小变动价位、时区、交易时段
}
```

三条硬规矩（照抄 opentrader 的做法）：
1. **时间统一用 UNIX 秒**（lightweight-charts 的 `UTCTimestamp`），不要混 ms。
2. **每个 source 只做归一化**，不做展示层加工；交易所 MIC 码 → 友好名之类的映射单独放 `sources/<name>-presentation.ts`。
3. **`getSymbolInfo` 必须给 `mintick` 和 `session`**，否则指标里的 tick 相关计算和分时背景都会错。

---

## 4. 数据源方案

### 4.1 对比

| 源 | 市场 | 免费额度（撰写时公开信息，签约前需复核） | 实时性 | 接入难度 | 备注 |
|---|---|---|---|---|---|
| Binance / OKX 公开 REST + WS | 加密 | 无需 key，限频宽松 | 实时逐笔 | 低 | 最适合做原型验证，历史 K 线齐全 |
| 东方财富公开接口 | A 股 | 无官方额度，实际单页最多 100 条 | 快照级 | 中 | **本质是爬虫，限频易封 IP**；全市场要 50+ 次请求 |
| akshare（Python 聚合） | A 股 | 免费 | 延迟/快照 | 中（需另起 Python 服务） | 覆盖最广，但上游改版就挂 |
| Tushare Pro | A 股 | 积分制，低频免费 | 日更 | 低 | 字段规范稳定，分钟线成本高 |
| Twelve Data | 美股/外汇/加密 | 800 次/天、8 次/分 | 美股实时 | 低 | 免费档里额度最宽 |
| Finnhub | 美股 | 约 60 次/分 | 实时报价 | 低 | 历史数据弱；有 WS 成交流 |
| Polygon（现 Massive） | 美股 | 5 次/分，仅 EOD | 延迟 15 分 | 低 | 免费档只能做收盘数据 |
| Yahoo Finance（yfinance） | 全球 | 无官方 API | 延迟 15 分 | 低 | **违反其服务条款，不可用于生产** |

> 额度与价格随时变，上表仅用于排序决策，正式接入前必须去各家官方页面核对。

### 4.2 推荐路线

**阶段一（原型，2 周内出可点的东西）**：只接 Binance 加密。理由：零成本、零注册、WS 实时、历史完整、不会被封。用它把图表、指标、绘图、撤销全部跑通。

**阶段二（A 股，主要目标用户）**：自建一个轻量数据服务（Node 或 Python），内部按 `东财快照 + akshare 历史` 做源，外层套你自己的 `DataFeed` HTTP 接口 + Redis 缓存 + 请求去重。**不要在前端直连东财** —— 前端直连等于把 IP 暴露给上游风控，且无法做批量合并。

**阶段三（美股/全球，可选）**：Twelve Data 免费档起步，用户量上来后换付费档或接券商数据。

### 4.3 合规红线

- 自用/研究：免费源可用。
- **对外提供产品、内嵌行情给第三方看：必须有数据授权**。交易所行情授权是付费且按用途分级的，这不是技术问题，别用免费源硬上。

---

## 5. 关键技术决策

### 5.1 桌面还是 Web？→ 先 Web

| | Web | 桌面（Tauri） |
|---|---|---|
| 起步成本 | 一条 `vite` 命令 | Rust 工具链 + Tauri 系统依赖 + 冷编译数分钟 |
| 数据源 | 浏览器直连或自建服务（有 CORS 约束） | Rust 侧直连，无 CORS，可本地缓存大文件 |
| 分发 | 一个链接 | 三平台安装包 + 签名/更新链路 |
| 结论 | **v0.1 选它** | 等有"本地大文件缓存/本地脚本文件/离线"需求再上 |

opentrader 自己的 web 模式（`crates/server`，8787 端口，`POST /api/invoke/<command>` + `/api/events` WS）就是这套思路的成熟验证：**同一份前端代码，桌面走 Tauri IPC，Web 走 HTTP**。我们可以更简单——数据层本来就在浏览器里，不需要这层桥。

### 5.2 框架：SolidJS 还是 React？

选 **SolidJS**。理由：
- 直接抄 opentrader 的 store 写法（`createStore` + 细粒度响应），图表高频更新时没有 VDOM diff 开销，这对 K 线应用是真实收益。
- 生态风险可控：本项目没有复杂第三方组件需求，UI 组件自己写或用 Kobalte。
- 如果团队只熟 React，用 React 也能做，代价是每秒多次的 store 更新要自己做 `useSyncExternalStore` 优化。

### 5.3 绘图渲染：用库自带的 Canvas，还是学 opentrader 走 SVG？

**v0.1 用库自带的 `DrawingManager`（Canvas）**。它开箱即用：`setTool` 布点、命中测试、锚点拖拽、轴标签、触屏手势全都有了。

opentrader 之所以走 SVG，是因为它需要：把绘图放进自己的图层栈、用 CSS 做选中态、跟图表的 DOM 结构对齐、以及让绘图支持"绘制在 series 之下"的 ghost 模式。这些是产品后期需求。**什么时候该切**：当你发现需要 DOM 级别的右键菜单定位、需要 CSS 动画、或者需要 86 个工具之外的深度定制时，再照 `scene-svg.tsx` 的方式接 `core/scene`（core 是渲染器中立的，切换成本可控）。

接入要点：
```ts
const drawings = new DrawingManager(chart, series, {
  magnet: 'weak',
  bars: () => barBuffer,          // 必须带 volume，否则 VWAP/成交量分布失效
  formatLabel: (label) => ...,     // 中文标签在这里替换（价格/百分比/日期）
  keyboard: true,
});
drawings.on('gestureEnd', () => pushUndoSnapshot());   // 撤销按手势分组，别按每次 change
```

### 5.4 指标计算：必须进 Worker

opentrader 的做法值得完整照抄（`src/window/oakscript/engine.ts`）：
- 小型 Worker 池（`navigator.hardwareConcurrency - 1`，上限 4）
- **每个请求带 deadline**，超时直接 `terminate()` 该 worker 并在新 worker 上重跑其他请求 —— 用户脚本写个 `while(true)` 不能卡死 UI
- 按 (script, runKey) 亲和调度，避免同一指标反复重新编译

注意：`lightweight-charts-indicators` 的部分指标依赖"当前可见区间"（registry 里 `usesVisibleRange: true`），滚动/缩放后需要重算，这个坑必须提前处理。

### 5.5 周期聚合

不要在数据源之间做多周期聚合，统一在本地做：
- 上游只提供最小粒度（加密用 1m，A 股用 1m，美股用 1m/EOD）
- 本地聚合到 5m/15m/1h/4h/1d
- 日线以上由数据源直接给（复权处理只有源能做对）

**复权是 A 股最大的坑**：前复权价格会随除权事件整体重算，缓存必须带复权因子版本号，否则历史 K 线会突然"变形"。

### 5.6 持久化与撤销

- 持久化：统一一个 `kv` 门面（localStorage → 后期换 IndexedDB），**不要散落调用**。opentrader 的规范是"图表改动必须走 store，从而自动进撤销栈并被保存"，这条要当铁律。
- 撤销：快照式（存整个 drawing 列表 JSON），不做命令式。绘图数量在百级以内，快照成本可忽略，换来的是零 bug。
- 分组：靠 `DrawingManager` 的 `gestureEnd` 事件，一次拖拽 = 一个撤销步。

### 5.7 回测

v0.1 不做。理由：`oakscriptjs` 提供策略逻辑计算，但**下单撮合、滑点、手续费、多品种组合、绩效报告**全要自己写，这是 opentrader `src/backtester/` 那一整块（worker + broker 模拟 + 报表）的工作量。等看盘闭环稳定后再作为 v0.2 单独立项。

---

## 6. 分阶段实施

| 阶段 | 内容 | 验收标准 |
|---|---|---|
| **M0**（1~2 天） | 项目脚手架：Vite + Solid + TS + Tailwind；装四个包；跑通 `lightweight-charts` 空图 | 浏览器里出现一张带坐标轴的空白图 |
| **M1**（3~5 天） | 数据层：`DataFeed` 接口 + Binance source + 内存缓存；K 线渲染 + 周期切换 | 切 1m/1h/1d 数据正确，历史可向左翻页 |
| **M2**（3~5 天） | 指标：Worker 池 + 10 个常用指标（MA/EMA/BOLL/RSI/MACD/KDJ/ATR/VOL/VWAP/成交量）+ 参数面板 | 参数改了立即重算，不卡 UI；滚动时 `usesVisibleRange` 指标正确重算 |
| **M3**（3~5 天） | 绘图：工具条（分组）+ `DrawingManager` + 撤销/重做 + 保存/恢复 | 86 工具全部可放置；刷新后绘图还在；撤销粒度正确 |
| **M4**（2~3 天） | 自选列表 + 布局持久化 + 主题 | 切换标的不丢绘图作用域 |
| **M5**（后续） | A 股数据服务（自建）+ PineScript 脚本编辑器 + 回测 | 按需启动 |

M1~M3 是并行度最高的部分，两个人可以同时开工。

---

## 7. 风险清单

| 风险 | 影响 | 应对 |
|---|---|---|
| 数据源被封 / 上游改版 | 高 | 数据层必须可换源；A 股走自建服务做缓冲和降级 |
| `lightweight-charts-indicators` 与 `oakscriptjs` 版本错配 | 中 | 首次接入先跑通 5 个指标，锁死 `package-lock`；不要盲信 README 的 peer 范围 |
| 用户脚本死循环 | 中 | Worker + deadline + terminate，必须第一天就做 |
| 绘图库版本升级破坏存档 | 中 | 用 `exportJSON` 存档；升级前跑 `migrateDrawing` 兼容测试 |
| 时间单位混乱（秒/毫秒） | 中 | 全局约定 UNIX 秒，类型别名 `type Sec = number`，边界处转换 |
| A 股复权导致历史数据不一致 | 中 | 缓存键带复权因子版本 |
| 指标在 5000+ 根 K 线上重算卡顿 | 低 | 增量计算 + 只算可见区间 + 缓存 |

---

## 8. 可直接借鉴的代码位置（阅读清单）

按优先级排序，都是"看思路然后自己重写"的级别，不建议直接复制（耦合了 opentrader 的 store）：

1. `opentrader/src/data/datafeed.ts`（1282 行）—— 数据归一化门面，抽象层次最值得学
2. `opentrader/src/window/oakscript/engine.ts` —— Worker 池 + 超时看门狗
3. `opentrader/src/window/drawings/drawing-store.ts` —— 绘图作用域（pane/layout/global 三种同步模式）+ 撤销接线
4. `opentrader/src/window/drawings/scene-svg.tsx` —— core scene → SVG 的映射表（将来要自定义渲染时读）
5. `lightweight-charts-drawing/src/core/specs.ts` —— 86 个工具的 TV 工厂默认值（想改默认颜色/线宽就看这里）
6. `lightweight-charts-drawing/src/runtime/manager.ts`（6.2 万字符）—— 手势状态机，遇到交互 bug 时的权威参考

---

## 9. 待确认

1. **目标市场**：A 股优先 / 美股优先 / 加密优先？这直接决定 M1 接哪个源。
2. **是否要"自定义 PineScript 脚本"能力**：要的话 `oakscriptjs` + Monaco 是必须项，工作量 +30%；不要的话 M2 只做固定指标白名单，能省一周。
3. **是否需要移动端**：`DrawingManager` 有完整触屏/触控笔手势（含双指取消放置），但 UI 壳要重做。
4. **数据合规边界**：自用还是要对外？对外必须先解决行情授权。
