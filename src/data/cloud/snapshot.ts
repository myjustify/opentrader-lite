/*
 * Snapshot — the slice of local state that travels to Google Drive.
 *
 * Everything the app persists lives under `ot:` in localStorage (indicator
 * favorites, OakScript scripts, layouts, alerts, watchlists, preferences), so a
 * backup is that namespace, verbatim: the values are already JSON strings and
 * are stored as they are, never re-encoded. Parsing one back is the only place
 * that validates anything, and it only checks the envelope — a value the app
 * cannot read is the app's own problem, not the backup's.
 *
 * Left out on purpose (see EXCLUDED): this feature's own keys (a client id and
 * sync state that belong to *this* browser), the Community session token and
 * the analytics id (credentials and device identity must not move between
 * machines), and the per-window coordination keys, which only mean something
 * inside one running browser.
 */
/** Marks a file as ours; a Drive folder shared with other files stays readable. */
export const BACKUP_FORMAT = "opentrader-lite/settings";
/** Bumped when the envelope changes shape; a newer file is refused, not guessed at. */
export const BACKUP_SCHEMA = 1;

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  schema: number;
  /** When the browser wrote it (ms). The Drive file also carries its own mtime. */
  savedAt: number;
  /** The origin it came from — restoring it elsewhere is allowed, but shown. */
  origin: string;
  /** `ot:` key → its stored JSON string, exactly as localStorage holds it. */
  keys: Record<string, string>;
};

/** Prefixes/keys that stay on this machine. */
const EXCLUDED: RegExp[] = [
  /^ot:cloud:/, // this feature's settings and sync state
  /^ot:community:token$/, // a session credential
  /^ot:analytics-id$/, // device identity: restoring it would merge two machines
  /^ot:active-tab:/, // per-window coordination (window-bridge.ts)
  /^ot:detach:/,
  /^ot:closed-stack$/,
  /^ot:_migrated:v1$/, // the desktop store migration sentinel
];

/** True when the key must not leave this browser. */
export function isExcluded(key: string): boolean {
  return EXCLUDED.some((re) => re.test(key));
}

/** The keys of `storage` that belong in a backup, in storage order. */
export function backupKeys(storage: Pick<Storage, "length" | "key">): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && key.startsWith("ot:") && !isExcluded(key)) keys.push(key);
  }
  return keys;
}

/** Every `ot:` entry of `storage`, minus the excluded ones. `origin` is recorded,
 *  not enforced: restoring on another host is allowed, the panel just says so. */
export function collectBackup(storage: Storage, origin: string, now = Date.now()): BackupFile {
  const keys: Record<string, string> = {};
  for (const key of backupKeys(storage)) {
    const value = storage.getItem(key);
    if (value !== null) keys[key] = value;
  }
  return { format: BACKUP_FORMAT, schema: BACKUP_SCHEMA, savedAt: now, origin, keys };
}

/** Bytes a backup takes as JSON on the wire (UTF-8, so `length` is a close enough estimate). */
export function backupBytes(backup: BackupFile): number {
  return JSON.stringify(backup).length;
}

export function backupEntryCount(backup: BackupFile): number {
  return Object.keys(backup.keys).length;
}

/** Parse a downloaded file; throws a reason the settings panel can show. */
export function parseBackup(raw: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("The backup file is not valid JSON.");
  }
  const file = parsed as Partial<BackupFile> | null;
  if (!file || typeof file !== "object") throw new Error("The backup file is empty.");
  if (file.format !== BACKUP_FORMAT) throw new Error("That file is not an OpenTrader backup.");
  if (typeof file.schema !== "number" || file.schema > BACKUP_SCHEMA) {
    throw new Error("The backup was written by a newer version of this app.");
  }
  const keys = file.keys;
  if (!keys || typeof keys !== "object" || Array.isArray(keys)) throw new Error("The backup has no settings in it.");
  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(keys as Record<string, unknown>)) {
    // Only `ot:` keys, only strings: a hand-edited file cannot drop odd keys into the app.
    if (!key.startsWith("ot:") || typeof value !== "string") continue;
    if (isExcluded(key)) continue;
    entries[key] = value;
  }
  if (Object.keys(entries).length === 0) throw new Error("The backup has no settings in it.");
  return {
    format: BACKUP_FORMAT,
    schema: file.schema,
    savedAt: typeof file.savedAt === "number" ? file.savedAt : 0,
    origin: typeof file.origin === "string" ? file.origin : "",
    keys: entries,
  };
}

/** Write a backup's entries into `storage`; how many were written. */
export function applyBackup(backup: BackupFile, storage: Storage): number {
  let written = 0;
  for (const [key, value] of Object.entries(backup.keys)) {
    try {
      storage.setItem(key, value);
      written++;
    } catch {
      // Quota: keep going, the caller reports what landed.
    }
  }
  return written;
}
