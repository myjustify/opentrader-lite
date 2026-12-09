/*
 * The arithmetic between "an interval the user picked" and "a kline interval
 * Binance actually serves".
 *
 * Binance's minute grid is fixed (1, 3, 5, 15, 30, 60, 120, 240, 360, 480, 720).
 * Everything else the interface offers — 2m, 45m, 3h, 90m, a whole day of
 * minutes — has to be fetched as the finest grid that divides it and merged in
 * the page. That merge is `bucketBars`, and getting it wrong does not throw: it
 * draws a chart that looks entirely plausible and is simply false. So it is
 * pinned here.
 */
import { describe, expect, it } from "vitest";
import { NATIVE_MINUTES, minuteInterval } from "../backend/binance";
import { bucketBars } from "../backend/index";

const bar = (time: number, o: number, h: number, l: number, c: number, v: number) => ({
  time,
  open: o,
  high: h,
  low: l,
  close: c,
  volume: v,
});

describe("minuteInterval", () => {
  it("asks for the native grid as it is, with nothing to merge", () => {
    for (const m of NATIVE_MINUTES) {
      expect(minuteInterval(m).bucket, `${m}m is native`).toBe(m);
    }
    expect(minuteInterval(1)).toEqual({ interval: "1m", bucket: 1 });
    expect(minuteInterval(5)).toEqual({ interval: "5m", bucket: 5 });
    expect(minuteInterval(60)).toEqual({ interval: "1h", bucket: 60 });
    expect(minuteInterval(240)).toEqual({ interval: "4h", bucket: 240 });
    expect(minuteInterval(720)).toEqual({ interval: "12h", bucket: 720 });
  });

  it("steps down to the finest native grid that divides a size Binance has none for", () => {
    // 2m: only 1m divides it.
    expect(minuteInterval(2)).toEqual({ interval: "1m", bucket: 1 });
    // 45m: 15 divides it, 30 does not — the largest divisor wins, not the nearest.
    expect(minuteInterval(45)).toEqual({ interval: "15m", bucket: 15 });
    // 90m: 30 divides it; 60 does not, even though it is closer.
    expect(minuteInterval(90)).toEqual({ interval: "30m", bucket: 30 });
    // 3h (180m): Binance has no 180, so three 1h bars become one.
    expect(minuteInterval(180)).toEqual({ interval: "1h", bucket: 60 });
    // 1440m (a day of minutes): twelve 2h bars, the finest that divides it.
    expect(minuteInterval(1440)).toEqual({ interval: "12h", bucket: 720 });
  });

  it("never asks for a base larger than the size wanted", () => {
    for (const m of [2, 7, 45, 90, 180, 1440]) {
      const { bucket } = minuteInterval(m);
      expect(bucket, `${m}m`).toBeLessThanOrEqual(m);
      expect(m % bucket, `${m}m / ${bucket}m leaves no remainder`).toBe(0);
    }
  });
});

describe("bucketBars", () => {
  it("leaves bars alone when the step is one second or less", () => {
    const bars = [bar(0, 1, 2, 0.5, 1.5, 10)];
    expect(bucketBars(bars, 1)).toBe(bars);
  });

  it("merges a bucket: first open, last close, widest range, summed volume", () => {
    const hour = 3_600;
    const bars = [
      bar(0, 100, 110, 95, 105, 1),
      bar(hour, 105, 130, 104, 128, 2),
      bar(2 * hour, 128, 129, 90, 92, 3),
      // Next bucket: 3h from the epoch is 10_800 s.
      bar(3 * hour, 92, 95, 91, 94, 4),
    ];
    expect(bucketBars(bars, 3 * hour)).toEqual([
      { time: 0, open: 100, high: 130, low: 90, close: 92, volume: 6 },
      { time: 10_800, open: 92, high: 95, low: 91, close: 94, volume: 4 },
    ]);
  });

  it("stamps a bucket on the epoch grid, not on the first bar in it", () => {
    // 15m buckets: a 1m bar at 07:07 belongs to the 07:00 bucket.
    const t = Date.UTC(2026, 11, 9, 7, 7) / 1000;
    const out = bucketBars([bar(t, 1, 2, 1, 2, 1)], 15 * 60);
    expect(out[0].time).toBe(Date.UTC(2026, 11, 9, 7, 0) / 1000);
  });

  it("does not let a bar leak into the neighbouring bucket", () => {
    const out = bucketBars([bar(0, 1, 1, 1, 1, 1), bar(900, 2, 2, 2, 2, 2)], 900);
    expect(out.map((b) => b.time)).toEqual([0, 900]);
  });

  it("keeps the last close even when it is not the extreme", () => {
    const out = bucketBars([bar(0, 10, 20, 5, 15, 1), bar(60, 15, 16, 14, 14, 1)], 300);
    expect(out[0]).toMatchObject({ open: 10, close: 14, high: 20, low: 5 });
  });
});
