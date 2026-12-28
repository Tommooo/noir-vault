export const VAULT_FRAME_COUNT = 81;
export const VAULT_FRAME_W = 810;
export const VAULT_FRAME_H = 1440;
export const VAULT_SHEET_COLS = 3;
export const VAULT_SHEET_ROWS = 3;
export const VAULT_FRAMES_PER_SHEET = VAULT_SHEET_COLS * VAULT_SHEET_ROWS;
export const VAULT_SHEET_COUNT = 9;
export const VAULT_POSTER_SRC = "/images/v14/frame-000.webp";
export const VAULT_BILL_FLAT = "/images/v5/bill-flat.png";
export const VAULT_BILL_CURLED = "/images/v5/bill-curled.png";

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

export type BillSprite = {
  src: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r0: number;
  r1: number;
  s0: number;
  s1: number;
  delay: number;
};

export const VAULT_BILLS: BillSprite[] = [
  { src: VAULT_BILL_FLAT, x0: 0.5, y0: 0.46, x1: 0.18, y1: 0.78, r0: -18, r1: -42, s0: 0.42, s1: 0.92, delay: 0 },
  { src: VAULT_BILL_CURLED, x0: 0.52, y0: 0.44, x1: 0.78, y1: 0.74, r0: 16, r1: 38, s0: 0.4, s1: 0.88, delay: 0.04 },
  { src: VAULT_BILL_FLAT, x0: 0.48, y0: 0.48, x1: 0.32, y1: 0.92, r0: 8, r1: 22, s0: 0.38, s1: 0.84, delay: 0.08 },
  { src: VAULT_BILL_CURLED, x0: 0.54, y0: 0.47, x1: 0.68, y1: 0.9, r0: -10, r1: -28, s0: 0.36, s1: 0.8, delay: 0.1 },
  { src: VAULT_BILL_FLAT, x0: 0.5, y0: 0.42, x1: 0.12, y1: 0.58, r0: -28, r1: -8, s0: 0.34, s1: 0.76, delay: 0.12 },
  { src: VAULT_BILL_FLAT, x0: 0.51, y0: 0.43, x1: 0.88, y1: 0.56, r0: 24, r1: 12, s0: 0.34, s1: 0.74, delay: 0.14 },
  { src: VAULT_BILL_CURLED, x0: 0.49, y0: 0.5, x1: 0.4, y1: 0.7, r0: 32, r1: 54, s0: 0.32, s1: 0.7, delay: 0.16 },
  { src: VAULT_BILL_FLAT, x0: 0.53, y0: 0.49, x1: 0.6, y1: 0.68, r0: -34, r1: -16, s0: 0.32, s1: 0.72, delay: 0.18 },
  { src: VAULT_BILL_CURLED, x0: 0.47, y0: 0.45, x1: 0.24, y1: 0.64, r0: 6, r1: -24, s0: 0.3, s1: 0.68, delay: 0.2 },
  { src: VAULT_BILL_FLAT, x0: 0.55, y0: 0.46, x1: 0.74, y1: 0.62, r0: -4, r1: 26, s0: 0.3, s1: 0.66, delay: 0.22 },
  { src: VAULT_BILL_FLAT, x0: 0.5, y0: 0.52, x1: 0.46, y1: 0.98, r0: 14, r1: 4, s0: 0.36, s1: 0.86, delay: 0.24 },
  { src: VAULT_BILL_CURLED, x0: 0.5, y0: 0.5, x1: 0.84, y1: 0.86, r0: -20, r1: 18, s0: 0.34, s1: 0.78, delay: 0.26 },
];

export function billPose(bill: BillSprite, progress: number) {
  const local = smoothstep(progress, 0.46 + bill.delay * 0.28, 0.78 + bill.delay * 0.16);
  const fadeIn = smoothstep(progress, 0.44 + bill.delay * 0.2, 0.52 + bill.delay * 0.2);
  const fadeOut = 1 - smoothstep(progress, 0.86, 0.98);
  return {
    x: bill.x0 + (bill.x1 - bill.x0) * local,
    y: bill.y0 + (bill.y1 - bill.y0) * local,
    r: bill.r0 + (bill.r1 - bill.r0) * local,
    s: bill.s0 + (bill.s1 - bill.s0) * local,
    o: fadeIn * fadeOut,
  };
}
