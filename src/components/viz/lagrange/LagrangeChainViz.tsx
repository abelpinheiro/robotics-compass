"use client";

import { useState } from "react";
import { MatrixDisplay } from "@/components/viz/MatrixDisplay";
import { Viz2D } from "@/components/viz/Viz2D";
import { VizFrame } from "@/components/viz/VizFrame";
import { Arrow, buttonClass, fmt, MomentArc, Slider, Sym, toggleClass } from "@/components/viz/newtoneuler/svgParts";
import { DEFAULT_CHAIN } from "@/components/viz/newtoneuler/wrenchMath";
import type { Vec2 } from "@/components/viz/newtoneuler/wrenchMath";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { lagrangeSolve } from "./lagrangeMath";
import type { LagrangeSolution } from "./lagrangeMath";
import { lagrangeChainStrings } from "./strings";
import type { LagrangeChainStrings } from "./strings";

const G = 9.81;
const V_FULL = 3; // m/s drawn at 0.3 R (R: reach of the arm)
const MAX_LEN = 0.55; // × R
const TAU_REF = 40; // N·m for a full moment arc
const rad = (deg: number) => (deg * Math.PI) / 180;

// colour of each term: kinetic energy and M q̈ in accent, C q̇ in warning, potential energy and g(q) in success
const TERM = { kinetic: "var(--accent)", velocity: "var(--warning)", potential: "var(--success)" };

interface Params {
  n: number;
  gravity: boolean;
  q: number[]; // degrees
  qd: number[];
  qdd: number[];
}

// two links with these values are the worked example of the lesson
const INIT: Params = { n: 2, gravity: true, q: [30, 60, -45], qd: [1, 2, 0], qdd: [1, 1, 0] };

function Figure({ width, height, p, sol }: { width: number; height: number; p: Params; sol: LagrangeSolution }) {
  const R = DEFAULT_CHAIN.slice(0, p.n).reduce((sum, l) => sum + l.L, 0);
  const [x0, x1, y0, y1] = [-0.75 * R, 1.15 * R, -0.55 * R, 1.1 * R];
  const s = Math.min(width / (x1 - x0), height / (y1 - y0));
  const ox = (width - (x1 - x0) * s) / 2 - x0 * s;
  const oy = (height - (y1 - y0) * s) / 2 + y1 * s;
  const X = (x: number) => ox + x * s;
  const Y = (y: number) => oy - y * s;
  const seg = (a: Vec2, b: Vec2) => ({ x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]) });

  const k0 = (0.3 * R) / V_FULL;
  const tip = (from: Vec2, v: Vec2): Vec2 => {
    const l = Math.hypot(...v) * k0;
    const k = l > MAX_LEN * R ? (k0 * MAX_LEN * R) / l : k0;
    return [from[0] + v[0] * k, from[1] + v[1] * k];
  };

  return (
    <svg width={width} height={height} aria-hidden="true" fontFamily="var(--font-sans)">
      {/* height zero of the potential energy: the base */}
      <line x1={X(x0)} y1={Y(0)} x2={X(x1)} y2={Y(0)} stroke="var(--faint)" strokeWidth={1} strokeDasharray="4 4" />
      <text x={X(x1) - 4} y={Y(0) - 6} fill="var(--muted)" fontSize={11} textAnchor="end">
        U = 0
      </text>
      <rect x={X(0) - 18} y={Y(0) + 8} width={36} height={6} rx={2} fill="var(--muted)" />

      {/* links */}
      {sol.coms.map((_, i) => (
        <line
          key={`l${i}`}
          {...seg(sol.joints[i], sol.joints[i + 1])}
          stroke="var(--muted)"
          strokeOpacity={0.35}
          strokeWidth={10}
          strokeLinecap="round"
        />
      ))}

      {/* height of each centre of mass (potential energy) */}
      {p.gravity &&
        sol.coms.map((c, i) => (
          <line key={`h${i}`} {...seg([c[0], 0], c)} stroke={TERM.potential} strokeWidth={1.8} strokeDasharray="2 4" />
        ))}

      {/* velocity of each centre of mass (kinetic energy) */}
      {sol.coms.map((c, i) => {
        const to = tip(c, sol.vCom[i]);
        const dx = X(to[0]) - X(c[0]), dy = Y(to[1]) - Y(c[1]);
        const l = Math.hypot(dx, dy) || 1;
        return (
          <g key={`v${i}`}>
            <Arrow {...seg(c, to)} color={TERM.kinetic} />
            {l > 12 && (
              <Sym x={X(to[0]) + (dx / l) * 16} y={Y(to[1]) + (dy / l) * 16 + 4} base="v" sub={`C${i + 1}`} color={TERM.kinetic} anchor="middle" />
            )}
          </g>
        );
      })}

      {/* joint torques */}
      {sol.tau.map((t, i) => (
        <MomentArc
          key={`t${i}`}
          cx={X(sol.joints[i][0])}
          cy={Y(sol.joints[i][1])}
          value={t}
          refValue={TAU_REF}
          radius={22}
          color="var(--foreground)"
          start={2.4}
        />
      ))}

      {/* joints, centres of mass, tip */}
      {sol.coms.map((c, i) => (
        <circle key={`c${i}`} cx={X(c[0])} cy={Y(c[1])} r={4.5} fill="var(--foreground)" stroke="var(--background)" strokeWidth={1.5} />
      ))}
      {sol.joints.slice(0, p.n).map((q, i) => (
        <g key={`j${i}`}>
          <circle cx={X(q[0])} cy={Y(q[1])} r={6.5} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.8} />
          <Sym x={X(q[0]) - 30} y={Y(q[1]) - 22} base="τ" sub={String(i + 1)} color="var(--foreground)" anchor="end" size={12} />
        </g>
      ))}
      <circle cx={X(sol.joints[p.n][0])} cy={Y(sol.joints[p.n][1])} r={3.5} fill="var(--foreground)" />
    </svg>
  );
}

function EnergyTable({ sol, s }: { sol: LagrangeSolution; s: LagrangeChainStrings }) {
  const cell = "px-2 py-0.5 text-right";
  return (
    <table className="font-mono text-xs tabular-nums text-foreground">
      <caption className="mb-1 text-left font-sans font-semibold">{s.energies}</caption>
      <thead className="text-muted">
        <tr>
          <th className="px-2 py-0.5 text-left font-normal" scope="col" />
          <th className={`${cell} font-normal`} scope="col" style={{ color: TERM.kinetic }}>½ m v²</th>
          <th className={`${cell} font-normal`} scope="col" style={{ color: TERM.kinetic }}>½ I ω²</th>
          <th className={`${cell} font-normal`} scope="col" style={{ color: TERM.potential }}>m g y</th>
        </tr>
      </thead>
      <tbody>
        {sol.tTrans.map((t, k) => (
          <tr key={k}>
            <th className="px-2 py-0.5 text-left font-sans font-normal text-muted" scope="row">
              {s.link} {k + 1}
            </th>
            <td className={cell}>{fmt(t)}</td>
            <td className={cell}>{fmt(sol.tRot[k])}</td>
            <td className={cell}>{fmt(sol.u[k])}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="border-t border-border">
        <tr>
          <th className="px-2 pt-1 text-left font-sans font-normal text-muted" scope="row">
            {s.total}
          </th>
          <td className={`${cell} pt-1`} colSpan={2} style={{ color: TERM.kinetic }}>
            T = {fmt(sol.T)}
          </td>
          <td className={`${cell} pt-1`} style={{ color: TERM.potential }}>
            U = {fmt(sol.U)}
          </td>
        </tr>
        <tr>
          <td />
          <td className={cell} colSpan={3}>
            L = T − U = {fmt(sol.L)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

/** Diverging stacked bars: M q̈, C q̇ and g(q) in each joint torque. */
function Bars({ sol, s }: { sol: LagrangeSolution; s: LagrangeChainStrings }) {
  const rows = sol.tau.map((_, j) => [sol.inertial[j], sol.velocity[j], sol.gravity[j]]);
  const colors = [TERM.kinetic, TERM.velocity, TERM.potential];
  const names = [s.inertial, s.velocity, s.gravity];
  const span = Math.max(
    1,
    ...rows.map((row) => Math.max(
      row.filter((v) => v > 0).reduce((a, b) => a + b, 0),
      -row.filter((v) => v < 0).reduce((a, b) => a + b, 0),
    )),
  ) * 1.08;
  const pct = (v: number) => 50 + (v / span) * 50;

  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="font-semibold text-foreground">{s.bars}</span>
        {names.map((name, k) => (
          <span key={k} className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: colors[k] }} />
            {name}
          </span>
        ))}
      </div>
      {rows.map((row, j) => {
        // start of each segment: positives stack rightward from zero, negatives leftward
        const starts: number[] = [];
        for (let k = 0, pos = 0, neg = 0; k < row.length; k++) {
          const v = row[k];
          starts.push(v > 0 ? pos : neg + v);
          if (v > 0) pos += v;
          else neg += v;
        }
        return (
          <div key={j} className="flex items-center gap-2 text-xs">
            <span className="w-16 shrink-0 text-foreground">
              {s.joint} {j + 1}
            </span>
            <div className="relative h-5 min-w-0 flex-1 rounded-sm bg-surface-2">
              <div className="absolute inset-y-0 w-px bg-faint" style={{ left: "50%" }} />
              {row.map((v, k) =>
                Math.abs(v) < 1e-9 ? null : (
                  <div
                    key={k}
                    className="absolute inset-y-1 rounded-sm"
                    style={{ left: `${pct(starts[k])}%`, width: `${(Math.abs(v) / span) * 50}%`, background: colors[k] }}
                  />
                ),
              )}
              <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${pct(sol.tau[j])}%` }} />
            </div>
            <span className="w-20 shrink-0 text-right font-mono tabular-nums text-foreground">
              τ<sub>{j + 1}</sub> {fmt(sol.tau[j])}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** " + 1.23" or " − 1.23", for sums written out term by term */
const plusMinus = (v: number) => (fmt(v).startsWith("-") ? `− ${fmt(-v)}` : `+ ${fmt(v)}`);
function signed(v: number, color: string) {
  const [op, num] = plusMinus(v).split(" ");
  return (
    <>
      {" "}
      {op} <span style={{ color }}>{num}</span>
    </>
  );
}

export default function LagrangeChainViz() {
  const { locale } = useLocale();
  const s = lagrangeChainStrings[locale];
  const [p, setP] = useState<Params>(INIT);

  const links = DEFAULT_CHAIN.slice(0, p.n);
  const sol = lagrangeSolve(
    links,
    { q: p.q.slice(0, p.n).map(rad), qd: p.qd.slice(0, p.n), qdd: p.qdd.slice(0, p.n) },
    p.gravity ? G : 0,
  );

  const setJoint = (key: "q" | "qd" | "qdd", i: number) => (v: number) =>
    setP((prev) => ({ ...prev, [key]: prev[key].map((x, k) => (k === i ? v : x)) }));

  const list = (xs: number[], d = 2) => xs.map((x) => fmt(x, d)).join(", ");
  const description = s.description({
    n: p.n,
    gravity: p.gravity,
    state: `θ = (${list(p.q.slice(0, p.n), 0)})°, θ̇ = (${list(p.qd.slice(0, p.n))}) rad/s, θ̈ = (${list(p.qdd.slice(0, p.n))}) rad/s²`,
    energies: sol.tTrans
      .map((t, k) => `${s.link} ${k + 1}: ½ m v² = ${fmt(t)}, ½ I ω² = ${fmt(sol.tRot[k])}, m g y = ${fmt(sol.u[k])}`)
      .join("; "),
    T: fmt(sol.T),
    U: fmt(sol.U),
    L: fmt(sol.L),
    M: `[${sol.M.map((row) => list(row, 3)).join("; ")}]`,
    split: sol.tau
      .map((t, j) => `τ${j + 1} = ${fmt(sol.inertial[j])} ${plusMinus(sol.velocity[j])} ${plusMinus(sol.gravity[j])} = ${fmt(t)} N·m`)
      .join("; "),
  });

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
              <button key={n} type="button" aria-pressed={p.n === n} onClick={() => setP((prev) => ({ ...prev, n }))} className={toggleClass(p.n === n)}>
                {n}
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

      <div className="mt-3 flex flex-wrap items-start gap-x-8 gap-y-3">
        <EnergyTable sol={sol} s={s} />
        <div className="text-xs">
          <p className="mb-1 font-semibold text-foreground">{s.massMatrix}</p>
          <div className="flex items-center gap-2 font-mono text-foreground">
            <span>M(q) =</span>
            <MatrixDisplay rows={sol.M} digits={3} ariaLabel={`M(q) = [${sol.M.map((row) => list(row, 3)).join("; ")}]`} />
          </div>
        </div>
      </div>

      <p className="mt-3 font-mono text-xs tabular-nums text-muted">
        {sol.tau.map((t, j) => (
          <span key={j}>
            {j > 0 && <br />}
            τ<sub>{j + 1}</sub> = <span style={{ color: TERM.kinetic }}>{fmt(sol.inertial[j])}</span>
            {signed(sol.velocity[j], TERM.velocity)}
            {signed(sol.gravity[j], TERM.potential)} ={" "}
            <span className="text-foreground">{fmt(t)} N·m</span>
          </span>
        ))}
      </p>
      <Bars sol={sol} s={s} />
    </VizFrame>
  );
}
