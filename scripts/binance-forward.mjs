/*
 * Dev-server forwarder for Binance, for browsers that cannot reach it.
 *
 * A page cannot route `fetch` or `WebSocket` through a proxy — the CONNECT
 * tunnel is the browser's to make, and neither API takes an address. So the
 * page asks its own origin (/binance-rest/…, /binance-ws) and this plugin
 * forwards, using the machine's proxy from the environment:
 *
 *   HTTPS_PROXY / https_proxy / HTTP_PROXY / http_proxy / ALL_PROXY
 *
 * Both halves matter for a crypto app: REST alone would load history and then
 * never tick.
 */
import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";

/** Upstream bases, overridable per deployment: the build's .env.local (loaded
 *  into process.env by vite.config.ts) or the shell. VITE_-prefixed names are
 *  accepted so one pair of variables serves both the page and this forwarder. */
function upstream(names, fallback) {
  for (const n of names) {
    const v = process.env[n]?.trim();
    if (v) return v;
  }
  return fallback;
}

const REST_UPSTREAM = upstream(["BINANCE_REST_UPSTREAM", "VITE_BINANCE_REST_UPSTREAM"], "https://data-api.binance.vision");
const WS_UPSTREAM = upstream(["BINANCE_WS_UPSTREAM", "VITE_BINANCE_WS_UPSTREAM"], "wss://data-stream.binance.vision");

function proxyUrl() {
  const raw =
    process.env.HTTPS_PROXY || process.env.https_proxy ||
    process.env.HTTP_PROXY || process.env.http_proxy ||
    process.env.ALL_PROXY || process.env.all_proxy || "";
  const v = raw.trim();
  if (!v) return null;
  let u;
  try {
    u = new URL(v.includes("://") ? v : `http://${v}`);
  } catch {
    return null;
  }
  // This forwarder tunnels with an HTTP CONNECT request, which a SOCKS proxy
  // does not answer. Say so instead of failing every request: the usual setup
  // (Clash and friends) exports both, and the http one is picked first above.
  if (u.protocol === "socks5:" || u.protocol === "socks5h:" || u.protocol === "socks4:") {
    console.warn(`[binance-forward] ${v} is a SOCKS proxy, which this forwarder cannot tunnel through; set HTTPS_PROXY to the same host's HTTP port instead`);
    return null;
  }
  return { host: u.hostname, port: Number(u.port || (u.protocol === "https:" ? 443 : 80)) };
}

/** A socket tunnelled to `host:port` through the proxy (null proxy = direct). */
function connect(proxy, host, port) {
  return new Promise((resolve, reject) => {
    if (!proxy) {
      const socket = net.connect(port, host, () => resolve(socket));
      socket.once("error", reject);
      return;
    }
    const req = http.request({
      host: proxy.host,
      port: proxy.port,
      method: "CONNECT",
      path: `${host}:${port}`,
      headers: { host: `${host}:${port}` },
    });
    req.once("connect", (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`proxy CONNECT ${res.statusCode}`));
        return;
      }
      resolve(socket);
    });
    req.once("error", reject);
    req.end();
  });
}

const upstreamOf = (url) => new URL(url);

export function binanceForward({ restPath = "/binance-rest", wsPath = "/binance-ws" } = {}) {
  const proxy = proxyUrl();
  const tag = proxy ? `via ${proxy.host}:${proxy.port}` : "direct";

  /** One REST request, tunnelled when a proxy is configured. */
  async function forward(req, res, target) {
    const url = upstreamOf(target);
    const headers = { ...req.headers, host: url.host };
    delete headers.connection;
    const options = {
      method: req.method,
      host: url.hostname,
      port: url.port || 443,
      path: url.pathname + url.search,
      headers,
      servername: url.hostname,
    };
    const agent = new https.Agent({ keepAlive: true });
    if (proxy) {
      const socket = await connect(proxy, url.hostname, 443);
      const tlsSocket = tls.connect({ socket, servername: url.hostname });
      options.createConnection = () => tlsSocket;
    } else {
      options.agent = agent;
    }
    const up = https.request(options, (upRes) => {
      res.writeHead(upRes.statusCode || 502, {
        ...upRes.headers,
        "access-control-allow-origin": "*",
      });
      upRes.pipe(res);
    });
    up.on("error", (e) => {
      if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
      res.end(`upstream error: ${e.message}`);
    });
    req.pipe(up);
  }

  /** One WebSocket: the upstream handshake is relayed byte for byte. */
  async function forwardWs(req, socket, head) {
    const url = upstreamOf(WS_UPSTREAM);
    let upstream;
    try {
      const raw = proxy ? await connect(proxy, url.hostname, 443) : net.connect(443, url.hostname);
      upstream = tls.connect({ socket: raw, servername: url.hostname });
      await new Promise((resolve, reject) => {
        upstream.once("secureConnect", resolve);
        upstream.once("error", reject);
      });
    } catch (e) {
      socket.destroy();
      console.error(`[binance-ws] ${e.message}`);
      return;
    }
    // Relay the browser's handshake with the upstream host header.
    const headers = { ...req.headers, host: url.host, origin: `https://${url.host}` };
    // The path the page asked for, without this plugin's prefix. `WS_UPSTREAM`
    // has no path of its own, so it must not be prepended: that would send
    // "GET //stream?streams=…" and the handshake would be refused.
    const path = req.url.slice(wsPath.length) || "/";
    const lines = [`GET ${path} HTTP/1.1`];
    for (const [k, v] of Object.entries(headers)) if (v !== undefined) lines.push(`${k}: ${v}`);
    upstream.write(lines.join("\r\n") + "\r\n\r\n");
    if (head?.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
    const close = () => {
      upstream.destroy();
      socket.destroy();
    };
    upstream.on("error", close);
    socket.on("error", close);
    upstream.on("close", close);
    socket.on("close", close);
  }

  return {
    name: "binance-forward",
    configureServer(server) {
      console.log(`[binance-forward] ${restPath} → ${REST_UPSTREAM} (${tag})`);
      // A plain middleware, so it runs before Vite's own proxy table.
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith(`${restPath}/`)) return next();
        const target = REST_UPSTREAM + req.url.slice(restPath.length);
        forward(req, res, target).catch((e) => {
          if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
          res.end(`forward failed: ${e.message}`);
        });
      });
      server.httpServer?.on("upgrade", (req, socket, head) => {
        if (!req.url?.startsWith(wsPath)) return;
        void forwardWs(req, socket, head);
      });
    },
  };
}
