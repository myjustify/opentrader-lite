/*
 * Settings > About: version, update status and notices.
 */
import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { buildInfo } from "../../../data/build-info";
import type { BuildInfo } from "../../../bindings";
import { COMMUNITY_ENABLED, COMMUNITY_URL } from "../../../data/community/api";
import { ECONOMIC_DATA_NOTICE, ECONOMIC_DATA_TERMS_URL } from "../../../data/economic-notice";
import { diagnosticsText } from "../../../data/diagnostics";
import { openLink } from "./io";
import { translateWith } from "../../../i18n/translator";

export function AboutTab() {
  const [info, setInfo] = createSignal<BuildInfo | null>(null);
  onMount(() => {
    void buildInfo().then(setInfo);
  });
  /** "2026-09-30" → "30/09/2026". */
  const date = (iso: string) => iso.split("-").reverse().join("/");
  return (
    <div class="app-settings-about">
      <div class="app-settings-about-app">OpenTrader</div>
      <Show when={info()}>
        {(i) => <div class="app-settings-about-version">{translateWith("Version {0} · {1}", i().version, date(i().buildDate))}</div>}
      </Show>
      <div class="app-settings-about-copyright">Copyright © 2026 OpenTrader</div>
      <ReportProblem version={info()?.version} />
      <Show when={COMMUNITY_ENABLED}>
        <SuggestLink />
      </Show>
      <EconomicDataNotice />
    </div>
  );
}

/** Notice and terms of the economic data source (its API terms of use). */
function EconomicDataNotice() {
  return (
    <div class="app-settings-about-notice">
      <div data-no-translate>{ECONOMIC_DATA_NOTICE}</div>
      <div>
        By using the economic series in OpenTrader you agree to the{" "}
        <a class="app-settings-about-link" href={ECONOMIC_DATA_TERMS_URL} onClick={(e) => { e.preventDefault(); openLink(ECONOMIC_DATA_TERMS_URL, "terms"); }}>
          FRED® API Terms of Use
        </a>
        .
      </div>
    </div>
  );
}

const NEW_BUG = "https://github.com/deepentropy/opentrader/issues/new?template=bug_report.yml";
/** GitHub reads a form field's value from the address; past this length it refuses the page. */
const MAX_URL = 7500;

/** A bug report with what a fix needs to reproduce it: the issue form opened with the diagnostic info filled in, or
 *  the info copied to paste (in an issue, or for a coding agent writing one: its get_diagnostics tool gives the same). */
function ReportProblem(props: { version?: string }) {
  const [copied, setCopied] = createSignal(false);
  let timer: number | undefined;
  onCleanup(() => window.clearTimeout(timer));
  const copy = () =>
    void diagnosticsText()
      .then((text) => navigator.clipboard.writeText(text))
      .then(() => {
        setCopied(true);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => setCopied(false), 2000);
      })
      .catch((e) => console.warn("[about] copy diagnostic info failed", e));
  const report = () =>
    void diagnosticsText().then((text) => {
      let url = `${NEW_BUG}&diagnostics=${encodeURIComponent(text)}`;
      if (props.version) url += `&version=${encodeURIComponent(props.version)}`;
      openLink(url.length > MAX_URL ? NEW_BUG : url, "bug report");
    });
  return (
    <div class="app-settings-about-report">
      <span class="app-settings-about-notice">Found a bug? The report opens with the diagnostic info of this window filled in: check it before posting.</span>
      <div class="app-settings-about-report-buttons">
        <button type="button" class="app-settings-btn" onClick={report}>
          Report a bug
        </button>
        <button type="button" class="app-settings-btn" onClick={copy}>
          {copied() ? "Copied" : "Copy diagnostic info"}
        </button>
      </div>
    </div>
  );
}

/** Members ask for features on the Community website, no GitHub account needed. */
function SuggestLink() {
  const url = `${COMMUNITY_URL}/suggestions`;
  return (
    <div class="app-settings-about-notice">
      <span>
        Missing something?{" "}
        <a
          class="app-settings-about-link"
          href={url}
          onClick={(e) => {
            e.preventDefault();
            openLink(url, "suggestions");
          }}
        >
          Suggest a feature
        </a>
      </span>
    </div>
  );
}
