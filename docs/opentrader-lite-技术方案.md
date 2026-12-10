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
3. **opentrader 唯一不可复用的部分是数据**：所有行情只走 `api.opentrader.markets` 一个 Cloudflare Worker 网关，token 在构建时编译进产物（上游 `src-tauri/build.rs` 从 `OPENTRADER_GATEWAY_TOKEN` 读取）。本机上游 `.env` 里只有 `OPENTRADER_SERVER`（指向本机网关进程的地址），**没有网关 token，所以源码构建出来图表是空的**。以下两个变量在 web-only 版本里均已废弃，代码中无引用。
4. **建议路线**：先做 Web 版（Vite + SolidJS + lightweight-charts + 上述三件套），数据源按市场分别接，跑通"看盘 + 指标 + 绘图"闭环后再考虑桌面壳（Tauri）和回测。

> **状态（2026-12-09）**：v0.1 已按「只接 Binance 现货加密 + 支持 PineScript 自定义脚本 + 数据自用」落地完成，UI 严格对齐 opentrader 布局。
> 实现细节、token 表、代理四模式与踩坑记录见 **第 10 节**。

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

## 9. 待确认（已确认）

1. ~~目标市场~~ → **只接 Binance 现货加密**，A 股/美股留接口不实现。
2. ~~是否要自定义 PineScript 脚本~~ → **要**。`oakscriptjs` + Monaco 已接入。
3. ~~是否需要移动端~~ → 暂不做，UI 按桌面 1440×900 基准。
4. ~~数据合规边界~~ → **自用**，不对外分发行情数据；因此可以直接打 Binance 公共镜像。

---

## 10. 实现落地记录（v0.1 已完成）

> 以下是方案定稿后实际写出来的东西，以及和原计划的偏差。

### 10.1 完成度

| 阶段 | 状态 | 说明 |
|---|---|---|
| M0 脚手架 | ✅ | Vite 7 + SolidJS + TS，无 Tailwind（手写 CSS，为了像素级对齐 opentrader） |
| M1 数据层 | ✅ | Binance 现货 REST + WebSocket，1000 根首屏 + 向左翻页 + 实时推送 |
| M2 指标 | ✅ | 内置指标按需 `loadIndicator(id)`；参数对话框可改长度/取源/枚举；用户脚本走 Worker + 超时看门狗 |
| M3 绘图 | ✅ | 86 工具全量、撤销/重做、按「交易对+周期」作用域持久化 |
| M4 自选/主题 | ✅ | 自选列表 + 深浅主题 + 涨跌配色（红涨绿跌/绿涨红跌）+ 指标持久化 |
| M5 脚本编辑器 | ✅ | Monaco 瘦身版 + PineScript v6 API 隐式注入 + 运行结果直接上图 |

### 10.2 UI 严格对齐 opentrader

布局骨架照抄 `opentrader/src/App.tsx`（1005~1372 行）：

```
.app (flex column)
├─ HeaderToolbar            38px
└─ .ot-panel-row (flex row)
   ├─ drawing-toolbar-side  52px   按钮 52×38，图标 28×28
   ├─ chart-pane (flex col)
   │  ├─ chart-wrap         flex 1
   │  ├─ oak-panel          46%（脚本抽屉，可开关）
   │  └─ BottomBar          39px + margin-top 2px + radius 4px
   └─ right-rail (flex row)
      ├─ rail-panel         331px（可拖拽）
      └─ right-rail-tabs    45px   按钮 44×44，radius 8px
```

关键 token 全部沿用 opentrader 命名，避免以后对照源码时来回换算：

| token | 深色 | 浅色 |
|---|---|---|
| `--ot-chart-bg` | `#0f0f0f` | `#ffffff` |
| `--color-widget-border`（4px 缝隙） | `#2e2e2e` | `#f2f2f2` |
| `--color-bg-primary`（窗口底） | `#1f1f1f` | `#ffffff` |
| `--color-toolbar-button-text` | `#dbdbdb` | `#0f0f0f` |
| `--color-toolbar-button-background-hover` | `#2e2e2e` | `#f2f2f2` |
| `--color-toolbar-button-background-active` | `#132042` | `#e3effd` |
| `--color-toolbar-button-text-active` | `#2962ff` | `#2962ff` |
| `--ot-tool-active`（绘图工具选中） | `#3d3d3d` | `#ebebeb` |

**绘图工具选中态用中性灰 pill，不是蓝色** —— opentrader 里蓝色只表示"这个功能开着"（指标面板、脚本面板），绘图工具是"当前armed"用灰。

图例按 `.ot-legend-stack` 做成一列流式堆叠（`top: 4px; left: 8px`），顺序为「标题(16px) → OHLC(13px) → 各指标(13px，min-height 24px)」，每块各自带 `color-mix(in srgb, var(--ot-chart-bg) 50%, transparent)` 底片 + radius 4。**不要用绝对定位硬算 `top`** —— 指标数量一变就重叠。

### 10.3 代理配置（页面内可改）

浏览器里 `fetch` / `WebSocket` 都不接受代理参数，所以页面能配的只有"请求发到哪"。四种模式：

| 模式 | REST | WebSocket | 用途 |
|---|---|---|---|
| `direct` | 直连 `data-api.binance.vision`（默认，可用 `VITE_BINANCE_REST_UPSTREAM` 覆盖） | 直连 `data-stream.binance.vision`（默认，可用 `VITE_BINANCE_WS_UPSTREAM` 覆盖） | 默认，海外网络 |
| `prefix` | `<proxy>/<完整URL>` | `<proxy>/<完整URL>` | 自建反代（如 Cloudflare Worker） |
| `query` | `<proxy>?url=<编码后的URL>` | 不支持（退回 direct） | CORS 代理服务 |
| `dev` | 同源 `/binance-rest/*` | 同源 `/binance-ws/*` | 走 Vite 进程的 `HTTPS_PROXY` |

`dev` 模式是唯一能真正用上操作系统代理的路子：`vite.config.ts` 读 `HTTPS_PROXY`/`HTTP_PROXY`/`ALL_PROXY` 构造 `HttpsProxyAgent`，把 `/binance-rest` 与 `/binance-ws` 转发到上游。所以设置面板里那句提示是认真的 —— 要系统代理就在终端 `export HTTPS_PROXY=...` 再 `npm run dev`。

设置面板带「测试连接」：临时切到待测配置打一次 `/api/v3/ping`，显示耗时，失败抛错，测完恢复原配置。

### 10.4 PineScript 脚本

`oakscriptjs` 的 `executeScript(body, bars, inputs, chart)` 只接受函数体，宿主用 `new Function(...所有导出名, body)` 注入。两个必须注意的点：

1. **`"use strict"` 与裸赋值冲突。** PineScript 里 `x = expr` 是声明、`x := expr` 才是重新赋值；但严格模式下裸赋值直接 `ReferenceError`。`src/indicators/worker.ts` 的 `pineAssignments()` 逐行改写：`x =` → `let x =`，`x :=` → `x =`，并跳过 `for` / 解构 / 复合赋值 / 比较运算，同时记录已声明的名字避免重复 `let`。这样用户既能写 PineScript 风格，也能混用 `const`。
2. **严格模式指令要和首行同行**（`'"use strict";' + body`），否则报错行号整体偏 1。

Monaco 必须瘦身：`editor.main` 含 58 个 contrib，改用 `editor.api` + 手挑 9 个（find / bracketMatching / clipboard / comment / contextmenu / folding / hover / linesOperations / wordHighlighter）。而且这些副作用 import **必须放在只被动态 `import()` 触达的独立文件**（`monaco.core.ts`）里，否则 Rollup 会把它们算进主 chunk（实测主包 485KB → 2959KB）。

同理 **不要在 `manualChunks` 里写 `monaco: ['monaco-editor']`** —— 把包名写进去会强制拉入 `editor.main` 整个入口，连带 ts/json/css/html 四个语言 worker，产物多 9MB。dynamic import 本身就会自动切 chunk。

### 10.5 踩过的坑（按坑的深浅排序）

| 坑 | 现象 | 结论 |
|---|---|---|
| `"use strict"` + PineScript 裸赋值 | `ReferenceError: fast is not defined` | 见 10.4，需要源码预处理 |
| WebSocket 状态回跳 | 切交易对后底栏一直显示「离线」，但数据在动 | `unsub()` 里 `ws.close()` 的 `onclose` 是异步的，可能晚于新连接 `onopen` 到达，把刚设好的 `live=true` 刷回 false。`onclose` 里要 `if (closed) return` |
| Vite 对 worker 模块缓存不失效 | 改了 `worker.ts`，页面刷新后跑的还是旧代码 | `?worker_file&type=module` 变体有独立 transform 缓存；`vite.config.ts` 加 `server.watch.usePolling = true` |
| Monaco `pine` 语言定义 | `language definition does not contain attribute 'symbols'`，编辑器整块不渲染 | Monarch 的 `@symbols` 引用了未定义的属性，删掉那条规则 |
| Solid `<Show>` 追踪不到普通变量 | 「正在加载编辑器…」永远不消失 | `<Show when={!monacoRef}>` 里的 `monacoRef` 是 `let`，不是 signal，Show 只求值一次 |
| `e.target.closest` 不是函数 | 键盘事件目标是 `document` 时抛错 | 先 `e.target instanceof HTMLElement` 再调 |
| 指标刷新即丢 | 重载后图上的指标全没了 | `onStudies` 里持久化 `spec`，但**首次 `recalcAll` 会先推一个空列表**，得用 `studiesRestored` 闸住写盘，否则存档被冲掉 |
| 内置指标的参数拿不到 | 参数对话框对 RSI / SMA 全显示「这个指标没有可调参数」 | `calculate()` 的 `metadata` 只有 `title/shorttitle/overlay`，`inputConfig` 在模块上，而 loader 只透出 `{id, calculate, createRun}`；主入口 19MB 不能为了读元数据拉进来。改为从 `lightweight-charts-indicators/sources` 的指标源码里预抽字面量，见 10.7 |
| 副图指标改一次参数多一条空白带 | 改 RSI 长度后图表底部多出一截空窗格 | `renderStudy` 里 `clearSeries` 之后直接 `addPane()`，旧窗格空了但还占位。要先把旧 `paneIndex` 记下来复用，或在摘掉序列后 `syncPanes()` 回收 |
| 实时推送时指标线不动 | K 线在走，SMA / RSI 停在加载那一刻 | 只有 `loadChart` 会 `recalcAll`。改成收到推送就节流 1s 重算；同时 `renderStudy` 加「结构签名」判断，签名一致只 `setData`，避免每秒 `removeSeries + addSeries` 造成闪烁 |
| 隐藏中的指标重建后又冒出来 | 隐藏 RSI 后改它的参数，曲线自己回来了 | `clearSeries` + 重建会丢掉 `visible: false`。建完序列后按 `st.spec.visible` 补一次 `applyOptions` |
| 加进去什么也看不见的指标 | CVD / 成交量差 Delta / 标准枢轴点 / ZigZag / 线性回归通道 加完是 0 条输出 | 这几个只返回 `lines`（任意两点的线段）或 `plotCandles`（给 K 线重着色），不是 `plots`。当前渲染层只把 `plots` 挂成序列，所以从目录里摘掉；`addStudy` 也补了「没有可显示的输出」的报错，避免以后静默加空壳 |

### 10.6 内置指标的参数与配色元数据

`loadIndicator(id)` 只返回 `{ id, calculate, createRun }`，`calculate()` 的 `metadata` 也只有 `title / shorttitle / overlay`。参数定义（`inputConfig`）和每条曲线的配色（`plotConfig`）都挂在模块对象上，拿不到 —— 直接后果是设置对话框对所有内置指标都是空的，配色只能靠哈希瞎猜。

三条路都试过：主入口 19MB（为了读几 KB 元数据不值）、loader 的 chunk 文件名带 hash（升级即失效）、自己手写 58 个指标的参数表（维护不动）。

最后走**构建前一次性抽取**：`lightweight-charts-indicators/sources` 的 `builtinSource(id)` 返回指标源码文本，里面 `export const inputConfig = [...]` / `plotConfig` / `defaultInputs` 全是纯字面量，按括号配对切出来 `new Function` 求值即可，不需要真的跑指标。

```bash
npm run gen:indicator-meta   # → src/indicators/meta.generated.ts（104 个指标 / 300 项参数 / 84 KB）
```

产物是**提交进仓库的静态文件**，构建流程不变；依赖升级后重跑一次。worker 里用它填 `inputs` 与 `plots` 的 `title/color/lineWidth`，顺带干掉了原来按指标 id 哈希取色的补丁 —— 现在颜色就是库作者定的那套（RSI 紫 `#7E57C2`、SMA 蓝 `#2962FF`、BB 上轨红 `#F23645`）。

`plotConfig` 里 `color: 'transparent'` 的输出只参与填充，不建序列，否则会多出一条看不见的曲线占着图例。

### 10.7 构建产物

```
index.js         490 KB / gzip 160 KB   主包（Solid + lightweight-charts + 三件套主入口）
monaco.core.js  3049 KB / gzip 783 KB   编辑器，动态加载，不打开脚本面板就不下载
worker.js       1360 KB                指标计算 Worker（oakscriptjs + 指标 loader + 参数元数据）
+ 1700 余个指标各自的 chunk（按需加载，单个 3~97 KB）
```

`lightweight-charts-indicators` 主入口 18.7MB，**必须**走子路径 `lightweight-charts-indicators/loader` 的 `loadIndicator(id)`，否则构建直接爆。


## 11. web-only 收敛与 Cloud backup（2026-12-10）

### 11.1 只保留 web 端

在 `cleanup/web-only` 分支上删掉全部桌面能力，`main` 保持不动（约定：较大改动开独立分支，只 commit 不 push）：

- 删 `src-tauri/`（版本号唯一来源改为 `package.json`，运行时构建信息走 `src/data/build-info.ts`）；
- 删独立窗口入口（ScreenerWindow / OakScriptWindow / openScreenerWindow）；
- 删自动更新（`src/data/app-update.ts`、UpdateRequiredBanner）；
- 删 AI 助手与 coding agent（`src/agent/`、`src/window/assistant/`、`src/data/assistant/`、AgentsTab）。

共 78 文件 / -8355 行；vitest 与基线一致（仅 `wheel-helper` 的 macOS 已知失败）。

### 11.2 Cloud backup（设置 → Cloud backup）

浏览器 localStorage 是唯一持久化（173 个 `ot:` 键，同源隔离、约 5MB 配额），清站点数据即全丢。备份方案：

- 范围：全部 `ot:` 键，排除 `ot:cloud:*`、社区 token、analytics-id 等运行态键（`src/data/cloud/snapshot.ts`）；
- 存储：Google Drive 隐藏目录（scope 仅 `drive.appdata`），固定文件 `opentrader-backup.json`，PATCH 覆盖；
- GIS token 模式：浏览器端 `google.accounts.oauth2`，客户端 ID 来自构建期环境变量 `VITE_GOOGLE_CLIENT_ID`（`.env.local`，见 `.env.example`；未配置时设置页可手填）；
- 自动备份：任意 `ot:` 写入防抖 20s + 最小间隔 5 分钟；**恢复永远是显式两步操作，绝不自动恢复**；
- 客户端 ID 是公开信息不是密钥，但按部署环境走环境变量，不进源码。

### 11.3 已废弃的环境变量

上游遗留的 `OPENTRADER_SERVER`、`OPENTRADER_GATEWAY_TOKEN`、`DATA_PROVIDER` 在 web-only 版本中**均无代码引用**：行情直连 Binance 公共只读接口（dev 由 `scripts/binance-forward.mjs` 转发），provider 由 `src/web/backend/index.ts` 的 `get_data_provider` 硬编码为 `binance`。生效的变量是 `VITE_GOOGLE_CLIENT_ID`、`VITE_BINANCE_REST_UPSTREAM` / `VITE_BINANCE_WS_UPSTREAM`（Binance 上游镜像，页面 direct 模式与 dev 转发器共用，见 `.env.example`；转发器同时接受不带 `VITE_` 前缀的 `BINANCE_REST_UPSTREAM` / `BINANCE_WS_UPSTREAM`），另有 `HTTPS_PROXY`/`HTTP_PROXY` 供 dev 转发器使用。
