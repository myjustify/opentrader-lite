import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gis = vi.hoisted(() => ({ requests: 0, prompt: undefined as string | undefined }));

/** Just enough of Google Identity Services to hand out a one-hour token. */
function stubGis() {
  const oauth2 = {
    initTokenClient(config: { callback: (r: { access_token?: string; expires_in?: number }) => void }) {
      return {
        requestAccessToken(overrides?: { prompt?: string }) {
          gis.requests++;
          gis.prompt = overrides?.prompt;
          config.callback({ access_token: "token-1", expires_in: 3600 });
        },
      };
    },
  };
  vi.stubGlobal("window", { google: { accounts: { oauth2 } } });
}

import { connect, connected, disconnect, DriveAuthError, hasLiveToken, listBackups } from "../drive";

describe("Google session expiry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    gis.requests = 0;
    gis.prompt = undefined;
    stubGis();
    disconnect();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("drops the session a minute before the token expires, without asking Google again", async () => {
    await connect("client-id");
    expect(connected()).toBe(true);
    expect(gis.requests).toBe(1);

    // 59m 01s in: the token still has more than the safety margin left.
    vi.advanceTimersByTime(3_539_000);
    expect(connected()).toBe(true);

    // A minute before expiry the timer clears it: a background save checking
    // this sees no session and stays put instead of triggering a silent
    // refresh (which Google answers with a sign-in window).
    vi.advanceTimersByTime(1_000);
    expect(connected()).toBe(false);
    expect(hasLiveToken()).toBe(false);
    expect(gis.requests).toBe(1);
  });

  it("disconnect clears the expiry timer", async () => {
    await connect("client-id");
    disconnect();
    expect(connected()).toBe(false);
    vi.advanceTimersByTime(3_600_000);
    expect(connected()).toBe(false);
    expect(gis.requests).toBe(1);
  });

  it("reconnecting after expiry asks Google once more, interactively", async () => {
    await connect("client-id");
    vi.advanceTimersByTime(3_540_000);
    expect(connected()).toBe(false);

    await connect("client-id");
    expect(connected()).toBe(true);
    expect(gis.requests).toBe(2);
    expect(gis.prompt).toBe("select_account");
  });

  it("an expired session fails a Drive call without asking Google for a token", async () => {
    await connect("client-id");
    vi.advanceTimersByTime(3_600_000);
    expect(connected()).toBe(false);

    // Whatever called this (a button, a background path) gets an error to
    // show — never a silent token request that GIS turns into a sign-in popup.
    await expect(listBackups("client-id")).rejects.toBeInstanceOf(DriveAuthError);
    expect(gis.requests).toBe(1);
  });
});
