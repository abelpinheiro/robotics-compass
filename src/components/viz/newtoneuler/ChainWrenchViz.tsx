"use client";

import { useState } from "react";
import { Viz2D } from "@/components/viz/Viz2D";
import { VizFrame } from "@/components/viz/VizFrame";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { Arrow, buttonClass, fmt, MomentArc, Slider, Sym, toggleClass } from "./svgParts";
import { chainSolve, DEFAULT_CHAIN } from "./wrenchMath";
import type { ChainSolution, Vec2 } from "./wrenchMath";
import { chainWrenchStrings } from "./wrenchStrings";
import type { ChainWrenchStrings } from "./wrenchStrings";

const G = 9.81;
const LINK_COLORS = ["var(--accent)", "var(--success)", "var(--warning)"];
const F_FULL = 30; // N drawn at 0.32 R (R: reach of the arm)
const MAX_LEN = 0.55; // × R
const TAU_REF = 40; // N·m for a full moment arc
const rad = (deg: number) => (deg * Math.PI) / 180;

interface Params {
  n: number;
  focus: number; // 0-based joint index
  gravity: boolean;
  q: number[]; // degrees
  qd: number[];
  qdd: number[];
}

// two links with these values are the worked example of the lesson
const INIT: Params = { n: 2, focus: 0, gravity: true, q: [30, 60, -45], qd: [1, 2, 0], qdd: [1, 1, 0] };

function Figure({ width, height, p, sol }: { width: number; height: number; p: Params; sol: ChainSolution }) {
  const R = DEFAULT_CHAIN.slice(0, p.n).reduce((sum, l) => sum + l.L, 0);
  const [x0, x1, y0, y1] = [-0.75 * R, 1.15 * R, -0.55 * R, 1.1 * R];
  const s = Math.min(width / (x1 - x0), height / (y1 - y0));
  const ox = (width - (x1 - x0) * s) / 2 - x0 * s;
  const oy = (height - (y1 - y0) * s) / 2 + y1 * s;
  const X = (x: number) => ox + x * s;
  const Y = (y: number) => oy - y * s;

  const k0 = (0.32 * R) / F_FULL;
  const len = (v: Vec2) => {
    const l = Math.hypot(...v) * k0;
    return l > MAX_LEN * R ? (k0 * MAX_LEN * R) / l : k0;
  };
  const end = (from: Vec2, v: Vec2, k: number): Vec2 => [from[0] + v[0] * k, from[1] + v[1] * k];
  const seg = (a: Vec2, b: Vec2, dx = 0, dy = 0) => ({ x1: X(a[0]) + dx, y1: Y(a[1]) + dy, x2: X(b[0]) + dx, y2: Y(b[1]) + dy });
  const label = (a: Vec2, b: Vec2, gap = 14) => {
    const dx = X(b[0]) - X(a[0]), dy = Y(b[1]) - Y(a[1]);
    const l = Math.hypot(dx, dy) || 1;
    return { x: X(b[0]) + (dx / l) * gap, y: Y(b[1]) + (dy / l) * gap + 4 };
  };

  const j = p.focus;
  const pj = sol.joints[j];
  // the inertial forces of link j and the links after it, head to tail from joint j
  const k = len(sol.f[j]);
  const chainArrows: { from: Vec2; to: Vec2; color: string }[] = [];
  for (let i = j; i < sol.F.length; i++) {
    const from = chainArrows.length ? chainArrows[chainArrows.length - 1].to : pj;
    chainArrows.push({ from, to: end(from, sol.F[i], k), color: LINK_COLORS[i] });
  }
  const fEnd = end(pj, sol.f[j], k);
  // draw the head-to-tail chain beside f_j (10 px to its left) so both stay visible
  const fl = Math.hypot(...sol.f[j]) || 1;
  const side = { dx: (10 * sol.f[j][1]) / fl, dy: (10 * sol.f[j][0]) / fl }; // ⟂ to (fx, −fy) on screen
  const fLabel = label(pj, fEnd);

  return (
    <svg width={width} height={height} aria-hidden="true" fontFamily="var(--font-sans)">
      {/* base */}
      <rect x={X(0) - 18} y={Y(0) + 8} width={36} height={6} rx={2} fill="var(--muted)" />

      {/* links */}
      {sol.coms.map((_, i) => (
        <line
          key={`l${i}`}
          {...seg(sol.joints[i], sol.joints[i + 1])}
          stroke={LINK_COLORS[i]}
          strokeOpacity={0.35}
          strokeWidth={10}
          strokeLinecap="round"
        />
      ))}

      {/* lever arms from the joint in focus to each centre of mass after it */}
      {sol.coms.slice(j).map((c, i) => (
        <line
          key={`r${i}`}
          {...seg(pj, c)}
          stroke={LINK_COLORS[j + i]}
          strokeWidth={1.6}
          strokeDasharray="2 4"
        />
      ))}

      {/* inertial force of each link at its centre of mass (faint before the joint in focus) */}
      {sol.F.map((F, i) => {
        const to = end(sol.coms[i], F, len(F));
        const at = label(sol.coms[i], to);
        return (
          <g key={`F${i}`} opacity={i < j ? 0.3 : 1}>
            <Arrow {...seg(sol.coms[i], to)} color={LINK_COLORS[i]} dashed />
            {Math.hypot(...F) > 0.5 && <Sym x={at.x} y={at.y} base="F" sub={String(i + 1)} color={LINK_COLORS[i]} anchor="middle" />}
          </g>
        );
      })}

      {/* the same forces, head to tail at joint j, and their sum f_j */}
      {chainArrows.map((a, i) => (
        <Arrow key={`h${i}`} {...seg(a.from, a.to, side.dx, side.dy)} color={a.color} width={1.8} head={7} />
      ))}
      <Arrow {...seg(pj, fEnd)} color="var(--danger)" width={3} />
      {Math.hypot(...sol.f[j]) > 0.5 && <Sym x={fLabel.x} y={fLabel.y} base="f" sub={String(j + 1)} color="var(--danger)" anchor="middle" />}

      {/* joint torques */}
      {sol.tau.map((t, i) => (
        <g key={`t${i}`} opacity={i === j ? 1 : 0.35}>
          <MomentArc
            cx={X(sol.joints[i][0])}
            cy={Y(sol.joints[i][1])}
            value={t}
            refValue={TAU_REF}
            radius={22}
            color="var(--foreground)"
            start={2.4}
          />
        </g>
      ))}

      {/* joints, centres of mass, tip */}
      {sol.coms.map((c, i) => (
        <circle key={`c${i}`} cx={X(c[0])} cy={Y(c[1])} r={4.5} fill={LINK_COLORS[i]} stroke="var(--background)" strokeWidth={1.5} />
      ))}
      {sol.joints.slice(0, p.n).map((q, i) => (
        <g key={`j${i}`}>
          <circle
            cx={X(q[0])}
            cy={Y(q[1])}
            r={i === j ? 8 : 6.5}
            fill="var(--background)"
            stroke="var(--foreground)"
            strokeWidth={i === j ? 2.6 : 1.8}
          />
          <Sym x={X(q[0]) - 30} y={Y(q[1]) - 22} base="τ" sub={String(i + 1)} color={i === j ? "var(--foreground)" : "var(--muted)"} anchor="end" size={12} />
        </g>
      ))}
      <circle cx={X(sol.joints[p.n][0])} cy={Y(sol.joints[p.n][1])} r={3.5} fill="var(--foreground)" />
    </svg>
  );
}

/** Diverging stacked bars: what each link adds to each joint torque. */
function Bars({ sol, focus, s }: { sol: ChainSolution; focus: number; s: ChainWrenchStrings }) {
  const n = sol.tau.length;
  const span = Math.max(
    1,
    ...sol.contrib.map((row) => Math.max(
      row.filter((v) => v > 0).reduce((a, b) => a + b, 0),
      -row.filter((v) => v < 0).reduce((a, b) => a + b, 0),
      Math.abs(row.reduce((a, b) => a + b, 0)),
    )),
  ) * 1.08;
  const pct = (v: number) => 50 + (v / span) * 50;

  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="font-semibold text-foreground">{s.bars}</span>
        {Array.from({ length: n }, (_, k) => (
          <span key={k} className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: LINK_COLORS[k] }} />
            {s.link} {k + 1}
          </span>
        ))}
      </div>
      {sol.contrib.map((row, j) => {
        // start of each segment: positives stack rightward from zero, negatives leftward
        const starts: number[] = [];
        for (let k = 0, pos = 0, neg = 0; k < row.length; k++) {
          const v = k < j ? 0 : row[k];
          starts.push(v > 0 ? pos : neg + v);
          if (v > 0) pos += v;
          else neg += v;
        }
        const total = sol.tau[j];
        return (
          <div key={j} className={`flex items-center gap-2 text-xs ${j === focus ? "font-semibold" : ""}`}>
            <span className="w-16 shrink-0 text-foreground">
              {s.joint} {j + 1}
            </span>
            <div className="relative h-5 min-w-0 flex-1 rounded-sm bg-surface-2">
              <div className="absolute inset-y-0 w-px bg-faint" style={{ left: "50%" }} />
              {row.map((v, k) => {
                if (k < j || Math.abs(v) < 1e-9) return null;
                const a = starts[k];
                return (
                  <div
                    key={k}
                    className="absolute inset-y-1 rounded-sm"
                    style={{ left: `${pct(a)}%`, width: `${(Math.abs(v) / span) * 50}%`, background: LINK_COLORS[k] }}
                  />
                );
              })}
              <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${pct(total)}%` }} />
            </div>
            <span className="w-20 shrink-0 text-right font-mono tabular-nums text-foreground">
              τ<sub>{j + 1}</sub> {fmt(total)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function ChainWrenchViz() {
  const { locale } = useLocale();
  const s = chainWrenchStrings[locale];
  const [p, setP] = useState<Params>(INIT);

  const links = DEFAULT_CHAIN.slice(0, p.n);
  const sol = chainSolve(
    links,
    { q: p.q.slice(0, p.n).map(rad), qd: p.qd.slice(0, p.n), qdd: p.qdd.slice(0, p.n) },
    p.gravity ? G : 0,
  );
  const j = p.focus;

  const setJoint = (key: "q" | "qd" | "qdd", i: number) => (v: number) =>
    setP((prev) => ({ ...prev, [key]: prev[key].map((x, k) => (k === i ? v : x)) }));
  const setN = (n: number) => setP((prev) => ({ ...prev, n, focus: Math.min(prev.focus, n - 1) }));

  const list = (xs: number[], d = 2) => xs.map((x) => fmt(x, d)).join(", ");
  const description = s.description({
    n: p.n,
    gravity: p.gravity,
    state: `θ = (${list(p.q.slice(0, p.n), 0)})°, θ̇ = (${list(p.qd.slice(0, p.n))}) rad/s, θ̈ = (${list(p.qdd.slice(0, p.n))}) rad/s²`,
    focus: j + 1,
    f: list(sol.f[j]),
    taus: sol.tau.map((t, i) => `τ${i + 1} = ${fmt(t)} N·m`).join(", "),
    split: sol.contrib
      .map((row, jj) => `τ${jj + 1}: ` + row.slice(jj).map((v, i) => `${s.link} ${jj + i + 1} ${fmt(v)}`).join(", "))
      .join("; "),
  });

  const fSum = sol.F.slice(j).map((_, i) => `F${toSub(j + i + 1)}`).join(" + ");

  return (
    <VizFrame
      title={s.title}
      caption={s.caption}
      textAlternative={description}
      controls={
        <div className="flex w-full flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">{s.links}</span>
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={p.n === n} onClick={() => setN(n)} className={toggleClass(p.n === n)}>
                {n}
              </button>
            ))}
            <span className="ml-3 text-xs font-semibold text-foreground">{s.focus}</span>
            {Array.from({ length: p.n }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={j === i}
                onClick={() => setP((prev) => ({ ...prev, focus: i }))}
                className={toggleClass(j === i)}
              >
                {i + 1}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={p.gravity}
              onClick={() => setP((prev) => ({ ...prev, gravity: !prev.gravity }))}
              className={`ml-3 ${toggleClass(p.gravity)}`}
            >
              {p.gravity ? s.gravityOn : s.gravityOff}
            </button>
            <button type="button" className={buttonClass} onClick={() => setP(INIT)}>
              {s.reset}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {Array.from({ length: p.n }, (_, i) => (
              <fieldset key={i} className="min-w-0 space-y-1">
                <legend className="mb-1 text-xs font-semibold text-foreground">
                  {s.joint} {i + 1}
                </legend>
                <Slider
                  label={<>θ<sub>{i + 1}</sub></>}
                  ariaLabel={`${s.joint} ${i + 1}: θ`}
                  value={p.q[i]} min={-180} max={180} step={1}
                  display={`${p.q[i]}°`} onChange={setJoint("q", i)}
                />
                <Slider
                  label={<>θ̇<sub>{i + 1}</sub></>}
                  ariaLabel={`${s.joint} ${i + 1}: θ̇`}
                  value={p.qd[i]} min={-4} max={4} step={0.1}
                  display={`${fmt(p.qd[i], 1)} rad/s`} onChange={setJoint("qd", i)}
                />
                <Slider
                  label={<>θ̈<sub>{i + 1}</sub></>}
                  ariaLabel={`${s.joint} ${i + 1}: θ̈`}
                  value={p.qdd[i]} min={-6} max={6} step={0.1}
                  display={`${fmt(p.qdd[i], 1)} rad/s²`} onChange={setJoint("qdd", i)}
                />
              </fieldset>
            ))}
          </div>
        </div>
      }
    >
      <Viz2D aspectRatio={1.25}>{({ width, height }) => <Figure width={width} height={height} p={p} sol={sol} />}</Viz2D>

      <p className="mt-3 font-mono text-xs tabular-nums text-muted">
        f<sub>{j + 1}</sub> = {fSum} = (<span className="text-danger">{list(sol.f[j])}</span>) N
        <br />
        τ<sub>{j + 1}</sub> = {sol.contrib[j].slice(j).map((v) => fmt(v)).join(" + ")} ={" "}
        <span className="text-foreground">{fmt(sol.tau[j])} N·m</span>
      </p>
      <Bars sol={sol} focus={j} s={s} />
    </VizFrame>
  );
}

const SUBS = "₀₁₂₃₄₅₆₇₈₉";
function toSub(n: number) {
  return String(n).replace(/\d/g, (d) => SUBS[Number(d)]);
}
