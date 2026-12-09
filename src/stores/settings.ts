import { createStore } from 'solid-js/store';
import { DEFAULT_NET, setNetConfig, type NetConfig } from '../data/net';
import type { Interval } from '../data/types';

export type Theme = 'dark' | 'light';
export type ColorScheme = 'cn' | 'western';

export interface Settings {
  theme: Theme;
  colors: ColorScheme;
  symbol: string;
  interval: Interval;
  net: NetConfig;
  watchlist: string[];
  showWatchlist: boolean;
  /** 每个标的+周期的绘图存档 */
  drawings: Record<string, string>;
}

const KEY = 'otl.settings.v1';

const DEFAULTS: Settings = {
  theme: 'dark',
  colors: 'cn',
  symbol: 'BTCUSDT',
  interval: '15m',
  net: { ...DEFAULT_NET },
  watchlist: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT'],
  showWatchlist: true,
  drawings: {},
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULTS,
      ...parsed,
      net: { ...DEFAULTS.net, ...(parsed.net ?? {}) },
      watchlist: Array.isArray(parsed.watchlist) && parsed.watchlist.length ? parsed.watchlist : DEFAULTS.watchlist,
      drawings: parsed.drawings ?? {},
    };
  } catch {
    return { ...DEFAULTS };
  }
}

const initial = load();
export const [settings, setSettings] = createStore<Settings>(initial);

setNetConfig(initial.net);

let saveTimer: number | undefined;
export function saveSettings() {
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* 配额满时静默失败，不影响使用 */
    }
  }, 180);
}

export function patchSettings(patch: Partial<Settings>) {
  setSettings(patch);
  if (patch.net) setNetConfig(patch.net);
  saveSettings();
}

export function applyTheme() {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.colors = settings.colors;
}
