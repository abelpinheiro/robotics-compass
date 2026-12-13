// Pure helpers behind the playground's time plot: a sliding window of samples,
// a y-range per track, per-channel statistics for the text alternative, and the
// SVG path of one channel. No React, no DOM, so they are unit-tested.

/** One recorded instant: time in seconds and the value of every channel. */
export interface Sample {
  t: number;
  v: readonly number[];
}

/** Seconds of history the plot keeps. */
export const WINDOW_S = 10;

/**
 * Append a sample and drop what fell out of the window, keeping the newest
 * sample older than the window so the line still enters from the left edge.
 * Returns a new array; the input is not modified.
 */
export function pushSample(buffer: readonly Sample[], sample: Sample, windowS = WINDOW_S): Sample[] {
  const out = [...buffer, sample];
  const start = sample.t - windowS;
  let firstInside = out.findIndex((s) => s.t >= start);
  if (firstInside < 0) firstInside = out.length - 1;
  return out.slice(Math.max(0, firstInside - 1));
}

/**
 * The y-range of a track: the min and max over the given channels, widened to
 * at least `minSpan` around its centre, then padded by `pad` of the span on
 * each side. An empty buffer gives a range of `minSpan` around zero.
 */
export function trackRange(
  buffer: readonly Sample[],
  channels: readonly number[],
  minSpan: number,
  pad = 0.08,
): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of buffer)
    for (const c of channels) {
      const v = s.v[c];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  if (lo > hi) {
    lo = 0;
    hi = 0;
  }
  if (hi - lo < minSpan) {
    const mid = (lo + hi) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  const p = (hi - lo) * pad;
  return [lo - p, hi + p];
}

/** Min, max and latest value of one channel over the buffer (null when empty). */
export function channelStats(
  buffer: readonly Sample[],
  channel: number,
): { min: number; max: number; last: number } | null {
  if (buffer.length === 0) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const s of buffer) {
    const v = s.v[channel];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max, last: buffer[buffer.length - 1].v[channel] };
}

/**
 * SVG path of one channel in a `width`×`height` box: time `now` sits at the
 * right edge and `now − windowS` at the left; `range` maps to bottom..top.
 */
export function channelPath(
  buffer: readonly Sample[],
  channel: number,
  now: number,
  range: readonly [number, number],
  width: number,
  height: number,
  windowS = WINDOW_S,
): string {
  const [lo, hi] = range;
  const span = hi - lo || 1;
  const r = (n: number) => Math.round(n * 100) / 100;
  return buffer
    .map((s, i) => {
      const x = width * (1 - (now - s.t) / windowS);
      const y = height * (1 - (s.v[channel] - lo) / span);
      return `${i === 0 ? "M" : "L"}${r(x)} ${r(y)}`;
    })
    .join(" ");
}
