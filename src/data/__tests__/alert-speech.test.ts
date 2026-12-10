import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ volume: 80, spoken: [] as { text: string; lang: string; volume: number }[], cancelled: 0 }));

vi.mock("../alert-settings", () => ({ alertSettings: { volume: () => mocks.volume } }));

class FakeUtterance {
  text: string;
  lang = "";
  volume = 1;
  rate = 1;
  pitch = 1;
  constructor(text: string) { this.text = text; }
}

function install(available: boolean) {
  const synth = available
    ? {
        speak: (u: FakeUtterance) => mocks.spoken.push({ text: u.text, lang: u.lang, volume: u.volume }),
        cancel: () => { mocks.cancelled++; },
      }
    : undefined;
  vi.stubGlobal("window", available
    ? { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance }
    : {});
}

import { speakAlert, speechAvailable, speechLang, stopAlertSpeech } from "../alert-speech";

beforeEach(() => { mocks.spoken.length = 0; mocks.cancelled = 0; });
afterEach(() => vi.unstubAllGlobals());

describe("alert speech", () => {
  it("detects the API and degrades quietly without it", () => {
    install(true);
    expect(speechAvailable()).toBe(true);
    install(false);
    expect(speechAvailable()).toBe(false);
    expect(() => speakAlert("BTC crossed 100")).not.toThrow();
    expect(mocks.spoken).toHaveLength(0);
  });

  it("picks the voice language from the text", () => {
    expect(speechLang("BTCUSDT crossed 100")).toBe("en-US");
    expect(speechLang("价格突破 100")).toBe("zh-CN");
    expect(speechLang("AAPL 上涨 5%")).toBe("zh-CN");
  });

  it("speaks the message at the configured volume", () => {
    install(true);
    mocks.volume = 80;
    speakAlert("  BTC crossed 100  ");
    expect(mocks.spoken).toEqual([{ text: "BTC crossed 100", lang: "en-US", volume: 0.8 }]);
  });

  it("clamps volume, skips empty text, and stops queued speech", () => {
    install(true);
    mocks.volume = 150;
    speakAlert("hi");
    expect(mocks.spoken[0].volume).toBe(1);
    speakAlert("   ");
    expect(mocks.spoken).toHaveLength(1);
    stopAlertSpeech();
    // speakAlert clears the stale queue before each speak (1) plus the explicit stop (1).
    expect(mocks.cancelled).toBe(2);
  });
});
