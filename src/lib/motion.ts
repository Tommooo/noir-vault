export const PRELOADER_SESSION_KEY = "nv.curtain";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isCoarsePointer() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

export function shouldUseLenis() {
  if (typeof window === "undefined") return false;
  if (prefersReducedMotion()) return false;
  // Keep iPhone / touch scrolling native. Lenis only smooths desktop wheel input.
  if (isCoarsePointer()) return false;
  return true;
}
