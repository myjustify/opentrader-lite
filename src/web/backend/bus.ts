/*
 * The page's own event bus, for the browser build's live feed.
 *
 * `server.ts` keeps the app's server events (a WebSocket per tab); this module
 * is the local stand-in for that pipe, kept apart so the feed can emit without
 * importing the transport (which imports the feed).
 */

type Handler = (payload: unknown) => void;

const handlers = new Map<string, Set<Handler>>();

/** Receive `name`; returns the unsubscribe. */
export function onBusEvent(name: string, fn: Handler): () => void {
  let set = handlers.get(name);
  if (!set) handlers.set(name, (set = new Set()));
  set.add(fn);
  return () => {
    set.delete(fn);
  };
}

/** Send `payload` to every listener of `name`. */
export function emitBusEvent(name: string, payload: unknown): void {
  for (const fn of handlers.get(name) ?? []) {
    try {
      fn(payload);
    } catch (e) {
      console.error(`[bus] ${name} handler failed`, e);
    }
  }
}
