"use client";

import { useMemo, useState, type ReactNode } from "react";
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
import type { JointType } from "@/lib/kinematics/dh";
import CustomArmScene from "./CustomArmScene";
import {
  CUSTOM_EXAMPLE,
  CUSTOM_EXAMPLE_HOME,
  customFK,
  estimateWMax,
  PRISMATIC_RANGE,
  REVOLUTE_RANGE,
  startValue,
  type CustomRobot,
} from "./customArm";
import { DHTableEditor } from "./DHTableEditor";
import { frameMatrix, type LinkFrame, type Vec3 } from "./frames";
import { ellipsoidFromCols } from "./manipEllipsoid";
import { ManipHeatmap } from "./ManipHeatmap";
import { TimePlot, type PlotTrack } from "./TimePlot";
import { formatFixed, playgroundStrings, sub, type SingularityKind } from "./strings";

type Robot = "ur20" | "kuka" | "iiwa" | "scara" | "custom";
type ArmKey = "ur20" | "kuka" | "iiwa";

const ROBOTS: Robot[] = ["ur20", "kuka", "iiwa", "scara", "custom"];
const ROBOT_NAMES: Record<Exclude<Robot, "custom">, string> = { ur20: "UR20", kuka: "KUKA KR6", iiwa: "LBR iiwa", scara: "SCARA" };

// Lessons behind each card ("See the theory").
const THEORY = {
  joints: "/lessons/kinematics/modeling-manipulators",
  fk: "/lessons/kinematics/forward-kinematics",
  manipulability: "/lessons/kinematics/jacobians",
};

const toDeg = (r: number) => (r * 180) / Math.PI;
const theta = (i: number) => `θ${sub(i)}`;

const SINGULAR_RATIO = 0.05;

/** A slider of the Joints card: one joint variable. */
interface JointView {
  label: string;
  type: JointType;
  value: number;
  min: number;
  max: number;
  set: (v: number) => void;
}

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
  const [custom, setCustom] = useState<CustomRobot>(CUSTOM_EXAMPLE);
  const [customQ, setCustomQ] = useState<number[]>(CUSTOM_EXAMPLE_HOME);
  // layers: each hides its scene element and the card that goes with it
  const [showFrames, setShowFrames] = useState(true);
  const [showEllipsoid, setShowEllipsoid] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showTransform, setShowTransform] = useState(false);

  const isScara = robot === "scara";
  const isCustom = robot === "custom";
  const robotName = isCustom ? s.customRobot : ROBOT_NAMES[robot];

  // URDF arms
  const armKey = (isScara || isCustom ? "ur20" : robot) as ArmKey;
  const arm = ARM[armKey];
  const q = armTheta[armKey];
  const setTheta = (t: number[]) => setArmTheta((st) => ({ ...st, [armKey]: t }));
  const armPose = isScara || isCustom ? null : arm.fk(q);

  // my robot (DH)
  const customWMax = useMemo(() => estimateWMax(custom), [custom]);
  const customPose = isCustom ? customFK(custom, customQ) : null;
  const customTypes = custom.joints.map((j) => j.type);
  const allRevolute = customTypes.every((t) => t === "revolute");
  const customHeatFk = useMemo(
    () => (t: number[]) => ({ w: customFK(custom, t).w, wMax: customWMax }),
    [custom, customWMax],
  );
  const reach = Math.max(
    0.3,
    custom.joints.reduce((acc, j) => acc + Math.abs(j.a) + (j.type === "prismatic" ? PRISMATIC_RANGE[1] : Math.abs(j.d)), 0) +
      Math.abs(custom.tool.a) + Math.abs(custom.tool.d),
  );

  const scaraPose = isScara ? scaraFK(scara) : null;

  // one view of whichever robot is selected
  let joints: JointView[];
  let ee: Vec3;
  let w: number;
  let wMax: number;
  let detJ: number | null = null;
  let singularKind: SingularityKind | null;
  let lastFrame: { frame: LinkFrame; target: string; note: string } | null = null;
  let presets: { key: string; label: string; apply: () => void }[] = [];
  let heatmap: { fk: (t: number[]) => { w: number; wMax: number }; theta: number[] } | null = null;
  let cols: number[][] | null = null;
  let home: () => void;
  let footer: string;

  if (scaraPose) {
    const setS = (k: keyof ScaraState) => (v: number) => setScara((st) => ({ ...st, [k]: v }));
    joints = [
      { label: theta(1), type: "revolute", value: scara.theta1, min: -Math.PI, max: Math.PI, set: setS("theta1") },
      { label: theta(2), type: "revolute", value: scara.theta2, min: -Math.PI, max: Math.PI, set: setS("theta2") },
      { label: "d₃", type: "prismatic", value: scara.d3, min: 0, max: SCARA.d3Max, set: setS("d3") },
      { label: theta(4), type: "revolute", value: scara.theta4, min: -Math.PI, max: Math.PI, set: setS("theta4") },
    ];
    ee = scaraPose.tool;
    ({ w, wMax } = scaraPose);
    detJ = scaraPose.detJ;
    singularKind = scaraSingularity(scara);
    presets = [
      { key: "outer", label: s.presets.outerBoundary, apply: () => setScara((st) => ({ ...st, theta2: 0 })) },
      { key: "inner", label: s.presets.innerBoundary, apply: () => setScara((st) => ({ ...st, theta2: Math.PI })) },
    ];
    home = () => setScara(SCARA_INIT);
    footer = s.footers.scara;
  } else if (customPose) {
    joints = custom.joints.map((j, i) => {
      const [min, max] = j.type === "revolute" ? REVOLUTE_RANGE : PRISMATIC_RANGE;
      return {
        label: j.type === "revolute" ? theta(i + 1) : `d${sub(i + 1)}`,
        type: j.type,
        value: customQ[i],
        min,
        max,
        set: (v: number) => setCustomQ((cq) => cq.map((x, k) => (k === i ? v : x))),
      };
    });
    ee = customPose.ee;
    w = customPose.w;
    wMax = Math.max(customWMax, w);
    singularKind = wMax <= 0 || w / wMax < SINGULAR_RATIO ? "rankLoss" : null;
    lastFrame = { frame: customPose.tool, target: "T", note: s.customFramesNote(custom.joints.length) };
    heatmap = allRevolute && custom.joints.length >= 2 ? { fk: customHeatFk, theta: customQ } : null;
    cols = customPose.cols;
    home = () => setCustomQ(custom === CUSTOM_EXAMPLE ? CUSTOM_EXAMPLE_HOME : custom.joints.map((j) => startValue(j.type)));
    footer = s.customFooter(custom.joints.length);
  } else {
    const p = armPose!;
    joints = q.map((v, i) => ({
      label: theta(i + 1),
      type: "revolute",
      value: v,
      min: -Math.PI,
      max: Math.PI,
      set: (nv: number) => setArmTheta((st) => ({ ...st, [armKey]: st[armKey].map((x, k) => (k === i ? nv : x)) })),
    }));
    ee = p.ee;
    ({ w, wMax } = p);
    detJ = p.detJ;
    singularKind = arm.singFn(q);
    lastFrame = { frame: p.frames[p.frames.length - 1], target: String(p.frames.length), note: s.framesNote(p.frames.length) };
    presets = arm.singularities.map((pr) => ({ key: pr.key, label: s.presets[pr.key], apply: () => setTheta(pr.theta) }));
    heatmap = { fk: arm.fk, theta: q };
    cols = p.cols;
    home = () => setTheta(arm.home);
    footer = s.footers[armKey];
  }

  const ellipsoid = cols && showEllipsoid ? ellipsoidFromCols(cols, ee) : null;
  const isSingular = singularKind !== null;
  const barFrac = wMax > 0 ? Math.max(0, Math.min(1, Math.sqrt(w / wMax))) : 0;
  const eeUnit = isScara ? "" : " m";
  const jointText = (j: JointView) => (j.type === "revolute" ? fmtDeg(toDeg(j.value)) : fmt(j.value));
  const randomize = () => joints.forEach((j) => j.set(rand(j.min, j.max)));

  // the bottom plot: revolute joints in degrees, prismatic joints in metres, then w
  const rev = joints.flatMap((j, i) => (j.type === "revolute" ? [i] : []));
  const pri = joints.flatMap((j, i) => (j.type === "prismatic" ? [i] : []));
  const order = [...rev, ...pri];
  const plotValues = [...order.map((i) => (joints[i].type === "revolute" ? toDeg(joints[i].value) : joints[i].value)), w];
  const plotLabels = [...order.map((i) => joints[i].label), "w"];
  const tracks: PlotTrack[] = [
    ...(rev.length ? [{ id: "revolute", label: s.plot.jointsTrack, channels: rev.map((_, k) => k), minSpan: 20, format: fmtDeg, height: 84 }] : []),
    ...(pri.length ? [{ id: "prismatic", label: s.plot.prismaticTrack, channels: pri.map((_, k) => rev.length + k), minSpan: 0.1, format: fmt, height: 40 }] : []),
    ...(showEllipsoid ? [{ id: "w", label: s.plot.manipulabilityTrack, channels: [order.length], minSpan: Math.max(wMax * 0.1, 1e-3), format: fmt3, height: 40 }] : []),
  ];

  const layerNames = [showFrames && !isScara ? s.frames : null, showEllipsoid && !isScara ? s.ellipsoid : null].filter(Boolean).join(", ");
  const sceneAlt = s.sceneAlt({
    robot: robotName,
    joints: joints.map((j) => `${j.label} ${jointText(j)}`).join("; "),
    ee: `x ${fmt(ee[0])}; y ${fmt(ee[1])}; z ${fmt(ee[2])}${eeUnit}`,
    w: fmt3(w),
    singular: singularKind ? s.alerts[singularKind] : null,
    layers: layerNames,
  });

  const checkbox = "h-4 w-4 accent-accent";
  // the plot restarts when the robot or its joint list changes
  const plotKey = isCustom ? `custom-${customTypes.join("")}` : robot;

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
            options={ROBOTS.map((key) => ({ key, label: key === "custom" ? s.customRobot : ROBOT_NAMES[key] }))}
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
        {isCustom && (
          <aside className="flex w-full shrink-0 flex-col gap-3 border-b border-border p-4 md:w-[22rem] md:overflow-y-auto md:border-b-0 md:border-r">
            <Card title={s.dh.title} theory={{ href: localized(THEORY.joints), label: s.theory }}>
              <DHTableEditor
                robot={custom}
                q={customQ}
                onChange={(r, nq) => {
                  setCustom(r);
                  setCustomQ(nq);
                }}
              />
            </Card>
          </aside>
        )}

        <div className="flex shrink-0 flex-col md:min-h-0 md:min-w-0 md:flex-1">
          <figure className="relative h-[55vh] shrink-0 md:h-auto md:min-h-0 md:flex-1" aria-label={robotName} aria-describedby="pg-scene-alt">
            {isScara ? (
              <SingularitiesScene robot="scara" scara={scara} sixdof={UR20_HOME} locale={locale} />
            ) : customPose ? (
              <CustomArmScene pose={customPose} types={customTypes} reach={reach} ellipsoid={ellipsoid} showFrames={showFrames} />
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
            <div className="pointer-events-none absolute bottom-3 left-4 text-xs text-muted">{footer}</div>
          </figure>
          <TimePlot key={plotKey} values={plotValues} labels={plotLabels} tracks={tracks} />
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-3 border-t border-border p-4 md:w-80 md:overflow-y-auto md:border-l md:border-t-0">
          <Card title={s.joints} theory={{ href: localized(THEORY.joints), label: s.theory }}>
            <div className="space-y-2">
              {joints.map((j, i) => (
                <Slider key={i} label={j.label} value={j.value} min={j.min} max={j.max} step={0.02 * (j.type === "revolute" ? 1 : 0.5)} display={jointText(j)} onChange={j.set} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={home}>{s.reset}</button>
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
              {lastFrame ? (
                <>
                  <Toggle pressed={showTransform} onClick={() => setShowTransform((v) => !v)}>
                    {s.fullTransform(lastFrame.target)}
                  </Toggle>
                  {showTransform && (
                    <div className="overflow-x-auto">
                      <MatrixDisplay rows={frameMatrix(lastFrame.frame)} format={fmt3} ariaLabel={s.transformAria(lastFrame.target)} />
                    </div>
                  )}
                  <p className="text-xs text-muted">{lastFrame.note}</p>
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
                  <span className="text-lg font-semibold">w = {fmt3(w)}</span>
                  {detJ !== null && <span className="text-xs text-muted">det J = {fmt3(detJ)}</span>}
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${isSingular ? "bg-danger" : "bg-success"}`}
                    style={{ width: `${barFrac * 100}%` }}
                  />
                </div>
                {customPose && <p className="text-xs text-muted">{s.measure[customPose.measure]}</p>}
              </div>
              {(presets.length > 0 || heatmap) && (
                <div className="flex flex-wrap gap-2">
                  {presets.map((p) => (
                    <button key={p.key} type="button" className={btn} onClick={p.apply}>{p.label}</button>
                  ))}
                  {heatmap && (
                    <Toggle pressed={showHeatmap} onClick={() => setShowHeatmap((v) => !v)}>
                      {s.map}
                    </Toggle>
                  )}
                </div>
              )}
              {heatmap && showHeatmap && (
                <div className="space-y-2">
                  <span className="text-xs text-muted">{s.manipulabilityMap}</span>
                  <ManipHeatmap fk={heatmap.fk} theta={heatmap.theta} jointCount={heatmap.theta.length} />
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
