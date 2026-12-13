"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { channelPath, channelStats, pushSample, trackRange, WINDOW_S, type Sample } from "./recorder";
import { playgroundStrings } from "./strings";

/** One stacked strip of the plot: some channels sharing a y-axis. */
export interface PlotTrack {
  id: string;
  label: string;
  /** indices into `values` */
  channels: number[];
  /** smallest y-span shown, so small wiggles are not blown up */
  minSpan: number;
  format: (v: number) => string;
  /** strip height, px */
  height: number;
}

// Series are told apart by colour and by dash pattern, so the plot reads
// without colour. Colours are theme tokens (Tailwind stroke utilities).
const STROKES = ["stroke-accent", "stroke-success", "stroke-danger", "stroke-warning", "stroke-foreground", "stroke-muted"];
const DASHES = [undefined, "6 4", "2 3", "8 3 2 3"];
const seriesStyle = (i: number) => ({ className: STROKES[i % STROKES.length], dash: DASHES[i % DASHES.length] });

const SAMPLE_MS = 50;
const VIEW_W = 1000;

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const reducedMotionNow = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Swatch({ i }: { i: number }) {
  const st = seriesStyle(i);
  return (
    <svg width="18" height="6" aria-hidden className="shrink-0">
      <line x1="0" y1="3" x2="18" y2="3" strokeWidth="2" strokeDasharray={st.dash} className={st.className} />
    </svg>
  );
}

/**
 * The always-present bottom plot: it samples `values` every 50 ms and shows the
 * last 10 s, one strip per track. Pause freezes the picture while recording
 * goes on. Once nothing has changed for a whole window the picture is flat and
 * stops redrawing. With reduced motion it redraws once a second.
 */
export function TimePlot({
  values,
  labels,
  tracks,
}: {
  values: readonly number[];
  /** a label per channel of `values` */
  labels: readonly string[];
  tracks: readonly PlotTrack[];
}) {
  const { locale } = useLocale();
  const s = playgroundStrings[locale].plot;
  const reduced = useSyncExternalStore(subscribeReducedMotion, reducedMotionNow, () => false);
  const [paused, setPaused] = useState(false);
  const [view, setView] = useState<{ buf: Sample[]; now: number }>({ buf: [], now: 0 });

  const latest = useRef(values);
  const buf = useRef<Sample[]>([]);
  const lastChange = useRef(0);
  const drawnIdle = useRef(false);

  useEffect(() => {
    const prev = latest.current;
    latest.current = values;
    if (prev.length !== values.length || prev.some((v, i) => v !== values[i])) {
      lastChange.current = performance.now() / 1000;
      drawnIdle.current = false;
    }
  }, [values]);

  useEffect(() => {
    let tick = 0;
    const id = window.setInterval(() => {
      const now = performance.now() / 1000;
      buf.current = pushSample(buf.current, { t: now, v: latest.current.slice() });
      tick++;
      if (paused) return;
      if (reduced && tick % Math.round(1000 / SAMPLE_MS) !== 0) return;
      const idle = now - lastChange.current > WINDOW_S + 0.5;
      if (idle && drawnIdle.current) return;
      drawnIdle.current = idle;
      setView({ buf: buf.current, now });
    }, SAMPLE_MS);
    return () => window.clearInterval(id);
  }, [paused, reduced]);

  const captionId = useId();
  const summary =
    view.buf.length === 0
      ? s.empty
      : s.summary(
          tracks
            .flatMap((t) =>
              t.channels.map((c) => {
                const st = channelStats(view.buf, c)!;
                return s.channel(labels[c], t.format(st.min), t.format(st.max), t.format(st.last));
              }),
            )
            .join(" "),
        );

  const tab = "rounded px-2.5 py-1 text-xs font-medium";
  return (
    <figure className="shrink-0 border-t border-border px-4 py-3" aria-label={s.label} aria-describedby={captionId}>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div role="group" aria-label={s.label} className="flex items-center gap-1 rounded-md border border-border p-0.5">
          <button type="button" aria-pressed className={`${tab} bg-accent text-background`}>
            {s.position}
          </button>
          <button type="button" disabled title={s.derivativesHint} className={`${tab} cursor-not-allowed text-faint`}>
            {s.velocity}
          </button>
          <button type="button" disabled title={s.derivativesHint} className={`${tab} cursor-not-allowed text-faint`}>
            {s.acceleration}
          </button>
        </div>
        <span className="text-xs text-faint">{s.derivativesHint}</span>
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
          className="ml-auto rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-2"
        >
          {paused ? s.resume : s.pause}
        </button>
      </div>

      <figcaption id={captionId} className="sr-only">{summary}</figcaption>

      <div aria-hidden className="space-y-2">
        {tracks.map((t) => {
          const range = trackRange(view.buf, t.channels, t.minSpan);
          const zeroY = range[0] < 0 && range[1] > 0 ? t.height * (range[1] / (range[1] - range[0])) : null;
          return (
            <div key={t.id} className="flex gap-2">
              <div className="flex w-20 shrink-0 flex-col justify-between font-mono text-[11px] tabular-nums text-faint">
                <span>{t.format(range[1])}</span>
                <span className="text-xs font-sans font-medium text-muted">{t.label}</span>
                <span>{t.format(range[0])}</span>
              </div>
              <div className="min-w-0 flex-1">
                <svg
                  viewBox={`0 0 ${VIEW_W} ${t.height}`}
                  preserveAspectRatio="none"
                  className="block w-full overflow-hidden rounded border border-border bg-surface"
                  style={{ height: t.height }}
                >
                  {[2, 4, 6, 8].map((sec) => (
                    <line key={sec} x1={(VIEW_W * sec) / WINDOW_S} x2={(VIEW_W * sec) / WINDOW_S} y1="0" y2={t.height} className="stroke-border" vectorEffect="non-scaling-stroke" />
                  ))}
                  {zeroY !== null && (
                    <line x1="0" x2={VIEW_W} y1={zeroY} y2={zeroY} className="stroke-border" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                  )}
                  {t.channels.map((c, k) => {
                    const st = seriesStyle(k);
                    return (
                      <path
                        key={c}
                        d={channelPath(view.buf, c, view.now, range, VIEW_W, t.height)}
                        fill="none"
                        strokeWidth="1.75"
                        strokeLinejoin="round"
                        strokeDasharray={st.dash}
                        vectorEffect="non-scaling-stroke"
                        className={st.className}
                      />
                    );
                  })}
                </svg>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                  {t.channels.map((c, k) => (
                    <span key={c} className="flex items-center gap-1">
                      <Swatch i={k} />
                      {labels[c]}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
        <div className="ml-[5.5rem] flex justify-between font-mono text-[11px] text-faint">
          <span>{s.seconds(-WINDOW_S)}</span>
          <span>{s.seconds(0)}</span>
        </div>
      </div>
    </figure>
  );
}
