/**
 * 网络配置：上游地址、代理方式。
 *
 * 浏览器里页面无法改操作系统的代理（fetch / WebSocket 都不接受代理参数），
 * 所以这里能配的是「请求发到哪」：
 *   direct  直连上游（默认）
 *   prefix  请求发到代理前缀，后面拼完整 URL，如 https://proxy/me/https://data-api.binance.vision
 *   query   请求发到代理前缀，上游 URL 放进 ?url= 参数（只作用于 REST）
 *   dev     走开发服务器的同源转发 /binance-rest、/binance-ws，
 *           由 Vite 进程用 HTTPS_PROXY / HTTP_PROXY 系统代理环境变量转发
 */

export type ProxyMode = 'direct' | 'prefix' | 'query' | 'dev';

export interface NetConfig {
  rest: string;
  ws: string;
  proxyMode: ProxyMode;
  proxyUrl: string;
}

export const DEFAULT_NET: NetConfig = {
  rest: 'https://data-api.binance.vision',
  ws: 'wss://data-stream.binance.vision',
  proxyMode: 'direct',
  proxyUrl: '',
};

let net: NetConfig = { ...DEFAULT_NET };

export function setNetConfig(cfg: Partial<NetConfig>) {
  net = { ...net, ...cfg };
}
export function getNetConfig(): NetConfig {
  return net;
}

const trimSlash = (s: string) => s.replace(/\/+$/, '');

function upstream(kind: 'rest' | 'ws', path: string): string {
  return trimSlash(kind === 'rest' ? net.rest : net.ws) + path;
}

export function restUrl(path: string): string {
  const full = upstream('rest', path);
  if (net.proxyMode === 'dev') return `/binance-rest${path}`;
  if (net.proxyMode === 'prefix' && net.proxyUrl.trim()) {
    return trimSlash(net.proxyUrl.trim()) + '/' + full;
  }
  if (net.proxyMode === 'query' && net.proxyUrl.trim()) {
    const base = trimSlash(net.proxyUrl.trim());
    return `${base}${base.includes('?') ? '&' : '?'}url=${encodeURIComponent(full)}`;
  }
  return full;
}

export function wsUrl(path: string): string {
  if (net.proxyMode === 'dev') {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/binance-ws${path}`;
  }
  const full = upstream('ws', path);
  if (net.proxyMode === 'prefix' && net.proxyUrl.trim()) {
    const p = net.proxyUrl.trim();
    if (p.startsWith('ws://') || p.startsWith('wss://') || p.startsWith('http')) {
      return trimSlash(p) + '/' + full;
    }
    // 相对前缀：沿用当前页面的协议与主机
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/${p.replace(/^\/+/, '')}/${full}`;
  }
  return full;
}

/** 连通性测试：返回耗时（ms），失败抛错。 */
export async function testConnection(cfg: NetConfig, timeoutMs = 8000): Promise<{ ms: number; via: string }> {
  const prev = net;
  net = { ...cfg };
  const started = performance.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(restUrl('/api/v3/ping'), { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ms: Math.round(performance.now() - started), via: restUrl('/api/v3/ping') };
  } finally {
    net = prev;
  }
}
