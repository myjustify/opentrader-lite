/*
 * CloudBackupsDialog: the backup files in the Drive app folder, one row each,
 * restore or delete per row. Opened by "Restore from cloud" in Settings >
 * Cloud backup; restoring reloads the page (every store reads its keys at
 * import time, so nothing else can pick the new values up).
 */
import { createSignal, For, onMount, Show } from "solid-js";
import { Dialog } from "../../../components/Dialog";
import { translate, translateWith } from "../../../i18n/translator";
import { cloudBusy, deleteRemote, remoteBackups, restoreFile, type RemoteBackup } from "../../../data/cloud/sync";
import { ConfirmButton } from "./parts";

/** A stored time, or "never" — the two states a row distinguishes. */
function when(at: number | null): string {
  return at ? new Date(at).toLocaleString() : translate("never");
}

/** One row: file name, size and the moment Drive last touched it. */
function rowLabel(file: RemoteBackup): string {
  return translateWith("{0} · modified {1}", file.name ?? "opentrader-backup.json", when(file.modifiedTime ? Date.parse(file.modifiedTime) : null));
}

export function CloudBackupsDialog(props: { onClose: () => void }) {
  const [list, setList] = createSignal<RemoteBackup[] | null>(null);
  const [loading, setLoading] = createSignal(true);

  const refresh = async () => {
    setLoading(true);
    setList(await remoteBackups());
    setLoading(false);
  };
  onMount(() => void refresh());

  const restore = (file: RemoteBackup) => {
    void restoreFile(file.id).then((written) => {
      if (written > 0) location.reload();
      else void refresh();
    });
  };

  const remove = (file: RemoteBackup) => {
    void deleteRemote(file.id).then(() => void refresh());
  };

  return (
    <Dialog
      look="app-settings"
      title={translate("Backups in Drive")}
      onClose={props.onClose}
      layerClass="settings-backdrop"
      backdrop="close-self"
      inline
      class="app-settings-dialog cloud-backups-dialog"
      data-name="cloud-backups-dialog"
    >
      <div class="cloud-backups-body">
        <div class="app-settings-field">
          <span class="app-settings-field-label">
            {loading()
              ? translate("Checking Drive…")
              : list() && list()!.length > 0
                ? translateWith("{0} backup file(s) in Drive — pick one to restore, or delete it:", list()!.length)
                : translate("No backup in Drive yet.")}
          </span>
        </div>
        <Show when={!loading()}>
          <For each={list() ?? []}>
            {(file) => (
              <div class="app-settings-field cloud-backups-row">
                <span class="app-settings-field-label">{rowLabel(file)}</span>
                <ConfirmButton
                  label={translate("Restore this file")}
                  confirmLabel={translate("Replace local settings?")}
                  disabled={cloudBusy()}
                  onConfirm={() => restore(file)}
                />
                <ConfirmButton
                  label={translate("Delete")}
                  confirmLabel={translate("Delete from Drive?")}
                  disabled={cloudBusy()}
                  onConfirm={() => remove(file)}
                />
              </div>
            )}
          </For>
        </Show>
        <div class="app-settings-field">
          <button type="button" class="app-settings-btn" onClick={props.onClose}>
            {translate("Close")}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
