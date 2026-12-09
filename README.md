<p align="center">
  <img src="docs/assets/banner.png" alt="OpenTrader Lite" width="520">
</p>

# OpenTrader Lite

**OpenTrader 的前端，跑在浏览器里，数据接 Binance 现货。**

这个仓库以 [deepentropy/opentrader](https://github.com/deepentropy/opentrader)（MIT）的源码为基底，只替换了数据后端：桌面版通过 Tauri IPC 找 Rust 后端要行情，这里改成在页面内直接读 Binance 的公共 REST 与 WebSocket。所以图表、指标、绘图、自选列表、标签页、设置面板全部是原版实现，没有重写。

不支持的东西按原样报错或留空，不伪造数据。

## 运行

```bash
npm install
npm run dev:web          # http://localhost:1430/
```

`npm run dev` 与 `npm run build` 已经是 web 模式的别名（这个仓库只有这一种构建），
`dev:web` / `build:web` 保留原名，习惯哪个用哪个。

需要代理才能访问 Binance 时，先导出环境变量再启动（dev server 会用它转发）：

```bash
export https_proxy=http://127.0.0.1:7897 http_proxy=http://127.0.0.1:7897
npm run dev:web
```

启动时终端会打印实际走的路由，例如
`[binance-forward] /binance-rest → https://data-api.binance.vision (via 127.0.0.1:7897)`。
`all_proxy=socks5://…` 不用导出：这个转发器用 HTTP CONNECT 打隧道，不认 SOCKS。

生产构建：

```bash
npm run build:web        # 产物在 dist-web/
```

构建产物没有 dev server 在背后，页面默认直连 `data-api.binance.vision`。要让它走代理，用 *Settings > Network* 里的 Reverse proxy（一个允许 CORS 的反向代理，把完整上游 URL 接在它后面）。

## 数据来源

| 用途 | 端点 |
|---|---|
| 交易对与精度 | `GET /api/v3/exchangeInfo`（一次，约 1 MB，之后走内存） |
| K 线 | `GET /api/v3/klines`（单次 1000 根，按页向前翻） |
| 24 小时统计 | `GET /api/v3/ticker/24hr` |
| 实时 | `wss://data-stream.binance.vision/stream` 组合流：`kline_1m`、`kline_1d`、`ticker`、`bookTicker` |

全部是只读公共接口，不需要 API key。

- 周期：分钟档是 Binance 自己的网格（1/3/5/15/30/60/120/240/360/480/720），其他档位由前端从能整除的最细档本地聚合（例如 3 小时 = 3 根 1 小时）。
- 日线以上（1W/1M/ND）：前端从日线聚合。
- 秒级：Binance 的 1s 序列太浅，这里关掉了秒级周期，而不是给一张很快断流的图。

## 页面里的代理

*Settings > Network* 的 **MARKET DATA** 三选一：

| 模式 | 请求发往 | 适用 |
|---|---|---|
| Direct | `https://data-api.binance.vision` | 本机网络能直连 Binance |
| Dev server forward | 同源 `/binance-rest`、`/binance-ws`，由 Vite 用 `HTTPS_PROXY` 转发 | 本地有 Clash 之类的代理（dev 构建的默认值） |
| Reverse proxy | 你填的反向代理，完整上游 URL 接在后面 | 已部署的站点 |

浏览器不能给 `fetch` / `WebSocket` 指定代理，CONNECT 隧道是浏览器自己建的——所以这里能改的只有「请求发到哪」。改完立即生效，实时连接会重连到新地址。

## 验证

```bash
npm run dev:web          # 另开一个终端
npm run smoke            # 无头 Chrome 打开页面，报告请求、帧、console 错误和截图
```

它检查：K 线请求是否 200、WebSocket 是否收到帧、骨架（标签栏 / 工具栏 / 绘图条 / 图表 / 自选）是否都在、console 有没有报错。截图写到 `smoke.png`。失败时退出码非 0，可以拿来当提交前的闸门。

验证**构建产物**（这条路走 direct 模式，没有 dev server 转发）：

```bash
npm run build:web
npx vite preview --mode web --port 4173 --strictPort     # 另开一个终端
SMOKE_PROXY=http://127.0.0.1:7897 node scripts/smoke.mjs http://localhost:4173/
```

`SMOKE_PROXY` 是给 Chrome 自己的代理——dev server 会自己转发，构建产物不会，所以本机需要代理才能连 Binance 时，浏览器也得走同一个。
`data-api.binance.vision` 的 CORS 是 `access-control-allow-origin: *`，而且是简单 GET（无自定义头），不触发预检，所以直连可用。

单元测试：

```bash
npm test                 # vitest，2541 个用例
```

`src/window/chart/__tests__/wheel-helper.test.ts` 里有一条 `Shift swaps the axes outside macOS`
是给上游的 Windows CI 写的：它断言的是「非 macOS 才交换滚轮轴」，而 Node 在 macOS 上
`navigator.platform` 就是 `MacIntel`，所以在这台机器上必然失败。这不是回归，别去改它。

## 这个仓库里没有的东西

从上游整体搬源码时，桌面端专用的部分没有一起搬过来：

| 已移除 | 原因 |
|---|---|
| `src-tauri/crates/` 等 Rust 后端 | 行情改由页面自己取，没有 IPC 通道要服务 |
| `plugins/`（IBKR / MT5 / NinjaTrader） | 券商插件宿主是桌面能力 |
| `src/community-site/`、`--mode community` | 上游社区网站的独立构建，不是这个应用 |
| `.github/workflows/` | 上游的 release / 镜像 / 社区流水线 |
| 顶栏的「Get the desktop app」与启动页的桌面端推广 | 这个构建没有对应的桌面应用可下 |

`docs/` 保留：启动页的 banner 和 `script-api.html` 都被引用。
`src/agent/`、`src/community-shared/` 也保留：前者是助手面板的实现，后者被应用内的社区面板引用。

## 不提供

- 券商交易、插件宿主、选股器、社区、助手：没有后端，调用直接返回「这个构建里没有」。
- 逐笔成交（footprint、tick bars）：公共 REST 没有逐笔历史。
- 拆股/分红调整、盘前盘后：加密现货没有这两回事，底栏的 ADJ 与 RTH/ETH 自动隐藏。
- 多窗口、自动更新、缩放：桌面壳的能力，浏览器里由浏览器负责。

## 许可

继承上游，MIT。见 [LICENSE](LICENSE)。

不是任何交易所、券商或数据商的关联项目，不构成投资建议。行情来自 Binance 公共接口，按其条款使用。
