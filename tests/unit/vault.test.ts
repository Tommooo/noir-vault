import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSize, overallMm } from "../../src/lib/sizes";
import {
  VAULT_CAMERA_END_Z,
  VAULT_DOOR_RADIANS,
  VAULT_DOOR_RADIANS_MOBILE,
  VAULT_WHEEL_RADIANS,
  damp,
  vaultCameraGlide,
  vaultBoltRetractAt,
  vaultCameraZ,
  vaultCopyReveal,
  vaultPosterReveal,
  vaultCurtainOpacity,
  vaultDoorAngle,
  vaultPhase,
  vaultPrintReveal,
  vaultProgress,
  vaultStageHidden,
  vaultWheelAngle,
} from "../../src/lib/vault";

const root = path.resolve(__dirname, "../..");

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const next = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(next) : [next];
  });
}

describe("vault scroll mapper", () => {
  it("maps scroll position onto a reversible 0–1 progress value", () => {
    expect(vaultProgress(0, 0, 1000)).toBe(0);
    expect(vaultProgress(1, 0, 1000)).toBe(0);
    expect(vaultProgress(500, 0, 1000)).toBe(0.5);
    expect(vaultProgress(999, 0, 1000)).toBe(1);
    expect(vaultProgress(1000, 0, 1000)).toBe(1);
    expect(vaultProgress(1097, 0, 1110, 1097)).toBe(1);
    expect(vaultProgress(200, 0, 1000)).toBe(vaultProgress(200, 0, 1000));
  });

  it("spins the wheel, swings the door, then glides the camera through the aperture", () => {
    expect(vaultWheelAngle(0)).toBe(0);
    expect(vaultWheelAngle(0.008)).toBe(0);
    expect(vaultWheelAngle(0.3)).toBeCloseTo(VAULT_WHEEL_RADIANS, 5);
    expect(vaultWheelAngle(1)).toBeCloseTo(VAULT_WHEEL_RADIANS, 5);
    expect(Math.abs(vaultWheelAngle(0.12) - vaultWheelAngle(0.1))).toBeGreaterThan(0);
    expect(vaultBoltRetractAt(0.2, 0)).toBe(0);
    expect(vaultBoltRetractAt(0.32, 0)).toBeGreaterThan(vaultBoltRetractAt(0.32, 3));
    expect(vaultPosterReveal(0.5)).toBe(0);
    expect(vaultPosterReveal(0.74)).toBeGreaterThan(0.9);
    expect(vaultDoorAngle(0.3)).toBe(0);
    expect(vaultDoorAngle(0.34)).toBe(0);
    expect(vaultDoorAngle(0.72)).toBeCloseTo(VAULT_DOOR_RADIANS, 5);
    expect(VAULT_DOOR_RADIANS).toBeLessThanOrEqual((105 * Math.PI) / 180);
    expect(VAULT_DOOR_RADIANS).toBeGreaterThanOrEqual((85 * Math.PI) / 180);
    expect(VAULT_DOOR_RADIANS).toBeCloseTo((102 * Math.PI) / 180, 5);
    expect(VAULT_DOOR_RADIANS_MOBILE).toBeGreaterThanOrEqual((75 * Math.PI) / 180);
    expect(VAULT_DOOR_RADIANS_MOBILE).toBeLessThanOrEqual((85 * Math.PI) / 180);
    expect(vaultCameraGlide(0.53)).toBe(0);
    expect(vaultCameraGlide(1)).toBe(1);
    expect(vaultCameraZ(1)).toBeCloseTo(VAULT_CAMERA_END_Z, 5);
    expect(vaultCameraZ(0, 8.15)).toBeCloseTo(8.15, 5);
    expect(vaultCameraZ(1, 8.15)).toBeCloseTo(VAULT_CAMERA_END_Z, 5);
    expect(vaultPhase(0.1)).toBe("unlock");
    expect(vaultPhase(0.5)).toBe("swing");
    expect(vaultPhase(0.8)).toBe("glide");
    expect(vaultPhase(1)).toBe("done");
  });

  it("raises the framed print without a hard cut", () => {
    expect(vaultPrintReveal(0.2).opacity).toBe(0);
    expect(vaultPrintReveal(0.78).opacity).toBe(0);
    expect(vaultPrintReveal(0.78).lift).toBe(16);
    expect(vaultPrintReveal(0.99).opacity).toBe(1);
    expect(vaultPrintReveal(1).opacity).toBe(1);
    expect(vaultPrintReveal(1).scale).toBeCloseTo(1, 5);
    expect(vaultPrintReveal(0.78).scale).toBeCloseTo(0.985, 5);
  });

  it("crossfades the vault curtain from damped progress without an early hard cut", () => {
    expect(vaultCurtainOpacity(0.76)).toBe(1);
    expect(vaultCurtainOpacity(0.87)).toBeCloseTo(0.5, 5);
    expect(vaultCurtainOpacity(0.98)).toBe(0);
    expect(vaultCopyReveal(0.78)).toBe(0);
    expect(vaultCopyReveal(0.885)).toBeCloseTo(0.5, 5);
    expect(vaultCurtainOpacity(1)).toBe(0);
    expect(vaultCopyReveal(0.99)).toBe(1);
    expect(vaultStageHidden(0.98, 0, 1)).toBe(false);
    expect(vaultStageHidden(0.995, 0, 1)).toBe(true);
    expect(vaultStageHidden(1, 0, 0.5)).toBe(false);
  });

  it("damps toward the target without overshooting a settled value", () => {
    const next = damp(0, 1, 11, 1 / 60);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(1);
    expect(damp(0.5, 0.5, 11, 1 / 60)).toBe(0.5);
  });
});

describe("true-scale comparison", () => {
  it("keeps Small A4 at the framed physical ratio of Large", () => {
    const a4 = overallMm(getSize("a4"));
    const large = overallMm(getSize("50x70"));
    const ratio = a4.widthMm / large.widthMm;
    expect(ratio).toBeGreaterThan(0.44);
    expect(ratio).toBeLessThan(0.47);
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.tsx"), "utf8");
    expect(showcase).toMatch(/--scale" as string\]: `\$\{widthMm \/ large\.widthMm\}`/);
    expect(showcase).not.toMatch(/morph/);
    expect(showcase).toMatch(/selected \? 1\.04 : 0\.96/);
  });
});

describe("vault assets", () => {
  it("ships a procedural WebGL vault and no sprite-sheet or video flipbooks", () => {
    const publicFiles = walk(path.join(root, "public")).map((file) => path.relative(path.join(root, "public"), file));
    expect(publicFiles.some((file) => /(^|\/)(v13|v14|v15)\//.test(file))).toBe(false);
    expect(publicFiles.some((file) => /sheet-.*\.webp$/.test(file))).toBe(false);
    expect(publicFiles.some((file) => /frame-.*\.webp$/.test(file))).toBe(false);
    expect(publicFiles.some((file) => /vault-open\.mp4$/.test(file))).toBe(false);
    expect(existsSync(path.join(root, "public/images/craft/macro-mitre.webp"))).toBe(true);
    expect(existsSync(path.join(root, "public/images/craft/macro-paper.webp"))).toBe(true);
    expect(existsSync(path.join(root, "public/images/craft/macro-ink.webp"))).toBe(true);
    expect(existsSync(path.join(root, "scripts/build-vault-sheets.mjs"))).toBe(false);
    const scene = readFileSync(path.join(root, "src/components/VaultScene.tsx"), "utf8");
    expect(scene).toMatch(/@react-three\/fiber/);
    expect(scene).toMatch(/PMREMGenerator/);
    expect(scene).toMatch(/fromScene/);
    expect(scene).toMatch(/#262932/);
    expect(scene).toMatch(/#22262e/);
    expect(scene).toMatch(/#1f2126/);
    expect(scene).toMatch(/#d2b475/);
    expect(scene).toMatch(/mapSize = pickVaultQuality\(\)\.textureSize/);
    expect(scene).toMatch(/instancedMesh/);
    expect(scene).not.toMatch(/createGoldGlowTexture/);
    expect(scene).toMatch(/ACESFilmicToneMapping/);
    expect(scene).toMatch(/dpr=\{vaultQuality\?\.dpr \?\? 1\}/);
    expect(scene).toMatch(/compileAsync/);
    expect(scene).toMatch(/initTexture/);
    expect(scene).toMatch(/gl\.compile/);
    expect(scene).toMatch(/frameloop="demand"/);
    expect(scene).toMatch(/antialias: vaultQuality\?\.antialias \?\? true/);
    expect(scene).toMatch(/SRGBColorSpace/);
    expect(scene).toMatch(/MeshPhysicalMaterial/);
    expect(scene).not.toMatch(/EffectComposer/);
    expect(scene).not.toMatch(/SMAAPass/);
    expect(scene).toMatch(/fov: 32|camera.fov = 32/);
    expect(scene).not.toMatch(/environmentRotation/);
    expect(scene).toMatch(/boltMaps/);
    expect(scene).toMatch(/side: THREE\.FrontSide/);
    expect(scene).toMatch(/hingeArms/);
    expect(scene).toMatch(/envMapIntensity: 0.52/);
    expect(scene).toMatch(/roughness: 0.43/);
    expect(scene).toMatch(/metalness: 0.82/);
    expect(scene).toMatch(/#1f2126/);
    expect(scene).toMatch(/doorMaterials/);
    expect(scene).toMatch(/vault-rim-titanium/);
    expect(scene).toMatch(/vault-door-side-titanium/);
    expect(scene).toMatch(/vault-door-back-steel/);
    expect(scene).toMatch(/polygonOffset: true/);
    expect(scene).toMatch(/outgoingLight \*= 0\.34/);
    expect(scene).toMatch(/metalness: 1/);
    expect(scene).toMatch(/envMapIntensity: 2.85/);
    expect(scene).toMatch(/outgoingLight = max\(outgoingLight/);
    expect(scene).toMatch(/VAULT_DOOR_RADIANS_MOBILE|startZ = portrait \? 5.62/);
    expect(scene).toMatch(/#1f2126/);
    expect(scene).toMatch(/MeshPhysicalMaterial/);
    expect(scene).toMatch(/rimMaps/);
    expect(scene).toMatch(/vault-door-side-titanium/);
    expect(scene).toMatch(/hingeArmGold/);
    expect(scene).toMatch(/hingeKnuckle/);
    expect(scene).toMatch(/anisotropy: 0.62/);
    expect(scene).toMatch(/anisotropy: 0.88/);
    expect(scene).toMatch(/vaultBoltRetractAt/);
    expect(scene).not.toMatch(/millionaire-loading-v5-640/);
    expect(scene).not.toMatch(/EffectComposer/);
    expect(scene).toMatch(/position\.set\(0, 0, cameraZ\)/);
    expect(scene).toMatch(/lookAt\(0, 0, 0\)/);
    expect(scene).not.toMatch(/0\.34 \* hold/);
    expect(scene).toMatch(/near: 0.18/);
    expect(scene).toMatch(/dithering: true/);
    expect(scene).toMatch(/shadowMap\.enabled = false/);
    expect(scene).toMatch(/vaultLiveRef/);
    expect(scene).toMatch(/canvas\.style\.visibility = "visible"/);
  });
});
