import { describe, expect, test } from "vitest";
import { expectVecClose, seededRandom, uniform } from "@/lib/kinematics/test-helpers";
import {
  CUSTOM_EXAMPLE,
  customFK,
  estimateWMax,
  manipulability,
  parseDecimal,
  type CustomJoint,
  type CustomRobot,
} from "./customArm";
import { det } from "./linalg";

const deg = Math.PI / 180;
const rand = seededRandom(3);
const randQ = (r: CustomRobot) => r.joints.map((j) => (j.type === "revolute" ? uniform(rand, -Math.PI, Math.PI) : uniform(rand, 0, 1)));
const norm = (v: number[]) => Math.hypot(...v);
const crossN = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Determinant by cofactor (Laplace) expansion: independent of the elimination in linalg. */
function laplace(m: number[][]): number {
  if (m.length === 1) return m[0][0];
  return m[0].reduce((s, v, c) => s + (c % 2 ? -1 : 1) * v * laplace(m.slice(1).map((r) => r.filter((_, k) => k !== c))), 0);
}

const R = (alpha: number, a: number, d: number): CustomJoint => ({ type: "revolute", alpha, a, d, theta: 0 });
const P = (alpha: number, a: number, theta: number): CustomJoint => ({ type: "prismatic", alpha, a, d: 0, theta });

const MIXED: CustomRobot = {
  joints: [R(0, 0, 0.3), P(-90 * deg, 0.2, 30 * deg), R(45 * deg, 0.4, 0.1), P(90 * deg, 0, 0), R(-60 * deg, 0.25, 0.05)],
  tool: { alpha: 20 * deg, a: 0.1, d: 0.15, theta: 10 * deg },
};
const SIX_R: CustomRobot = {
  joints: [R(0, 0, 0.3), R(90 * deg, 0.1, 0), R(0, 0.5, 0.05), R(90 * deg, 0.05, 0.4), R(-90 * deg, 0, 0), R(90 * deg, 0, 0)],
  tool: { alpha: 0, a: 0, d: 0.1, theta: 0 },
};
const SEVEN_R: CustomRobot = { joints: [...SIX_R.joints, R(-90 * deg, 0.1, 0.1)], tool: SIX_R.tool };

describe("det", () => {
  test("agrees with cofactor expansion", () => {
    for (let n = 1; n <= 5; n++) {
      const m = Array.from({ length: n }, () => Array.from({ length: n }, () => uniform(rand, -2, 2)));
      expect(det(m)).toBeCloseTo(laplace(m), 12);
    }
  });
  test("a singular matrix gives 0", () => {
    expect(det([[1, 2], [2, 4]])).toBe(0);
  });
});

describe("the 3R example", () => {
  test("end effector matches the elbow-arm closed form", () => {
    for (let k = 0; k < 10; k++) {
      const [q1, q2, q3] = randQ(CUSTOM_EXAMPLE);
      const r = 0.6 * Math.cos(q2) + 0.5 * Math.cos(q2 + q3);
      const expected = [r * Math.cos(q1), r * Math.sin(q1), 0.4 + 0.6 * Math.sin(q2) + 0.5 * Math.sin(q2 + q3)];
      expectVecClose(customFK(CUSTOM_EXAMPLE, [q1, q2, q3]).ee, expected);
    }
  });

  test("w is |det Jᵥ| = L₂·L₃·|sin θ₃|·|L₂cos θ₂ + L₃cos(θ₂+θ₃)|", () => {
    for (let k = 0; k < 10; k++) {
      const [q1, q2, q3] = randQ(CUSTOM_EXAMPLE);
      const p = customFK(CUSTOM_EXAMPLE, [q1, q2, q3]);
      const expected = 0.6 * 0.5 * Math.abs(Math.sin(q3)) * Math.abs(0.6 * Math.cos(q2) + 0.5 * Math.cos(q2 + q3));
      expect(p.measure).toBe("linear");
      expect(p.w).toBeCloseTo(expected, 12);
    }
  });

  test("stretched elbow is singular", () => {
    // w = √det: rounding noise of ~1e-17 in det(J·Jᵀ) becomes ~1e-8
    expect(customFK(CUSTOM_EXAMPLE, [0.3, 0.7, 0]).w).toBeLessThan(1e-7);
  });
});

describe("any robot", () => {
  test("Jacobian linear columns are the central differences of the end effector (revolute and prismatic)", () => {
    const h = 1e-6;
    for (const robot of [MIXED, SIX_R, SEVEN_R]) {
      const q = randQ(robot);
      const p = customFK(robot, q);
      q.forEach((_, i) => {
        const plus = customFK(robot, q.map((v, k) => (k === i ? v + h : v))).ee;
        const minus = customFK(robot, q.map((v, k) => (k === i ? v - h : v))).ee;
        expectVecClose(plus.map((v, k) => (v - minus[k]) / (2 * h)), p.cols[i].slice(0, 3), 1e-7);
      });
    }
  });

  test("link corners: |a| along X_{i−1}, then |d| along Z_i", () => {
    const q = randQ(MIXED);
    const p = customFK(MIXED, q);
    const parents = [{ o: [0, 0, 0] }, ...p.frames];
    const children = [...p.frames, p.tool];
    const a = [...MIXED.joints.map((j) => j.a), MIXED.tool.a];
    const d = [...MIXED.joints.map((j, i) => (j.type === "prismatic" ? q[i] : j.d)), MIXED.tool.d];
    p.corners.forEach((c, i) => {
      const toCorner = c.map((v, k) => v - parents[i].o[k]);
      const toChild = children[i].o.map((v, k) => v - c[k]);
      expect(norm(toCorner)).toBeCloseTo(Math.abs(a[i]), 12);
      expect(norm(toChild)).toBeCloseTo(Math.abs(d[i]), 12);
      expect(norm(crossN(toChild, children[i].z))).toBeLessThan(1e-12);
    });
  });

  test("one prismatic joint slides along Z₀", () => {
    const robot: CustomRobot = { joints: [P(0, 0, 0)], tool: { alpha: 0, a: 0, d: 0, theta: 0 } };
    expectVecClose(customFK(robot, [0.37]).ee, [0, 0, 0.37]);
  });
});

describe("manipulability", () => {
  test("one joint: the length of its linear column", () => {
    expect(manipulability([[3, 4, 0, 0, 0, 1]]).w).toBeCloseTo(5, 12);
  });
  test("two joints: the area spanned by the linear columns", () => {
    const a = [1, 2, 0.5], b = [-0.3, 1, 2];
    expect(manipulability([[...a, 0, 0, 1], [...b, 1, 0, 0]]).w).toBeCloseTo(norm(crossN(a, b)), 12);
  });
  test("six joints: |det J| over the full Jacobian", () => {
    const p = customFK(SIX_R, randQ(SIX_R));
    expect(p.measure).toBe("full");
    const J = [0, 1, 2, 3, 4, 5].map((r) => p.cols.map((c) => c[r]));
    expect(p.w).toBeCloseTo(Math.abs(laplace(J)), 10);
  });
  test("seven joints: √det(J·Jᵀ) by Cauchy–Binet (sum of the 6×6 minors squared)", () => {
    const p = customFK(SEVEN_R, randQ(SEVEN_R));
    const J = [0, 1, 2, 3, 4, 5].map((r) => p.cols.map((c) => c[r]));
    let sum = 0;
    for (let skip = 0; skip < 7; skip++) sum += laplace(J.map((row) => row.filter((_, c) => c !== skip))) ** 2;
    expect(p.w).toBeCloseTo(Math.sqrt(sum), 10);
  });
});

describe("estimateWMax", () => {
  test("is deterministic and bounds the example's w at its best known pose", () => {
    const a = estimateWMax(CUSTOM_EXAMPLE, 300);
    expect(estimateWMax(CUSTOM_EXAMPLE, 300)).toBe(a);
    // the example peaks near θ₃ = ±90°, θ₂ chosen so the arm reaches farthest
    expect(a).toBeGreaterThan(0.9 * customFK(CUSTOM_EXAMPLE, [0, -0.69, Math.PI / 2]).w);
  });
});

describe("parseDecimal", () => {
  test.each([
    ["1.5", 1.5],
    ["1,5", 1.5],
    ["-0,25", -0.25],
    ["−0,25", -0.25],
    [" 2 ", 2],
    [".5", 0.5],
    ["3.", 3],
  ])("%s → %d", (s, v) => expect(parseDecimal(s)).toBe(v));
  test.each(["", "-", "abc", "1,2,3", "1e3", "--1"])("rejects %s", (s) => expect(parseDecimal(s)).toBeNull());
});
