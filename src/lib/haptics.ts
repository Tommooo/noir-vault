export type HapticKind = "tick" | "unlock" | "select";

const PATTERNS: Record<HapticKind, number | number[]> = {
  tick: 10,
  unlock: [12, 40, 18],
  select: 15,
};

let iosSwitch: HTMLInputElement | null = null;
let lastHapticAt = 0;

function reducedMotion() {
  try {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function canVibrate() {
  try {
    return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  } catch {
    return false;
  }
}

function isIosSafari() {
  try {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    const iOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Android/.test(ua);
    return iOS && safari;
  } catch {
    return false;
  }
}

function ensureIosSwitch() {
  if (iosSwitch || typeof document === "undefined") return iosSwitch;
  const label = document.createElement("label");
  label.setAttribute("aria-hidden", "true");
  label.style.cssText =
    "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  label.appendChild(input);
  document.body.appendChild(label);
  iosSwitch = input;
  return input;
}

export function haptic(kind: HapticKind, gesture = false) {
  try {
    if (reducedMotion()) return;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    if (now - lastHapticAt < 60) return;
    if (canVibrate()) {
      lastHapticAt = now;
      navigator.vibrate(PATTERNS[kind]);
      return;
    }
    if (!gesture || kind === "tick" || !isIosSafari()) return;
    lastHapticAt = now;
    const input = ensureIosSwitch();
    if (!input) return;
    input.checked = !input.checked;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.click();
  } catch {
    /* Vibration and the iOS switch fallback must never throw. */
  }
}
