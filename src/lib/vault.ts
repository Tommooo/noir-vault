export const VAULT_RUNWAY_SVH = 280;
export const VAULT_DAMP_LAMBDA = 14;
export const VAULT_WHEEL_END = 0.3;
export const VAULT_DOOR_END = 0.72;
export const VAULT_WHEEL_RADIANS = Math.PI * 1.25;
export const VAULT_DOOR_RADIANS = (108 * Math.PI) / 180;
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

export function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function vaultProgress(scrollY: number, runwayTop: number, distance: number) {
  if (distance <= 0) return 1;
  const y = scrollY - runwayTop;
  if (y >= distance - 1) return 1;
  return clamp01(y / distance);
}

export function vaultWheelAngle(progress: number) {
  return easeInOutCubic(clamp01(progress / VAULT_WHEEL_END)) * VAULT_WHEEL_RADIANS;
}

export function vaultDoorAngle(progress: number) {
  return easeInOutCubic(clamp01((progress - VAULT_WHEEL_END) / (VAULT_DOOR_END - VAULT_WHEEL_END))) * VAULT_DOOR_RADIANS;
}

export function vaultCameraGlide(progress: number) {
  return easeInOutCubic(clamp01((progress - VAULT_DOOR_END) / (1 - VAULT_DOOR_END)));
}

export function vaultCameraZ(progress: number, startZ = VAULT_CAMERA_START_Z) {
  const glide = vaultCameraGlide(progress);
  return startZ + (VAULT_CAMERA_END_Z - startZ) * glide;
}

export function vaultPrintReveal(progress: number) {
  const unveil = smoothstep(progress, 0.72, 0.98);
  return {
    opacity: unveil,
    scale: 0.94 + 0.06 * unveil,
    lift: (1 - unveil) * 18,
  };
}

export function vaultCurtainOpacity(progress: number) {
  if (progress >= 1) return 0;
  return 1 - smoothstep(progress, 0.78, 1);
}

export function vaultCopyReveal(progress: number) {
  const curtain = vaultCurtainOpacity(progress);
  if (curtain >= 0.15) return 0;
  return clamp01((0.15 - curtain) / 0.15);
}

export function vaultPhase(progress: number): "unlock" | "swing" | "glide" | "done" {
  if (progress >= 1) return "done";
  if (progress >= VAULT_DOOR_END) return "glide";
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
