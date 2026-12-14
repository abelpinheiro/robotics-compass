"use client";

import { useState, type ReactNode } from "react";
import { Viz2D } from "@/components/viz/Viz2D";
import { VizFrame } from "@/components/viz/VizFrame";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { Arrow, buttonClass, fmt, MomentArc, Slider, Sym, toggleClass } from "./svgParts";
import { leverArm, linkBalance } from "./wrenchMath";
import type { LinkOutput, Vec2 } from "./wrenchMath";
import { linkWrenchStrings } from "./wrenchStrings";

const M = 2; // kg
const I = 0.1; // kg·m²
const P_NEXT: Vec2 = [1, 0];
const F_FULL = 20; // N drawn at FULL_LEN metres
const FULL_LEN = 0.55;
const MAX_LEN = 0.72; // longest arrow, metres
const TAU_REF = 25; // N·m for a full moment arc
const rad = (deg: number) => (deg * Math.PI) / 180;

const INIT = { fMag: 10, fAng: 90, nNext: 0, aMag: 3, aAng: 90, alpha: 0, xc: 0.5, yc: 0 };
type Params = typeof INIT;

const polar = (mag: number, deg: number): Vec2 => [mag * Math.cos(rad(deg)), mag * Math.sin(rad(deg))];

function Figure({ width, height, p, out }: { width: number; height: number; p: Params; out: LinkOutput }) {
  // world window: x ∈ [−0.7, 1.7], y ∈ [−0.78, 0.78] metres
  const s = Math.min(width / 2.4, height / 1.56);
  const ox = (width - 2.4 * s) / 2 + 0.7 * s;
  const oy = height / 2;
  const X = (x: number) => ox + x * s;
  const Y = (y: number) => oy - y * s;
  const pc: Vec2 = [p.xc, p.yc];
  const fNext = polar(p.fMag, p.fAng);

  /** arrow from a point (metres) along a force (N), clamped in length */
  const force = (from: Vec2, v: Vec2) => {
    let k = FULL_LEN / F_FULL;
    const len = Math.hypot(...v) * k;
    if (len > MAX_LEN) k *= MAX_LEN / len;
    return { x1: X(from[0]), y1: Y(from[1]), x2: X(from[0] + v[0] * k), y2: Y(from[1] + v[1] * k) };
  };
  const tip = (from: Vec2, v: Vec2, gap = 14) => {
    const a = force(from, v);
    const len = Math.hypot(a.x2 - a.x1, a.y2 - a.y1) || 1;
    return { x: a.x2 + ((a.x2 - a.x1) / len) * gap, y: a.y2 + ((a.y2 - a.y1) / len) * gap + 4 };
  };

  /** line of action of a force through p, and the foot of the perpendicular from joint i */
  const action = (pt: Vec2, v: Vec2, color: string) => {
    const mag = Math.hypot(...v);
    if (mag < 1e-6) return null;
    const u: Vec2 = [v[0] / mag, v[1] / mag];
    const t = pt[0] * u[0] + pt[1] * u[1];
    const foot: Vec2 = [pt[0] - t * u[0], pt[1] - t * u[1]];
    const far = 4;
    return (
      <g>
        <line
          x1={X(pt[0] - far * u[0])}
          y1={Y(pt[1] - far * u[1])}
          x2={X(pt[0] + far * u[0])}
          y2={Y(pt[1] + far * u[1])}
          stroke="var(--faint)"
          strokeDasharray="2 5"
        />
        <line x1={X(0)} y1={Y(0)} x2={X(foot[0])} y2={Y(foot[1])} stroke={color} strokeWidth={1.2} opacity={0.8} />
        <circle cx={X(foot[0])} cy={Y(foot[1])} r={2.5} fill={color} />
      </g>
    );
  };

  const minus = (v: Vec2): Vec2 => [-v[0], -v[1]];
  const fT = tip(P_NEXT, minus(fNext));
  const FT = tip(pc, out.F);
  const fiT = tip([0, 0], out.f);

  return (
    <svg width={width} height={height} aria-hidden="true" fontFamily="var(--font-sans)">
      {action(P_NEXT, fNext, "var(--danger)")}
      {action(pc, out.F, "var(--warning)")}

      {/* the link */}
      <rect
        x={X(-0.09)}
        y={Y(0.17)}
        width={1.18 * s}
        height={0.34 * s}
        rx={0.17 * s}
        fill="var(--surface-2)"
        stroke="var(--faint)"
      />

      {/* lever arms from joint i */}
      <line x1={X(0)} y1={Y(0)} x2={X(pc[0])} y2={Y(pc[1])} stroke="var(--warning)" strokeWidth={1.8} strokeDasharray="2 4" />
      <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(0)} stroke="var(--danger)" strokeWidth={1.8} strokeDasharray="2 4" />
      <Sym x={X(pc[0] / 2)} y={Y(pc[1] / 2) - 8} base="P" sub="C" color="var(--warning)" anchor="middle" size={12} />
      <Sym x={X(0.78)} y={Y(0) + 18} base="P" sub="i+1" color="var(--danger)" anchor="middle" size={12} />

      {/* moments */}
      <MomentArc cx={X(1)} cy={Y(0)} value={-p.nNext} refValue={TAU_REF / 4} radius={22} color="var(--danger)" />
      <MomentArc cx={X(pc[0])} cy={Y(pc[1])} value={out.N} refValue={TAU_REF / 20} radius={16} color="var(--warning)" dashed />
      <MomentArc cx={X(0)} cy={Y(0)} value={out.n} refValue={TAU_REF} radius={30} color="var(--accent)" start={2.2} />

      {/* forces */}
      <Arrow {...force(P_NEXT, minus(fNext))} color="var(--danger)" />
      <Arrow {...force(pc, out.F)} color="var(--warning)" dashed />
      <Arrow {...force([0, 0], out.f)} color="var(--foreground)" width={3} />
      {p.fMag > 0.3 && <Sym x={fT.x} y={fT.y} pre="−" base="f" sub="i+1" color="var(--danger)" anchor="middle" />}
      {Math.hypot(...out.F) > 0.3 && <Sym x={FT.x} y={FT.y} base="F" sub="i" color="var(--warning)" anchor="middle" />}
      {Math.hypot(...out.f) > 0.3 && <Sym x={fiT.x} y={fiT.y} base="f" sub="i" color="var(--foreground)" anchor="middle" />}

      {/* joints and centre of mass */}
      <circle cx={X(0)} cy={Y(0)} r={7} fill="var(--background)" stroke="var(--foreground)" strokeWidth={2} />
      <circle cx={X(1)} cy={Y(0)} r={7} fill="var(--background)" stroke="var(--foreground)" strokeWidth={2} />
      <circle cx={X(pc[0])} cy={Y(pc[1])} r={5} fill="var(--warning)" stroke="var(--background)" strokeWidth={1.5} />
      <Sym x={X(0) - 14} y={Y(0) + 34} base="{i}" color="var(--muted)" anchor="end" size={12} weight={500} />
      <Sym x={X(1) + 12} y={Y(0) + 26} base="{i+1}" color="var(--muted)" anchor="start" size={12} weight={500} />
      <Sym x={X(pc[0]) + 8} y={Y(pc[1]) + 18} base="C" sub="i" color="var(--warning)" size={12} />
      {Math.abs(out.n) > 0.5 && (
        <Sym x={X(0) - 36} y={Y(0) - 30} base="τ" sub="i" color="var(--accent)" anchor="end" />
      )}
    </svg>
  );
}

/** One row of the waterfall: a bar from `from` to `to` on the shared axis [lo, hi]. */
function Row({
  label,
  from,
  to,
  value,
  lo,
  hi,
  color,
  struck = false,
  outline = false,
}: {
  label: ReactNode;
  from: number;
  to: number;
  value: number;
  lo: number;
  hi: number;
  color: string;
  struck?: boolean;
  outline?: boolean;
}) {
  const pct = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const a = pct(Math.min(from, to)), b = pct(Math.max(from, to));
  return (
    <div className={`flex items-center gap-2 text-xs ${struck ? "opacity-40" : ""}`}>
      <span className={`w-36 shrink-0 font-mono text-foreground ${struck ? "line-through" : ""}`}>{label}</span>
      <div className="relative h-4 min-w-0 flex-1">
        <div className="absolute inset-y-0 w-px bg-faint" style={{ left: `${pct(0)}%` }} />
        <div
          className="absolute inset-y-0.5 rounded-sm"
          style={{
            left: `${a}%`,
            width: `${Math.max(b - a, 0.4)}%`,
            background: outline ? "transparent" : color,
            border: outline ? `1.5px dashed ${color}` : undefined,
          }}
        />
      </div>
      <span className="w-14 shrink-0 text-right font-mono tabular-nums text-foreground">{fmt(value)}</span>
    </div>
  );
}

export default function LinkWrenchViz() {
  const { locale } = useLocale();
  const s = linkWrenchStrings[locale];
  const [p, setP] = useState<Params>(INIT);
  const [forget, setForget] = useState(false);
  const set = (k: keyof Params) => (v: number) => setP((prev) => ({ ...prev, [k]: v }));

  const fNext = polar(p.fMag, p.fAng);
  const out = linkBalance({
    pNext: P_NEXT, pc: [p.xc, p.yc], m: M, I, aC: polar(p.aMag, p.aAng), alpha: p.alpha, fNext, nNext: p.nNext,
  });
  const t = out.terms;
  const wrong = out.n - t.pcF;

  // waterfall: N, n_{i+1}, P_C × F, P × f, then the total from zero
  const c1 = t.N, c2 = c1 + t.nNext, c3 = c2 + t.pcF, c4 = c3 + t.pf;
  const ends = [0, c1, c2, c3, c4, wrong];
  const span = Math.max(4, ...ends.map(Math.abs));
  const lo = Math.min(...ends) < -0.05 * span ? -span * 1.05 : -span * 0.08;
  const hi = Math.max(...ends) > 0.05 * span ? span * 1.05 : span * 0.08;

  const pair = (v: Vec2) => `${fmt(v[0])}, ${fmt(v[1])}`;
  const description = s.description({
    fNext: fmt(p.fMag, 1),
    fAngle: String(p.fAng),
    nNext: fmt(p.nNext),
    aC: fmt(p.aMag, 1),
    aAngle: String(p.aAng),
    alpha: fmt(p.alpha, 1),
    pc: pair([p.xc, p.yc]),
    F: pair(out.F),
    f: pair(out.f),
    N: fmt(t.N),
    pcF: fmt(t.pcF),
    pf: fmt(t.pf),
    tau: fmt(out.n),
    dF: fmt(leverArm([p.xc, p.yc], out.F)),
    dNext: fmt(leverArm(P_NEXT, fNext)),
  });

  const group = (title: string, children: ReactNode) => (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="mb-1 text-xs font-semibold text-foreground">{title}</legend>
      {children}
    </fieldset>
  );

  return (
    <VizFrame
      title={s.title}
      caption={s.caption}
      textAlternative={description}
      controls={
        <div className="flex w-full flex-col gap-3">
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {group(
              s.nextLink,
              <>
                <Slider
                  label={<>|f<sub>i+1</sub>|</>}
                  ariaLabel={`${s.nextLink}: f_{i+1}, ${s.magnitude}`}
                  value={p.fMag} min={0} max={20} step={0.5}
                  display={`${fmt(p.fMag, 1)} N`} onChange={set("fMag")}
                />
                <Slider
                  label={<>∠f<sub>i+1</sub></>}
                  ariaLabel={`${s.nextLink}: f_{i+1}, ${s.angle}`}
                  value={p.fAng} min={-180} max={180} step={5}
                  display={`${p.fAng}°`} onChange={set("fAng")}
                />
                <Slider
                  label={<>n<sub>i+1</sub></>}
                  ariaLabel={`${s.nextLink}: n_{i+1}`}
                  value={p.nNext} min={-5} max={5} step={0.1}
                  display={`${fmt(p.nNext, 1)} N·m`} onChange={set("nNext")}
                />
              </>,
            )}
            {group(
              s.motion,
              <>
                <Slider
                  label={<>|a<sub>C</sub>|</>}
                  ariaLabel={`${s.motion}: a_C, ${s.magnitude}`}
                  value={p.aMag} min={0} max={10} step={0.25}
                  display={`${fmt(p.aMag, 2)} m/s²`} onChange={set("aMag")}
                />
                <Slider
                  label={<>∠a<sub>C</sub></>}
                  ariaLabel={`${s.motion}: a_C, ${s.angle}`}
                  value={p.aAng} min={-180} max={180} step={5}
                  display={`${p.aAng}°`} onChange={set("aAng")}
                />
                <Slider
                  label="ω̇"
                  ariaLabel={`${s.motion}: ω̇`}
                  value={p.alpha} min={-10} max={10} step={0.5}
                  display={`${fmt(p.alpha, 1)} rad/s²`} onChange={set("alpha")}
                />
              </>,
            )}
            {group(
              s.centreOfMass,
              <>
                <Slider
                  label={<>x<sub>C</sub></>}
                  ariaLabel={`${s.centreOfMass}: x`}
                  value={p.xc} min={0} max={1} step={0.02}
                  display={`${fmt(p.xc)} m`} onChange={set("xc")}
                />
                <Slider
                  label={<>y<sub>C</sub></>}
                  ariaLabel={`${s.centreOfMass}: y`}
                  value={p.yc} min={-0.15} max={0.15} step={0.01}
                  display={`${fmt(p.yc)} m`} onChange={set("yc")}
                />
              </>,
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={forget} onClick={() => setForget((v) => !v)} className={toggleClass(forget)}>
              {s.forget}
            </button>
            <button type="button" className={buttonClass} onClick={() => { setP(INIT); setForget(false); }}>
              {s.reset}
            </button>
          </div>
        </div>
      }
    >
      <Viz2D aspectRatio={1.55}>{({ width, height }) => <Figure width={width} height={height} p={p} out={out} />}</Viz2D>

      <div className="mt-3 space-y-1">
        <Row label={<>N<sub>i</sub> = I ω̇</>} from={0} to={c1} value={t.N} lo={lo} hi={hi} color="var(--warning)" />
        <Row label={<>n<sub>i+1</sub></>} from={c1} to={c2} value={t.nNext} lo={lo} hi={hi} color="var(--danger)" />
        <Row
          label={<>P<sub>C</sub> × F<sub>i</sub></>}
          from={c2} to={c3} value={t.pcF} lo={lo} hi={hi} color="var(--warning)" struck={forget}
        />
        <Row label={<>P<sub>i+1</sub> × f<sub>i+1</sub></>} from={c3} to={c4} value={t.pf} lo={lo} hi={hi} color="var(--danger)" />
        <Row label={<>τ<sub>i</sub> = n<sub>i</sub> ({s.total})</>} from={0} to={out.n} value={out.n} lo={lo} hi={hi} color="var(--accent)" />
        {forget && (
          <Row
            label={<>τ<sub>i</sub> {s.withoutTerm}</>}
            from={0} to={wrong} value={wrong} lo={lo} hi={hi} color="var(--danger)" outline
          />
        )}
        <p className="pt-1 font-mono text-xs tabular-nums text-muted">
          τ<sub>i</sub> = {fmt(t.N)} + {fmt(t.nNext)} + {fmt(t.pcF)} + {fmt(t.pf)} ={" "}
          <span className="text-accent">{fmt(out.n)} N·m</span>
          {forget && (
            <>
              <br />
              <span className="text-danger">
                τ<sub>i</sub> {s.withoutTerm} = {fmt(t.N)} + {fmt(t.nNext)} + {fmt(t.pf)} = {fmt(wrong)} N·m ({s.error}:{" "}
                {fmt(-t.pcF)} N·m)
              </span>
            </>
          )}
        </p>
      </div>
    </VizFrame>
  );
}
