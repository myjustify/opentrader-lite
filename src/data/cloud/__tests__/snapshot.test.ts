import { describe, expect, it } from "vitest";
import { applyBackup, backupEntryCount, backupKeys, collectBackup, isExcluded, parseBackup } from "../snapshot";

/** A Storage small enough to follow: what the app writes, nothing else. */
function fakeStorage(entries: Record<string, string>): Storage {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  } as unknown as Storage;
}

const LOCAL = {
  "ot:favorite-indicators": '["sma","rsi"]',
  "ot:oakscript:scripts": '[{"id":"a","name":"Divergence"}]',
  "ot:oakscript:script:a": '{"id":"a","name":"Divergence","source":"indicator(\\"x\\")"}',
  "ot:layouts": '[{"id":"l1"}]',
  "ot:theme": '"dark"',
  // Below: must not travel.
  "ot:community:token": "secret-token",
  "ot:analytics-id": "device-123",
  "ot:cloud:settings": '{"clientId":"x","auto":true}',
  "ot:cloud:state": '{"fileId":"f"}',
  "ot:active-tab:main": "w1",
  "ot:detach:w1": "1",
  "ot:closed-stack": "[]",
  "ot:_migrated:v1": "1",
  // Not ours.
  theme: "light",
};

describe("what a backup holds", () => {
  it("takes every ot: key except the ones tied to this browser", () => {
    const backup = collectBackup(fakeStorage(LOCAL), "http://localhost:1430", 1_000);
    expect(Object.keys(backup.keys).sort()).toEqual([
      "ot:favorite-indicators",
      "ot:layouts",
      "ot:oakscript:script:a",
      "ot:oakscript:scripts",
      "ot:theme",
    ]);
    expect(backup.format).toBe("opentrader-lite/settings");
    expect(backup.savedAt).toBe(1_000);
    expect(backup.origin).toBe("http://localhost:1430");
    expect(backupEntryCount(backup)).toBe(5);
  });

  it("keeps values verbatim — no re-encoding", () => {
    const backup = collectBackup(fakeStorage(LOCAL), "http://localhost:1430");
    expect(backup.keys["ot:oakscript:script:a"]).toBe(LOCAL["ot:oakscript:script:a"]);
    expect(backup.keys["ot:theme"]).toBe('"dark"');
  });

  it("explains each exclusion", () => {
    expect(isExcluded("ot:community:token")).toBe(true);
    expect(isExcluded("ot:analytics-id")).toBe(true);
    expect(isExcluded("ot:cloud:state")).toBe(true);
    expect(isExcluded("ot:active-tab:w2")).toBe(true);
    expect(isExcluded("ot:detach:w2")).toBe(true);
    expect(isExcluded("ot:closed-stack")).toBe(true);
    expect(isExcluded("ot:favorite-indicators")).toBe(false);
    expect(isExcluded("ot:cloudy")).toBe(false);
  });

  it("lists keys in storage order and ignores foreign ones", () => {
    const keys = backupKeys(fakeStorage({ "not-ot": "1", "ot:theme": "x" }));
    expect(keys).toEqual(["ot:theme"]);
  });
});

describe("reading a backup back", () => {
  const raw = JSON.stringify(collectBackup(fakeStorage(LOCAL), "http://localhost:1430", 1_700_000_000_000));

  it("round-trips the entries", () => {
    const parsed = parseBackup(raw);
    expect(parsed.savedAt).toBe(1_700_000_000_000);
    expect(Object.keys(parsed.keys)).toHaveLength(5);
    expect(parsed.keys["ot:favorite-indicators"]).toBe('["sma","rsi"]');
  });

  it("refuses a file that is not ours", () => {
    expect(() => parseBackup("{}")).toThrow(/not an OpenTrader backup/);
    expect(() => parseBackup("not json")).toThrow(/not valid JSON/);
    expect(() => parseBackup('{"format":"opentrader-lite/settings","schema":99,"keys":{"ot:theme":"\\"dark\\""}}')).toThrow(
      /newer version/,
    );
    expect(() => parseBackup('{"format":"opentrader-lite/settings","schema":1,"keys":{}}')).toThrow(/no settings/);
  });

  it("drops keys a hand-edited file should not be able to set", () => {
    const parsed = parseBackup(
      JSON.stringify({
        format: "opentrader-lite/settings",
        schema: 1,
        savedAt: 1,
        origin: "x",
        keys: {
          "ot:theme": '"light"',
          "ot:community:token": "planted",
          "ot:cloud:settings": "{}",
          "evil:key": "1",
          "ot:numbers": 42,
        },
      }),
    );
    expect(parsed.keys).toEqual({ "ot:theme": '"light"' });
  });

  it("writes the entries back and counts them", () => {
    const target = fakeStorage({});
    const written = applyBackup(parseBackup(raw), target);
    expect(written).toBe(5);
    expect(target.getItem("ot:favorite-indicators")).toBe('["sma","rsi"]');
  });
});
