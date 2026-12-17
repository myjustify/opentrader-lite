/*
 * Cloud sync — Settings > Cloud backup in one place.
 *
 * The browser's localStorage is the app's only persistence, and clearing site
 * data loses everything: indicator favorites, OakScript sources, layouts,
 * alerts. This keeps a copy of that namespace in the user's Google Drive app
 * folder, which survives a wipe and a machine change.
 *
 * Rules it follows, in order of importance:
 *
 *   1. Never overwrite local state without the user asking. Restoring is an
 *      explicit, two-click action; nothing runs on boot.
 *   2. Never surprise the Drive file. Uploads happen on demand, or on a change
 *      once the auto toggle is on — debounced, and at most every few minutes.
 *   3. Say what happened. Every action leaves a note or an error in the panel,
 *      including the byte count, so a silent failure is impossible.
 */
import { createSignal } from "solid-js";
import { translate, translateWith } from "../../i18n/translator";
import * as kv from "../kv";
import { applyBackup, backupBytes, backupEntryCount, collectBackup, isExcluded, parseBackup, type BackupFile } from "./snapshot";
import {
  connect,
  connected,
  deleteBackup,
  disconnect,
  downloadBackup,
  DriveAuthError,
  findBackup,
  hasLiveToken,
  listBackups,
  uploadBackup,
  type RemoteBackup,
} from "./drive";

const SETTINGS_KEY = "ot:cloud:settings";
const STATE_KEY = "ot:cloud:state";

/** Wait this long after a change before saving (a drag of a panel is one write per frame). */
const AUTO_DEBOUNCE_MS = 20_000;

/**
 * The Google OAuth client id used by Cloud backup, taken from the build-time
 * environment (`.env.local`: VITE_GOOGLE_CLIENT_ID). A client id is public
 * information — not a secret — but keeping it in the environment keeps the
 * repo free of per-deployment values. The settings field stays editable so a
 * personal client can replace whatever the build provides.
 */
const ENV_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";
/** And never more often than this, however busy the app is. */
const AUTO_MIN_GAP_MS = 5 * 60_000;

export type CloudSettings = {
  /** The OAuth client id the user created in Google Cloud (…apps.googleusercontent.com). */
  clientId: string;
  /** Save by itself after a change. */
  auto: boolean;
};

export type CloudState = {
  /** The Drive file, once known: skips a lookup per save. */
  fileId: string | null;
  lastBackupAt: number | null;
  lastRestoreAt: number | null;
  /** Bytes of the last upload. */
  lastBytes: number | null;
};

function readSettings(): CloudSettings {
  try {
    const raw = kv.getItem(SETTINGS_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<CloudSettings>) : null;
    return {
      clientId: typeof v?.clientId === "string" && v.clientId.trim() ? v.clientId : ENV_CLIENT_ID,
      auto: v?.auto === true,
    };
  } catch {
    return { clientId: ENV_CLIENT_ID, auto: false };
  }
}

function readState(): CloudState {
  try {
    const raw = kv.getItem(STATE_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<CloudState>) : null;
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
    return {
      fileId: typeof v?.fileId === "string" ? v.fileId : null,
      lastBackupAt: num(v?.lastBackupAt),
      lastRestoreAt: num(v?.lastRestoreAt),
      lastBytes: num(v?.lastBytes),
    };
  } catch {
    return { fileId: null, lastBackupAt: null, lastRestoreAt: null, lastBytes: null };
  }
}

const [settings, setSettings] = createSignal<CloudSettings>(readSettings());
const [state, setState] = createSignal<CloudState>(readState());
/** A request is in flight (the panel disables its buttons). */
const [busy, setBusy] = createSignal(false);
/** Last failure, as a sentence for the panel. */
const [error, setError] = createSignal<string | null>(null);
/** Last result worth reporting ("Saved 41 settings · 38 KB · 12:04"). */
const [note, setNote] = createSignal<string | null>(null);

export { settings as cloudSettings, state as cloudState, busy as cloudBusy, error as cloudError, note as cloudNote };
export type { RemoteBackup };

export const cloudConnected = () => connected();

export function saveCloudSettings(patch: Partial<CloudSettings>): void {
  const next = { ...settings(), ...patch };
  setSettings(next);
  kv.setItem(SETTINGS_KEY, JSON.stringify(next));
}

function saveState(patch: Partial<CloudState>): void {
  const next = { ...state(), ...patch };
  setState(next);
  kv.setItem(STATE_KEY, JSON.stringify(next));
}

function messageOf(e: unknown): string {
  if (e instanceof DriveAuthError) return e.message;
  if (e instanceof Error) return e.message;
  return String(e);
}

/** The local state as a backup: what a save would upload right now. */
export function localSnapshot(): BackupFile | null {
  try {
    return collectBackup(localStorage, location.origin);
  } catch {
    return null;
  }
}

/** Bytes and entries of the local state, for the panel's size line. */
export function localSize(): { bytes: number; entries: number } | null {
  const snap = localSnapshot();
  return snap ? { bytes: backupBytes(snap), entries: backupEntryCount(snap) } : null;
}

/** Connect: consent in a Google window, then learn whether a file exists yet. */
export async function connectAccount(clientId: string): Promise<void> {
  setBusy(true);
  setError(null);
  setNote(null);
  try {
    saveCloudSettings({ clientId: clientId.trim() });
    await connect(clientId);
    const files = await listBackups(clientId).catch(() => []);
    saveState({ fileId: files[0]?.id ?? null });
    if (settings().auto && dirty && !timer) schedule();
    setNote(
      files.length
        ? translateWith("Connected — {0} backup file(s) in Drive.", files.length)
        : translate("Connected — no backup in Drive yet."),
    );
  } catch (e) {
    setError(messageOf(e));
  } finally {
    setBusy(false);
  }
}

export function disconnectAccount(): void {
  disconnect();
  setError(null);
  setNote(translate("Disconnected."));
}

/** Upload now. Returns true when the file was written. */
export async function backupNow(reason: "manual" | "auto" = "manual"): Promise<boolean> {
  const clientId = settings().clientId.trim();
  if (!clientId) {
    setError(translate("Enter an OAuth client id first."));
    return false;
  }
  const snap = localSnapshot();
  if (!snap) {
    setError(translate("This browser will not let the app read its own storage."));
    return false;
  }
  setBusy(true);
  setError(null);
  try {
    const body = JSON.stringify(snap);
    let fileId = state().fileId;
    if (!fileId) {
      const existing = await findBackup(clientId);
      fileId = existing?.id ?? null;
    }
    const remote: RemoteBackup = await uploadBackup(clientId, body, fileId);
    saveState({ fileId: remote.id, lastBackupAt: Date.now(), lastBytes: body.length });
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setNote(
      reason === "auto"
        ? translateWith("Saved automatically {0} settings · {1} · {2}", backupEntryCount(snap), kb(body.length), time)
        : translateWith("Saved {0} settings · {1} · {2}", backupEntryCount(snap), kb(body.length), time),
    );
    return true;
  } catch (e) {
    setError(messageOf(e));
    return false;
  } finally {
    setBusy(false);
  }
}

/** Every backup file in the Drive folder, newest first (null on failure). */
export async function remoteBackups(): Promise<RemoteBackup[] | null> {
  const clientId = settings().clientId.trim();
  if (!clientId) return null;
  try {
    const files = await listBackups(clientId);
    if (!files.some((f) => f.id === state().fileId)) saveState({ fileId: files[0]?.id ?? null });
    return files;
  } catch (e) {
    setError(messageOf(e));
    return null;
  }
}

/** Writes a new, separate snapshot file (the auto/manual save overwrites the
 *  canonical one instead) named after the moment it was taken. */
export async function snapshotNow(): Promise<boolean> {
  const clientId = settings().clientId.trim();
  if (!clientId) {
    setError(translate("Enter an OAuth client id first."));
    return false;
  }
  const snap = localSnapshot();
  if (!snap) {
    setError(translate("This browser will not let the app read its own storage."));
    return false;
  }
  setBusy(true);
  setError(null);
  try {
    const body = JSON.stringify(snap);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const remote: RemoteBackup = await uploadBackup(clientId, body, null, `opentrader-backup-${stamp}.json`);
    saveState({ lastBackupAt: Date.now(), lastBytes: body.length });
    setNote(translateWith("Snapshot saved · {0} settings · {1}", backupEntryCount(snap), kb(body.length)));
    return remote.id === state().fileId;
  } catch (e) {
    setError(messageOf(e));
    return false;
  } finally {
    setBusy(false);
  }
}

/** Removes one backup file from Drive. */
export async function deleteRemote(fileId: string): Promise<boolean> {
  const clientId = settings().clientId.trim();
  if (!clientId) return false;
  setBusy(true);
  setError(null);
  try {
    await deleteBackup(clientId, fileId);
    if (state().fileId === fileId) saveState({ fileId: null });
    setNote(translate("Backup deleted from Drive."));
    return true;
  } catch (e) {
    setError(messageOf(e));
    return false;
  } finally {
    setBusy(false);
  }
}

/**
 * Replace local state with the named file's. The caller reloads the page:
 * every store read its key at import time, so nothing else can pick the new
 * values up. Returns how many entries were written.
 */
export async function restoreFile(fileId: string): Promise<number> {
  const clientId = settings().clientId.trim();
  if (!clientId) {
    setError(translate("Enter an OAuth client id first."));
    return 0;
  }
  setBusy(true);
  setError(null);
  try {
    saveState({ fileId });
    const backup = parseBackup(await downloadBackup(clientId, fileId));
    const written = applyBackup(backup, localStorage);
    saveState({ lastRestoreAt: Date.now() });
    setNote(
      translateWith(
        "Restored {0} settings from {1}.",
        written,
        backup.savedAt ? new Date(backup.savedAt).toLocaleString() : translate("the cloud"),
      ),
    );
    return written;
  } catch (e) {
    setError(messageOf(e));
    return 0;
  } finally {
    setBusy(false);
  }
}

function kb(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

// ── Automatic saves ────────────────────────────────────────────────────────
// A change marks the state dirty; a trailing timer then uploads once, and not
// again until AUTO_MIN_GAP_MS passes. Writes the app makes constantly (a panel
// drag, a tab switch) therefore cost one upload per burst, not one per write.
let dirty = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastAutoAt = 0;
let watching = false;

function schedule(): void {
  if (timer !== null) return;
  timer = setTimeout(() => {
    timer = null;
    void runAuto();
  }, AUTO_DEBOUNCE_MS);
}

async function runAuto(): Promise<void> {
  if (!dirty) return;
  // No live token: doing nothing is the point. An automatic save must never
  // start a Google flow by itself (a popup out of nowhere, a consent prompt);
  // the change stays dirty and uploads once the user connects.
  // The margin is twice the one accessToken uses, so the token cannot lapse
  // between this check and the upload starting and fall back to a silent
  // refresh — the one GIS answers with a sign-in window.
  if (!hasLiveToken(120_000)) return;
  const since = Date.now() - lastAutoAt;
  if (lastAutoAt && since < AUTO_MIN_GAP_MS) {
    timer = setTimeout(() => {
      timer = null;
      void runAuto();
    }, AUTO_MIN_GAP_MS - since);
    return;
  }
  // The token checked above is still live, so this upload spends it directly
  // and never asks Google for a new one. If Drive rejects it (401), the
  // session is dropped and the panel asks to connect again; the state stays
  // dirty for the next connect.
  dirty = false;
  const ok = await backupNow("auto").catch(() => false);
  if (ok) lastAutoAt = Date.now();
  else dirty = true;
}

/**
 * Start watching for changes (once, at boot). Does nothing while the auto
 * toggle is off or no client id is set — the listener is cheap either way and
 * stays installed so switching the toggle on needs no restart.
 */
export function initCloudSync(): void {
  if (watching) return;
  watching = true;
  kv.onAnyWrite((key) => {
    if (isExcluded(key)) return;
    if (!settings().auto || !settings().clientId.trim()) return;
    dirty = true;
    if (!connected()) return; // no Google flow until the user connects
    schedule();
  });
}
