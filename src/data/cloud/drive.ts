/*
 * Google Drive — the storage behind Settings > Cloud backup.
 *
 * A browser page cannot hold a refresh token safely, so this is Google Identity
 * Services' token model: the user consents once per session in a Google popup,
 * the page gets a one-hour access token in memory, and nothing long-lived is
 * written to disk. When the token lapses the panel asks to connect again.
 *
 * Scope is `drive.appdata` — the app's own hidden folder. The file is invisible
 * in the user's Drive, other apps cannot read it, and this app cannot see
 * anything else in the account. That is the narrowest scope that still
 * survives a browser wipe, which is the whole point of the feature.
 *
 * The file is one JSON document (`opentrader-backup.json`), replaced in place:
 * Drive keeps 30 days of revisions, which is the undo for a bad restore.
 */
import { createSignal } from "solid-js";

const GIS_SRC = "https://accounts.google.com/gsi/client";
const SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const FILE_NAME = "opentrader-backup.json";
/** Any file the app wrote into the hidden folder matches this prefix. */
const FILE_PREFIX = "opentrader-backup";
const API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";

type TokenResponse = { access_token?: string; expires_in?: string | number; error?: string; error_description?: string };
type ErrorResponse = { type?: string; message?: string };
type TokenClient = { requestAccessToken: (overrides?: { prompt?: string }) => void };
type Oauth2 = {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: ErrorResponse) => void;
  }) => TokenClient;
};

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: Oauth2 } };
  }
}

/** The user has to act (consent, or a popup that the browser blocked). */
export class DriveAuthError extends Error {}
/** The Drive call itself failed; `status` is the HTTP code (0: no response). */
export class DriveError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type RemoteBackup = { id: string; name?: string; modifiedTime: string | null; size: number | null };

/** A live access token, kept in memory only. */
let session: { value: string; expiresAt: number } | null = null;
/** A token is only handed out while it has at least this much life left. */
const TOKEN_MARGIN_MS = 60_000;
/** Drops the token when it nears expiry, so `connected()` cannot stay true on a dead token. */
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * Whether a token is held, as a signal so the settings panel flips its
 * Connect/Disconnect button the moment the token arrives — a plain function
 * reads nothing reactive, and the panel would only update on a reload.
 */
const [connectedSig, setConnectedSig] = createSignal(false);
/** One token client per client id: GIS binds the callback at construction. */
const clients = new Map<string, TokenClient>();
let pending: { resolve: (t: TokenResponse) => void; reject: (e: Error) => void } | null = null;
let loading: Promise<void> | null = null;

/** True while a usable access token is held (not expired, not about to). */
export function connected(): boolean {
  return connectedSig() && hasLiveToken();
}

/**
 * A token that is still good for at least `marginMs` — synchronous, no network,
 * no GIS call. Background work (the automatic backup) checks this so it can
 * never fall back to a silent token refresh, which Google answers with a
 * sign-in popup once the session needs interaction.
 */
export function hasLiveToken(marginMs = TOKEN_MARGIN_MS): boolean {
  return session !== null && session.expiresAt > Date.now() + marginMs;
}

function clearSession(): void {
  if (expiryTimer !== null) {
    clearTimeout(expiryTimer);
    expiryTimer = null;
  }
  session = null;
  setConnectedSig(false);
}

export function disconnect(): void {
  clearSession();
}

/** Load the GIS script once; it is the only Google code this app pulls in. */
function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new DriveAuthError("Google's sign-in script could not be loaded (blocked, or offline)."));
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * Runs Google's token request. Only ever called from the user's Connect click:
 * the account chooser window needs that click's activation, and no background
 * path is allowed to open a window on its own.
 */
function requestToken(clientId: string): Promise<TokenResponse> {
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) throw new DriveAuthError("Google's sign-in script is not loaded.");
  let client = clients.get(clientId);
  if (!client) {
    client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (response) => {
        const p = pending;
        pending = null;
        if (!p) return;
        if (response.error || !response.access_token) p.reject(new DriveAuthError(response.error_description ?? "Google refused the request."));
        else p.resolve(response);
      },
      error_callback: (error) => {
        const p = pending;
        pending = null;
        // "popup_closed" / "interaction_required": the user must connect by hand.
        p?.reject(new DriveAuthError(error.message ?? (error.type === "popup_closed" ? "The Google window was closed." : "Google needs you to connect again.")));
      },
    });
    clients.set(clientId, client);
  }
  return new Promise<TokenResponse>((resolve, reject) => {
    pending = { resolve, reject };
    client.requestAccessToken({ prompt: "select_account" });
  });
}

/**
 * A usable access token. `interactive` is the user's Connect click and may
 * open Google's window. Otherwise the token must already be live: an expired
 * session throws instead of trying a silent refresh, because Google may
 * answer that with a sign-in window the user never asked for.
 */
async function accessToken(clientId: string, interactive: boolean): Promise<string> {
  if (session && hasLiveToken()) return session.value;
  if (!interactive) {
    clearSession();
    throw new DriveAuthError("The Google session expired: connect again.");
  }
  await loadGis();
  return keep(await requestToken(clientId));
}

function keep(response: TokenResponse): string {
  const seconds = Number(response.expires_in ?? 3600) || 3600;
  clearSession();
  session = { value: response.access_token as string, expiresAt: Date.now() + seconds * 1000 };
  // Flip to disconnected a minute before expiry (the same margin hasLiveToken
  // uses) so the panel offers Connect again and the automatic save stops
  // instead of asking Google for a token on its own.
  const msLeft = session.expiresAt - Date.now() - TOKEN_MARGIN_MS;
  expiryTimer = setTimeout(() => {
    expiryTimer = null;
    clearSession();
  }, Math.max(0, msLeft));
  setConnectedSig(true);
  return session.value;
}

/** Connects: opens Google's consent/account window. Resolves once a token is held. */
export async function connect(clientId: string): Promise<void> {
  if (!clientId.trim()) throw new DriveAuthError("Enter an OAuth client id first.");
  // Only wait for the script when it is not here yet: a popup opened after a
  // network wait can be blocked, and the click's activation is what allows it.
  if (!window.google?.accounts?.oauth2) await loadGis();
  await accessToken(clientId.trim(), true);
}

/** Loads Google's script ahead of the click (the settings panel does this on
 *  open), so Connect opens its window straight from the click. */
export function preloadGoogleSignIn(): void {
  void loadGis().catch(() => {
    // Offline or blocked: connect() reports it when the user tries.
  });
}

async function driveFetch(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}` } });
  } catch {
    throw new DriveError(0, "Google Drive is unreachable (offline, or blocked by the network).");
  }
  if (res.status === 401) {
    clearSession();
    throw new DriveAuthError("Google no longer accepts this session: connect again.");
  }
  return res;
}

async function failure(res: Response): Promise<DriveError> {
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  return new DriveError(res.status, body.error?.message ?? `Google Drive answered ${res.status}.`);
}

/** The backup file, or null when this account has none yet. */
export async function findBackup(clientId: string): Promise<RemoteBackup | null> {
  const token = await accessToken(clientId, false);
  const q = encodeURIComponent(`name = '${FILE_NAME}' and trashed = false`);
  const url = `${API}?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=1`;
  const res = await driveFetch(token, url);
  if (!res.ok) throw await failure(res);
  const body = (await res.json()) as { files?: { id: string; modifiedTime?: string; size?: string }[] };
  const file = body.files?.[0];
  return file ? { id: file.id, modifiedTime: file.modifiedTime ?? null, size: file.size ? Number(file.size) : null } : null;
}

/** Every backup file the app wrote into the hidden folder, newest first. */
export async function listBackups(clientId: string): Promise<RemoteBackup[]> {
  const token = await accessToken(clientId, false);
  const q = encodeURIComponent(`name contains '${FILE_PREFIX}' and trashed = false`);
  const url = `${API}?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=50`;
  const res = await driveFetch(token, url);
  if (!res.ok) throw await failure(res);
  const body = (await res.json()) as { files?: { id: string; name?: string; modifiedTime?: string; size?: string }[] };
  return (body.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime ?? null,
    size: f.size ? Number(f.size) : null,
  }));
}

/** Removes one backup file from the hidden folder. */
export async function deleteBackup(clientId: string, fileId: string): Promise<void> {
  const token = await accessToken(clientId, false);
  const res = await driveFetch(token, `${API}/${encodeURIComponent(fileId)}`, { method: "DELETE" });
  // 404: already gone — treat as success so the list can be cleaned up.
  if (!res.ok && res.status !== 404) throw await failure(res);
}

const BOUNDARY = "opentrader-backup-boundary";

function multipart(metadata: Record<string, unknown>, body: string): string {
  return [
    `--${BOUNDARY}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${BOUNDARY}`,
    "Content-Type: application/json",
    "",
    body,
    `--${BOUNDARY}--`,
    "",
  ].join("\r\n");
}

/** Create the file, or replace its content (Drive keeps the revisions). */
export async function uploadBackup(clientId: string, body: string, fileId: string | null, name = FILE_NAME): Promise<RemoteBackup> {
  const token = await accessToken(clientId, false);
  const url = fileId
    ? `${UPLOAD}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,modifiedTime,size`
    : `${UPLOAD}?uploadType=multipart&fields=id,modifiedTime,size`;
  const metadata = fileId ? { name } : { name, parents: ["appDataFolder"] };
  const res = await driveFetch(token, url, {
    method: fileId ? "PATCH" : "POST",
    headers: { "content-type": `multipart/related; boundary=${BOUNDARY}` },
    body: multipart(metadata, body),
  });
  if (!res.ok) throw await failure(res);
  const file = (await res.json()) as { id: string; modifiedTime?: string; size?: string };
  return { id: file.id, modifiedTime: file.modifiedTime ?? null, size: file.size ? Number(file.size) : null };
}

/** The file's text. */
export async function downloadBackup(clientId: string, fileId: string): Promise<string> {
  const token = await accessToken(clientId, false);
  const res = await driveFetch(token, `${API}/${encodeURIComponent(fileId)}?alt=media`);
  if (!res.ok) throw await failure(res);
  return res.text();
}
