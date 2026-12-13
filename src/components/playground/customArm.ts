// "My robot (DH)": an arm the reader describes with a modified (Craig) DH table.
// Kinematics come from the shared kernel (src/lib/kinematics), so the playground
// computes exactly what the lessons teach:
//   ^{i-1}_iT = Rot_X(α_{i-1})·Trans_X(a_{i-1})·Rot_Z(θ_i)·Trans_Z(d_i),
// joint i moves about (revolute) or along (prismatic) Z_i, and the tool frame
// {T} hangs off frame {n} by one more constant row ^n_T T.

import { geometricJacobian, modifiedDH, type JointType, type ModifiedDHRow } from "@/lib/kinematics/dh";
import { mul, type Mat4 } from "@/lib/kinematics/mat4";
import { frameFromMat4, type LinkFrame, type Vec3 } from "./frames";
import { det, mulABt, transpose } from "./linalg";

/** One joint's row. For a revolute joint θ is the variable (its value here is
 * ignored); for a prismatic joint d is. Angles in radians, lengths in metres. */
export interface CustomJoint {
  type: JointType;
  alpha: number;
  a: number;
  d: number;
  theta: number;
}

/** The constant row ^n_T T placing the tool frame {T}. */
export type ToolRow = ModifiedDHRow;

export interface CustomRobot {
  joints: CustomJoint[];
  tool: ToolRow;
}

export const MAX_JOINTS = 7;
/** Slider ranges of the joint variables. */
export const REVOLUTE_RANGE: [number, number] = [-Math.PI, Math.PI];
export const PRISMATIC_RANGE: [number, number] = [0, 1];

const deg = Math.PI / 180;

/** The example of the redesign: a 3R arm with a 0.4 m column and 0.6 m / 0.5 m links. */
export const CUSTOM_EXAMPLE: CustomRobot = {
  joints: [
    { type: "revolute", alpha: 0, a: 0, d: 0.4, theta: 0 },
    { type: "revolute", alpha: 90 * deg, a: 0, d: 0, theta: 0 },
    { type: "revolute", alpha: 0, a: 0.6, d: 0, theta: 0 },
  ],
  tool: { alpha: 0, a: 0.5, d: 0, theta: 0 },
};
export const CUSTOM_EXAMPLE_HOME = [0, 20 * deg, -40 * deg];

/** The row a newly added joint gets, and its starting value. */
export const NEW_JOINT: CustomJoint = { type: "revolute", alpha: 0, a: 0.3, d: 0, theta: 0 };
export const startValue = (type: JointType) => (type === "prismatic" ? 0.2 : 0);

/** The DH rows of the robot at joint values q. */
export function customRows(robot: CustomRobot, q: readonly number[]): ModifiedDHRow[] {
  return robot.joints.map((j, i) =>
    j.type === "revolute"
      ? { alpha: j.alpha, a: j.a, d: j.d, theta: q[i] }
      : { alpha: j.alpha, a: j.a, d: q[i], theta: j.theta },
  );
}

/** Which Jacobian w is taken over: Jᵥ (3×n) below six joints, J (6×n) from six up. */
export type Measure = "linear" | "full";

export interface CustomPose {
  /** frames {1}…{n} */
  frames: LinkFrame[];
  /** tool frame {T} */
  tool: LinkFrame;
  /** Q_i = O_{i−1} + a_{i−1}·X_{i−1}, the corner of each link (last one for {T}) */
  corners: Vec3[];
  ee: Vec3;
  /** geometric Jacobian columns, each [linear; angular] */
  cols: number[][];
  w: number;
  measure: Measure;
}

/**
 * Manipulability w = √det(M·Mᵀ) of M = Jᵥ (n < 6) or J (n ≥ 6); when M has more
 * rows than columns, √det(Mᵀ·M) (the volume spanned by the columns) instead.
 * For six joints this is |det J|, as for the industrial arms.
 */
export function manipulability(cols: readonly number[][]): { w: number; measure: Measure } {
  const n = cols.length;
  const measure: Measure = n < 6 ? "linear" : "full";
  const M = transpose(cols.map((c) => (measure === "linear" ? c.slice(0, 3) : c.slice())));
  const G = M.length <= n ? mulABt(M, M) : mulABt(transpose(M), transpose(M));
  return { w: Math.sqrt(Math.max(0, det(G))), measure };
}

export function customFK(robot: CustomRobot, q: readonly number[]): CustomPose {
  const rows = customRows(robot, q);
  const T: Mat4[] = [];
  rows.forEach((r, i) => T.push(i === 0 ? modifiedDH(r) : mul(T[i - 1], modifiedDH(r))));
  const base: Mat4 = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const last = T.length ? T[T.length - 1] : base;
  const toolT = mul(last, modifiedDH(robot.tool));
  const frames = T.map(frameFromMat4);
  const tool = frameFromMat4(toolT);
  const parents = [frameFromMat4(base), ...frames];
  const aOf = [...rows.map((r) => r.a), robot.tool.a];
  const corners = aOf.map((a, i): Vec3 => {
    const p = parents[i];
    return [p.o[0] + a * p.x[0], p.o[1] + a * p.x[1], p.o[2] + a * p.x[2]];
  });
  const J = geometricJacobian(T, toolT, robot.joints.map((j) => j.type));
  const cols = transpose(J);
  return { frames, tool, corners, ee: tool.o, cols, ...manipulability(cols) };
}

/** Deterministic PRNG (mulberry32), so the estimate below is stable. */
function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * An estimate of the largest w over the joint ranges, for scaling the bar and
 * the singular threshold: the max over `samples` seeded random configurations.
 */
export function estimateWMax(robot: CustomRobot, samples = 600, seed = 1): number {
  const rand = prng(seed);
  let best = 0;
  for (let k = 0; k < samples; k++) {
    const q = robot.joints.map((j) => {
      const [lo, hi] = j.type === "revolute" ? REVOLUTE_RANGE : PRISMATIC_RANGE;
      return lo + (hi - lo) * rand();
    });
    best = Math.max(best, customFK(robot, q).w);
  }
  return best;
}

/** Parse a number typed with a dot or a decimal comma (and an optional − or -). */
export function parseDecimal(text: string): number | null {
  const s = text.trim().replace("−", "-").replace(",", ".");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  return Number(s);
}
