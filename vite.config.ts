import { defineConfig, searchForWorkspaceRoot } from "vite";
// @ts-expect-error node builtin (the project has no @types/node)
import { fileURLToPath } from "node:url";
import solid from "vite-plugin-solid";
import tailwindcss from "@tailwindcss/vite";
import tauriConf from "./src-tauri/tauri.conf.json";
// @ts-expect-error plain JavaScript plugin (scripts/)
import { indicatorManifest } from "./scripts/indicator-manifest-plugin.mjs";
// @ts-expect-error plain JavaScript plugin (scripts/)
import { binanceForward } from "./scripts/binance-forward.mjs";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// Drawing core: vendored from deepentropy/lightweight-charts-drawing (its
// src/core, and src/runtime for the chart bridge). Kept in the repo so the
// project builds on its own, without a sibling checkout.
const drawingCore = fileURLToPath(new URL("./vendor/lightweight-charts-drawing/src/core", import.meta.url));
const drawingRuntime = fileURLToPath(new URL("./vendor/lightweight-charts-drawing/src/runtime", import.meta.url));

// Web build (`--mode web`): the desktop bridge modules are replaced by src/web,
// which answers the commands in the page from Binance's public API.
const webShims = [
  { find: /^@tauri-apps\/api\/core$/, replacement: fileURLToPath(new URL("./src/web/tauri-core.ts", import.meta.url)) },
  { find: /^@tauri-apps\/api\/event$/, replacement: fileURLToPath(new URL("./src/web/tauri-event.ts", import.meta.url)) },
  { find: /^@tauri-apps\/plugin-opener$/, replacement: fileURLToPath(new URL("./src/web/tauri-opener.ts", import.meta.url)) },
];

// Web version on Cloudflare: the build's files have their content's hash in their name, so a browser keeps them (the
// page itself is read again each time). A study worker then starts from the browser's copy, not the network (#362).
const webCacheHeaders = () => ({
  name: "web-cache-headers",
  generateBundle(this: { emitFile: (f: { type: "asset"; fileName: string; source: string }) => void }) {
    this.emitFile({ type: "asset", fileName: "_headers", source: "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n" });
  },
});

export default defineConfig(async ({ mode }: { mode: string }) => ({
  plugins: [
    solid(),
    tailwindcss(),
    // The indicator names, read from the library at build time (the library itself loads on first use).
    indicatorManifest(),
    // Vite watches only this project: also watch the drawing core so edits
    // there hot-reload here.
    // The splash in index.html shows the app version (the installer's, from
    // tauri.conf.json).
    { name: "app-version", transformIndexHtml: (html: string) => html.replace("__APP_VERSION__", tauriConf.version) },
    // Market data: this build reads Binance from the page. Browsers cannot use
    // a proxy, so the dev server forwards /binance-rest and /binance-ws with
    // the machine's HTTPS_PROXY (see scripts/binance-forward.mjs).
    ...(mode === "web" ? [binanceForward()] : []),
    ...(mode === "web" ? [webCacheHeaders()] : []),
    { name: "watch-drawing-core", configureServer: (server: { watcher: { add: (p: string) => void } }) => { server.watcher.add(drawingCore); server.watcher.add(drawingRuntime); } },
  ],
  // ES module workers: a worker can load a module on demand (the backtest worker loads the indicator library only
  // for the Technical ratings strategy), as in dev where workers are modules already.
  worker: { format: "es" as const },
  // Entries first imported on demand (the OakScript worker runs a built-in's source with the helpers): bundled at
  // start so the dev server does not reload the page when one is first used.
  // The build's scripts in ASCII (other characters as \u escapes): a script's text with a single character past Latin-1
  // is held two bytes per character, and the indicator library's chunk (~11 MB) is loaded in the window and in every
  // study worker (12/11/2026: 22,920 such characters in it). The dev server's copy keeps its comments, which have some.
  esbuild: { charset: "ascii" },
  optimizeDeps: { include: ["lightweight-charts-indicators/helpers", "lightweight-charts-indicators/sources", "lightweight-charts-indicators/loader"] },
  resolve: {
    alias: [
      { find: /^lightweight-charts-drawing\/core/, replacement: drawingCore },
      { find: /^lightweight-charts-drawing\/runtime/, replacement: drawingRuntime },
      ...(mode === "web" ? webShims : []),
    ],
  },
  // No gzip sizes in the build report: computing them for the indicator library's chunks (~20 MB each, in the window
  // and in the study worker) took the build past the release workflow's 4 GB heap (#258).
  build: {
    reportCompressedSize: false,
    ...(mode === "web" ? { outDir: "dist-web" } : {}),
  },
  // The version, for the usage statistics (data/analytics.ts).
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(tauriConf.version),
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  clearScreen: false,
  server: {
    port: mode === "web" ? 1430 : 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // Research files, dev builds (a cargo target can sit in .tmp), agent worktrees (whose node_modules link to
      // this one), the browser tool's logs and the deployed workers / site (deploy/, docs/) are not the app: watching
      // them makes the dev server crawl and reload.
      ignored: ["**/src-tauri/**", "**/.tmp/**", "**/.claude/**", "**/.playwright-mcp/**", "**/deploy/**", "**/docs/**"],
    },
    // No /api proxy: this build answers its commands in the page.
    fs: {
      // @ts-expect-error process is a nodejs global
      allow: [searchForWorkspaceRoot(process.cwd()), drawingCore, drawingRuntime],
    },
  },
}));
