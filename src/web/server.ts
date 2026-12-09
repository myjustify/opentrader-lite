/*
 * Web build: the bridge to the app's data backend.
 *
 * The desktop app reaches a Rust backend through Tauri IPC; its own web build
 * reaches an OpenTrader server over HTTP. This build answers the same commands
 * in the page instead — `./backend` implements them on Binance's public market
 * data, and `./backend/bus` carries the live events a server would push. Every
 * component above this file therefore runs unchanged.
 */
import { localInvoke } from "./backend/index";
import { onBusEvent } from "./backend/bus";

/** Run a backend command. Its error string rejects the promise. */
export async function call(cmd: string, args: Record<string, unknown> = {}): Promise<unknown> {
  return localInvoke(cmd, args);
}

// ── Events ──

type Handler = (payload: unknown) => void;

/** Receive the live events named `name`. Returns the unsubscribe. */
export function onServerEvent(name: string, fn: Handler): () => void {
  return onBusEvent(name, fn);
}
