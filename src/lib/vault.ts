export const VAULT_RUNWAY_SVH = 230;
export const VAULT_DAMP_LAMBDA = 18;
export const VAULT_DAMP_LAMBDA_TOUCH = 17;
export const VAULT_DAMP_LAMBDA_WHEEL = 19;
export const VAULT_WHEEL_END = 0.3;
export const VAULT_DOOR_START = 0.34;
export const VAULT_DOOR_END = 0.72;
export const VAULT_FOCAL_START = 38;
export const VAULT_FOCAL_END = 46;
export const VAULT_WHEEL_RADIANS = Math.PI * 1.25;
export const VAULT_DOOR_RADIANS = (102 * Math.PI) / 180;
export const VAULT_DOOR_RADIANS_MOBILE = (80 * Math.PI) / 180;
export const VAULT_CAMERA_START_Z = 5.35;
export const VAULT_CAMERA_END_Z = 0.42;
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

function wheelTravel(t: number) {
  if (t <= VAULT_WHEEL_BREAKAWAY) return 0;
  const u = (t - VAULT_WHEEL_BREAKAWAY) / (1 - VAULT_WHEEL_BREAKAWAY);
  if (u < 0.22) return easeInCubic(u / 0.22) * 0.16;
  if (u < 0.78) return 0.16 + ((u - 0.22) / 0.56) * 0.68;
  return 0.84 + easeOutCubic((u - 0.78) / 0.22) * 0.16;
}

export function vaultWheelAngle(progress: number) {
  const t = clamp01(progress / VAULT_WHEEL_END);
  const base = wheelTravel(t) * VAULT_WHEEL_RADIANS;
  const step = Math.PI / 3;
  const nearest = Math.round(base / step) * step;
  const dist = base - nearest;
  const window = 0.11;
  let detent = 0;
  if (t > VAULT_WHEEL_BREAKAWAY + 0.04 && t < 0.96 && Math.abs(dist) < window) {
    const x = dist / window;
    detent = Math.sin(x * Math.PI) * VAULT_DETENT_OVERSHOOT * (dist === 0 ? 0 : -Math.sign(dist));
  }
  const recoil = t > 0.9 ? -Math.sin(((t - 0.9) / 0.1) * Math.PI) * VAULT_UNLOCK_RECOIL : 0;
  return base + detent + recoil;
}

export function vaultHubAngle(progress: number) {
  return vaultWheelAngle(progress) * -0.035;
}

export function vaultDoorGive(progress: number) {
  return smoothstep(progress, 0.28, 0.34) * (1 - smoothstep(progress, 0.36, 0.44)) * 0.003;
}

export function vaultBoltRetract(progress: number) {
  return smoothstep(progress, 0.22, 0.32);
}

export function vaultBoltRetractAt(progress: number, index: number) {
  const start = 0.2 + index * 0.028;
  return smoothstep(progress, start, start + 0.055);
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
  return doorSwingEase(clamp01((progress - VAULT_DOOR_START) / (VAULT_DOOR_END - VAULT_DOOR_START))) * maxRadians;
}

export function vaultSwingHold(progress: number, maxRadians = VAULT_DOOR_RADIANS) {
  const open = vaultDoorAngle(progress, maxRadians) / maxRadians;
  return open * (1 - smoothstep(progress, 0.74, 0.92));
}

export function vaultCameraGlide(progress: number) {
  const doorMid = VAULT_DOOR_START + (VAULT_DOOR_END - VAULT_DOOR_START) * 0.5;
  return easeInOutCubic(clamp01((progress - doorMid) / (1 - doorMid)));
}

export function vaultLookAtGlide(progress: number) {
  const doorMid = VAULT_DOOR_START + (VAULT_DOOR_END - VAULT_DOOR_START) * 0.5;
  return easeInOutCubic(clamp01((progress - doorMid - 0.035) / (1 - doorMid)));
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function vaultCameraFocalLength(progress: number) {
  return VAULT_FOCAL_START + (VAULT_FOCAL_END - VAULT_FOCAL_START) * vaultCameraGlide(progress);
}

export function vaultCameraPushIn(progress: number) {
  return 0.02 * easeInOutCubic(clamp01(progress / VAULT_WHEEL_END));
}

export function vaultCameraZ(progress: number, startZ = VAULT_CAMERA_START_Z) {
  const glide = vaultCameraGlide(progress);
  const pushed = startZ * (1 - vaultCameraPushIn(progress));
  if (glide <= 0) return pushed;
  return catmullRom(pushed, pushed, VAULT_CAMERA_END_Z, VAULT_CAMERA_END_Z, glide);
}

export type VaultPrintReveal = {
  opacity: number;
  scale: number;
  lift: number;
};

const printRevealScratch: VaultPrintReveal = { opacity: 0, scale: 0.985, lift: 16 };

export function vaultPrintReveal(progress: number, out: VaultPrintReveal = printRevealScratch) {
  const unveil = smoothstep(progress, 0.78, 0.99);
  out.opacity = unveil;
  out.scale = 0.985 + 0.015 * unveil;
  out.lift = (1 - unveil) * 16;
  return out;
}

export function vaultCurtainOpacity(progress: number) {
  return 1 - smoothstep(progress, 0.76, 0.98);
}

export function vaultCopyReveal(progress: number) {
  return smoothstep(progress, 0.78, 0.99);
}

export function vaultStageHidden(smoothedProgress: number, vaultOpacity: number, targetProgress: number) {
  return targetProgress >= 0.995 && smoothedProgress >= 0.995 && vaultOpacity <= 0.005;
}

export function vaultPhase(progress: number): "unlock" | "swing" | "glide" | "done" {
  if (progress >= 1) return "done";
  if (progress >= VAULT_DOOR_START + (VAULT_DOOR_END - VAULT_DOOR_START) * 0.5) return "glide";
  if (progress >= VAULT_WHEEL_END) return "swing";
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
