import { describe, expect, test } from "vitest";
import { chain, rotX, rotY, rotZ, transX, transZ } from "@/lib/kinematics/mat4";
import { expectMatClose, expectVecClose, seededRandom, uniform } from "@/lib/kinematics/test-helpers";
import { frameMatrix, type LinkFrame, type Vec3 } from "./frames";
import { ur20FK } from "./ur20Math";
import { kukaFK } from "./kukaMath";
import { iiwaFK } from "./iiwaMath";

type FK = (t: number[]) => { origins: Vec3[]; frames: LinkFrame[]; ee: Vec3; cols: number[][] };

// Joint axes in each joint's own frame, copied from the URDF files in public/models.
const ARMS: { name: string; fk: FK; axes: Vec3[] }[] = [
  { name: "UR20", fk: ur20FK, axes: Array.from({ length: 6 }, () => [0, 0, 1] as Vec3) },
  {
    name: "KUKA KR6",
    fk: kukaFK,
    axes: [[0, 0, -1], [0, 1, 0], [0, 1, 0], [-1, 0, 0], [0, 1, 0], [-1, 0, 0]],
  },
  {
    name: "LBR iiwa",
    fk: iiwaFK,
    axes: [[0, 0, 1], [0, 1, 0], [0, 0, 1], [0, -1, 0], [0, 0, 1], [0, 1, 0], [0, 0, 1]],
  },
];

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rotOf = (f: LinkFrame) => frameMatrix(f).slice(0, 3).map((r) => r.slice(0, 3));
const apply = (R: number[][], v: Vec3): Vec3 => [0, 1, 2].map((r) => R[r][0] * v[0] + R[r][1] * v[1] + R[r][2] * v[2]) as Vec3;

function poses(n: number, seed: number) {
  const rand = seededRandom(seed);
  return Array.from({ length: 12 }, () => Array.from({ length: n }, () => uniform(rand, -Math.PI, Math.PI)));
}

describe.each(ARMS)("$name link frames", ({ fk, axes }) => {
  const thetas = poses(axes.length, 7);

  test("every frame is orthonormal and right-handed", () => {
    for (const t of thetas)
      for (const f of fk(t).frames) {
        for (const v of [f.x, f.y, f.z]) expect(Math.abs(dot(v, v) - 1)).toBeLessThan(1e-12);
        expect(Math.abs(dot(f.x, f.y))).toBeLessThan(1e-12);
        expect(Math.abs(dot(f.y, f.z))).toBeLessThan(1e-12);
        expect(Math.abs(dot(f.z, f.x))).toBeLessThan(1e-12);
        expectVecClose(cross(f.x, f.y), f.z);
      }
  });

  test("frame origins are the joint origins, and the last one is the end effector", () => {
    for (const t of thetas) {
      const p = fk(t);
      expect(p.frames).toHaveLength(axes.length);
      p.frames.forEach((f, i) => expectVecClose(f.o, p.origins[i]));
      expectVecClose(p.frames.at(-1)!.o, p.ee);
    }
  });

  test("each joint axis, carried by its frame, is the Jacobian's angular column", () => {
    for (const t of thetas) {
      const p = fk(t);
      p.frames.forEach((f, i) => expectVecClose(apply(rotOf(f), axes[i]), p.cols[i].slice(3, 6), 1e-12));
    }
  });

  test("the end-effector frame moves as the Jacobian says (central differences)", () => {
    const h = 1e-6;
    for (const t of thetas.slice(0, 4)) {
      const p = fk(t);
      for (let i = 0; i < t.length; i++) {
        const plus = fk(t.map((v, k) => (k === i ? v + h : v)));
        const minus = fk(t.map((v, k) => (k === i ? v - h : v)));
        const dp = plus.ee.map((v, k) => (v - minus.ee[k]) / (2 * h));
        expectVecClose(dp, p.cols[i].slice(0, 3), 1e-7);
        // Ṙ·Rᵀ = [ω]× for a unit joint rate
        const Rp = rotOf(plus.frames.at(-1)!), Rm = rotOf(minus.frames.at(-1)!), R = rotOf(p.frames.at(-1)!);
        const dR = Rp.map((row, r) => row.map((v, c) => (v - Rm[r][c]) / (2 * h)));
        const W = dR.map((row) => [0, 1, 2].map((c) => row[0] * R[c][0] + row[1] * R[c][1] + row[2] * R[c][2]));
        const [wx, wy, wz] = p.cols[i].slice(3, 6);
        expectMatClose(W, [[0, -wz, wy], [wz, 0, -wx], [-wy, wx, 0]], 1e-7);
      }
    }
  });
});

describe("closed-form references", () => {
  test("UR20 end-effector frame equals Rz(π) times the classic UR DH chain", () => {
    // Universal Robots' published table, classic (standard) DH: Rz(θ)·Tz(d)·Tx(a)·Rx(α).
    const d = [0.2363, 0, 0, 0.201, 0.1593, 0.1543];
    const a = [0, -0.862, -0.7287, 0, 0, 0];
    const alpha = [Math.PI / 2, 0, 0, Math.PI / 2, -Math.PI / 2, 0];
    for (const t of poses(6, 11)) {
      const classic = chain(rotZ(Math.PI), ...t.flatMap((th, i) => [rotZ(th), transZ(d[i]), transX(a[i]), rotX(alpha[i])]));
      expectMatClose(frameMatrix(ur20FK(t).frames[5]), classic, 1e-9);
    }
  });

  test("KUKA KR6: stretched pose, then a pure turn of joint 1 about −z", () => {
    const zero = kukaFK([0, 0, 0, 0, 0, 0]);
    expectMatClose(frameMatrix(zero.frames[5]), chain(transX(0.98), transZ(0.435)), 1e-12);
    for (const q1 of [0.4, -1.3, 2.9]) {
      expectMatClose(frameMatrix(kukaFK([q1, 0, 0, 0, 0, 0]).frames[5]), chain(rotZ(-q1), transX(0.98), transZ(0.435)), 1e-12);
    }
  });

  test("LBR iiwa: upright pose, then a pure turn of joint 2 about +y at 0.36 m", () => {
    const zero = iiwaFK([0, 0, 0, 0, 0, 0, 0]);
    expectMatClose(frameMatrix(zero.frames[6]), transZ(1.261), 1e-12);
    for (const q2 of [0.5, -1.1]) {
      expectMatClose(
        frameMatrix(iiwaFK([0, q2, 0, 0, 0, 0, 0]).frames[6]),
        chain(transZ(0.36), rotY(q2), transZ(0.901)),
        1e-12,
      );
    }
  });
});
