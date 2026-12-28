"use client";

import { Environment } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import {
  vaultCameraFocalLength,
  vaultCameraZ,
  vaultDoorAngle,
  vaultWheelAngle,
} from "@/lib/vault";
import {
  BOLT_COUNT,
  BOLT_RADIUS,
  createVaultGeometries,
  disposeVaultGeometries,
  HINGE_X,
} from "@/lib/vault-geometry";
import {
  createBrushedMetalMaps,
  createGoldMaps,
  createLatheMaps,
  createMonogramMaps,
  disposeMetalMaps,
  disposeTextures,
} from "@/lib/vault-textures";

type ProgressRef = MutableRefObject<number>;

function StudioEnvironment() {
  const gl = useThree((state) => state.gl);
  const baked = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#070708");
    const panel = (
      color: string,
      intensity: number,
      position: [number, number, number],
      size: [number, number],
      yaw = 0,
      pitch = 0,
    ) => {
      const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      material.color.multiplyScalar(intensity);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), material);
      mesh.position.set(position[0], position[1], position[2]);
      mesh.rotation.set(pitch, yaw, 0);
      studio.add(mesh);
    };
    panel("#fff7ea", 11.2, [0, 5.8, 2.6], [14.4, 1.15], 0, -Math.PI / 2.3);
    panel("#fff4e6", 6.4, [0.12, 3.6, 6.6], [9.4, 2.8]);
    panel("#e8edf2", 4.1, [0.04, 0.35, 7.4], [8.2, 5.2]);
    panel("#e6c98a", 7.2, [4.8, 2.45, 3.0], [4.6, 2.9], -Math.PI / 3.05);
    panel("#c5ced8", 5.1, [-5.6, -1.45, 2.4], [4.2, 2.5], Math.PI / 2.55);
    panel("#1a1c22", 0.18, [0, 0, -8.2], [18, 12]);
    const target = pmrem.fromScene(studio, 0.028);
    studio.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    pmrem.dispose();
    return target;
  }, [gl]);

  useEffect(() => () => baked.dispose(), [baked]);

  return <Environment map={baked.texture} environmentIntensity={1.48} />;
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
      invalidate();
      onReady?.();
    });
  });
  return null;
}

function DemandLoop({
  progressRef,
  vaultLiveRef,
}: {
  progressRef: ProgressRef;
  vaultLiveRef: MutableRefObject<boolean>;
}) {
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
    };
    const unpause = () => {
      paused = false;
      canvas.style.visibility = "visible";
      invalidate();
    };

    const tick = () => {
      frame = 0;
      if (!running) return;
      const progress = progressRef.current;
      if (!vaultLiveRef.current) {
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
  }, [gl, invalidate, progressRef, vaultLiveRef]);

  return null;
}

function CameraRig({ progressRef }: { progressRef: ProgressRef }) {
  useFrame((state) => {
    const portrait = state.size.height >= state.size.width;
    const startZ = portrait ? 8.15 : 7.35;
    const progress = progressRef.current;
    state.camera.position.set(0, portrait ? 0.02 : 0, vaultCameraZ(progress, startZ));
    state.camera.lookAt(0, 0, 0);
    if (state.camera instanceof THREE.PerspectiveCamera) {
      const focal = vaultCameraFocalLength(progress) * (portrait ? 0.86 : 1);
      if (Math.abs(state.camera.getFocalLength() - focal) > 0.01) {
        state.camera.setFocalLength(focal);
      }
    }
  });

  return null;
}

function BoltRing({ geometry, material }: { geometry: THREE.BufferGeometry; material: THREE.Material }) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < BOLT_COUNT; i += 1) {
      const angle = (i / BOLT_COUNT) * Math.PI * 2 - Math.PI / 2;
      dummy.position.set(Math.cos(angle) * BOLT_RADIUS, Math.sin(angle) * BOLT_RADIUS, 0.062);
      dummy.rotation.set(0, 0, angle);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, []);

  return <instancedMesh ref={mesh} args={[geometry, material, BOLT_COUNT]} />;
}

function AimedSpot({
  color,
  intensity,
  position,
  target,
  angle,
  penumbra,
  distance,
  decay = 1.4,
  lightRef,
}: {
  color: string;
  intensity: number;
  position: [number, number, number];
  target: [number, number, number];
  angle: number;
  penumbra: number;
  distance: number;
  decay?: number;
  lightRef?: MutableRefObject<THREE.SpotLight | null>;
}) {
  return (
    <spotLight
      ref={lightRef}
      position={position}
      angle={angle}
      penumbra={penumbra}
      intensity={intensity}
      distance={distance}
      decay={decay}
      color={color}
    >
      <object3D attach="target" position={target} />
    </spotLight>
  );
}

function VaultAssembly({ progressRef }: { progressRef: ProgressRef }) {
  const doorPivot = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const seamLight = useRef<THREE.SpotLight>(null);
  const chamberLight = useRef<THREE.SpotLight>(null);

  const mapSize = 1024;
  const steelMaps = useMemo(() => createBrushedMetalMaps(mapSize), [mapSize]);
  const latheMaps = useMemo(() => createLatheMaps(mapSize), [mapSize]);
  const goldMaps = useMemo(() => createGoldMaps(mapSize), [mapSize]);
  const monogram = useMemo(() => createMonogramMaps(mapSize), [mapSize]);
  const geometries = useMemo(() => createVaultGeometries(), []);

  const steel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#262932",
        metalness: 0.92,
        roughness: 0.32,
        anisotropy: 0.78,
        anisotropyRotation: Math.PI / 2,
        envMapIntensity: 2.85,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.86, 0.86),
        aoMap: steelMaps.aoMap,
        aoMapIntensity: 0.78,
        side: THREE.DoubleSide,
      }),
    [steelMaps],
  );

  const lathe = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#2a2e38",
        metalness: 0.92,
        roughness: 0.3,
        envMapIntensity: 2.05,
        map: latheMaps.map,
        roughnessMap: latheMaps.roughnessMap,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.62, 0.62),
        aoMap: latheMaps.aoMap,
        aoMapIntensity: 0.82,
        side: THREE.DoubleSide,
      }),
    [latheMaps],
  );

  const gold = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#d2b475",
        metalness: 0.95,
        roughness: 0.26,
        envMapIntensity: 1.55,
        map: goldMaps.map,
        roughnessMap: goldMaps.roughnessMap,
        normalMap: goldMaps.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        side: THREE.DoubleSide,
      }),
    [goldMaps],
  );

  const darkSteel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#22262e",
        metalness: 0.92,
        roughness: 0.36,
        envMapIntensity: 2.05,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        aoMap: steelMaps.aoMap,
      }),
    [steelMaps],
  );

  const gasket = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#141518",
        metalness: 0.12,
        roughness: 0.86,
        envMapIntensity: 0.35,
      }),
    [],
  );

  const chamber = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#22262e",
        metalness: 0.92,
        roughness: 0.36,
        envMapIntensity: 1.55,
        map: latheMaps.map,
        roughnessMap: latheMaps.roughnessMap,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.38, 0.38),
        aoMap: latheMaps.aoMap,
        aoMapIntensity: 0.7,
        side: THREE.DoubleSide,
      }),
    [latheMaps],
  );

  const ribSteel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#3a404c",
        metalness: 0.92,
        roughness: 0.28,
        envMapIntensity: 1.85,
        map: latheMaps.map,
        roughnessMap: latheMaps.roughnessMap,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.44, 0.44),
        side: THREE.DoubleSide,
      }),
    [latheMaps],
  );

  const hub = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#221e18",
        metalness: 0.86,
        roughness: 0.28,
        map: monogram.map,
        roughnessMap: monogram.roughnessMap,
        bumpMap: monogram.bumpMap,
        bumpScale: 0.045,
        envMapIntensity: 1.45,
      }),
    [monogram],
  );

  const shadowMap = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    const gradient = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    gradient.addColorStop(0, "rgba(3, 3, 5, 0.92)");
    gradient.addColorStop(0.38, "rgba(3, 3, 5, 0.58)");
    gradient.addColorStop(0.72, "rgba(3, 3, 5, 0.18)");
    gradient.addColorStop(1, "rgba(3, 3, 5, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }, []);

  const shadow = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: shadowMap,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      }),
    [shadowMap],
  );

  useEffect(() => {
    return () => {
      disposeMetalMaps(steelMaps);
      disposeMetalMaps(latheMaps);
      disposeMetalMaps(goldMaps);
      disposeTextures([monogram.map, monogram.roughnessMap, monogram.bumpMap, shadowMap]);
      disposeVaultGeometries(geometries);
      steel.dispose();
      lathe.dispose();
      gold.dispose();
      darkSteel.dispose();
      gasket.dispose();
      chamber.dispose();
      ribSteel.dispose();
      hub.dispose();
      shadow.dispose();
    };
  }, [steelMaps, latheMaps, goldMaps, monogram, geometries, steel, lathe, gold, darkSteel, gasket, chamber, ribSteel, hub, shadow, shadowMap]);

  useFrame(() => {
    const progress = progressRef.current;
    if (wheel.current) wheel.current.rotation.z = vaultWheelAngle(progress);
    if (doorPivot.current) doorPivot.current.rotation.y = -vaultDoorAngle(progress);
    const open = vaultDoorAngle(progress) / ((108 * Math.PI) / 180);
    const crack = THREE.MathUtils.smoothstep(progress, 0.25, 0.7);
    if (seamLight.current) seamLight.current.intensity = crack * 2.6;
    if (chamberLight.current) chamberLight.current.intensity = 5.2 + open * 3.4;
  });

  return (
    <group>
      <mesh geometry={geometries.chamber} material={chamber} />
      <mesh geometry={geometries.ribs} material={ribSteel} />

      <AimedSpot
        lightRef={chamberLight}
        position={[0.06, 1.38, 0.62]}
        target={[0.0, 0.72, -1.7]}
        angle={0.58}
        penumbra={0.92}
        intensity={7.4}
        distance={5.4}
        decay={1.32}
        color="#dcc79a"
      />
      <AimedSpot
        position={[-0.55, 1.05, 0.34]}
        target={[-0.28, 0.58, -1.95]}
        angle={0.5}
        penumbra={0.94}
        intensity={2.6}
        distance={5.0}
        decay={1.4}
        color="#c9d0d8"
      />
      <pointLight position={[0.0, 0.82, -0.55]} intensity={2.2} distance={2.4} decay={1.6} color="#d8c49a" />
      <pointLight position={[0.04, 0.48, -2.15]} intensity={1.15} distance={1.8} decay={1.7} color="#cbb892" />
      <directionalLight position={[-2.4, 0.4, 1.6]} intensity={0.7} color="#d7c49a" />
      <directionalLight position={[-1.8, 0.2, -0.4]} intensity={0.55} color="#c5ced8" />
      <AimedSpot
        lightRef={seamLight}
        position={[0.95, 0.12, 0.2]}
        target={[0.55, 0.02, -0.35]}
        angle={0.42}
        penumbra={0.78}
        intensity={0}
        distance={3.2}
        color="#d2b475"
      />

      <mesh geometry={geometries.frameSteel} material={darkSteel} />
      <mesh geometry={geometries.frameGold} material={gold} />
      <mesh geometry={geometries.gasket} material={gasket} />
      <BoltRing geometry={geometries.bolt} material={steel} />
      <mesh geometry={geometries.hingeSteel} material={steel} />
      <mesh geometry={geometries.hingeGold} material={gold} />

      <group ref={doorPivot} position={[HINGE_X, 0, 0.03]}>
        <group position={[-HINGE_X, 0, 0]}>
          <mesh geometry={geometries.doorFace} material={steel} />
          <mesh geometry={geometries.doorSteel} material={lathe} />
          <mesh geometry={geometries.doorGold} material={gold} />
          <mesh position={[0.04, -0.07, 0.191]} material={shadow}>
            <circleGeometry args={[1.02, 64]} />
          </mesh>
          <group ref={wheel}>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.22]} material={lathe}>
              <cylinderGeometry args={[0.24, 0.24, 0.058, 64]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.258]} material={hub}>
              <cylinderGeometry args={[0.182, 0.182, 0.068, 64]} />
            </mesh>
            <mesh position={[0, 0, 0.294]}>
              <circleGeometry args={[0.17, 64]} />
              <meshPhysicalMaterial
                map={monogram.map}
                roughnessMap={monogram.roughnessMap}
                bumpMap={monogram.bumpMap}
                bumpScale={0.06}
                metalness={0.62}
                roughness={0.28}
                color="#ffffff"
                envMapIntensity={1.35}
              />
            </mesh>
            <mesh geometry={geometries.wheelSteel} material={lathe} />
            <mesh geometry={geometries.wheelGold} material={gold} />
          </group>
        </group>
      </group>
    </group>
  );
}

export default function VaultScene({
  progressRef,
  vaultLiveRef,
  onReady,
}: {
  progressRef: ProgressRef;
  vaultLiveRef: MutableRefObject<boolean>;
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
        toneMappingExposure: 1.12,
        failIfMajorPerformanceCaveat: false,
      }}
      camera={{ fov: 32, near: 0.08, far: 40, position: [0, 0, 5.35] }}
      onCreated={({ gl }) => {
        gl.setClearColor("#0A0A0B", 1);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.enabled = false;
      }}
      style={{ width: "100%", height: "100%", display: "block", background: "#0A0A0B" }}
    >
      <color attach="background" args={["#0A0A0B"]} />
      <ambientLight intensity={0.14} />
      <directionalLight position={[2.8, 3.6, 4.8]} intensity={2.15} color="#fff1d6" />
      <directionalLight position={[-3.6, -0.5, 2.6]} intensity={1.15} color="#c5ced8" />
      <directionalLight position={[-2.6, 0.8, 2.4]} intensity={1.7} color="#e8d7b0" />
      <directionalLight position={[0.2, 0.4, 5.2]} intensity={0.85} color="#e8edf2" />
      <AimedSpot
        position={[0.15, 4.4, 3.2]}
        target={[0, 1.35, 0.05]}
        angle={0.38}
        penumbra={0.55}
        intensity={3.8}
        distance={10}
        decay={1.2}
        color="#fff6e8"
      />
      <StudioEnvironment />
      <FirstFrame onReady={onReady} />
      <DemandLoop progressRef={progressRef} vaultLiveRef={vaultLiveRef} />
      <CameraRig progressRef={progressRef} />
      <VaultAssembly progressRef={progressRef} />
    </Canvas>
  );
}
