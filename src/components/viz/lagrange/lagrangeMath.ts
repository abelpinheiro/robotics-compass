// Lagrangian dynamics of a planar chain of revolute links (all joint axes +z),
// in the base frame (x right, y up), gravity g along −y, base at height 0.
//
//   T = ½ q̇ᵀ M(q) q̇,   U = Σ m_k g y_Ck,
//   τ = M(q) q̈ + C(q, q̇) q̇ + g(q).
//
// M comes from the centre-of-mass Jacobians, C from the Christoffel symbols of M
// (with ∂M/∂q in closed form), and g(q) = ∂U/∂q.

import type { ChainState, PlanarLink, Vec2 } from "@/components/viz/newtoneuler/wrenchMath";

export interface LagrangeSolution {
  /** joint positions p_1 … p_n and the tip p_{n+1}; p_1 is the base origin */
  joints: Vec2[];
  coms: Vec2[];
  /** velocity of each centre of mass */
  vCom: Vec2[];
  /** absolute angular velocity of each link */
  omega: number[];
  /** ½ m_k |v_Ck|² */
  tTrans: number[];
  /** ½ I_k ω_k² */
  tRot: number[];
  /** m_k g y_Ck */
  u: number[];
  T: number;
  U: number;
  /** T − U */
  L: number;
  M: number[][];
  /** C(q, q̇): (C q̇)_k = Σ_j C_kj q̇_j */
  C: number[][];
  /** M q̈ */
  inertial: number[];
  /** C(q, q̇) q̇: centrifugal and Coriolis torques */
  velocity: number[];
  /** g(q) = ∂U/∂q */
  gravity: number[];
  tau: number[];
}

const zCross = (v: Vec2): Vec2 => [-v[1], v[0]];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];

export function lagrangeSolve(links: PlanarLink[], st: ChainState, g: number): LagrangeSolution {
  const n = links.length;
  const joints: Vec2[] = [[0, 0]];
  const coms: Vec2[] = [];
  let phi = 0;
  for (let k = 0; k < n; k++) {
    phi += st.q[k];
    const u: Vec2 = [Math.cos(phi), Math.sin(phi)];
    const p = joints[k];
    coms.push([p[0] + links[k].lc * u[0], p[1] + links[k].lc * u[1]]);
    joints.push([p[0] + links[k].L * u[0], p[1] + links[k].L * u[1]]);
  }

  // r[k][i] = P_Ck − p_i, the lever arm of joint i to the centre of mass of link k (i ≤ k)
  const r = (k: number, i: number) => sub(coms[k], joints[i]);

  // M_ij = Σ_{k ≥ max(i,j)} m_k r_ki · r_kj + I_k   (J_v column i of link k is ẑ × r_ki, J_ω column is 1)
  const M = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      let s = 0;
      for (let k = Math.max(i, j); k < n; k++) s += links[k].m * dot(r(k, i), r(k, j)) + links[k].I;
      return s;
    }),
  );

  // ∂r_ki/∂q_l = ẑ × r_{k,max(i,l)} for l ≤ k, zero otherwise (q_l turns everything after joint l)
  const dr = (k: number, i: number, l: number): Vec2 => (l > k ? [0, 0] : zCross(r(k, Math.max(i, l))));
  // ∂M_ij/∂q_l
  const dM = (i: number, j: number, l: number) => {
    let s = 0;
    for (let k = Math.max(i, j); k < n; k++) s += links[k].m * (dot(dr(k, i, l), r(k, j)) + dot(r(k, i), dr(k, j, l)));
    return s;
  };

  // C_kj = Σ_i c_ijk q̇_i,  c_ijk = ½ (∂M_kj/∂q_i + ∂M_ki/∂q_j − ∂M_ij/∂q_k)
  const C = Array.from({ length: n }, (_, k) =>
    Array.from({ length: n }, (_, j) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += 0.5 * (dM(k, j, i) + dM(k, i, j) - dM(i, j, k)) * st.qd[i];
      return s;
    }),
  );

  const mul = (A: number[][], x: number[]) => A.map((row) => row.reduce((s, a, j) => s + a * x[j], 0));
  const inertial = mul(M, st.qdd);
  const velocity = mul(C, st.qd);
  // g_j = ∂U/∂q_j = Σ_{k ≥ j} m_k g ∂y_Ck/∂q_j = Σ_{k ≥ j} m_k g (P_Ck − p_j)_x
  const gravity = Array.from({ length: n }, (_, j) => {
    let s = 0;
    for (let k = j; k < n; k++) s += links[k].m * g * r(k, j)[0];
    return s;
  });

  const vCom: Vec2[] = [], omega: number[] = [], tTrans: number[] = [], tRot: number[] = [], u: number[] = [];
  let w = 0;
  for (let k = 0; k < n; k++) {
    w += st.qd[k];
    let v: Vec2 = [0, 0];
    for (let i = 0; i <= k; i++) {
      const c = zCross(r(k, i));
      v = [v[0] + c[0] * st.qd[i], v[1] + c[1] * st.qd[i]];
    }
    vCom.push(v);
    omega.push(w);
    tTrans.push(0.5 * links[k].m * dot(v, v));
    tRot.push(0.5 * links[k].I * w * w);
    u.push(links[k].m * g * coms[k][1]);
  }
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const T = sum(tTrans) + sum(tRot);
  const U = sum(u);

  return {
    joints,
    coms,
    vCom,
    omega,
    tTrans,
    tRot,
    u,
    T,
    U,
    L: T - U,
    M,
    C,
    inertial,
    velocity,
    gravity,
    tau: inertial.map((a, k) => a + velocity[k] + gravity[k]),
  };
}
