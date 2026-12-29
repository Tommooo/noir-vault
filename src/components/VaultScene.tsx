"use client";

import { Environment } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import {
  VAULT_DOOR_RADIANS,
  VAULT_DOOR_RADIANS_MOBILE,
  vaultCameraFocalLength,
  vaultCameraGlide,
  vaultCameraZ,
  vaultDoorAngle,
  vaultLightSweep,
  vaultSwingHold,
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
  createVaultTextureBundle,
  disposeTextures,
  type VaultTextureBundle,
} from "@/lib/vault-textures";

type ProgressRef = MutableRefObject<number>;

if (typeof window !== "undefined") {
  void createVaultTextureBundle(1024);
}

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
    panel("#f0e0bc", 9.4, [3.6, 0.35, 2.2], [5.8, 4.6], -Math.PI / 2.15);
    panel("#d9c49a", 6.2, [-3.8, 0.2, 3.4], [4.8, 3.8], Math.PI / 2.4);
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
    invalidate();
    requestAnimationFrame(() => {
      onReady?.();
      gl.compile(scene, camera);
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
        return;
      }
      if (paused) unpause();
      if (progress !== last) {
        last = progress;
        invalidate();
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
    const maxSwing = portrait ? VAULT_DOOR_RADIANS_MOBILE : VAULT_DOOR_RADIANS;
    const hold = vaultSwingHold(progress, maxSwing);
    const shift = (portrait ? -0.78 : -0.16) * hold;
    const pull = (portrait ? 4.35 : 1.15) * hold;
    state.camera.layers.enable(1);
    state.camera.position.set(shift, portrait ? 0.02 : 0, vaultCameraZ(progress, startZ) + pull);
    state.camera.lookAt(portrait ? -0.84 * hold : -0.34 * hold, 0, 0);
    if (state.camera instanceof THREE.PerspectiveCamera) {
      const focal = vaultCameraFocalLength(progress) * (portrait ? 0.8 : 1) - (portrait ? 7.2 * hold : 1.1 * hold);
      if (Math.abs(state.camera.getFocalLength() - focal) > 0.01) {
        state.camera.setFocalLength(focal);
      }
    }
    const sweep = vaultLightSweep(progress);
    state.scene.environmentRotation.y = sweep * 0.92;
    if (state.scene.fog instanceof THREE.FogExp2) {
      state.scene.fog.density = 0.016 + vaultCameraGlide(progress) * 0.058;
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
      dummy.position.set(Math.cos(angle) * BOLT_RADIUS, Math.sin(angle) * BOLT_RADIUS, 0.038);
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
  layers = 0,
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
  layers?: number;
  lightRef?: MutableRefObject<THREE.SpotLight | null>;
}) {
  return (
    <spotLight
      ref={(light) => {
        if (lightRef) lightRef.current = light;
        light?.layers.set(layers);
        light?.target.layers.set(layers);
      }}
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

function VaultAssembly({
  progressRef,
  textures,
}: {
  progressRef: ProgressRef;
  textures: VaultTextureBundle;
}) {
  const portraitRef = useRef(false);
  const doorPivot = useRef<THREE.Group>(null);
  const hingeArms = useRef<THREE.Mesh>(null);
  const hingeArmGold = useRef<THREE.Mesh>(null);
  const wheel = useRef<THREE.Group>(null);
  const seamLight = useRef<THREE.SpotLight>(null);
  const chamberLight = useRef<THREE.SpotLight>(null);
  const innerDoorFill = useRef<THREE.DirectionalLight>(null);
  const chamberMesh = useRef<THREE.Mesh>(null);
  const ribMesh = useRef<THREE.Mesh>(null);
  const { steelMaps, latheMaps, sideMaps, rimMaps, goldMaps, chamberMaps, boltMaps, monogram } = textures;
  const sweepLight = useRef<THREE.DirectionalLight>(null);
  const geometries = useMemo(() => createVaultGeometries(), []);

  const doorFace = useMemo(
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
        side: THREE.FrontSide,
      }),
    [steelMaps],
  );

  const doorBack = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({
      color: "#1f2126",
      metalness: 0.42,
      roughness: 0.58,
      anisotropy: 0.62,
      anisotropyRotation: Math.PI / 2,
      envMapIntensity: 0.18,
      map: latheMaps.map,
      roughnessMap: latheMaps.roughnessMap,
      normalMap: latheMaps.normalMap,
      normalScale: new THREE.Vector2(0.72, 0.72),
      aoMap: latheMaps.aoMap,
      aoMapIntensity: 0.78,
      dithering: true,
      side: THREE.FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight *= 0.38;\noutgoingLight = min(outgoingLight, vec3(0.2));\n#include <opaque_fragment>",
      );
    };
    material.customProgramCacheKey = () => "vault-door-back-steel";
    return material;
  }, [latheMaps]);

  const rim = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({
      color: "#262932",
      metalness: 0.82,
      roughness: 0.43,
      anisotropy: 0.64,
      anisotropyRotation: Math.PI / 2,
      envMapIntensity: 0.52,
      map: rimMaps.map,
      roughnessMap: rimMaps.roughnessMap,
      normalMap: rimMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      aoMap: rimMaps.aoMap,
      aoMapIntensity: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      dithering: true,
      side: THREE.FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight *= 0.34;\noutgoingLight = min(outgoingLight, vec3(0.18));\n#include <opaque_fragment>",
      );
    };
    material.customProgramCacheKey = () => "vault-rim-titanium";
    return material;
  }, [rimMaps]);

  const doorSide = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({
      color: "#1f2126",
      metalness: 0.46,
      roughness: 0.54,
      anisotropy: 0.62,
      anisotropyRotation: Math.PI / 2,
      envMapIntensity: 0.16,
      map: sideMaps.map,
      roughnessMap: sideMaps.roughnessMap,
      normalMap: sideMaps.normalMap,
      normalScale: new THREE.Vector2(0.78, 0.78),
      aoMap: sideMaps.aoMap,
      aoMapIntensity: 0.76,
      dithering: true,
      side: THREE.FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight *= 0.32;\noutgoingLight = min(outgoingLight, vec3(0.17));\n#include <opaque_fragment>",
      );
    };
    material.customProgramCacheKey = () => "vault-door-side-titanium";
    return material;
  }, [sideMaps]);

  const lathe = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#323844",
        metalness: 0.78,
        roughness: 0.4,
        envMapIntensity: 2.15,
        map: latheMaps.map,
        roughnessMap: latheMaps.roughnessMap,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.62, 0.62),
        aoMap: latheMaps.aoMap,
        aoMapIntensity: 0.82,
        anisotropy: 0.62,
        anisotropyRotation: Math.PI / 2,
        side: THREE.DoubleSide,
      }),
    [latheMaps],
  );

  const gold = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#d2b475",
        metalness: 0.95,
        roughness: 0.27,
        envMapIntensity: 1.28,
        map: goldMaps.map,
        roughnessMap: goldMaps.roughnessMap,
        normalMap: goldMaps.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        side: THREE.DoubleSide,
      }),
    [goldMaps],
  );

  const hingeKnuckle = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#262932",
        metalness: 0.88,
        roughness: 0.38,
        anisotropy: 0.5,
        anisotropyRotation: Math.PI / 2,
        envMapIntensity: 0.62,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.34, 0.34),
        aoMap: steelMaps.aoMap,
        aoMapIntensity: 0.6,
        dithering: true,
        side: THREE.FrontSide,
      }),
    [steelMaps],
  );

  const hingeGold = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#d2b475",
        metalness: 0.92,
        roughness: 0.34,
        envMapIntensity: 0.72,
        map: goldMaps.map,
        roughnessMap: goldMaps.roughnessMap,
        normalMap: goldMaps.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        side: THREE.FrontSide,
      }),
    [goldMaps],
  );

  const hingeArm = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#3a404a",
        metalness: 0.86,
        roughness: 0.38,
        envMapIntensity: 1.15,
        map: steelMaps.map,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        aoMap: steelMaps.aoMap,
        aoMapIntensity: 0.55,
        dithering: true,
        side: THREE.FrontSide,
      }),
    [steelMaps],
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
      new THREE.MeshStandardMaterial({
        color: "#14181f",
        metalness: 0.42,
        roughness: 0.7,
        envMapIntensity: 0.08,
        map: chamberMaps.map,
        normalMap: chamberMaps.normalMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
        aoMap: chamberMaps.aoMap,
        aoMapIntensity: 0.74,
        vertexColors: true,
        dithering: true,
        side: THREE.DoubleSide,
      }),
    [chamberMaps],
  );

  const ribSteel = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#3a4352",
        metalness: 0.72,
        roughness: 0.4,
        envMapIntensity: 0.35,
        map: latheMaps.map,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        vertexColors: true,
        dithering: true,
        side: THREE.DoubleSide,
      }),
    [latheMaps],
  );

  const bolt = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#2a2e36",
        metalness: 0.9,
        roughness: 0.3,
        envMapIntensity: 1.85,
        map: boltMaps.map,
        roughnessMap: boltMaps.roughnessMap,
        normalMap: boltMaps.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        aoMap: boltMaps.aoMap,
        aoMapIntensity: 0.82,
        dithering: true,
        side: THREE.FrontSide,
      }),
    [boltMaps],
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
      disposeTextures([shadowMap]);
      disposeVaultGeometries(geometries);
      doorFace.dispose();
      doorBack.dispose();
      doorSide.dispose();
      rim.dispose();
      lathe.dispose();
      gold.dispose();
      hingeGold.dispose();
      hingeKnuckle.dispose();
      hingeArm.dispose();
      darkSteel.dispose();
      gasket.dispose();
      chamber.dispose();
      ribSteel.dispose();
      bolt.dispose();
      hub.dispose();
      shadow.dispose();
    };
  }, [geometries, doorFace, doorBack, doorSide, rim, lathe, gold, hingeGold, hingeKnuckle, hingeArm, darkSteel, gasket, chamber, ribSteel, bolt, hub, shadow, shadowMap]);

  const doorMaterials = useMemo(() => [doorSide, doorFace, doorBack], [doorSide, doorFace, doorBack]);

  useLayoutEffect(() => {
    chamberMesh.current?.layers.set(1);
    ribMesh.current?.layers.set(1);
    const syncPortrait = () => {
      portraitRef.current = window.innerHeight >= window.innerWidth;
    };
    syncPortrait();
    window.addEventListener("resize", syncPortrait);
    return () => window.removeEventListener("resize", syncPortrait);
  }, []);

  useFrame(() => {
    const progress = progressRef.current;
    const portrait = portraitRef.current;
    const maxSwing = portrait ? VAULT_DOOR_RADIANS_MOBILE : VAULT_DOOR_RADIANS;
    if (wheel.current) wheel.current.rotation.z = vaultWheelAngle(progress);
    if (sweepLight.current) {
      const sweep = vaultLightSweep(progress);
      sweepLight.current.position.set(-2.8 + sweep * 5.6, 2.4 + sweep * 0.6, 4.4);
      sweepLight.current.intensity = 0.55 + Math.sin(sweep * Math.PI) * 1.15;
    }
    const doorAngle = vaultDoorAngle(progress, maxSwing);
    if (doorPivot.current) doorPivot.current.rotation.y = -doorAngle;
    if (hingeArms.current) hingeArms.current.visible = true;
    if (hingeArmGold.current) hingeArmGold.current.visible = true;
    const open = vaultDoorAngle(progress, maxSwing) / maxSwing;
    const crack = THREE.MathUtils.smoothstep(progress, 0.25, 0.7);
    if (seamLight.current) seamLight.current.intensity = crack * 2.6;
    if (chamberLight.current) chamberLight.current.intensity = 1.85 + open * 0.65;
    if (innerDoorFill.current) innerDoorFill.current.intensity = 0.18 + open * 0.38;
  });

  return (
    <group>
      <mesh ref={chamberMesh} geometry={geometries.chamber} material={chamber} />
      <mesh ref={ribMesh} geometry={geometries.ribs} material={ribSteel} />

      <ambientLight intensity={0.015} ref={(light) => light?.layers.set(1)} />
      <hemisphereLight
        args={["#6d7682", "#050608", 0.08]}
        ref={(light) => light?.layers.set(1)}
      />
      <AimedSpot
        lightRef={chamberLight}
        position={[0.06, 1.28, 0.42]}
        target={[0.0, 0.94, -0.55]}
        angle={0.4}
        penumbra={0.85}
        intensity={1.85}
        distance={2.4}
        decay={2}
        color="#e6d4b0"
        layers={1}
      />
      <directionalLight
        position={[-0.4, 0.55, 0.7]}
        intensity={0.16}
        color="#8b95a2"
        ref={(light) => light?.layers.set(1)}
      />
      <directionalLight
        ref={innerDoorFill}
        position={[3.4, 1.05, 2.1]}
        intensity={0.2}
        color="#e4d3b4"
      />
      <AimedSpot
        position={[0.15, 0.35, -0.55]}
        target={[-1.35, 0.05, 0.55]}
        angle={0.68}
        penumbra={0.9}
        intensity={3.6}
        distance={3.6}
        decay={1.45}
        color="#d9c7a0"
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
      <BoltRing geometry={geometries.bolt} material={bolt} />
      <directionalLight ref={sweepLight} position={[-2.8, 2.4, 4.4]} intensity={0.55} color="#fff4de" />
      <mesh geometry={geometries.hingeSteel} material={hingeKnuckle} />
      <mesh geometry={geometries.hingeGold} material={hingeGold} />

      <group ref={doorPivot} position={[HINGE_X, 0, 0.03]}>
        <group position={[-HINGE_X, 0, 0]}>
          <mesh ref={hingeArms} geometry={geometries.hingeArms} material={hingeArm} />
          <mesh ref={hingeArmGold} geometry={geometries.hingeArmGold} material={hingeGold} />
          <mesh geometry={geometries.doorFace} material={doorMaterials} />
          <mesh geometry={geometries.doorRim} material={rim} />
          <mesh geometry={geometries.doorSteel} material={lathe} />
          <mesh geometry={geometries.doorBack} material={doorBack} />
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

function VaultReady({
  progressRef,
  onReady,
}: {
  progressRef: ProgressRef;
  onReady?: () => void;
}) {
  const [textures, setTextures] = useState<VaultTextureBundle | null>(null);
  const mapSize = 1024;

  useEffect(() => {
    let cancelled = false;
    void createVaultTextureBundle(mapSize).then((next) => {
      if (!cancelled) setTextures(next);
    });
    return () => {
      cancelled = true;
    };
  }, [mapSize]);

  if (!textures) return null;
  return (
    <>
      <FirstFrame onReady={onReady} />
      <VaultAssembly progressRef={progressRef} textures={textures} />
    </>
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
      dpr={[1, 2]}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
        failIfMajorPerformanceCaveat: false,
      }}
      camera={{ fov: 32, near: 0.18, far: 40, position: [0, 0, 5.35] }}
      onCreated={({ gl, camera }) => {
        gl.setClearColor("#0A0A0B", 1);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.enabled = false;
        camera.layers.enable(1);
      }}
      style={{ width: "100%", height: "100%", display: "block", background: "#0A0A0B" }}
    >
      <color attach="background" args={["#0A0A0B"]} />
      <fogExp2 attach="fog" args={["#0A0A0B", 0.016]} />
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
      <DemandLoop progressRef={progressRef} vaultLiveRef={vaultLiveRef} />
      <CameraRig progressRef={progressRef} />
      <VaultReady progressRef={progressRef} onReady={onReady} />
    </Canvas>
  );
}
