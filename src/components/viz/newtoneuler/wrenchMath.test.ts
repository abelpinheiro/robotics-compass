import { describe, expect, it } from "vitest";
import { seededRandom, uniform } from "@/lib/kinematics/test-helpers";
import { neSolve } from "./newtonEulerMath";
import { chainSolve, cross2, DEFAULT_CHAIN, leverArm, linkBalance } from "./wrenchMath";
import type { ChainState, LinkInput, PlanarLink, Vec2 } from "./wrenchMath";

const close = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(tol);
const closeVec = (a: Vec2, b: Vec2, tol = 1e-9) => {
  close(a[0], b[0], tol);
  close(a[1], b[1], tol);
};

const rand = seededRandom(1914);
const u = (lo: number, hi: number) => uniform(rand, lo, hi);
const v2 = (r: number): Vec2 => [u(-r, r), u(-r, r)];

function randomLink(): LinkInput {
  return {
    pNext: v2(1.5), pc: v2(1), m: u(0.2, 5), I: u(0.01, 0.5),
    aC: v2(10), alpha: u(-8, 8), fNext: v2(30), nNext: u(-5, 5),
  };
}

describe("linkBalance (one isolated link)", () => {
  it("matches a hand-computed case", () => {
    // P_{i+1} = (1, 0), P_C = (0.5, 0), m = 2, I = 0.1, a_C = (0, 3), α = 2,
    // f_{i+1} = (0, 10), n_{i+1} = 0.5
    const out = linkBalance({
      pNext: [1, 0], pc: [0.5, 0], m: 2, I: 0.1, aC: [0, 3], alpha: 2, fNext: [0, 10], nNext: 0.5,
    });
    closeVec(out.F, [0, 6]);
    close(out.N, 0.2);
    closeVec(out.f, [0, 16]);
    close(out.terms.pcF, 3); // 0.5 × 6
    close(out.terms.pf, 10); // 1 × 10
    close(out.n, 0.2 + 0.5 + 3 + 10);
  });

  it("satisfies the force balance and Euler's equation about the centre of mass", () => {
    for (let c = 0; c < 50; c++) {
      const l = randomLink();
      const out = linkBalance(l);
      // F_i = f_i − f_{i+1}
      closeVec(out.F, [out.f[0] - l.fNext[0], out.f[1] - l.fNext[1]]);
      // N_i = n_i − n_{i+1} − P_C × f_i − (P_{i+1} − P_C) × f_{i+1}   (lesson, moving links)
      const rhs =
        out.n - l.nNext - cross2(l.pc, out.f) - cross2([l.pNext[0] - l.pc[0], l.pNext[1] - l.pc[1]], l.fNext);
      close(out.N, rhs);
      close(out.N, l.I * l.alpha);
    }
  });

  it("reduces to the static case when nothing accelerates", () => {
    for (let c = 0; c < 20; c++) {
      const l = { ...randomLink(), aC: [0, 0] as Vec2, alpha: 0 };
      const out = linkBalance(l);
      closeVec(out.f, l.fNext);
      close(out.n, l.nNext + cross2(l.pNext, l.fNext));
    }
  });

  it("gives the lever arm of a force: |P × F| = |F| d", () => {
    close(leverArm([1, 0], [0, 4]), 1);
    close(leverArm([1, 1], [1, 1]), 0); // line of action through the origin
    close(leverArm([2, 0.5], [3, 0]), 0.5);
    for (let c = 0; c < 20; c++) {
      const p = v2(2), F = v2(10);
      close(leverArm(p, F) * Math.hypot(...F), Math.abs(cross2(p, F)));
    }
  });
});

// --- Chain --------------------------------------------------------------------

function randomChain(n: number): PlanarLink[] {
  return Array.from({ length: n }, () => {
    const L = u(0.3, 1.5);
    return { L, lc: u(0.05, L), m: u(0.3, 4), I: u(0.01, 0.4) };
  });
}
function randomState(n: number): ChainState {
  const r = (s: number) => Array.from({ length: n }, () => u(-s, s));
  return { q: r(Math.PI), qd: r(3), qdd: r(5) };
}

/**
 * Independent reference: Lagrange's equations τ = d/dt ∂L/∂q̇ − ∂L/∂q, with
 * L = T − V built from the geometry alone and differentiated numerically.
 */
function lagrangeTorques(links: PlanarLink[], st: ChainState, g: number): number[] {
  const n = links.length;
  const geometry = (q: number[]) => {
    const p: Vec2[] = [[0, 0]], c: Vec2[] = [];
    let phi = 0;
    for (let k = 0; k < n; k++) {
      phi += q[k];
      const uk: Vec2 = [Math.cos(phi), Math.sin(phi)];
      c.push([p[k][0] + links[k].lc * uk[0], p[k][1] + links[k].lc * uk[1]]);
      p.push([p[k][0] + links[k].L * uk[0], p[k][1] + links[k].L * uk[1]]);
    }
    return { p, c };
  };
  const lagrangian = (q: number[], qd: number[]) => {
    const { p, c } = geometry(q);
    let T = 0, V = 0, w = 0;
    for (let k = 0; k < n; k++) {
      w += qd[k];
      // v_c = Σ_{j≤k} q̇_j ẑ × (c_k − p_j)
      let vx = 0, vy = 0;
      for (let j = 0; j <= k; j++) {
        vx += -qd[j] * (c[k][1] - p[j][1]);
        vy += qd[j] * (c[k][0] - p[j][0]);
      }
      T += 0.5 * links[k].m * (vx * vx + vy * vy) + 0.5 * links[k].I * w * w;
      V += links[k].m * g * c[k][1];
    }
    return T - V;
  };
  const bump = (x: number[], j: number, h: number) => x.map((v, i) => (i === j ? v + h : v));
  // L is quadratic in q̇, so the central difference is exact up to round-off
  const dLdqd = (q: number[], qd: number[], j: number) =>
    (lagrangian(q, bump(qd, j, 1e-3)) - lagrangian(q, bump(qd, j, -1e-3))) / 2e-3;
  const dLdq = (j: number) =>
    (lagrangian(bump(st.q, j, 1e-5), st.qd) - lagrangian(bump(st.q, j, -1e-5), st.qd)) / 2e-5;
  const at = (t: number) => ({
    q: st.q.map((q, i) => q + st.qd[i] * t + 0.5 * st.qdd[i] * t * t),
    qd: st.qd.map((v, i) => v + st.qdd[i] * t),
  });
  const h = 1e-4;
  return Array.from({ length: n }, (_, j) => {
    const plus = at(h), minus = at(-h);
    const ddt = (dLdqd(plus.q, plus.qd, j) - dLdqd(minus.q, minus.qd, j)) / (2 * h);
    return ddt - dLdq(j);
  });
}

describe("chainSolve (planar chain)", () => {
  it("reproduces the worked example of the lesson", () => {
    const deg = Math.PI / 180;
    const sol = chainSolve(DEFAULT_CHAIN.slice(0, 2), { q: [30 * deg, 60 * deg], qd: [1, 2], qdd: [1, 1] }, 9.81);
    close(sol.tau[0], 18.349, 1e-3);
    close(sol.tau[1], 1.140, 1e-3);
  });

  it("matches the closed form of a single link", () => {
    for (let c = 0; c < 20; c++) {
      const [l] = randomChain(1);
      const st = randomState(1);
      const g = u(0, 12);
      const sol = chainSolve([l], st, g);
      close(sol.tau[0], (l.m * l.lc * l.lc + l.I) * st.qdd[0] + l.m * g * l.lc * Math.cos(st.q[0]));
    }
  });

  it("matches the existing 2R kernel for two links", () => {
    for (let c = 0; c < 30; c++) {
      const links = randomChain(2);
      const st = randomState(2);
      const g = u(0, 12);
      const sol = chainSolve(links, st, g);
      const ref = neSolve(
        { L1: links[0].L, L2: links[1].L, Lc1: links[0].lc, Lc2: links[1].lc, m1: links[0].m, m2: links[1].m, I1: links[0].I, I2: links[1].I, g },
        { th1: st.q[0], th2: st.q[1], d1: st.qd[0], d2: st.qd[1], dd1: st.qdd[0], dd2: st.qdd[1] },
      );
      for (let k = 0; k < 2; k++) {
        closeVec(sol.coms[k], ref.links[k].comPos);
        closeVec(sol.aCom[k], ref.links[k].aCom);
        closeVec(sol.f[k], ref.links[k].force);
        close(sol.tau[k], ref.tau[k]);
      }
    }
  });

  it("matches Lagrange's equations for one, two and three links", () => {
    for (const n of [1, 2, 3]) {
      for (let c = 0; c < 15; c++) {
        const links = randomChain(n);
        const st = randomState(n);
        const g = u(0, 12);
        const sol = chainSolve(links, st, g);
        const ref = lagrangeTorques(links, st, g);
        sol.tau.forEach((t, j) => close(t, ref[j], 1e-5 * (1 + Math.abs(ref[j]))));
      }
    }
  });

  it("splits each torque into the contributions of the links after it", () => {
    for (let c = 0; c < 20; c++) {
      const links = randomChain(3);
      const sol = chainSolve(links, randomState(3), u(0, 12));
      for (let j = 0; j < 3; j++) {
        close(sol.contrib[j].reduce((s, x) => s + x, 0), sol.tau[j]);
        for (let k = 0; k < j; k++) expect(sol.contrib[j][k]).toBe(0);
        // f_j = Σ_{k ≥ j} F_k (free tip)
        const sum = sol.F.slice(j).reduce<Vec2>((s, F) => [s[0] + F[0], s[1] + F[1]], [0, 0]);
        closeVec(sol.f[j], sum);
      }
    }
  });

  it("agrees, link by link, with the isolated-link balance", () => {
    for (let c = 0; c < 20; c++) {
      const links = randomChain(3);
      const g = u(0, 12);
      const sol = chainSolve(links, randomState(3), g);
      for (let k = 0; k < 3; k++) {
        const p = sol.joints[k];
        const rel = (x: Vec2): Vec2 => [x[0] - p[0], x[1] - p[1]];
        const out = linkBalance({
          pNext: rel(sol.joints[k + 1]),
          pc: rel(sol.coms[k]),
          m: links[k].m,
          I: links[k].I,
          aC: [sol.aCom[k][0], sol.aCom[k][1] + g], // gravity trick: a − g
          alpha: sol.alpha[k],
          fNext: k < 2 ? sol.f[k + 1] : [0, 0],
          nNext: k < 2 ? sol.tau[k + 1] : 0,
        });
        closeVec(out.f, sol.f[k]);
        close(out.n, sol.tau[k]);
      }
    }
  });

  it("holds the weight alone when the chain is at rest", () => {
    const links = DEFAULT_CHAIN;
    const st = { q: [0.4, -0.7, 1.1], qd: [0, 0, 0], qdd: [0, 0, 0] };
    const sol = chainSolve(links, st, 9.81);
    for (let j = 0; j < 3; j++) {
      // τ_j = Σ_{k ≥ j} m_k g (x_Ck − x_j)
      let ref = 0;
      for (let k = j; k < 3; k++) ref += links[k].m * 9.81 * (sol.coms[k][0] - sol.joints[j][0]);
      close(sol.tau[j], ref);
    }
    expect(chainSolve(links, st, 0).tau.every((t) => Math.abs(t) < 1e-12)).toBe(true);
  });
});
