import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
import { HttpsProxyAgent } from 'https-proxy-agent';

/**
 * 系统代理：开发服务器读 HTTPS_PROXY / HTTP_PROXY / ALL_PROXY 环境变量，
 * 把 /binance-rest 与 /binance-ws 转发到 Binance 公共数据镜像。
 * 这样页面里选「本地开发代理」就能真正用上操作系统的代理设置。
 */
const sysProxy =
  process.env.HTTPS_PROXY ||
  process.env.https_proxy ||
  process.env.HTTP_PROXY ||
  process.env.http_proxy ||
  process.env.ALL_PROXY ||
  process.env.all_proxy;

const agent = sysProxy ? new HttpsProxyAgent(sysProxy) : undefined;

const REST_TARGET = 'https://data-api.binance.vision';
const WS_TARGET = 'wss://data-stream.binance.vision';

export default defineConfig({
  plugins: [solid()],
  worker: { format: 'es' },
  server: {
    // 编辑器用「临时文件 + rename」方式落盘，fsevents 偶尔漏掉，改用轮询保证 HMR 一定生效
    watch: {
      usePolling: true,
      interval: 250,
      ignored: ['**/node_modules/**', '**/dist/**', '**/.git/**', '**/.workbuddy/**'],
    },
    proxy: {
      '/binance-rest': {
        target: REST_TARGET,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/binance-rest/, ''),
        agent,
      },
      '/binance-ws': {
        target: WS_TARGET,
        ws: true,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/binance-ws/, ''),
        agent,
      },
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    // 不要用 manualChunks 手动切 monaco：把包名写进 manualChunks 会把 editor.main
    // 整个入口强制拉进产物（连带 ts/json/css/html 四个语言 worker，多出 9MB）。
    // monaco 本来就是 dynamic import，Rollup 会自动给它单独切 chunk。
  },
});
