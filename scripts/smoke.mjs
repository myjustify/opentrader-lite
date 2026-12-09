/*
 * Smoke test of the web build.
 *
 *   node scripts/smoke.mjs [url]
 *
 * Assumes `npm run dev:web` (or a static server over dist-web) is already up on
 * the given URL, default http://localhost:1430/. It launches headless Chrome on
 * a scratch profile, opens the page, and prints what the page actually did:
 *
 *   • every /api/v3/ call with its status (proves bars are being fetched)
 *   • WebSocket opens and received frames (proves the live feed ticks)
 *   • console errors and uncaught exceptions
 *   • the DOM the chart and the panels should have produced
 *   • a screenshot, so a human can look
 *
 * The measurements come from inside the page — a probe installed before any app
 * code runs, plus `performance.getEntriesByType("resource")` — rather than from
 * CDP event streams. Those events need `Network.enable`/`Runtime.enable` and
 * were what made this script hang at startup; request/response CDP calls are
 * plain and reliable.
 *
 * Exits non-zero when a check fails, so it can gate a commit.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL_TO_OPEN = process.argv[2] || "http://localhost:1430/";
const PORT = Number(process.env.SMOKE_CDP_PORT || 9233);
const SETTLE_MS = Number(process.env.SMOKE_SETTLE_MS || 20_000);
const SEND_TIMEOUT_MS = 15_000;
/** An HTTP proxy for Chrome itself (`SMOKE_PROXY=http://127.0.0.1:7897`). The dev
 *  server forwards its own traffic, but a built site asks Binance directly, so on
 *  a machine that needs a proxy to reach it, the browser needs one too. Localhost
 *  stays direct: Chrome bypasses loopback unless told otherwise. */
const PROXY = process.env.SMOKE_PROXY || "";

const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
].find((p) => existsSync(p));
if (!CHROME) {
  console.error("no Chrome/Chromium found in /Applications");
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), "otl-smoke-"));
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    // Without this the renderer dies as soon as the app loads (the sandbox
    // inside a sandboxed CI shell cannot start Chrome's own sandbox), and the
    // only symptom is the debugging socket closing under us.
    "--no-sandbox",
    "--hide-scrollbars",
    ...(PROXY ? [`--proxy-server=${PROXY}`] : []),
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    "--window-size=1600,1000",
    "about:blank",
  ],
  { stdio: "ignore" },
);

function cleanup() {
  try {
    chrome.kill();
  } catch {
    /* gone */
  }
  rmSync(profile, { recursive: true, force: true });
}
process.on("exit", cleanup);

/** The page target Chrome opened for us. */
async function pageTarget() {
  for (let i = 0; i < 100; i++) {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`).catch(() => null);
    if (res?.ok) {
      const list = await res.json();
      const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) return page;
    }
    await sleep(200);
  }
  throw new Error(`Chrome never exposed a page target on ${PORT}`);
}

/** A CDP client with no event listeners: every call either answers or times out. */
function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    let nextId = 1;
    const fail = (why) => {
      for (const { rej } of pending.values()) rej(new Error(why));
      pending.clear();
    };
    ws.onopen = () =>
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`CDP ${method} did not answer in ${SEND_TIMEOUT_MS} ms`));
            }, SEND_TIMEOUT_MS);
            pending.set(id, {
              res: (v) => {
                clearTimeout(timer);
                res(v);
              },
              rej: (e) => {
                clearTimeout(timer);
                rej(e);
              },
            });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          try {
            ws.close();
          } catch {
            /* gone */
          }
        },
      });
    ws.onerror = () => reject(new Error(`cannot attach to ${url}`));
    ws.onclose = () => fail("the debugging socket closed");
    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.id === undefined) return; // no listeners: events are not ours
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.error) p.rej(new Error(`${msg.error.message} (${msg.error.code})`));
      else p.res(msg.result);
    };
  });
}

/*
 * Installed before the app's own scripts, so it sees every socket the app opens
 * and every error it throws. Everything lands on `window.__otl` for the report.
 */
const PROBE = `(() => {
  const st = { sockets: [], frames: 0, fetches: [], errors: [], started: Date.now() };
  window.__otl = st;

  // The app's backend calls \`fetch\` (src/web/backend/binance.ts), so wrapping it
  // here is the exact record of what it asked for. performance.getEntriesByType
  // cannot be used instead: the dev server answers one request per ES module, so
  // the 250-entry resource buffer is full of modules before the first kline.
  const nativeFetch = window.fetch;
  if (nativeFetch) {
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : (input && input.url) || String(input);
      const at = performance.now();
      const rec = { url, status: null, ok: false, ms: null };
      st.fetches.push(rec);
      return nativeFetch.call(window, input, init).then(
        (res) => {
          rec.status = res.status;
          rec.ok = res.ok;
          rec.ms = Math.round(performance.now() - at);
          return res;
        },
        (err) => {
          rec.status = "network-error";
          rec.ms = Math.round(performance.now() - at);
          throw err;
        },
      );
    };
  }

  const Native = window.WebSocket;
  if (Native) {
    window.WebSocket = class extends Native {
      constructor(url, protocols) {
        super(url, protocols);
        const rec = { url: String(url), open: false, frames: 0, closed: false, code: null };
        st.sockets.push(rec);
        this.addEventListener("open", () => { rec.open = true; });
        this.addEventListener("close", (e) => { rec.closed = true; rec.code = e.code; });
        this.addEventListener("error", () => { rec.code = rec.code ?? "error"; });
        this.addEventListener("message", () => { rec.frames++; st.frames++; });
      }
    };
  }
  const origError = console.error;
  console.error = function (...args) {
    st.errors.push(
      "console.error: " +
        args
          .map((a) => {
            if (typeof a === "string") return a;
            if (a && a.stack) return a.stack;
            try { return JSON.stringify(a); } catch { return String(a); }
          })
          .join(" ")
          .slice(0, 400),
    );
    return origError.apply(console, args);
  };
  window.addEventListener("error", (e) => {
    st.errors.push("error: " + (e.message || String(e.error || e)));
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    st.errors.push("rejection: " + String((r && (r.stack || r.message)) || r).slice(0, 400));
  });
})();`;

/** Read the DOM the app should have produced. */
const DUMP = `(() => {
  const st = window.__otl || { sockets: [], frames: 0, errors: [] };
  const text = (sel) => (document.querySelector(sel)?.textContent ?? "").trim().replace(/\\s+/g, " ").slice(0, 80);

  // The page's own top-level skeleton, whatever the class names happen to be.
  const skeleton = [];
  const walk = (el, depth) => {
    if (depth > 3) return;
    for (const child of el.children) {
      const cls = (child.className || "").toString().split(/\\s+/).filter(Boolean).slice(0, 3).join(".");
      skeleton.push("  ".repeat(depth) + (child.tagName.toLowerCase()) + (cls ? "." + cls : ""));
      walk(child, depth + 1);
    }
  };
  const root = document.getElementById("root") || document.body;
  walk(root, 0);

  const api = (st.fetches || [])
    .filter((e) => /\\/api\\/v3\\//.test(e.url))
    .map((e) => ({
      path: e.url.replace(/^https?:\\/\\/[^/]+/, "").slice(0, 90),
      status: e.status,
      ms: e.ms,
    }));

  const canvases = [...document.querySelectorAll("canvas")].map((c) => ({
    w: c.width, h: c.height, painted: c.width > 0 && c.height > 0,
  }));

  return {
    title: document.title,
    splashGone: !document.getElementById("splash"),
    bodyChars: document.body.innerText.replace(/\\s+/g, " ").trim().length,
    bodyHead: document.body.innerText.replace(/\\s+/g, " ").trim().slice(0, 300),
    hasBtc: /BTC\\s*\\/?\\s*USDT/.test(document.body.innerText),
    badge: text("[data-qa-id='data-delay-badge']"),
    canvases,
    skeleton: skeleton.slice(0, 60),
    api,
    sockets: st.sockets,
    frames: st.frames,
    errors: st.errors,
  };
})()`;

const page = await pageTarget();
const cdp = await connect(page.webSocketDebuggerUrl);

await cdp.send("Page.enable");
await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: PROBE });
await cdp.send("Page.navigate", { url: URL_TO_OPEN });
await sleep(SETTLE_MS);

async function evaluate(expression) {
  const r = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    throw new Error(`page threw: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  }
  return r.result?.value;
}

const dom = await evaluate(DUMP);

const screenshot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
const shot = join(process.cwd(), "smoke.png");
await writeFile(shot, Buffer.from(screenshot.data, "base64"));
cdp.close();

// ── Report ──────────────────────────────────────────────────────────────────
const ok = [];
const bad = [];
const check = (pass, label, detail = "") => (pass ? ok : bad).push(`${label}${detail ? ` — ${detail}` : ""}`);

const api = dom.api ?? [];
const klines = api.filter((e) => e.path.includes("/klines"));
const sockets = dom.sockets ?? [];
const errors = dom.errors ?? [];

check(api.length > 0, "backend reached", `${api.length} /api/v3/ calls`);
check(klines.length > 0, "history fetched", `${klines.length} klines calls`);
check(
  klines.every((e) => e.status === 200),
  "no request rejected",
  api.filter((e) => e.status !== 200).map((e) => `${e.status} ${e.path}`).join("; "),
);
check(sockets.length > 0, "live socket opened", sockets[0]?.url ?? "");
check(sockets.some((s) => s.open), "live socket connected");
check(dom.frames > 0, "live frames received", `${dom.frames}`);
check(dom.splashGone === true, "splash removed");
check((dom.canvases ?? []).some((c) => c.painted), "chart canvas drawn", `${(dom.canvases ?? []).length} canvas`);
check(dom.hasBtc === true, "symbol on screen", dom.bodyHead?.slice(0, 60) ?? "");
check(errors.length === 0, "no console errors", errors.slice(0, 6).join(" | "));

console.log("\n=== page ===");
console.log(`title      ${dom.title}`);
console.log(`text       ${dom.bodyChars} chars`);
console.log(`badge      ${dom.badge || "(none)"}`);
console.log(`canvas     ${(dom.canvases ?? []).map((c) => `${c.w}x${c.h}`).join(", ") || "(none)"}`);
console.log("\n=== skeleton ===");
for (const line of dom.skeleton ?? []) console.log(line);
console.log("\n=== api ===");
for (const e of api.slice(0, 25)) console.log(`  ${e.status}  ${e.ms}ms  ${e.path}`);
if (api.length > 25) console.log(`  … ${api.length - 25} more`);
console.log("\n=== sockets ===");
for (const s of sockets) {
  console.log(`  open=${s.open} frames=${s.frames} closed=${s.closed} ${String(s.url).slice(0, 110)}`);
}
console.log("\n=== errors ===");
if (!errors.length) console.log("  (none)");
for (const e of errors) console.log(`  ${e}`);
console.log(`\n=== screenshot ===\n${shot}\n`);
for (const line of ok) console.log(`  ok   ${line}`);
for (const line of bad) console.log(`  FAIL ${line}`);
console.log("");
process.exit(bad.length ? 1 : 0);
