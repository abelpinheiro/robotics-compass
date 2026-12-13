"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { LanguageToggle } from "@/components/shell/LanguageToggle";
import { MatrixDisplay } from "@/components/viz/MatrixDisplay";
import SingularitiesScene, { SINGULAR_FRACTION } from "@/components/viz/singularities/SingularitiesScene";
import { SCARA, scaraFK, type ScaraState } from "@/components/viz/singularities/singularitiesMath";
import UrdfArmScene, { type UrdfArmConfig } from "./UrdfArmScene";
import { ur20FK, ur20Singularity, UR20_HOME, UR20_JOINT_NAMES, UR20_SINGULARITIES } from "./ur20Math";
import { kukaFK, kukaSingularity, KUKA_HOME, KUKA_JOINT_NAMES, KUKA_SINGULARITIES } from "./kukaMath";
import { iiwaFK, iiwaSingularity, IIWA_HOME, IIWA_JOINT_NAMES, IIWA_SINGULARITIES } from "./iiwaMath";
import { frameMatrix, type LinkFrame, type Vec3 } from "./frames";
import { ellipsoidFromCols } from "./manipEllipsoid";
import { ManipHeatmap } from "./ManipHeatmap";
import { TimePlot, type PlotTrack } from "./TimePlot";
import { formatFixed, playgroundStrings, sub, type SingularityKind } from "./strings";

type Robot = "ur20" | "kuka" | "iiwa" | "scara";
type ArmKey = "ur20" | "kuka" | "iiwa";

const ROBOT_NAMES: Record<Robot, string> = { ur20: "UR20", kuka: "KUKA KR6", iiwa: "LBR iiwa", scara: "SCARA" };

// Lessons behind each card ("See the theory").
const THEORY = {
  joints: "/lessons/kinematics/modeling-manipulators",
  fk: "/lessons/kinematics/forward-kinematics",
  manipulability: "/lessons/kinematics/jacobians",
};

const toDeg = (r: number) => (r * 180) / Math.PI;
const theta = (i: number) => `θ${sub(i)}`;

const SCARA_INIT: ScaraState = { theta1: 0.5, theta2: 1.1, d3: 0.2, theta4: 0 };
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function scaraSingularity(st: ScaraState): SingularityKind | null {
  if (Math.abs(Math.sin(st.theta2)) >= SINGULAR_FRACTION) return null;
  const near0 = Math.abs(Math.atan2(Math.sin(st.theta2), Math.cos(st.theta2))) < Math.PI / 2;
  return near0 ? "outerBoundary" : "innerBoundary";
}

// Stable per-robot config (module-level so the scene doesn't reload every render).
const UR20_CONFIG: UrdfArmConfig = {
  urdfUrl: "/models/ur20/ur20.urdf",
  packages: { ur20: "/models/ur20" },
  jointNames: UR20_JOINT_NAMES,
  cameraPosition: [2.4, 1.8, 2.6],
  target: [0, 0.55, 0],
  groundSize: 6,
  frameSize: 0.25,
};
const KUKA_CONFIG: UrdfArmConfig = {
  urdfUrl: "/models/kuka_kr6/kr6.urdf",
  packages: { kuka_kr6: "/models/kuka_kr6" },
  jointNames: KUKA_JOINT_NAMES,
  cameraPosition: [1.5, 1.2, 1.6],
  target: [0, 0.5, 0],
  groundSize: 3,
  frameSize: 0.13,
};
const IIWA_CONFIG: UrdfArmConfig = {
  urdfUrl: "/models/kuka_iiwa/iiwa.urdf",
  packages: { kuka_iiwa: "/models/kuka_iiwa" },
  jointNames: IIWA_JOINT_NAMES,
  cameraPosition: [1.5, 1.3, 1.7],
  target: [0, 0.6, 0],
  groundSize: 3,
  stlColor: 0xc9ccd2,
  frameSize: 0.13,
};

const ARM: Record<ArmKey, {
  home: number[];
  config: UrdfArmConfig;
  fk: (t: number[]) => { origins: Vec3[]; frames: LinkFrame[]; ee: Vec3; w: number; wMax: number; detJ: number; cols: number[][] };
  singFn: (t: number[]) => SingularityKind | null;
  singularities: { key: SingularityKind; theta: number[] }[];
}> = {
  ur20: { home: UR20_HOME, config: UR20_CONFIG, fk: ur20FK, singFn: ur20Singularity, singularities: UR20_SINGULARITIES },
  kuka: { home: KUKA_HOME, config: KUKA_CONFIG, fk: kukaFK, singFn: kukaSingularity, singularities: KUKA_SINGULARITIES },
  iiwa: { home: IIWA_HOME, config: IIWA_CONFIG, fk: iiwaFK, singFn: iiwaSingularity, singularities: IIWA_SINGULARITIES },
};

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="w-8 tabular-nums">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
        aria-valuetext={display}
      />
      <span className="w-14 text-right tabular-nums text-foreground">{display}</span>
    </label>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex w-fit flex-wrap items-center gap-1 rounded-md border border-border p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          aria-pressed={value === o.key}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            value === o.key ? "bg-accent text-background" : "text-muted hover:bg-surface-2"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
        pressed ? "border-success bg-success/15 text-success" : "border-border bg-surface text-foreground hover:bg-surface-2"
      }`}
    >
      {children}
    </button>
  );
}

/** A collapsible panel card, optionally ending in a link to the lesson behind it. */
function Card({ title, theory, children }: { title: string; theory?: { href: string; label: string }; children: ReactNode }) {
  return (
    <details open className="group shrink-0 rounded-card border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-card px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span aria-hidden className="transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span>
      </summary>
      <div className="space-y-3 border-t border-border px-3 py-3">
        {children}
        {theory && (
          <Link href={theory.href} className="inline-block text-xs font-medium text-accent hover:underline">
            {theory.label} <span aria-hidden>→</span>
          </Link>
        )}
      </div>
    </details>
  );
}

const btn =
  "rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-2";

export default function RobotPlayground() {
  const { locale, href: localized } = useLocale();
  const s = playgroundStrings[locale];
  const fmt = (n: number) => formatFixed(n, 2, locale);
  const fmt3 = (n: number) => formatFixed(n, 3, locale);
  const fmtDeg = (n: number) => `${formatFixed(n, 0, locale)}°`;
  const [robot, setRobot] = useState<Robot>("ur20");
  const [scara, setScara] = useState<ScaraState>(SCARA_INIT);
  const [armTheta, setArmTheta] = useState<Record<ArmKey, number[]>>({ ur20: UR20_HOME, kuka: KUKA_HOME, iiwa: IIWA_HOME });
  // layers: each hides its scene element and the card that goes with it
  const [showFrames, setShowFrames] = useState(true);
  const [showEllipsoid, setShowEllipsoid] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showTransform, setShowTransform] = useState(false);

  const isScara = robot === "scara";
  const armKey = (isScara ? "ur20" : robot) as ArmKey;
  const arm = ARM[armKey];
  const q = armTheta[armKey];
  const setTheta = (t: number[]) => setArmTheta((st) => ({ ...st, [armKey]: t }));
  const setJoint = (i: number, v: number) => setTheta(q.map((x, k) => (k === i ? v : x)));

  const scaraPose = isScara ? scaraFK(scara) : null;
  const armPose = isScara ? null : arm.fk(q);
  const pose: { w: number; wMax: number; detJ: number } = scaraPose ?? armPose!;
  const ee = scaraPose ? scaraPose.tool : armPose!.ee;
  const ellipsoid = armPose && showEllipsoid ? ellipsoidFromCols(armPose.cols, armPose.ee) : null;
  const singularKind = isScara ? scaraSingularity(scara) : arm.singFn(q);
  const isSingular = singularKind !== null;
  const barFrac = Math.max(0, Math.min(1, Math.sqrt(pose.w / pose.wMax)));
  const eeUnit = isScara ? "" : " m";

  const randomize = () => {
    if (isScara) {
      setScara({ theta1: rand(-Math.PI, Math.PI), theta2: rand(-Math.PI, Math.PI), d3: rand(0, SCARA.d3Max), theta4: rand(-Math.PI, Math.PI) });
    } else {
      setTheta(q.map(() => rand(-Math.PI, Math.PI)));
    }
  };
  const reset = () => (isScara ? setScara(SCARA_INIT) : setTheta(arm.home));

  // what the bottom plot records: joint angles in degrees, then the prismatic
  // joint (SCARA), then w
  const jointLabels = isScara ? [theta(1), theta(2), theta(4)] : q.map((_, i) => theta(i + 1));
  const jointDeg = isScara ? [scara.theta1, scara.theta2, scara.theta4].map(toDeg) : q.map(toDeg);
  const plotValues = isScara ? [...jointDeg, scara.d3, pose.w] : [...jointDeg, pose.w];
  const plotLabels = isScara ? [...jointLabels, "d₃", "w"] : [...jointLabels, "w"];
  const nJ = jointDeg.length;
  const wIndex = plotValues.length - 1;
  const tracks: PlotTrack[] = [
    { id: "joints", label: s.plot.jointsTrack, channels: jointDeg.map((_, i) => i), minSpan: 20, format: fmtDeg, height: 84 },
    ...(isScara ? [{ id: "prismatic", label: s.plot.prismaticTrack, channels: [nJ], minSpan: 0.1, format: fmt, height: 36 }] : []),
    ...(showEllipsoid ? [{ id: "w", label: s.plot.manipulabilityTrack, channels: [wIndex], minSpan: pose.wMax * 0.1, format: fmt3, height: 40 }] : []),
  ];

  const layerNames = [showFrames && !isScara ? s.frames : null, showEllipsoid && !isScara ? s.ellipsoid : null].filter(Boolean).join(", ");
  const sceneAlt = s.sceneAlt({
    robot: ROBOT_NAMES[robot],
    joints: isScara
      ? `${theta(1)} ${fmtDeg(toDeg(scara.theta1))}; ${theta(2)} ${fmtDeg(toDeg(scara.theta2))}; d₃ ${fmt(scara.d3)}; ${theta(4)} ${fmtDeg(toDeg(scara.theta4))}`
      : q.map((v, i) => `${theta(i + 1)} ${fmtDeg(toDeg(v))}`).join("; "),
    ee: `x ${fmt(ee[0])}; y ${fmt(ee[1])}; z ${fmt(ee[2])}${eeUnit}`,
    w: fmt3(pose.w),
    singular: singularKind ? s.alerts[singularKind] : null,
    layers: layerNames,
  });

  const nFrames = armPose?.frames.length ?? 0;
  const checkbox = "h-4 w-4 accent-accent";

  return (
    <div data-theme="dark" className="theme-dark fixed inset-0 z-40 flex flex-col bg-background text-foreground">
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2.5">
        <Link href={localized("/")} aria-label={s.back} className="flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <span aria-hidden>←</span> Robotics Compass
        </Link>
        <h1 className="font-serif text-base font-semibold">{s.title}</h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented
            label={s.robotGroup}
            value={robot}
            onChange={setRobot}
            options={(Object.keys(ROBOT_NAMES) as Robot[]).map((key) => ({ key, label: ROBOT_NAMES[key] }))}
          />
          <LanguageToggle />
        </div>
      </header>

      <div role="group" aria-labelledby="pg-layers" className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-2 text-sm">
        <span id="pg-layers" className="text-xs font-medium uppercase tracking-wide text-muted">{s.layers}</span>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className={checkbox} checked={showFrames} onChange={(e) => setShowFrames(e.target.checked)} />
          {s.frames}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className={checkbox} checked={showEllipsoid} onChange={(e) => setShowEllipsoid(e.target.checked)} />
          {s.ellipsoid}
        </label>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
        <div className="flex shrink-0 flex-col md:min-h-0 md:min-w-0 md:flex-1">
          <figure className="relative h-[55vh] shrink-0 md:h-auto md:min-h-0 md:flex-1" aria-label={ROBOT_NAMES[robot]} aria-describedby="pg-scene-alt">
            {isScara ? (
              <SingularitiesScene robot="scara" scara={scara} sixdof={UR20_HOME} locale={locale} />
            ) : (
              <UrdfArmScene
                key={armKey}
                config={arm.config}
                theta={q}
                ellipsoid={ellipsoid}
                frames={showFrames ? armPose!.frames : null}
              />
            )}
            <figcaption id="pg-scene-alt" className="sr-only">{sceneAlt}</figcaption>
            {singularKind && (
              <div aria-hidden className="pointer-events-none absolute left-4 top-4 rounded-md bg-danger px-2.5 py-1 text-xs font-bold text-background">
                {s.singular(s.alerts[singularKind])}
              </div>
            )}
            <div className="pointer-events-none absolute bottom-3 left-4 text-xs text-faint">{s.footers[robot]}</div>
          </figure>
          <TimePlot key={robot} values={plotValues} labels={plotLabels} tracks={tracks} />
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-3 border-t border-border p-4 md:w-80 md:overflow-y-auto md:border-l md:border-t-0">
          <Card title={s.joints} theory={{ href: localized(THEORY.joints), label: s.theory }}>
            <div className="space-y-2">
              {isScara ? (
                <>
                  <Slider label={theta(1)} value={scara.theta1} min={-Math.PI} max={Math.PI} step={0.02} display={fmtDeg(toDeg(scara.theta1))} onChange={(v) => setScara((st) => ({ ...st, theta1: v }))} />
                  <Slider label={theta(2)} value={scara.theta2} min={-Math.PI} max={Math.PI} step={0.02} display={fmtDeg(toDeg(scara.theta2))} onChange={(v) => setScara((st) => ({ ...st, theta2: v }))} />
                  <Slider label="d₃" value={scara.d3} min={0} max={SCARA.d3Max} step={0.02} display={fmt(scara.d3)} onChange={(v) => setScara((st) => ({ ...st, d3: v }))} />
                  <Slider label={theta(4)} value={scara.theta4} min={-Math.PI} max={Math.PI} step={0.02} display={fmtDeg(toDeg(scara.theta4))} onChange={(v) => setScara((st) => ({ ...st, theta4: v }))} />
                </>
              ) : (
                q.map((v, i) => (
                  <Slider key={i} label={theta(i + 1)} value={v} min={-Math.PI} max={Math.PI} step={0.02} display={fmtDeg(toDeg(v))} onChange={(nv) => setJoint(i, nv)} />
                ))
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={reset}>{s.reset}</button>
              <button type="button" className={btn} onClick={randomize}>{s.randomPose}</button>
            </div>
          </Card>

          {showFrames && (
            <Card title={s.forwardKinematics} theory={{ href: localized(THEORY.fk), label: s.theory }}>
              <div>
                <span className="text-xs text-muted">{s.eePosition}{eeUnit && ` (${eeUnit.trim()})`}</span>
                <div className="mt-1 grid grid-cols-3 gap-x-3 font-mono text-sm tabular-nums">
                  <span>x = {fmt(ee[0])}</span>
                  <span>y = {fmt(ee[1])}</span>
                  <span>z = {fmt(ee[2])}</span>
                </div>
              </div>
              {armPose ? (
                <>
                  <Toggle pressed={showTransform} onClick={() => setShowTransform((v) => !v)}>
                    {s.fullTransform(nFrames)}
                  </Toggle>
                  {showTransform && (
                    <div className="overflow-x-auto">
                      <MatrixDisplay rows={frameMatrix(armPose.frames[nFrames - 1])} format={fmt3} ariaLabel={s.transformAria(nFrames)} />
                    </div>
                  )}
                  <p className="text-xs text-muted">{s.framesNote(nFrames)}</p>
                </>
              ) : (
                <p className="text-xs text-muted">{s.scaraFramesNote}</p>
              )}
            </Card>
          )}

          {showEllipsoid && (
            <Card title={s.manipulability} theory={{ href: localized(THEORY.manipulability), label: s.theory }}>
              <div className="space-y-2">
                <div className="flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-lg font-semibold">w = {fmt3(pose.w)}</span>
                  <span className="text-xs text-muted">det J = {fmt3(pose.detJ)}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${isSingular ? "bg-danger" : "bg-success"}`}
                    style={{ width: `${barFrac * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {isScara ? (
                  <>
                    <button type="button" className={btn} onClick={() => setScara((st) => ({ ...st, theta2: 0 }))}>{s.presets.outerBoundary}</button>
                    <button type="button" className={btn} onClick={() => setScara((st) => ({ ...st, theta2: Math.PI }))}>{s.presets.innerBoundary}</button>
                  </>
                ) : (
                  arm.singularities.map((p) => (
                    <button key={p.key} type="button" className={btn} onClick={() => setTheta(p.theta)}>{s.presets[p.key]}</button>
                  ))
                )}
                {!isScara && (
                  <Toggle pressed={showHeatmap} onClick={() => setShowHeatmap((v) => !v)}>
                    {s.map}
                  </Toggle>
                )}
              </div>
              {!isScara && showHeatmap && (
                <div className="space-y-2">
                  <span className="text-xs text-muted">{s.manipulabilityMap}</span>
                  <ManipHeatmap fk={arm.fk} theta={q} jointCount={q.length} />
                </div>
              )}
            </Card>
          )}

          <p className="mt-auto text-xs text-muted">{s.help}</p>
        </aside>
      </div>
    </div>
  );
}
