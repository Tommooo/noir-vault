export const VAULT_FRAME_COUNT = 54;
export const VAULT_FRAME_W = 810;
export const VAULT_FRAME_H = 1440;
export const VAULT_SHEET_COLS = 3;
export const VAULT_SHEET_ROWS = 3;
export const VAULT_FRAMES_PER_SHEET = VAULT_SHEET_COLS * VAULT_SHEET_ROWS;
export const VAULT_SHEET_COUNT = 6;
export const VAULT_POSTER_SRC = "/images/v14/frame-000.webp";

export function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(progress: number, start: number, end: number) {
  const t = clamp01((progress - start) / (end - start || 1));
  return t * t * (3 - 2 * t);
}

export function vaultSheetSrc(sheet: number) {
  return `/images/v14/sheet-${sheet}.webp`;
}

export function vaultProgress(scrollY: number, runwayTop: number, distance: number) {
  if (distance <= 0) return 1;
  const y = scrollY - runwayTop;
  if (y >= distance - 1) return 1;
  return clamp01(y / distance);
}

export function vaultFrameIndex(progress: number, frameCount = VAULT_FRAME_COUNT) {
  return Math.round(clamp01(progress) * (frameCount - 1));
}

export function vaultSheetIndex(frame: number) {
  return Math.min(VAULT_SHEET_COUNT - 1, Math.floor(frame / VAULT_FRAMES_PER_SHEET));
}

export function vaultApertureScale(progress: number) {
  return 1 + 0.35 * smoothstep(progress, 0.68, 1);
}

export function vaultPrintReveal(progress: number) {
  const unveil = smoothstep(progress, 0.74, 0.98);
  return {
    opacity: unveil,
    scale: 0.86 + 0.14 * unveil,
    lift: (1 - unveil) * 28,
  };
}

export function vaultCurtainOpacity(progress: number) {
  if (progress >= 1) return 0;
  return 1 - smoothstep(progress, 0.9, 1);
}

export function vaultCopyReveal(progress: number) {
  const curtain = vaultCurtainOpacity(progress);
  if (curtain >= 0.15) return 0;
  return clamp01((0.15 - curtain) / 0.15);
}
