"use client";

import { useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { JointType } from "@/lib/kinematics/dh";
import type { Vec3 } from "./frames";
import type { CustomPose } from "./customArm";
import type { Ellipsoid } from "./manipEllipsoid";
import { EllipsoidMesh, Frames, useToken } from "./SceneOverlays";

const Y = new THREE.Vector3(0, 1, 0);

/** A cylinder from a to b (skipped when they coincide). */
function Segment({ a, b, radius, color }: { a: Vec3; b: Vec3; radius: number; color: string }) {
  const g = useMemo(() => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const length = dir.length();
    return {
      length,
      mid: va.add(vb).multiplyScalar(0.5),
      quat: new THREE.Quaternion().setFromUnitVectors(Y, length > 0 ? dir.normalize() : Y),
    };
  }, [a, b]);
  if (g.length < 1e-6) return null;
  return (
    <mesh position={g.mid} quaternion={g.quat}>
      <cylinderGeometry args={[radius, radius, g.length, 20]} />
      <meshStandardMaterial color={color} metalness={0.15} roughness={0.55} />
    </mesh>
  );
}

/** Joint body on Z_i: a short cylinder (revolute) or a square sleeve (prismatic). */
function Joint({ o, z, type, size, color }: { o: Vec3; z: Vec3; type: JointType; size: number; color: string }) {
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(...z)), [z]);
  return (
    <mesh position={o} quaternion={quat}>
      {type === "revolute" ? <cylinderGeometry args={[size, size, size * 2.2, 28]} /> : <boxGeometry args={[size * 1.7, size * 2.6, size * 1.7]} />}
      <meshStandardMaterial color={color} metalness={0.2} roughness={0.45} />
    </mesh>
  );
}

function Arm({ pose, types, reach }: { pose: CustomPose; types: JointType[]; reach: number }) {
  const link = useToken("--muted", "#8aa0b2");
  const revolute = useToken("--accent", "#38bdf8");
  const prismatic = useToken("--warning", "#d97706");
  const tool = useToken("--danger", "#f472b6");
  const base = useToken("--surface-2", "#16202c");
  const r = Math.max(0.012, reach * 0.022);
  // origins {0}, {1}, …, {n}, {T}
  const origins: Vec3[] = [[0, 0, 0], ...pose.frames.map((f) => f.o), pose.tool.o];
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh position={[0, 0, r * 0.6]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r * 3, r * 3.4, r * 1.2, 32]} />
        <meshStandardMaterial color={base} />
      </mesh>
      {pose.corners.map((c, i) => (
        <group key={i}>
          <Segment a={origins[i]} b={c} radius={r} color={link} />
          <Segment a={c} b={origins[i + 1]} radius={r} color={link} />
        </group>
      ))}
      {pose.frames.map((f, i) => (
        <Joint key={i} o={f.o} z={f.z} type={types[i]} size={r * 1.7} color={types[i] === "revolute" ? revolute : prismatic} />
      ))}
      <mesh position={pose.tool.o}>
        <sphereGeometry args={[r * 1.4, 20, 16]} />
        <meshStandardMaterial color={tool} emissive={tool} emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

function Scene({ pose, types, reach, ellipsoid, showFrames }: SceneProps) {
  const invalidate = useThree((s) => s.invalidate);
  const grid = useToken("--viz-grid", "#1e2a38");
  // segments and joints come and go with the table: redraw on every change
  useEffect(() => invalidate(), [pose, types, ellipsoid, showFrames, invalidate]);
  const ground = Math.max(2, Math.ceil(reach * 4));
  const labels = [...pose.frames.map((_, i) => `{${i + 1}}`), "{T}"];
  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[5, 8, 5]} intensity={1.3} />
      <directionalLight position={[-4, 3, -4]} intensity={0.4} />
      <gridHelper args={[ground, ground * 4, grid, grid]} />
      <Arm pose={pose} types={types} reach={reach} />
      {ellipsoid && <EllipsoidMesh e={ellipsoid} />}
      {showFrames && <Frames frames={[...pose.frames, pose.tool]} size={Math.max(0.06, reach * 0.14)} labels={labels} />}
      <OrbitControls makeDefault enableDamping={false} target={[0, reach * 0.35, 0]} minDistance={0.3} maxDistance={reach * 8} />
    </>
  );
}

interface SceneProps {
  pose: CustomPose;
  types: JointType[];
  /** a length scale of the arm (sum of its link lengths), for camera and sizes */
  reach: number;
  ellipsoid: Ellipsoid | null;
  showFrames: boolean;
}

export default function CustomArmScene(props: SceneProps) {
  const R = props.reach;
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [R * 1.05, R * 0.85, R * 1.2], fov: 45 }} gl={{ alpha: true, antialias: true }}>
      <Scene {...props} />
    </Canvas>
  );
}
