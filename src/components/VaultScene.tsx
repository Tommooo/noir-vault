"use client";

import { Environment } from "@react-three/drei";
import { pickVaultQuality } from "@/lib/vault-quality";
import { subscribeScrollDrive } from "@/lib/scroll-drive";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import {
  VAULT_DOOR_RADIANS,
  VAULT_DOOR_RADIANS_MOBILE,
  vaultBoltRetractAt,
  vaultCameraZ,
  vaultDoorAngle,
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
  void createVaultTextureBundle(pickVaultQuality().textureSize);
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

function uploadSceneTextures(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.InstancedMesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) gl.initTexture(value);
      }
    }
  });
}

function FirstFrame({ onReady }: { onReady?: () => void }) {
  const ready = useRef(false);
  const { gl, scene, camera, invalidate } = useThree();
  useFrame(() => {
    if (ready.current) return;
    ready.current = true;
    invalidate();
    requestAnimationFrame(() => {
      uploadSceneTextures(gl, scene);
      const renderer = gl as THREE.WebGLRenderer & {
        compileAsync?: (scene: THREE.Scene, camera: THREE.Camera) => Promise<unknown>;
      };
      const compiled = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(gl.compile(scene, camera));
      const timeout = new Promise<void>((resolve) => {
        window.setTimeout(resolve, 1400);
      });
      void Promise.race([compiled, timeout]).finally(() => {
        gl.render(scene, camera);
        onReady?.();
      });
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
    let last = Number.NaN;
    let paused = false;
    const canvas = gl.domElement;

    const stopDrive = subscribeScrollDrive(() => {
      const progress = progressRef.current;
      if (!vaultLiveRef.current || document.hidden) {
        if (!paused) {
          last = progress;
          invalidate();
          paused = true;
        }
        return false;
      }
      if (paused) {
        paused = false;
        canvas.style.visibility = "visible";
        invalidate();
      }
      if (progress !== last) {
        last = progress;
        invalidate();
        return true;
      }
      return false;
    });
    const onVisibility = () => {
      if (!document.hidden) invalidate();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopDrive();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [gl, invalidate, progressRef, vaultLiveRef]);

  return null;
}

function CameraRig({ progressRef }: { progressRef: ProgressRef }) {
  useFrame((state) => {
    const portrait = state.size.height >= state.size.width;
    const startZ = portrait ? 10.15 : 8.15;
    const progress = progressRef.current;
    const maxSwing = portrait ? VAULT_DOOR_RADIANS_MOBILE : VAULT_DOOR_RADIANS;
    const hold = vaultSwingHold(progress, maxSwing);
    const shift = portrait ? 0.34 * hold : 0;
    const cameraZ = vaultCameraZ(progress, startZ);
    state.camera.layers.enable(1);
    state.camera.position.set(shift, 0, cameraZ);
    state.camera.lookAt(portrait ? -0.16 * hold : 0, 0, 0);
    if (state.camera instanceof THREE.PerspectiveCamera && Math.abs(state.camera.fov - 32) > 0.01) {
      state.camera.fov = 32;
      state.camera.updateProjectionMatrix();
    }
  });

  return null;
}

const boltDummy = new THREE.Object3D();
const BOLT_BAR_LAYOUT = [
  { x: 0.18, y: 0.13, z: -0.258, rz: 0 },
  { x: 0.18, y: -0.13, z: -0.258, rz: 0 },
  { x: 0.46, y: 0, z: -0.258, rz: Math.PI / 2 },
  { x: -0.42, y: 0, z: -0.258, rz: Math.PI / 2 },
] as const;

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
  const hub = useRef<THREE.Group>(null);
  const boltBars = useRef<THREE.InstancedMesh>(null);
  const chamberMesh = useRef<THREE.Mesh>(null);
  const ribMesh = useRef<THREE.Mesh>(null);
  const { steelMaps, latheMaps, rimMaps, goldMaps, chamberMaps, boltMaps, monogram } = textures;
  const geometries = useMemo(() => createVaultGeometries(), []);

  const doorFace = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#1f2126",
        metalness: 1,
        roughness: 0.37,
        anisotropy: 0.78,
        anisotropyRotation: Math.PI / 2,
        envMapIntensity: 2.85,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.86, 0.86),
        aoMap: steelMaps.aoMap,
        aoMapIntensity: 0.78,
        dithering: true,
        side: THREE.FrontSide,
      }),
    [steelMaps],
  );

  const doorBack = useMemo(() => {
    const material = new THREE.MeshPhysicalMaterial({
      color: "#1f2126",
      metalness: 1,
      roughness: 0.37,
      anisotropy: 0.78,
      anisotropyRotation: Math.PI / 2,
      envMapIntensity: 2.85,
      map: steelMaps.map,
      roughnessMap: steelMaps.roughnessMap,
      normalMap: steelMaps.normalMap,
      normalScale: new THREE.Vector2(0.86, 0.86),
      aoMap: steelMaps.aoMap,
      aoMapIntensity: 0.78,
      dithering: true,
      side: THREE.FrontSide,
    });
    material.customProgramCacheKey = () => "vault-door-back-steel";
    return material;
  }, [steelMaps]);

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
      metalness: 1,
      roughness: 0.37,
      anisotropy: 0.78,
      anisotropyRotation: Math.PI / 2,
      envMapIntensity: 2.85,
      map: steelMaps.map,
      roughnessMap: steelMaps.roughnessMap,
      normalMap: steelMaps.normalMap,
      normalScale: new THREE.Vector2(0.86, 0.86),
      aoMap: steelMaps.aoMap,
      aoMapIntensity: 0.76,
      dithering: true,
      side: THREE.FrontSide,
    });
    material.customProgramCacheKey = () => "vault-door-side-titanium";
    return material;
  }, [steelMaps]);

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

  const wheelSteel = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#2c313a",
        metalness: 0.92,
        roughness: 0.34,
        envMapIntensity: 2.35,
        map: latheMaps.map,
        roughnessMap: latheMaps.roughnessMap,
        normalMap: latheMaps.normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        aoMap: latheMaps.aoMap,
        aoMapIntensity: 0.8,
        anisotropy: 0.88,
        anisotropyRotation: 0,
        dithering: true,
        side: THREE.FrontSide,
      }),
    [latheMaps],
  );

  const gold = useMemo(
    () =>
      (() => {
        const material = new THREE.MeshPhysicalMaterial({
          color: "#d2b475",
          metalness: 0.95,
          roughness: 0.26,
          envMapIntensity: 1.55,
          emissive: "#6a5428",
          emissiveIntensity: 0.16,
          map: goldMaps.map,
          roughnessMap: goldMaps.roughnessMap,
          normalMap: goldMaps.normalMap,
          normalScale: new THREE.Vector2(0.3, 0.3),
          side: THREE.FrontSide,
        });
        material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            "outgoingLight = max(outgoingLight, vec3(0.16, 0.12, 0.06));\n#include <opaque_fragment>",
          );
        };
        material.customProgramCacheKey = () => "vault-gold-floor";
        return material;
      })(),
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
      (() => {
        const material = new THREE.MeshPhysicalMaterial({
          color: "#d2b475",
          metalness: 0.95,
          roughness: 0.28,
          envMapIntensity: 1.55,
          emissive: "#6a5428",
          emissiveIntensity: 0.18,
          map: goldMaps.map,
          roughnessMap: goldMaps.roughnessMap,
          normalMap: goldMaps.normalMap,
          normalScale: new THREE.Vector2(0.22, 0.22),
          side: THREE.FrontSide,
        });
        material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            "outgoingLight = max(outgoingLight, vec3(0.16, 0.12, 0.06));\n#include <opaque_fragment>",
          );
        };
        material.customProgramCacheKey = () => "vault-hinge-gold-floor";
        return material;
      })(),
    [goldMaps],
  );

  const hingeArm = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#1f2126",
        metalness: 1,
        roughness: 0.37,
        anisotropy: 0.78,
        anisotropyRotation: Math.PI / 2,
        envMapIntensity: 2.85,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.46, 0.46),
        aoMap: steelMaps.aoMap,
        aoMapIntensity: 0.7,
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

  const hubMaterial = useMemo(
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
      hubMaterial.dispose();
      wheelSteel.dispose();
      shadow.dispose();
    };
  }, [geometries, doorFace, doorBack, doorSide, rim, lathe, wheelSteel, gold, hingeGold, hingeKnuckle, hingeArm, darkSteel, gasket, chamber, ribSteel, bolt, hubMaterial, shadow, shadowMap]);

  const doorMaterials = useMemo(() => [doorSide, doorFace, doorBack], [doorSide, doorFace, doorBack]);

  useLayoutEffect(() => {
    chamberMesh.current?.layers.set(1);
    ribMesh.current?.layers.set(1);
    const bars = boltBars.current;
    if (bars) {
      for (let i = 0; i < BOLT_BAR_LAYOUT.length; i += 1) {
        const bar = BOLT_BAR_LAYOUT[i];
        boltDummy.position.set(bar.x, bar.y, bar.z);
        boltDummy.rotation.set(0, 0, bar.rz);
        boltDummy.scale.set(1, 1, 1);
        boltDummy.updateMatrix();
        bars.setMatrixAt(i, boltDummy.matrix);
      }
      bars.instanceMatrix.needsUpdate = true;
    }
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
    if (hub.current) hub.current.rotation.z = 0;
    const doorAngle = vaultDoorAngle(progress, maxSwing);
    if (doorPivot.current) {
      doorPivot.current.rotation.y = -doorAngle;
      doorPivot.current.position.z = 0.03;
    }
    if (hingeArms.current) hingeArms.current.visible = true;
    if (hingeArmGold.current) hingeArmGold.current.visible = true;
    if (boltBars.current) {
      const dummy = boltDummy;
      const visible = doorAngle > 0.18;
      boltBars.current.visible = visible;
      if (visible) {
        for (let i = 0; i < BOLT_BAR_LAYOUT.length; i += 1) {
          const bar = BOLT_BAR_LAYOUT[i];
          const retract = vaultBoltRetractAt(progress, i);
          dummy.position.set(bar.x * (1 - retract * 0.42), bar.y, bar.z);
          dummy.rotation.set(0, 0, bar.rz);
          dummy.scale.set(1 - retract * 0.28, 1, 1);
          dummy.updateMatrix();
          boltBars.current.setMatrixAt(i, dummy.matrix);
        }
        boltBars.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      <mesh ref={chamberMesh} geometry={geometries.chamber} material={chamber} />
      <mesh ref={ribMesh} geometry={geometries.ribs} material={ribSteel} />

      <ambientLight intensity={0.04} ref={(light) => light?.layers.set(1)} />

      <mesh geometry={geometries.frameSteel} material={darkSteel} />
      <mesh geometry={geometries.frameGold} material={gold} />
      <mesh geometry={geometries.gasket} material={gasket} />
      <BoltRing geometry={geometries.bolt} material={bolt} />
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
          <instancedMesh ref={boltBars} args={[geometries.doorBolt, darkSteel, 4]} visible={false} />
          <mesh geometry={geometries.doorGold} material={gold} />
          <mesh position={[0.04, -0.07, 0.191]} material={shadow}>
            <circleGeometry args={[1.02, 64]} />
          </mesh>
          <group ref={wheel}>
            <group ref={hub}>
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.258]} material={hubMaterial}>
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
            </group>
            <mesh geometry={geometries.wheelSteel} material={wheelSteel} />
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
  const mapSize = pickVaultQuality().textureSize;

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

const vaultQuality = typeof window === "undefined" ? null : pickVaultQuality();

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
      dpr={vaultQuality?.dpr ?? 1}
      gl={{
        antialias: vaultQuality?.antialias ?? true,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
        failIfMajorPerformanceCaveat: false,
      }}
      camera={{ fov: 32, near: 0.18, far: 40, position: [0, 0, 8.15] }}
      onCreated={({ gl, camera }) => {
        gl.setClearColor("#0B0B0C", 1);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.enabled = false;
        camera.layers.enable(1);
        const canvas = gl.domElement;
        canvas.addEventListener(
          "webglcontextlost",
          (event) => {
            event.preventDefault();
            canvas.dataset.context = "lost";
          },
          false,
        );
        canvas.addEventListener(
          "webglcontextrestored",
          () => {
            canvas.dataset.context = "restored";
          },
          false,
        );
      }}
      style={{ width: "100%", height: "100%", display: "block", background: "#0B0B0C" }}
    >
      <color attach="background" args={["#0B0B0C"]} />
      <ambientLight intensity={0.08} />
      <directionalLight position={[2.4, 3.2, 5.4]} intensity={1.35} color="#f4efe6" />
      <directionalLight position={[-3.2, 0.4, 3.2]} intensity={0.55} color="#d5dbe2" />
      <StudioEnvironment />
      <DemandLoop progressRef={progressRef} vaultLiveRef={vaultLiveRef} />
      <CameraRig progressRef={progressRef} />
      <VaultReady progressRef={progressRef} onReady={onReady} />
    </Canvas>
  );
}
