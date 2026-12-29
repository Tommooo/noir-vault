export const VAULT_RUNWAY_SVH = 240;
export const VAULT_DAMP_LAMBDA = 18;
export const VAULT_DAMP_LAMBDA_TOUCH = 18;
export const VAULT_DAMP_LAMBDA_WHEEL = 18;
export const VAULT_WHEEL_START = 0.04;
export const VAULT_WHEEL_END = 0.26;
export const VAULT_BOLT_START = 0.22;
export const VAULT_BOLT_END = 0.34;
export const VAULT_DOOR_START = 0.35;
export const VAULT_DOOR_END = 0.74;
export const VAULT_FOCAL_START = 28;
export const VAULT_FOCAL_END = 28;
export const VAULT_WHEEL_RADIANS = (85 * Math.PI) / 180;
export const VAULT_DOOR_RADIANS = (102 * Math.PI) / 180;
export const VAULT_DOOR_RADIANS_MOBILE = (102 * Math.PI) / 180;
export const VAULT_CAMERA_START_Z = 5.35;
export const VAULT_CAMERA_END_Z = 5.35;
export const VAULT_OUTER_DIAMETER = 3.36;
export const VAULT_FOV = 28;
export const VAULT_WHEEL_BREAKAWAY = 0.03;
export const VAULT_DETENT_OVERSHOOT = (1.2 * Math.PI) / 180;
export const VAULT_UNLOCK_RECOIL = (2.5 * Math.PI) / 180;

export function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(progress: number, start: number, end: number) {
  const t = clamp01((progress - start) / (end - start || 1));
  return t * t * (3 - 2 * t);
}

export function easeInCubic(t: number) {
  const x = clamp01(t);
  return x * x * x;
}

export function easeInOutCubic(t: number) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function smootherstep(progress: number, start: number, end: number) {
  const t = clamp01((progress - start) / (end - start || 1));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function vaultFitDistance(width: number, height: number, outerDiameter = VAULT_OUTER_DIAMETER, fovDeg = VAULT_FOV) {
  const dpx = Math.min(0.8 * width, 0.74 * height);
  const fov = (fovDeg * Math.PI) / 180;
  return (outerDiameter * height) / (2 * Math.max(1, dpx) * Math.tan(fov / 2));
}

export function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function vaultDampLambda(coarsePointer: boolean) {
  return coarsePointer ? VAULT_DAMP_LAMBDA_TOUCH : VAULT_DAMP_LAMBDA_WHEEL;
}

export function vaultProgress(scrollY: number, runwayTop: number, distance: number, maxScroll = Number.POSITIVE_INFINITY) {
  if (distance <= 0) return 1;
  const y = scrollY - runwayTop;
  if (y <= 1) return 0;
  const end = Math.min(distance, Math.max(0, maxScroll - runwayTop));
  if (y >= end - 1) return 1;
  return clamp01(y / distance);
}

export function vaultWheelAngle(progress: number) {
  const turn = smoothstep(progress, VAULT_WHEEL_START, VAULT_WHEEL_END);
  return turn === 0 ? 0 : -VAULT_WHEEL_RADIANS * turn;
}

export function vaultHubAngle(progress: number) {
  return vaultWheelAngle(progress) * -0.035;
}

export function vaultDoorGive(progress: number) {
  return smoothstep(progress, 0.28, 0.34) * (1 - smoothstep(progress, 0.36, 0.44)) * 0.003;
}

export function vaultBoltRetract(progress: number) {
  return smoothstep(progress, VAULT_BOLT_START, VAULT_BOLT_END);
}

export function vaultBoltRetractAt(progress: number, index: number) {
  void index;
  return vaultBoltRetract(progress);
}

export function vaultPosterReveal(progress: number) {
  return smoothstep(progress, 0.56, 0.74) * (1 - smoothstep(progress, 0.8, 0.96));
}

export function vaultLightSweep(progress: number) {
  return easeInOutCubic(clamp01(progress / VAULT_WHEEL_END));
}

export function vaultSeamLight(progress: number) {
  return smoothstep(progress, 0.34, 0.4) * (0.35 + 0.65 * smoothstep(progress, 0.4, 0.72));
}

export function vaultInteriorGlow(progress: number, maxRadians = VAULT_DOOR_RADIANS) {
  const open = vaultDoorAngle(progress, maxRadians) / maxRadians;
  return 0.35 + 0.4 * open;
}

function doorSwingEase(t: number) {
  const x = clamp01(t);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const heavy = easeOutCubic(x);
  const settle = (1 - Math.exp(-6.2 * x)) / (1 - Math.exp(-6.2));
  return heavy * 0.42 + settle * 0.58;
}

export function vaultDoorAngle(progress: number, maxRadians = VAULT_DOOR_RADIANS) {
  void doorSwingEase;
  return smootherstep(progress, VAULT_DOOR_START, VAULT_DOOR_END) * maxRadians;
}

export function vaultSwingHold(progress: number, maxRadians = VAULT_DOOR_RADIANS) {
  const open = vaultDoorAngle(progress, maxRadians) / maxRadians;
  return open * (1 - smoothstep(progress, 0.74, 0.92));
}

export function vaultCameraGlide(progress: number) {
  void progress;
  return 0;
}

export function vaultLookAtGlide(progress: number) {
  const doorMid = VAULT_DOOR_START + (VAULT_DOOR_END - VAULT_DOOR_START) * 0.5;
  return easeInOutCubic(clamp01((progress - doorMid - 0.035) / (1 - doorMid)));
}

export function vaultCameraFocalLength(progress: number) {
  return VAULT_FOCAL_START + (VAULT_FOCAL_END - VAULT_FOCAL_START) * vaultCameraGlide(progress);
}

export function vaultCameraPushIn(progress: number) {
  return 0.02 * easeInOutCubic(clamp01(progress / VAULT_WHEEL_END));
}

export function vaultCameraZ(progress: number, startZ = VAULT_CAMERA_START_Z) {
  void progress;
  return startZ;
}

export type VaultPrintReveal = {
  opacity: number;
  scale: number;
  lift: number;
};

const printRevealScratch: VaultPrintReveal = { opacity: 0, scale: 0.985, lift: 16 };

export function vaultPrintReveal(progress: number, out: VaultPrintReveal = printRevealScratch) {
  const unveil = smoothstep(progress, 0.74, 0.86);
  out.opacity = unveil;
  out.scale = 1;
  out.lift = 0;
  return out;
}

export function vaultCurtainOpacity(progress: number) {
  return 1 - smoothstep(progress, 0.8, 0.9);
}

export function vaultCopyReveal(progress: number) {
  return smoothstep(progress, 0.98, 1);
}

export function vaultPrintSettle(progress: number) {
  return smootherstep(progress, 0.9, 0.98);
}

export function vaultStageHidden(smoothedProgress: number, vaultOpacity: number, targetProgress: number) {
  return targetProgress >= 0.995 && smoothedProgress >= 0.9 && vaultOpacity <= 0.005;
}

export function vaultPhase(progress: number): "unlock" | "swing" | "glide" | "done" {
  if (progress >= 1) return "done";
  if (progress >= 0.74) return "glide";
  if (progress >= VAULT_DOOR_START) return "swing";
  return "unlock";
}

export function supportsWebGL() {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
