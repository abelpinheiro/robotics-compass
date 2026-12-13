"use client";

// Overlays shared by the playground's 3D scenes (URDF arms and the custom DH
// arm): token colours, link-frame triads, the manipulability ellipsoid and a
// target marker. All take z-up base coordinates and turn them to three's y-up.

import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type { Ellipsoid } from "./manipEllipsoid";
import type { LinkFrame } from "./frames";

/** A token's value on the canvas element (the scene sits inside the dark theme). */
export function useToken(name: string, fallback: string): string {
  const dom = useThree((s) => s.gl.domElement);
  return useMemo(() => getComputedStyle(dom).getPropertyValue(name).trim() || fallback, [dom, name, fallback]);
}

/** Ask for one more frame when an overlay unmounts (frameloop="demand" would keep the stale picture). */
export function useInvalidateOnUnmount() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => () => invalidate(), [invalidate]);
}

export function EllipsoidMesh({ e }: { e: Ellipsoid }) {
  const invalidate = useThree((s) => s.invalidate);
  const { pos, quat, scale } = useMemo(() => {
    const v0 = new THREE.Vector3(...e.axes[0]).normalize();
    const v1 = new THREE.Vector3(...e.axes[1]).normalize();
    const v2 = new THREE.Vector3().crossVectors(v0, v1).normalize();
    const m = new THREE.Matrix4().makeBasis(v0, v1, v2);
    return {
      pos: new THREE.Vector3(...e.center),
      quat: new THREE.Quaternion().setFromRotationMatrix(m),
      scale: new THREE.Vector3(e.radii[0], e.radii[1], e.radii[2]),
    };
  }, [e]);
  useEffect(() => invalidate(), [pos, quat, scale, invalidate]);
  useInvalidateOnUnmount();
  const color = useToken("--success", "#34d399");
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh position={pos} quaternion={quat} scale={scale}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshStandardMaterial color={color} transparent opacity={0.28} depthWrite={false} emissive={color} emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
}

export function Marker({ pos }: { pos: [number, number, number] }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [pos, invalidate]);
  useInvalidateOnUnmount();
  const color = useToken("--danger", "#f472b6");
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh position={pos}>
        <sphereGeometry args={[0.05, 20, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

const labelClass =
  "pointer-events-none select-none rounded border border-border bg-surface/80 px-1 font-mono text-xs text-foreground";

/**
 * RGB triads (x red, y green, z blue) at the base and at every given frame,
 * labelled {0} and then `labels` (default {1}, {2}, …). Frames are in the
 * z-up base coordinates of the kinematics; the group turns them to three's y-up.
 */
export function Frames({ frames, size, labels }: { frames: LinkFrame[]; size: number; labels?: string[] }) {
  const invalidate = useThree((s) => s.invalidate);
  const matrices = useMemo(
    () =>
      frames.map((f) =>
        new THREE.Matrix4().set(
          f.x[0], f.y[0], f.z[0], f.o[0],
          f.x[1], f.y[1], f.z[1], f.o[1],
          f.x[2], f.y[2], f.z[2], f.o[2],
          0, 0, 0, 1,
        ),
      ),
    [frames],
  );
  useEffect(() => invalidate(), [matrices, invalidate]);
  useInvalidateOnUnmount();
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <axesHelper args={[size * 1.4]} />
      <Html position={[0, -size * 0.5, 0]} center>
        <span className={labelClass}>{"{0}"}</span>
      </Html>
      {matrices.map((m, i) => (
        <group key={i} matrix={m} matrixAutoUpdate={false}>
          <axesHelper args={[size]} />
          <Html position={[size * 0.35, size * 0.35, size * 0.35]} center>
            <span className={labelClass}>{labels?.[i] ?? `{${i + 1}}`}</span>
          </Html>
        </group>
      ))}
    </group>
  );
}
