/*
 * Settings > Network: how the app reaches its market data.
 *
 * The desktop app hands its proxy to the Rust backend, which dials through it.
 * A browser cannot: `fetch` and `WebSocket` take no proxy argument and the
 * CONNECT tunnel is the browser's to make. So this build offers the three
 * things a page CAN do, and the rest of the tab configures the third:
 *
 *   Direct          ask Binance itself
 *   Dev server      ask this page's origin; the Vite dev server forwards with
 *                   the machine's HTTPS_PROXY (the local-proxy case)
 *   Reverse proxy   ask a CORS-enabled reverse proxy, below
 */
import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { SelectControl, CheckField } from "../../../components/form";
import type { ProxyProtocol, ProxySettings } from "../../../bindings";
import { loadProxySettings, saveProxySettings } from "./io";
import { Section } from "./parts";

/** Waits this long after the last change before applying the proxy (typing a server name). */
const PROXY_APPLY_DELAY_MS = 500;

type NetMode = "direct" | "dev" | "prefix";

/** The browser build's own network settings (src/web/backend/config.ts). */
async function netCall<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  const { call } = await import("../../../web/server");
  return (await call(cmd, args)) as T;
}

export function NetworkTab() {
  const [proxy, setProxy] = createSignal<ProxySettings>({ enabled: false, protocol: "http", host: "", port: "", username: "", password: "" });
  const [shown, setShown] = createSignal(false);
  // The password couldn't be stored: it lasts until the app closes.
  const [notStored, setNotStored] = createSignal(false);
  const [mode, setMode] = createSignal<NetMode>("direct");
  const [probe, setProbe] = createSignal<string>("");
  const web = import.meta.env.MODE === "web";
  void loadProxySettings().then(setProxy);
  onMount(() => {
    if (!web) return;
    void netCall<{ mode: NetMode }>("otl_net_config").then((c) => setMode(c.mode));
  });
  const pickMode = (next: NetMode) => {
    setMode(next);
    setProbe("");
    void netCall("otl_set_net_config", { patch: { mode: next } });
    // "Reverse proxy" is the only mode the fields below describe, and the mode
    // selector is what switches them on here. Leaving it only clears the local
    // checkbox: writing `enabled: false` through the backend would set the mode
    // back to "direct" and undo the choice just made.
    if (next !== "prefix") setProxy({ ...proxy(), enabled: false });
  };
  const test = async () => {
    setProbe("…");
    try {
      const r = await netCall<{ ms: number; url: string }>("otl_test_connection");
      setProbe(`OK ${r.ms} ms — ${r.url}`);
    } catch (e) {
      setProbe(`failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  let timer: number | undefined;
  const apply = () => {
    timer = undefined;
    if (!web) {
      void saveProxySettings(proxy()).then((r) => setNotStored(r.notStored));
      return;
    }
    // The reverse proxy is the only mode these fields describe, and a host is
    // what makes it a proxy at all — until one is typed there is nothing to save.
    if (mode() !== "prefix" || !(proxy().host ?? "").trim()) return;
    void saveProxySettings({ ...proxy(), enabled: true }).then((r) => setNotStored(r.notStored));
  };
  const change = (patch: Partial<ProxySettings>) => {
    setProxy({ ...proxy(), ...patch });
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(apply, PROXY_APPLY_DELAY_MS);
  };
  onCleanup(() => {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      apply();
    }
  });
  // In the browser build the MARKET DATA selector is the switch, so the fields
  // follow it; the desktop app keeps its own "Use a proxy server" checkbox.
  const off = () => (web ? mode() !== "prefix" : !proxy().enabled);
  return (
    <div class="app-settings-network">
      <Show when={web}>
        <Section label="MARKET DATA">
          <SelectControl
            value={mode()}
            options={["direct", "dev", "prefix"]}
            labelOf={(o) => (o === "direct" ? "Direct" : o === "dev" ? "Dev server forward (HTTPS_PROXY)" : "Reverse proxy")}
            width={467}
            onPick={(o) => pickMode(o as NetMode)}
          />
        </Section>
        <div class="app-settings-field">
          <span class="app-settings-field-label">
            {mode() === "direct"
              ? "Bars and quotes come straight from data-api.binance.vision."
              : mode() === "dev"
                ? "The dev server forwards /binance-rest and /binance-ws through HTTPS_PROXY. Restart it after changing the variable."
                : "Every request goes to the reverse proxy below, with the full upstream URL appended."}
          </span>
          <button type="button" class="app-settings-btn" onClick={() => void test()}>
            Test connection
          </button>
          <Show when={probe()}>
            <span class="app-settings-field-label">{probe()}</span>
          </Show>
        </div>
      </Show>
      <Show when={!web}>
        <Section label="PROXY SETTINGS">
          <CheckField variant="settings" label="Use a proxy server" checked={!!proxy().enabled} onChange={() => change({ enabled: !proxy().enabled })} />
        </Section>
        <Section label="PROXY PROTOCOL">
          <SelectControl
            value={proxy().protocol ?? "http"}
            options={["http", "socks5"]}
            labelOf={(o) => o.toUpperCase()}
            width={467}
            disabled={off()}
            onPick={(o) => change({ protocol: o as ProxyProtocol })}
          />
        </Section>
      </Show>
      <label class="app-settings-field">
        <span class="app-settings-field-label">{web ? "Reverse proxy base URL*" : "Server IP address or domain name*"}</span>
        <input class="app-settings-input" type="text" placeholder={web ? "https://proxy.example/b" : "127.0.0.1"} disabled={off()} value={proxy().host} onInput={(e) => change({ host: e.currentTarget.value })} />
      </label>
      {/* A reverse proxy is addressed by its base URL alone; a port, a user and
          a password describe a CONNECT proxy, which a page cannot use. */}
      <Show when={!web}>
        <label class="app-settings-field">
          <span class="app-settings-field-label">Port*</span>
          <input
            class="app-settings-input"
            type="text"
            inputmode="numeric"
            placeholder="3128"
            disabled={off()}
            value={proxy().port}
            onInput={(e) => {
              e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
              change({ port: e.currentTarget.value });
            }}
          />
        </label>
        <label class="app-settings-field">
          <span class="app-settings-field-label">Username</span>
          <input class="app-settings-input" type="text" autocomplete="off" disabled={off()} value={proxy().username} onInput={(e) => change({ username: e.currentTarget.value })} />
        </label>
        <label class="app-settings-field">
          <span class="app-settings-field-label">Password</span>
          <span class="app-settings-password">
            <input class="app-settings-input" type={shown() ? "text" : "password"} autocomplete="off" disabled={off()} value={proxy().password} onInput={(e) => change({ password: e.currentTarget.value })} />
            <button type="button" class="app-settings-eye" aria-label={shown() ? "Hide password" : "Show password"} disabled={off()} onClick={(e) => { e.preventDefault(); setShown(!shown()); }}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
                <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
                <circle cx="12" cy="12" r="3" />
                <Show when={shown()}><path d="M4 20 20 4" /></Show>
              </svg>
            </button>
          </span>
          <Show when={notStored()}>
            <span class="app-settings-field-error">The password can't be stored securely on this system. Enter it again after a restart.</span>
          </Show>
        </label>
      </Show>
    </div>
  );
}
