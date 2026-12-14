"use client";

import type { ReactNode } from "react";

// SVG pieces shared by the Newton–Euler widgets. Coordinates are screen pixels
// (y down); callers convert from metres. Colours are CSS variables (design tokens).

/** A straight arrow from (x1, y1) to (x2, y2); nothing is drawn if it is shorter than 2 px. */
export function Arrow({
  x1,
  y1,
  x2,
  y2,
  color,
  width = 2.5,
  dashed = false,
  head = 9,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width?: number;
  dashed?: boolean;
  head?: number;
}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2) return null;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = Math.min(head, len * 0.6);
  // stop the shaft at the base of the head so a thick line does not poke through it
  const bx = x2 - h * 0.8 * Math.cos(a), by = y2 - h * 0.8 * Math.sin(a);
  const p1 = `${x2 - h * Math.cos(a - 0.42)},${y2 - h * Math.sin(a - 0.42)}`;
  const p2 = `${x2 - h * Math.cos(a + 0.42)},${y2 - h * Math.sin(a + 0.42)}`;
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={bx}
        y2={by}
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dashed ? "6 4" : undefined}
        strokeLinecap="round"
      />
      <polygon points={`${x2},${y2} ${p1} ${p2}`} fill={color} />
    </g>
  );
}

/**
 * A moment about (cx, cy): an arc whose sweep grows with |value| / ref, counter-clockwise
 * on screen for a positive (out-of-page) moment.
 */
export function MomentArc({
  cx,
  cy,
  value,
  refValue,
  radius,
  color,
  dashed = false,
  start = -0.5,
}: {
  cx: number;
  cy: number;
  value: number;
  refValue: number;
  radius: number;
  color: string;
  dashed?: boolean;
  /** start angle, radians, measured counter-clockwise from +x */
  start?: number;
}) {
  const mag = Math.min(1, Math.abs(value) / refValue);
  if (mag < 0.02) return null;
  const sign = value > 0 ? 1 : -1;
  const sweep = 0.4 + mag * 1.35 * Math.PI;
  const at = (t: number) => [cx + radius * Math.cos(t), cy - radius * Math.sin(t)] as const;
  const N = 36;
  const pts = Array.from({ length: N + 1 }, (_, i) => at(start + (sign * sweep * i) / N));
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  const end = start + sign * sweep;
  const [ex, ey] = at(end);
  // tangent direction of travel on screen
  const tx = -Math.sin(end) * sign, ty = -Math.cos(end) * sign;
  const ta = Math.atan2(ty, tx);
  const h = 8;
  const p1 = `${ex - h * Math.cos(ta - 0.45)},${ey - h * Math.sin(ta - 0.45)}`;
  const p2 = `${ex - h * Math.cos(ta + 0.45)},${ey - h * Math.sin(ta + 0.45)}`;
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={2.2} strokeDasharray={dashed ? "5 4" : undefined} />
      <polygon points={`${ex},${ey} ${p1} ${p2}`} fill={color} />
    </g>
  );
}

/** A symbol with a subscript, e.g. Sym("f", "i+1") → f_{i+1}; `pre` goes before it (a sign). */
export function Sym({
  x,
  y,
  base,
  sub,
  pre,
  color,
  anchor = "start",
  size = 13,
  weight = 600,
}: {
  x: number;
  y: number;
  base: string;
  sub?: string;
  pre?: string;
  color: string;
  anchor?: "start" | "middle" | "end";
  size?: number;
  weight?: number;
}) {
  return (
    <text x={x} y={y} fill={color} fontSize={size} fontWeight={weight} textAnchor={anchor} fontStyle="italic">
      {pre && <tspan fontStyle="normal">{pre}</tspan>}
      <tspan>{base}</tspan>
      {sub && (
        <tspan dy={size * 0.3} fontSize={size * 0.75}>
          {sub}
        </tspan>
      )}
    </text>
  );
}

/** A labelled range input showing its current value. */
export function Slider({
  label,
  ariaLabel,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: ReactNode;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="w-12 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
        aria-label={ariaLabel}
        aria-valuetext={display}
      />
      <span className="w-[4.75rem] shrink-0 text-right tabular-nums text-foreground">{display}</span>
    </label>
  );
}

export const buttonClass =
  "rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-2";

export const toggleClass = (on: boolean) =>
  `rounded-md border px-2.5 py-1 text-xs font-medium ${
    on ? "border-accent bg-accent-weak text-accent" : "border-border bg-surface text-foreground hover:bg-surface-2"
  }`;

/** Format a number for readouts, without "-0.00". */
export const fmt = (v: number, digits = 2) => (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toFixed(digits);
