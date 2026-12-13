"use client";

import { useEffect, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import URDFLoader, { type URDFRobot } from "urdf-loader";
import { ColladaLoader } from "three/examples/jsm/loaders/ColladaLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import type { Ellipsoid } from "./manipEllipsoid";
import type { LinkFrame } from "./frames";

export interface UrdfArmConfig {
  urdfUrl: string;
  packages: Record<string, string>;
  jointNames: string[];
  cameraPosition: [number, number, number];
  target: [number, number, number];
  groundSize?: number;
  /** material colour for STL meshes (which carry no colour of their own) */
  stlColor?: number;
  /** length of the frame axes, metres */
  frameSize?: number;
}

/** A token's value on the canvas element (the scene sits inside the dark theme). */
function useToken(name: string, fallback: string): string {
  const dom = useThree((s) => s.gl.domElement);
  return useMemo(() => getComputedStyle(dom).getPropertyValue(name).trim() || fallback, [dom, name, fallback]);
}

/** Ask for one more frame when an overlay unmounts (frameloop="demand" would keep the stale picture). */
function useInvalidateOnUnmount() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => () => invalidate(), [invalidate]);
}

function Robot({ config, theta }: { config: UrdfArmConfig; theta: number[] }) {
  const invalidate = useThree((s) => s.invalidate);
  const [robot, setRobot] = useState<URDFRobot | null>(null);

  useEffect(() => {
    let disposed = false;
    const manager = new THREE.LoadingManager();
    manager.onLoad = () => {
      if (!disposed) invalidate();
    };
    const loader = new URDFLoader(manager);
    loader.packages = config.packages;
    const stlColor = config.stlColor ?? 0xc9ccd2;
    loader.loadMeshCb = (path, mgr, _material, onLoad) => {
      const fail = (err: unknown) => onLoad(new THREE.Object3D(), err instanceof Error ? err : new Error(String(err)));
      if (path.split("?")[0].toLowerCase().endsWith(".stl")) {
        new STLLoader(mgr).load(
          path,
          (geometry) => {
            geometry.computeVertexNormals();
            const mesh = new THREE.Mesh(
              geometry,
              new THREE.MeshStandardMaterial({ color: stlColor, metalness: 0.35, roughness: 0.55 }),
            );
            onLoad(mesh);
          },
          undefined,
          fail,
        );
      } else {
        new ColladaLoader(mgr).load(
          path,
          (collada) => onLoad(collada ? collada.scene : new THREE.Object3D()),
          undefined,
          fail,
        );
      }
    };
    loader.load(config.urdfUrl, (result) => {
      if (!disposed) setRobot(result);
    });
    return () => {
      disposed = true;
    };
  }, [config, invalidate]);

  useEffect(() => {
    if (!robot) return;
    config.jointNames.forEach((name, i) => robot.setJointValue(name, theta[i]));
    invalidate();
  }, [robot, theta, config.jointNames, invalidate]);

  if (!robot) return null;
  // URDF frames are z-up; rotate the whole robot to three's y-up.
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <primitive object={robot} />
    </group>
  );
}

function EllipsoidMesh({ e }: { e: Ellipsoid }) {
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

function Marker({ pos }: { pos: [number, number, number] }) {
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

/** RGB triads (x red, y green, z blue) at the base and at every link frame, labelled {i}. */
function Frames({ frames, size }: { frames: LinkFrame[]; size: number }) {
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
            <span className={labelClass}>{`{${i + 1}}`}</span>
          </Html>
        </group>
      ))}
    </group>
  );
}

interface SceneProps {
  config: UrdfArmConfig;
  theta: number[];
  ellipsoid?: Ellipsoid | null;
  marker?: [number, number, number] | null;
  /** link frames to draw (URDF frames, base coordinates), or none */
  frames?: LinkFrame[] | null;
}

function Scene({ config, theta, ellipsoid, marker, frames }: SceneProps) {
  const dom = useThree((s) => s.gl.domElement);
  const grid = useMemo(
    () => getComputedStyle(dom).getPropertyValue("--viz-grid").trim() || "#1e2a38",
    [dom],
  );
  const size = config.groundSize ?? 6;
  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[5, 8, 5]} intensity={1.3} />
      <directionalLight position={[-4, 3, -4]} intensity={0.4} />
      <gridHelper args={[size, size * 2, grid, grid]} position={[0, 0, 0]} />
      <Robot config={config} theta={theta} />
      {ellipsoid && <EllipsoidMesh e={ellipsoid} />}
      {marker && <Marker pos={marker} />}
      {frames && <Frames frames={frames} size={config.frameSize ?? 0.12} />}
      <OrbitControls makeDefault enableDamping={false} target={config.target} minDistance={0.8} maxDistance={12} />
    </>
  );
}

export default function UrdfArmScene({ config, theta, ellipsoid, marker, frames }: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: config.cameraPosition, fov: 45 }}
      gl={{ alpha: true, antialias: true }}
    >
      <Scene config={config} theta={theta} ellipsoid={ellipsoid} marker={marker} frames={frames} />
    </Canvas>
  );
}
