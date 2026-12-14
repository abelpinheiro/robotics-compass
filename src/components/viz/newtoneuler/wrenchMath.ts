// Planar force and moment balance used by the two Newton–Euler widgets.
// z is out of the plane, so every moment is a scalar (its z component).
// wrenchMath.test.ts checks both against independent references: the balance
// about the centre of mass from the lesson, the existing 2R kernel, and
// Lagrange's equations by finite differences.

export type Vec2 = [number, number];

const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const scale = (s: number, v: Vec2): Vec2 => [s * v[0], s * v[1]];
/** z component of a × b */
export const cross2 = (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0];
const perp = (v: Vec2): Vec2 => [-v[1], v[0]];

// --- One link, isolated ------------------------------------------------------

/** Everything written in the frame {i} of the link, with joint i at the origin. */
export interface LinkInput {
  /** ^iP_{i+1}: position of joint i+1 */
  pNext: Vec2;
  /** ^iP_{C_i}: position of the centre of mass */
  pc: Vec2;
  m: number;
  /** moment of inertia about z through the centre of mass */
  I: number;
  /** acceleration of the centre of mass */
  aC: Vec2;
  /** angular acceleration ω̇ (z) */
  alpha: number;
  /** f_{i+1}: force this link applies on link i+1 (link i+1 applies −f_{i+1} back) */
  fNext: Vec2;
  /** n_{i+1}: moment this link applies on link i+1 (z) */
  nNext: number;
}

export interface LinkTerms {
  /** N_i = I ω̇ (in plane motion ω × Iω = 0) */
  N: number;
  nNext: number;
  /** (P_{C_i} × F_i)_z */
  pcF: number;
  /** (P_{i+1} × f_{i+1})_z */
  pf: number;
}

export interface LinkOutput {
  /** inertial force F_i = m a_C */
  F: Vec2;
  N: number;
  /** f_i = f_{i+1} + F_i, applied by link i−1 at joint i */
  f: Vec2;
  /** n_i about joint i; for a revolute joint about z, τ_i = n_i */
  n: number;
  terms: LinkTerms;
}

/** The moving-link equations of the lesson for a single link. */
export function linkBalance(l: LinkInput): LinkOutput {
  const F = scale(l.m, l.aC);
  const N = l.I * l.alpha;
  const f = add(l.fNext, F);
  const terms: LinkTerms = { N, nNext: l.nNext, pcF: cross2(l.pc, F), pf: cross2(l.pNext, l.fNext) };
  return { F, N, f, n: terms.N + terms.nNext + terms.pcF + terms.pf, terms };
}

/** Perpendicular distance from the origin to the line of action of a force through p. */
export function leverArm(p: Vec2, force: Vec2): number {
  const mag = Math.hypot(force[0], force[1]);
  return mag < 1e-12 ? 0 : Math.abs(cross2(p, force)) / mag;
}

// --- A planar chain of revolute links ------------------------------------------

export interface PlanarLink {
  /** joint to joint length, m */
  L: number;
  /** centre of mass distance from the proximal joint, along the link, m */
  lc: number;
  m: number;
  /** moment of inertia about z through the centre of mass */
  I: number;
}

/** The arm of the worked example, plus a third link. */
export const DEFAULT_CHAIN: PlanarLink[] = [
  { L: 1.0, lc: 0.5, m: 2.0, I: 0.08 },
  { L: 0.8, lc: 0.4, m: 1.2, I: 0.05 },
  { L: 0.6, lc: 0.3, m: 0.8, I: 0.03 },
];

export interface ChainState {
  /** relative joint angles */
  q: number[];
  qd: number[];
  qdd: number[];
}

export interface ChainSolution {
  /** joint positions p_1 … p_n and the tip p_{n+1}; p_1 is the base origin */
  joints: Vec2[];
  coms: Vec2[];
  omega: number[];
  alpha: number[];
  /** true acceleration of each centre of mass */
  aCom: Vec2[];
  /** F_k = m_k (a_Ck − g): with the gravity trick it already holds the weight */
  F: Vec2[];
  N: number[];
  /** f_j: force that link j−1 (or the base) applies on link j at joint j */
  f: Vec2[];
  /** n_j about joint j; the actuator torque τ_j */
  tau: number[];
  /** contrib[j][k]: what link k adds to τ_j, N_k + (c_k − p_j) × F_k, zero for k < j */
  contrib: number[][];
}

/**
 * Recursive Newton–Euler for a planar chain, in the base frame (x right, y up),
 * gravity g along −y, free tip. Joint axes are all +z.
 */
export function chainSolve(links: PlanarLink[], st: ChainState, g: number): ChainSolution {
  const n = links.length;
  const joints: Vec2[] = [[0, 0]];
  const coms: Vec2[] = [];
  const omega: number[] = [], alpha: number[] = [], aCom: Vec2[] = [];
  let phi = 0, w = 0, a = 0;
  let aJoint: Vec2 = [0, 0]; // true acceleration of the current joint

  // outward sweep
  for (let k = 0; k < n; k++) {
    phi += st.q[k];
    w += st.qd[k];
    a += st.qdd[k];
    const u: Vec2 = [Math.cos(phi), Math.sin(phi)];
    const p = joints[k];
    const rc = scale(links[k].lc, u);
    const rp = scale(links[k].L, u);
    coms.push(add(p, rc));
    joints.push(add(p, rp));
    // a = α × r + ω × (ω × r) = α perp(r) − ω² r
    const rel = (r: Vec2): Vec2 => sub(scale(a, perp(r)), scale(w * w, r));
    aCom.push(add(aJoint, rel(rc)));
    aJoint = add(aJoint, rel(rp));
    omega.push(w);
    alpha.push(a);
  }

  const gravity: Vec2 = [0, -g];
  const F = links.map((l, k) => scale(l.m, sub(aCom[k], gravity)));
  const N = links.map((l, k) => l.I * alpha[k]);

  // inward sweep
  const f: Vec2[] = new Array(n);
  const tau: number[] = new Array(n);
  let fNext: Vec2 = [0, 0], nNext = 0;
  for (let k = n - 1; k >= 0; k--) {
    f[k] = add(fNext, F[k]);
    tau[k] = N[k] + nNext + cross2(sub(coms[k], joints[k]), F[k]) + cross2(sub(joints[k + 1], joints[k]), fNext);
    fNext = f[k];
    nNext = tau[k];
  }

  const contrib = joints.slice(0, n).map((pj, j) =>
    links.map((_, k) => (k < j ? 0 : N[k] + cross2(sub(coms[k], pj), F[k]))),
  );

  return { joints, coms, omega, alpha, aCom, F, N, f, tau, contrib };
}
