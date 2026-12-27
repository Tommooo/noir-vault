import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("gallery motion", () => {
  it("uses Lenis on desktop wheel input and leaves touch scrolling native", () => {
    const scroll = readFileSync(path.join(root, "src/components/SmoothScroll.tsx"), "utf8");
    const motion = readFileSync(path.join(root, "src/lib/motion.ts"), "utf8");
    expect(scroll).toMatch(/from "lenis"/);
    expect(scroll).toMatch(/syncTouch: false/);
    expect(scroll).toMatch(/smoothWheel: true/);
    expect(scroll).toMatch(/ignoreMobileResize: true/);
    expect(motion).toMatch(/pointer: coarse/);
    expect(motion).toMatch(/prefers-reduced-motion/);
  });

  it("scrubs the vault opening with GSAP transform and clip-path only", () => {
    const opening = readFileSync(path.join(root, "src/components/VaultOpening.tsx"), "utf8");
    expect(opening).toMatch(/ScrollTrigger/);
    expect(opening).toMatch(/scrub:/);
    expect(opening).toMatch(/clipPath/);
    expect(opening).toMatch(/xPercent/);
    expect(opening).toMatch(/prefersReducedMotion/);
    expect(opening).not.toMatch(/<canvas/);
    expect(opening).not.toMatch(/createImageBitmap/);
    expect(opening).not.toMatch(/requestAnimationFrame/);
  });

  it("keeps the curtain preloader short and reduced-motion safe", () => {
    const curtain = readFileSync(path.join(root, "src/components/CurtainPreloader.tsx"), "utf8");
    expect(curtain).toMatch(/prefersReducedMotion/);
    expect(curtain).toMatch(/MAX_MS = 820/);
    expect(curtain).toMatch(/curtain-preloader/);
  });
});
