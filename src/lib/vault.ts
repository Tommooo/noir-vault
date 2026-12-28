export const VAULT_FRAME_W = 1080;
export const VAULT_FRAME_H = 1920;
export const VAULT_POSTER_SRC = "/images/v15/frame-000.webp";
export const VAULT_POSTER_AVIF = "/images/v15/frame-000.avif";
export const VAULT_VIDEO_SRC = "/videos/vault-open.mp4";
export const VAULT_DURATION_MS = 2000;
export const VAULT_REVEAL_AT_MS = 1520;
export const VAULT_DISSOLVE_MS = 400;
export const VAULT_SWIPE_PX = 18;
export const VAULT_SKIP_ARM_MS = 600;
export const VAULT_PLAYBACK_WATCHDOG_MS = 520;

export function isDownwardSwipe(startY: number, currentY: number, threshold = VAULT_SWIPE_PX) {
  return startY - currentY >= threshold;
}

export function isTap(startX: number, startY: number, endX: number, endY: number, slop = 12) {
  return Math.hypot(endX - startX, endY - startY) <= slop;
}

export function shouldSkipPlayback(phase: "idle" | "playing" | "revealing" | "done", skipArmed: boolean) {
  return skipArmed && (phase === "playing" || phase === "revealing");
}
