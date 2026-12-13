import { describe, expect, test } from "vitest";
import { channelPath, channelStats, pushSample, trackRange, type Sample } from "./recorder";

const at = (t: number, ...v: number[]): Sample => ({ t, v });

describe("pushSample", () => {
  test("keeps everything inside the window", () => {
    let b: Sample[] = [];
    for (let t = 0; t <= 5; t++) b = pushSample(b, at(t, t), 10);
    expect(b.map((s) => s.t)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("drops old samples but keeps the last one before the window", () => {
    let b: Sample[] = [];
    for (let t = 0; t <= 14; t++) b = pushSample(b, at(t, t), 10);
    // window starts at 4; sample 3 stays so the line reaches the left edge
    expect(b.map((s) => s.t)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  });

  test("a long gap leaves only the previous and the new sample", () => {
    const b = pushSample([at(0, 1), at(1, 2)], at(30, 3), 10);
    expect(b.map((s) => s.t)).toEqual([1, 30]);
  });

  test("does not modify its input", () => {
    const b = [at(0, 1)];
    pushSample(b, at(1, 2));
    expect(b).toHaveLength(1);
  });
});

describe("trackRange", () => {
  const buf = [at(0, -30, 5), at(1, 50, 6), at(2, 10, 7)];

  test("spans the chosen channels, padded", () => {
    // channel 0: −30..50, span 80, pad 8% = 6.4
    const [lo, hi] = trackRange(buf, [0], 1);
    expect(lo).toBeCloseTo(-36.4, 12);
    expect(hi).toBeCloseTo(56.4, 12);
  });

  test("widens a flat channel to the minimum span around its centre", () => {
    // channel 1: 5..7 (span 2) → 6 ± 10, then ±1.6 of padding
    const [lo, hi] = trackRange(buf, [1], 20);
    expect(lo).toBeCloseTo(-5.6, 12);
    expect(hi).toBeCloseTo(17.6, 12);
  });

  test("covers several channels at once", () => {
    const [lo, hi] = trackRange(buf, [0, 1], 1, 0);
    expect([lo, hi]).toEqual([-30, 50]);
  });

  test("an empty buffer gives the minimum span around zero", () => {
    expect(trackRange([], [0], 4, 0)).toEqual([-2, 2]);
  });
});

describe("channelStats", () => {
  test("min, max and latest value", () => {
    expect(channelStats([at(0, 3), at(1, -2), at(2, 1)], 0)).toEqual({ min: -2, max: 3, last: 1 });
  });
  test("null when empty", () => {
    expect(channelStats([], 0)).toBeNull();
  });
});

describe("channelPath", () => {
  test("maps time to x (now at the right) and value to y (range top at 0)", () => {
    const buf = [at(0, 0), at(5, 10), at(10, 5)];
    // window 10 s ending at t = 10, width 1000, height 100, range 0..10
    expect(channelPath(buf, 0, 10, [0, 10], 1000, 100, 10)).toBe("M0 100 L500 0 L1000 50");
  });

  test("a sample before the window lands left of the box", () => {
    expect(channelPath([at(-1, 0), at(10, 0)], 0, 10, [-1, 1], 1000, 100, 10)).toBe("M-100 50 L1000 50");
  });

  test("empty buffer gives an empty path", () => {
    expect(channelPath([], 0, 0, [0, 1], 10, 10)).toBe("");
  });
});
