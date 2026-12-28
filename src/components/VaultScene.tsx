"use client";

import { Environment, Lightformer } from "@react-three/drei";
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

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#070708");
    const panel = (color: string, intensity: number, position: [number, number, number], size: [number, number], yaw = 0) => {
      const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      material.color.multiplyScalar(intensity);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), material);
      mesh.position.set(position[0], position[1], position[2]);
      mesh.rotation.y = yaw;
      studio.add(mesh);
    };
    panel("#fff7ea", 4.6, [0, 5.2, 3.4], [11.5, 1.35]);
    panel("#e6c98a", 3.2, [4.6, 2.4, 3.2], [4.2, 2.6], -Math.PI / 3.1);
    panel("#c5ced8", 2.1, [-5.2, -1.5, 2.6], [3.8, 2.2], Math.PI / 2.6);
    panel("#1a1c22", 0.35, [0, 0, -7.5], [16, 10]);
    const baked = pmrem.fromScene(studio, 0.04);
    baked.dispose();
    studio.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    return () => pmrem.dispose();
  }, [gl]);

  return (
    <Environment resolution={256} frames={1} environmentIntensity={1.28}>
      <color attach="background" args={["#070708"]} />
      <Lightformer form="rect" intensity={5.2} color="#fff7ea" position={[0, 5.4, 3.6]} scale={[12, 1.45, 1]} />
      <Lightformer form="rect" intensity={3.0} color="#f4efe4" position={[0.3, 3.6, 6.8]} scale={[8.4, 2.8, 1]} />
      <Lightformer form="rect" intensity={2.15} color="#e4e9ef" position={[0.1, 0.35, 7.4]} scale={[7.2, 5.2, 1]} />
      <Lightformer form="rect" intensity={3.6} color="#e6c98a" position={[4.8, 2.6, 3.4]} rotation-y={-Math.PI / 3.1} scale={[4.4, 2.8, 1]} />
      <Lightformer form="rect" intensity={2.4} color="#c5ced8" position={[-5.4, -1.6, 2.8]} rotation-y={Math.PI / 2.6} scale={[4, 2.4, 1]} />
      <Lightformer form="rect" intensity={0.24} color="#1a1c22" position={[0, 0, -8]} scale={[18, 12, 1]} />
      <Lightformer form="ring" intensity={0.7} color="#dcc79a" position={[0, 0.15, 6.6]} scale={2.1} />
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
    const startZ = portrait ? 8.15 : 5.55;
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
      dummy.position.set(Math.cos(angle) * BOLT_RADIUS, Math.sin(angle) * BOLT_RADIUS, 0.086);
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

  const mapSize = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches ? 512 : 1024;
  const steelMaps = useMemo(() => createBrushedMetalMaps(mapSize), [mapSize]);
  const latheMaps = useMemo(() => createLatheMaps(mapSize), [mapSize]);
  const goldMaps = useMemo(() => createGoldMaps(Math.min(mapSize, 512)), [mapSize]);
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
        envMapIntensity: 2.15,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.58, 0.58),
        aoMap: steelMaps.aoMap,
        aoMapIntensity: 0.7,
      }),
    [steelMaps],
  );

  const lathe = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#2a2e38",
        metalness: 0.92,
        roughness: 0.3,
        envMapIntensity: 1.82,
        map: latheMaps.map,
        roughnessMap: latheMaps.roughnessMap,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.62, 0.62),
        aoMap: latheMaps.aoMap,
        aoMapIntensity: 0.82,
      }),
    [latheMaps],
  );

  const gold = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#d2b475",
        metalness: 0.95,
        roughness: 0.26,
        envMapIntensity: 1.42,
        map: goldMaps.map,
        roughnessMap: goldMaps.roughnessMap,
        normalMap: goldMaps.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
      }),
    [goldMaps],
  );

  const darkSteel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#22262e",
        metalness: 0.92,
        roughness: 0.36,
        envMapIntensity: 1.85,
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
      }),
    [],
  );

  const chamber = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#303640",
        metalness: 0.5,
        roughness: 0.46,
        envMapIntensity: 0.9,
        map: latheMaps.map,
        roughnessMap: latheMaps.roughnessMap,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.38, 0.38),
        aoMap: latheMaps.aoMap,
        aoMapIntensity: 0.9,
        side: THREE.DoubleSide,
      }),
    [latheMaps],
  );

  const ribSteel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#1c1f26",
        metalness: 0.82,
        roughness: 0.38,
        envMapIntensity: 0.85,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        aoMap: steelMaps.aoMap,
        aoMapIntensity: 0.75,
      }),
    [steelMaps],
  );

  const chamberBack = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#050506",
        metalness: 0.12,
        roughness: 0.92,
        envMapIntensity: 0.0,
      }),
    [],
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
        envMapIntensity: 1.35,
      }),
    [monogram],
  );

  const shadow = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#050506",
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      disposeMetalMaps(steelMaps);
      disposeMetalMaps(latheMaps);
      disposeMetalMaps(goldMaps);
      disposeTextures([monogram.map, monogram.roughnessMap, monogram.bumpMap]);
      disposeVaultGeometries(geometries);
      steel.dispose();
      lathe.dispose();
      gold.dispose();
      darkSteel.dispose();
      gasket.dispose();
      chamber.dispose();
      ribSteel.dispose();
      chamberBack.dispose();
      hub.dispose();
      shadow.dispose();
    };
  }, [steelMaps, latheMaps, goldMaps, monogram, geometries, steel, lathe, gold, darkSteel, gasket, chamber, ribSteel, chamberBack, hub, shadow]);

  useFrame(() => {
    const progress = progressRef.current;
    if (wheel.current) wheel.current.rotation.z = vaultWheelAngle(progress);
    if (doorPivot.current) doorPivot.current.rotation.y = -vaultDoorAngle(progress);
    const open = vaultDoorAngle(progress) / ((108 * Math.PI) / 180);
    const crack = THREE.MathUtils.smoothstep(progress, 0.25, 0.7);
    if (seamLight.current) seamLight.current.intensity = crack * 3.4;
    if (chamberLight.current) chamberLight.current.intensity = 4.6 + open * 2.8;
  });

  return (
    <group>
      <mesh geometry={geometries.chamber} material={chamber} />
      <mesh geometry={geometries.ribs} material={ribSteel} />
      <mesh geometry={geometries.chamberBack} material={chamberBack} visible={false} />

      <AimedSpot
        lightRef={chamberLight}
        position={[0.04, 0.78, -0.12]}
        target={[0.0, 0.98, -1.55]}
        angle={0.72}
        penumbra={0.88}
        intensity={8.6}
        distance={4.4}
        decay={1.15}
        color="#e4c992"
      />
      <pointLight position={[0.02, 0.74, -0.48]} intensity={9.2} distance={3.4} decay={1.35} color="#e6c98a" />
      <pointLight position={[-0.08, 0.58, -1.42]} intensity={5.2} distance={2.9} decay={1.45} color="#dcc79a" />
      <pointLight position={[0.0, 0.42, -2.05]} intensity={2.8} distance={2.2} decay={1.55} color="#cbb892" />
      <AimedSpot
        position={[-0.72, 0.12, -0.18]}
        target={[-0.78, 0.22, -1.25]}
        angle={0.58}
        penumbra={0.92}
        intensity={2.1}
        distance={3.6}
        decay={1.35}
        color="#c5ced8"
      />
      <AimedSpot
        position={[0.58, 0.22, -0.16]}
        target={[0.7, 0.28, -1.18]}
        angle={0.5}
        penumbra={0.9}
        intensity={1.8}
        distance={3.4}
        decay={1.4}
        color="#d8c49a"
      />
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
          <mesh position={[0.05, -0.07, 0.186]} material={shadow}>
            <circleGeometry args={[0.78, 48]} />
          </mesh>
          <group ref={wheel}>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.22]} material={lathe}>
              <cylinderGeometry args={[0.22, 0.22, 0.055, 64]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.255]} material={hub}>
              <cylinderGeometry args={[0.176, 0.176, 0.064, 64]} />
            </mesh>
            <mesh position={[0, 0, 0.29]}>
              <circleGeometry args={[0.166, 64]} />
              <meshPhysicalMaterial
                map={monogram.map}
                roughnessMap={monogram.roughnessMap}
                bumpMap={monogram.bumpMap}
                bumpScale={0.06}
                metalness={0.62}
                roughness={0.28}
                color="#ffffff"
                envMapIntensity={1.25}
              />
            </mesh>
            <mesh geometry={geometries.wheelHardware} material={gold} />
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
        toneMappingExposure: 1.16,
        failIfMajorPerformanceCaveat: false,
      }}
      camera={{ fov: 32, near: 0.08, far: 40, position: [0, 0, 5.35] }}
      onCreated={({ gl }) => {
        gl.setClearColor("#0A0A0B", 1);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.16;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.enabled = false;
      }}
      style={{ width: "100%", height: "100%", display: "block", background: "#0A0A0B" }}
    >
      <color attach="background" args={["#0A0A0B"]} />
      <ambientLight intensity={0.12} />
      <directionalLight position={[2.8, 3.6, 4.8]} intensity={2.05} color="#fff1d6" />
      <directionalLight position={[-3.6, -0.5, 2.6]} intensity={0.85} color="#c5ced8" />
      <AimedSpot
        position={[0.15, 4.4, 3.2]}
        target={[0, 1.35, 0.05]}
        angle={0.38}
        penumbra={0.55}
        intensity={3.2}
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
