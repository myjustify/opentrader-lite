/*
 * Settings > Cloud backup — the Google Drive copy of this browser's settings.
 *
 * Two buttons and a switch, because the feature is a safety net, not a sync
 * engine: Back up now writes the drive file, Restore replaces local state with
 * it (two clicks, then a reload), and the switch lets it save by itself after
 * a change. The panel never restores on its own — a background job that
 * overwrote local settings with an older file would be worse than no backup.
 *
 * The client id is the user's own: this build ships no credentials, and a
 * browser page cannot keep a secret anyway. Creating one is four clicks in
 * Google Cloud (Enable Drive API → OAuth consent → Web application → add this
 * origin); the hint under the field says exactly that.
 */
import { createSignal, onMount, Show } from "solid-js";
import { CheckField } from "../../../components/form";
import { translate, translateWith } from "../../../i18n/translator";
import {
  backupNow,
  cloudBusy,
  cloudConnected,
  cloudError,
  cloudNote,
  cloudSettings,
  cloudState,
  connectAccount,
  disconnectAccount,
  localSize,
  saveCloudSettings,
  snapshotNow,
} from "../../../data/cloud/sync";
import { preloadGoogleSignIn } from "../../../data/cloud/drive";
import { Section } from "./parts";
import { CloudBackupsDialog } from "./CloudBackupsDialog";

/** A stored time, or "never" — the two states the panel distinguishes. */
function when(at: number | null): string {
  return at ? new Date(at).toLocaleString() : translate("never");
}

function size(bytes: number | null): string {
  if (bytes === null) return "—";
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

export function CloudTab() {
  const [clientId, setClientId] = createSignal(cloudSettings().clientId);
  /** The backup-list dialog is open. */
  const [showList, setShowList] = createSignal(false);
  onMount(() => {
    // Ahead of the click: a popup opened after a network wait gets blocked.
    preloadGoogleSignIn();
  });


  const local = () => localSize();

  return (
    <div class="app-settings-cloud">
      <Section label="GOOGLE DRIVE">
        <label class="app-settings-field">
          <span class="app-settings-field-label">OAuth client id</span>
          <input
            class="app-settings-input"
            type="text"
            spellcheck={false}
            placeholder="000000000000-xxxxxxxx.apps.googleusercontent.com"
            value={clientId()}
            onInput={(e) => setClientId(e.currentTarget.value)}
            onChange={() => saveCloudSettings({ clientId: clientId().trim() })}
          />
        </label>
        <div class="app-settings-field">
          <span class="app-settings-field-label">
            {translateWith(
              "Create a “Web application” OAuth client id in Google Cloud, enable the Drive API, and add {0} to its authorized JavaScript origins. The backup sits in the app's hidden Drive folder; no other file of the account is readable.",
              location.origin,
            )}
          </span>
          <Show
            when={cloudConnected()}
            fallback={
              <button
                type="button"
                class="app-settings-btn"
                disabled={cloudBusy() || !clientId().trim()}
                onClick={() => void connectAccount(clientId())}
              >
                {cloudBusy() ? translate("Connecting…") : translate("Connect to Google Drive")}
              </button>
            }
          >
            <button
              type="button"
              class="app-settings-btn"
              onClick={() => {
                disconnectAccount();
                setShowList(false);
              }}
            >
              {translate("Disconnect")}
            </button>
          </Show>
        </div>
      </Section>

      <Section label="BACKUP">
        <div class="app-settings-field">
          <span class="app-settings-field-label">
            {translateWith(
              "This browser holds {0} settings ({1}): favorite indicators, scripts, layouts, alerts and preferences.",
              local()?.entries ?? 0,
              size(local()?.bytes ?? null),
            )}
          </span>
          <span class="app-settings-field-label">
            {translateWith("Last save {0} · last restore {1}", when(cloudState().lastBackupAt), when(cloudState().lastRestoreAt))}
          </span>
        </div>
        <div class="app-settings-field">
          <button
            type="button"
            class="app-settings-btn"
            disabled={cloudBusy() || !cloudSettings().clientId.trim()}
            onClick={() => void backupNow()}
          >
            {cloudBusy() ? translate("Working…") : translate("Back up now")}
          </button>
          <button
            type="button"
            class="app-settings-btn"
            disabled={cloudBusy() || !cloudConnected()}
            onClick={() => void snapshotNow()}
          >
            {translate("Save snapshot")}
          </button>
          <span class="app-settings-field-label">
            {translateWith(
              "“Back up now” overwrites the current backup; “Save snapshot” writes a separate copy. Restoring replaces every setting in this browser with the file's, then reloads the page.",
            )}
          </span>
        </div>
        <div class="app-settings-field">
          <button
            type="button"
            class="app-settings-btn"
            disabled={cloudBusy() || !cloudConnected()}
            onClick={() => setShowList(true)}
          >
            {translate("Restore from cloud")}
          </button>
          <span class="app-settings-field-label">
            {translate("Restoring replaces every setting in this browser with the file's, then reloads the page.")}
          </span>
        </div>
        <Show when={showList()}>
          <CloudBackupsDialog onClose={() => setShowList(false)} />
        </Show>
        <CheckField
          variant="settings"
          label="Save automatically after a change (at most every 5 minutes)"
          checked={cloudSettings().auto}
          onChange={(v) => saveCloudSettings({ auto: v })}
        />
      </Section>

      <Show when={cloudError()}>
        <div class="app-settings-field">
          <span class="app-settings-field-error">{cloudError()}</span>
        </div>
      </Show>
      <Show when={cloudNote()}>
        <div class="app-settings-field">
          <span class="app-settings-field-label">{cloudNote()}</span>
        </div>
      </Show>
    </div>
  );
}
