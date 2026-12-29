export const VAULT_RUNWAY_SVH = 230;
export const VAULT_DAMP_LAMBDA = 18;
export const VAULT_WHEEL_END = 0.3;
export const VAULT_DOOR_START = 0.34;
export const VAULT_DOOR_END = 0.72;
export const VAULT_FOCAL_START = 38;
export const VAULT_FOCAL_END = 46;
export const VAULT_WHEEL_RADIANS = Math.PI * 1.25;
export const VAULT_DOOR_RADIANS = (108 * Math.PI) / 180;
export const VAULT_DOOR_RADIANS_MOBILE = (96 * Math.PI) / 180;
export const VAULT_CAMERA_START_Z = 5.35;
export const VAULT_CAMERA_END_Z = 0.42;

export function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(progress: number, start: number, end: number) {
  const t = clamp01((progress - start) / (end - start || 1));
  return t * t * (3 - 2 * t);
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

export function vaultProgress(scrollY: number, runwayTop: number, distance: number, maxScroll = Number.POSITIVE_INFINITY) {
  if (distance <= 0) return 1;
  const y = scrollY - runwayTop;
  if (y <= 1) return 0;
  const end = Math.min(distance, Math.max(0, maxScroll - runwayTop));
  if (y >= end - 1) return 1;
  return clamp01(y / distance);
}

export function vaultWheelAngle(progress: number) {
  const t = clamp01(progress / VAULT_WHEEL_END);
  const base = easeInOutCubic(t) * VAULT_WHEEL_RADIANS;
  const step = Math.PI / 3;
  const nearest = Math.round(base / step) * step;
  const dist = base - nearest;
  const window = 0.11;
  let detent = 0;
  if (t > 0.04 && t < 0.96 && Math.abs(dist) < window) {
    const x = dist / window;
    detent = Math.sin(x * Math.PI) * 0.028 * (dist === 0 ? 0 : -Math.sign(dist));
  }
  const recoil = t > 0.9 ? -Math.sin(((t - 0.9) / 0.1) * Math.PI) * 0.034 : 0;
  return base + detent + recoil;
}

export function vaultLightSweep(progress: number) {
  return easeInOutCubic(clamp01(progress / VAULT_WHEEL_END));
}

export function vaultDoorAngle(progress: number, maxRadians = VAULT_DOOR_RADIANS) {
  return easeOutCubic(clamp01((progress - VAULT_DOOR_START) / (VAULT_DOOR_END - VAULT_DOOR_START))) * maxRadians;
}

export function vaultSwingHold(progress: number, maxRadians = VAULT_DOOR_RADIANS) {
  const open = vaultDoorAngle(progress, maxRadians) / maxRadians;
  return open * (1 - smoothstep(progress, 0.74, 0.92));
}

export function vaultCameraGlide(progress: number) {
  const doorMid = VAULT_DOOR_START + (VAULT_DOOR_END - VAULT_DOOR_START) * 0.5;
  return easeInOutCubic(clamp01((progress - doorMid) / (1 - doorMid)));
}

export function vaultCameraFocalLength(progress: number) {
  return VAULT_FOCAL_START + (VAULT_FOCAL_END - VAULT_FOCAL_START) * vaultCameraGlide(progress);
}

export function vaultCameraZ(progress: number, startZ = VAULT_CAMERA_START_Z) {
  const glide = vaultCameraGlide(progress);
  return startZ + (VAULT_CAMERA_END_Z - startZ) * glide;
}

export type VaultPrintReveal = {
  opacity: number;
  scale: number;
  lift: number;
};

const printRevealScratch: VaultPrintReveal = { opacity: 0, scale: 0.985, lift: 16 };

export function vaultPrintReveal(progress: number, out: VaultPrintReveal = printRevealScratch) {
  const unveil = easeInOutCubic(clamp01((progress - 0.78) / 0.21));
  out.opacity = unveil;
  out.scale = 0.985 + 0.015 * unveil;
  out.lift = (1 - unveil) * 16;
  return out;
}

export function vaultCurtainOpacity(progress: number) {
  return 1 - easeInOutCubic(clamp01((progress - 0.76) / 0.22));
}

export function vaultCopyReveal(progress: number) {
  return easeInOutCubic(clamp01((progress - 0.78) / 0.21));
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
