/*
 * Alert speech — reads an alert's message aloud with the browser's Web Speech
 * API (speechSynthesis). No audio files, no dependencies: the message is
 * handed to the browser's own speech engine. Environments without the API
 * (some browsers, SSR, tests) degrade silently.
 *
 * The language follows the text: Chinese characters use zh-CN, anything else
 * en-US. Volume follows the alert settings; multiple fires queue up in the
 * browser and are read one after another.
 */
import { alertSettings } from "./alert-settings";

/** True when this environment can speak. */
export function speechAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

/** zh-CN when the text holds a CJK ideograph, en-US otherwise. */
export function speechLang(text: string): string {
  return /[\u3400-\u9fff]/.test(text) ? "zh-CN" : "en-US";
}

/** The installed voice matching `lang` (prefix match, "Google"/system voices first), or null. */
function voiceFor(lang: string): SpeechSynthesisVoice | null {
  if (typeof window.speechSynthesis.getVoices !== "function") return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const match = voices.filter((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
  return match.find((v) => /google/i.test(v.name)) ?? match.find((v) => v.localService) ?? match[0] ?? null;
}

/** Read `text` aloud. A missing engine, empty text or a failing utterance is a no-op. */
export function speakAlert(text: string): void {
  const content = text.trim();
  if (!content || !speechAvailable()) return;
  try {
    const u = new window.SpeechSynthesisUtterance(content);
    u.lang = speechLang(content);
    const voice = voiceFor(u.lang);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.volume = Math.max(0, Math.min(1, alertSettings.volume() / 100));
    u.rate = 1;
    u.pitch = 1;
    u.onerror = (e) => console.warn("[alerts] speech failed", e.error ?? e);
    // A stale queue (an engine wedged by a background-tab pause) would keep new
    // utterances silent: clear it first.
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* speech engine unavailable — other notifications still deliver */
  }
}

/** Stop the current and any queued speech. */
export function stopAlertSpeech(): void {
  if (!speechAvailable()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}
