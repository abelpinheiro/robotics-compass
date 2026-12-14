import { describe, expect, it } from "vitest";
import { chainSolve, DEFAULT_CHAIN } from "@/components/viz/newtoneuler/wrenchMath";
import type { ChainState, PlanarLink } from "@/components/viz/newtoneuler/wrenchMath";
import { lagrangeSolve } from "./lagrangeMath";

const deg = Math.PI / 180;
const G = 9.81;
const u = (a: number, b: number) => a + Math.random() * (b - a);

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

const EXAMPLE: ChainState = { q: [30 * deg, 60 * deg], qd: [1, 2], qdd: [1, 1] };

describe("lagrangeSolve: the worked example (2R arm)", () => {
  const links = DEFAULT_CHAIN.slice(0, 2);
  const sol = lagrangeSolve(links, EXAMPLE, G);

  it("has the closed-form mass matrix, velocity and gravity terms", () => {
    // hand computation: M11 = m1 lc1² + I1 + m2 (l1² + lc2² + 2 l1 lc2 c2) + I2, …
    const [l1, lc1, m1, I1] = [1, 0.5, 2, 0.08];
    const [lc2, m2, I2] = [0.4, 1.2, 0.05];
    const c2 = Math.cos(60 * deg), s2 = Math.sin(60 * deg);
    const M11 = m1 * lc1 ** 2 + I1 + m2 * (l1 ** 2 + lc2 ** 2 + 2 * l1 * lc2 * c2) + I2;
    const M12 = m2 * (lc2 ** 2 + l1 * lc2 * c2) + I2;
    const M22 = m2 * lc2 ** 2 + I2;
    const h = m2 * l1 * lc2 * s2;
    expect(sol.M[0][0]).toBeCloseTo(M11, 12);
    expect(sol.M[0][1]).toBeCloseTo(M12, 12);
    expect(sol.M[1][0]).toBeCloseTo(M12, 12);
    expect(sol.M[1][1]).toBeCloseTo(M22, 12);
    expect(sol.velocity[0]).toBeCloseTo(-h * (2 * 1 * 2 + 2 * 2), 12);
    expect(sol.velocity[1]).toBeCloseTo(h * 1 * 1, 12);
    expect(sol.gravity[0]).toBeCloseTo((m1 * lc1 + m2 * l1) * G * Math.cos(30 * deg) + m2 * G * lc2 * Math.cos(90 * deg), 12);
    expect(sol.gravity[1]).toBeCloseTo(0, 12);
  });

  it("gives the numbers printed in the lesson", () => {
    expect(sol.M.flat().map((v) => +v.toFixed(3))).toEqual([2.502, 0.482, 0.482, 0.242]);
    expect(sol.inertial.map((v) => +v.toFixed(3))).toEqual([2.984, 0.724]);
    expect(sol.velocity.map((v) => +v.toFixed(3))).toEqual([-3.326, 0.416]);
    expect(sol.gravity.map((v) => +v.toFixed(3))).toEqual([18.691, 0]);
    expect(sol.tau.map((v) => +v.toFixed(3))).toEqual([18.349, 1.14]);
    expect(sol.T).toBeCloseTo(2.699, 12);
    expect(sol.U).toBeCloseTo(15.4998, 10);
  });
});

describe("lagrangeSolve: random chains of one to three links", () => {
  it("agrees with recursive Newton–Euler", () => {
    for (const n of [1, 2, 3]) {
      for (let t = 0; t < 20; t++) {
        const links = randomChain(n), st = randomState(n);
        const lag = lagrangeSolve(links, st, G).tau;
        const ne = chainSolve(links, st, G).tau;
        lag.forEach((v, k) => expect(v).toBeCloseTo(ne[k], 9));
      }
    }
  });

  it("has a symmetric, positive-definite M with T = ½ q̇ᵀ M q̇", () => {
    for (const n of [1, 2, 3]) {
      for (let t = 0; t < 20; t++) {
        const links = randomChain(n), st = randomState(n);
        const s = lagrangeSolve(links, st, G);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) expect(s.M[i][j]).toBeCloseTo(s.M[j][i], 12);
        const quad = (x: number[]) => x.reduce((a, xi, i) => a + xi * s.M[i].reduce((b, mij, j) => b + mij * x[j], 0), 0);
        expect(0.5 * quad(st.qd)).toBeCloseTo(s.T, 10);
        expect(quad(randomState(n).qd)).toBeGreaterThan(0);
      }
    }
  });

  it("has g(q) equal to the gradient of U (finite differences)", () => {
    for (const n of [1, 2, 3]) {
      const links = randomChain(n), st = randomState(n);
      const s = lagrangeSolve(links, st, G);
      for (let j = 0; j < n; j++) {
        const h = 1e-6;
        const at = (d: number) => lagrangeSolve(links, { ...st, q: st.q.map((q, i) => (i === j ? q + d : q)) }, G).U;
        expect(s.gravity[j]).toBeCloseTo((at(h) - at(-h)) / (2 * h), 6);
      }
    }
  });

  it("makes Ṁ − 2C skew-symmetric (Ṁ by finite differences along the motion)", () => {
    for (const n of [1, 2, 3]) {
      const links = randomChain(n), st = randomState(n);
      const s = lagrangeSolve(links, st, G);
      const h = 1e-6;
      const Mat = (d: number) => lagrangeSolve(links, { ...st, q: st.q.map((q, i) => q + st.qd[i] * d) }, G).M;
      const Mp = Mat(h), Mm = Mat(-h);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const Nij = (Mp[i][j] - Mm[i][j]) / (2 * h) - 2 * s.C[i][j];
          const Nji = (Mp[j][i] - Mm[j][i]) / (2 * h) - 2 * s.C[j][i];
          expect(Nij + Nji).toBeCloseTo(0, 6);
        }
      }
    }
  });

  it("balances energy: dE/dt = q̇ᵀ τ along the motion", () => {
    for (const n of [1, 2, 3]) {
      const links = randomChain(n), st = randomState(n);
      const tau = lagrangeSolve(links, st, G).tau;
      const E = (t: number) => {
        const s = lagrangeSolve(
          links,
          {
            q: st.q.map((q, i) => q + st.qd[i] * t + 0.5 * st.qdd[i] * t * t),
            qd: st.qd.map((v, i) => v + st.qdd[i] * t),
            qdd: st.qdd,
          },
          G,
        );
        return s.T + s.U;
      };
      const h = 1e-5;
      const power = st.qd.reduce((a, v, i) => a + v * tau[i], 0);
      expect((E(h) - E(-h)) / (2 * h)).toBeCloseTo(power, 5);
    }
  });

  it("splits T into the energy of each link", () => {
    const links = randomChain(3), st = randomState(3);
    const s = lagrangeSolve(links, st, G);
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    expect(sum(s.tTrans) + sum(s.tRot)).toBeCloseTo(s.T, 12);
    expect(s.L).toBeCloseTo(s.T - s.U, 12);
    s.omega.forEach((w, k) => expect(w).toBeCloseTo(sum(st.qd.slice(0, k + 1)), 12));
  });
});
