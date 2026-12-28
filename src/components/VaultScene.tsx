"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import {
  vaultCameraZ,
  vaultDoorAngle,
  vaultWheelAngle,
} from "@/lib/vault";
import { createVaultGeometries, disposeVaultGeometries } from "@/lib/vault-geometry";
import {
  createBrushedMetalMaps,
  createGoldGlowTexture,
  createMonogramMaps,
  disposeTextures,
} from "@/lib/vault-textures";

const HINGE_X = -1.22;

type ProgressRef = MutableRefObject<number>;

function StudioEnvironment() {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={1.05}>
      <Lightformer form="rect" intensity={4.2} color="#fff6e4" position={[0, 4.6, 5.5]} scale={[8, 3.2, 1]} />
      <Lightformer form="rect" intensity={2.4} color="#f3e2b8" position={[-5.2, 1.2, 2.4]} rotation-y={Math.PI / 2.4} scale={[5.5, 2.4, 1]} />
      <Lightformer form="rect" intensity={1.8} color="#d9c49a" position={[5.4, 0.6, 1.8]} rotation-y={-Math.PI / 2.3} scale={[4.8, 2.2, 1]} />
      <Lightformer form="rect" intensity={1.1} color="#9aa0aa" position={[0, -3.8, 3.2]} scale={[7, 1.6, 1]} />
      <Lightformer form="ring" intensity={2.8} color="#ffe7b0" position={[0, 0.2, 6.2]} scale={2.4} />
      <Lightformer form="circle" intensity={3.4} color="#fff1cc" position={[1.8, 2.4, 4.2]} scale={1.1} />
    </Environment>
  );
}

function FirstFrame({ onReady }: { onReady?: () => void }) {
  const ready = useRef(false);
  const { gl, scene, camera, invalidate } = useThree();
  useFrame(() => {
    if (ready.current) return;
    ready.current = true;
    gl.compile(scene, camera);
    invalidate();
    requestAnimationFrame(() => {
      gl.compile(scene, camera);
      onReady?.();
    });
  });
  return null;
}

function DemandLoop({ progressRef }: { progressRef: ProgressRef }) {
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    let frame = 0;
    let last = Number.NaN;
    let running = true;
    let paused = false;
    const canvas = gl.domElement;

    const pause = () => {
      paused = true;
      canvas.style.visibility = "hidden";
    };
    const unpause = () => {
      paused = false;
      canvas.style.visibility = "visible";
    };

    const tick = () => {
      frame = 0;
      if (!running) return;
      const progress = progressRef.current;
      if (progress >= 1) {
        if (!paused) {
          last = progress;
          invalidate();
          pause();
        }
      } else {
        if (paused) unpause();
        if (progress !== last) {
          last = progress;
          invalidate();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    const resume = () => {
      if (!running || frame) return;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener("scroll", resume, { passive: true });
    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", resume);
    };
  }, [gl, invalidate, progressRef]);

  return null;
}

function CameraRig({ progressRef }: { progressRef: ProgressRef }) {
  useFrame((state) => {
    const portrait = state.size.height >= state.size.width;
    const startZ = portrait ? 8.15 : 5.55;
    state.camera.position.set(0, portrait ? 0.02 : 0, vaultCameraZ(progressRef.current, startZ));
    state.camera.lookAt(0, 0, 0);
    if (state.camera instanceof THREE.PerspectiveCamera) {
      const nextFov = portrait ? 38 : 32;
      if (state.camera.fov !== nextFov) {
        state.camera.fov = nextFov;
        state.camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}

function VaultAssembly({ progressRef }: { progressRef: ProgressRef }) {
  const doorPivot = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const chamberLight = useRef<THREE.PointLight>(null);
  const glow = useRef<THREE.Sprite>(null);

  const mapSize = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches ? 512 : 1024;
  const maps = useMemo(() => createBrushedMetalMaps(mapSize), [mapSize]);
  const monogram = useMemo(() => createMonogramMaps(mapSize), [mapSize]);
  const glowMap = useMemo(() => createGoldGlowTexture(256), []);
  const geometries = useMemo(() => createVaultGeometries(), []);

  const steel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#1b1c1f",
        metalness: 0.94,
        roughness: 0.32,
        anisotropy: 0.35,
        anisotropyRotation: Math.PI / 2,
        envMapIntensity: 1.25,
        map: maps.map,
        roughnessMap: maps.roughnessMap,
        bumpMap: maps.bumpMap,
        bumpScale: 0.018,
      }),
    [maps],
  );

  const gold = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#c4a46a",
        metalness: 1,
        roughness: 0.2,
        envMapIntensity: 1.45,
      }),
    [],
  );

  const darkSteel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#101114",
        metalness: 0.9,
        roughness: 0.38,
        anisotropy: 0.55,
        envMapIntensity: 1.05,
        map: maps.map,
        roughnessMap: maps.roughnessMap,
        bumpMap: maps.bumpMap,
        bumpScale: 0.012,
      }),
    [maps],
  );

  const chamber = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#0B0B0C",
        metalness: 0.18,
        roughness: 0.86,
        side: THREE.BackSide,
      }),
    [],
  );

  const hub = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#161310",
        metalness: 0.82,
        roughness: 0.28,
        map: monogram.map,
        roughnessMap: monogram.roughnessMap,
        bumpMap: monogram.bumpMap,
        bumpScale: 0.04,
        envMapIntensity: 1.2,
      }),
    [monogram],
  );

  useEffect(() => {
    return () => {
      disposeTextures([maps.map, maps.roughnessMap, maps.bumpMap, monogram.map, monogram.roughnessMap, monogram.bumpMap, glowMap]);
      disposeVaultGeometries(geometries);
      steel.dispose();
      gold.dispose();
      darkSteel.dispose();
      chamber.dispose();
      hub.dispose();
    };
  }, [maps, monogram, glowMap, geometries, steel, gold, darkSteel, chamber, hub]);

  useFrame(() => {
    const progress = progressRef.current;
    if (wheel.current) wheel.current.rotation.z = vaultWheelAngle(progress);
    if (doorPivot.current) doorPivot.current.rotation.y = -vaultDoorAngle(progress);
    const open = vaultDoorAngle(progress) / ((108 * Math.PI) / 180);
    if (chamberLight.current) chamberLight.current.intensity = 0.35 + open * 3.4;
    if (glow.current) {
      const material = glow.current.material as THREE.SpriteMaterial;
      material.opacity = 0.18 + open * 0.72;
      const scale = 1.15 + open * 0.55;
      glow.current.scale.set(scale, scale, 1);
    }
  });

  return (
    <group>
      <mesh position={[0, 0, -1.05]} rotation={[Math.PI / 2, 0, 0]} material={chamber}>
        <cylinderGeometry args={[1.2, 1.2, 2.1, 48, 1, true]} />
      </mesh>
      <mesh position={[0, 0, -2.08]} rotation={[0, 0, 0]}>
        <circleGeometry args={[1.2, 48]} />
        <meshStandardMaterial color="#0B0B0C" roughness={0.92} metalness={0.08} />
      </mesh>

      <pointLight ref={chamberLight} position={[0, 0.05, -0.72]} color="#e0b56a" intensity={0.35} distance={4.2} decay={2} />
      <sprite ref={glow} position={[0, 0, -1.15]} scale={[1.15, 1.15, 1]}>
        <spriteMaterial map={glowMap} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.18} />
      </sprite>

      <mesh geometry={geometries.frameSteel} material={steel} />
      <mesh geometry={geometries.frameGold} material={gold} />
      <mesh geometry={geometries.hingeSteel} material={steel} />
      <mesh geometry={geometries.hingeGold} material={gold} />

      <group ref={doorPivot} position={[HINGE_X, 0, 0.03]}>
        <group position={[-HINGE_X, 0, 0]}>
          <mesh geometry={geometries.doorSteel} material={steel} />
          <mesh geometry={geometries.doorGold} material={gold} />
          <group ref={wheel}>
            <mesh position={[0, 0, 0.2]} material={gold}>
              <torusGeometry args={[0.2, 0.018, 12, 96]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.21]} material={hub}>
              <cylinderGeometry args={[0.175, 0.175, 0.07, 48]} />
            </mesh>
            <mesh position={[0, 0, 0.252]}>
              <circleGeometry args={[0.168, 64]} />
              <meshPhysicalMaterial
                map={monogram.map}
                roughnessMap={monogram.roughnessMap}
                bumpMap={monogram.bumpMap}
                bumpScale={0.06}
                metalness={0.55}
                roughness={0.32}
                color="#ffffff"
                envMapIntensity={1.1}
              />
            </mesh>
            <mesh geometry={geometries.spokes} material={darkSteel} />
            <mesh geometry={geometries.knobs} material={gold} />
          </group>
        </group>
      </group>
    </group>
  );
}

export default function VaultScene({
  progressRef,
  onReady,
}: {
  progressRef: ProgressRef;
  onReady?: () => void;
}) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1.5, 2]}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
        failIfMajorPerformanceCaveat: false,
      }}
      camera={{ fov: 32, near: 0.08, far: 40, position: [0, 0, 5.35] }}
      onCreated={({ gl }) => {
        gl.setClearColor("#0B0B0C", 1);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.enabled = false;
      }}
      style={{ width: "100%", height: "100%", display: "block", background: "#0B0B0C" }}
    >
      <color attach="background" args={["#0B0B0C"]} />
      <ambientLight intensity={0.16} />
      <directionalLight position={[2.4, 3.2, 4.5]} intensity={1.15} color="#fff4dc" />
      <directionalLight position={[-3.2, 0.4, 2.2]} intensity={0.35} color="#c9d0da" />
      <StudioEnvironment />
      <FirstFrame onReady={onReady} />
      <DemandLoop progressRef={progressRef} />
      <CameraRig progressRef={progressRef} />
      <VaultAssembly progressRef={progressRef} />
    </Canvas>
  );
}
