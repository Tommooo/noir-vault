import { existsSync, readFileSync } from "node:fs";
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

  it("opens on a native-scroll hero with no pinned split-door scrub", () => {
    expect(existsSync(path.join(root, "src/components/VaultOpening.tsx"))).toBe(false);
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.tsx"), "utf8");
    const reveal = readFileSync(path.join(root, "src/components/Reveal.tsx"), "utf8");
    expect(showcase).toMatch(/hero-print/);
    expect(showcase).not.toMatch(/VaultOpening/);
    expect(showcase).not.toMatch(/ScrollTrigger/);
    expect(showcase).not.toMatch(/scrub:/);
    expect(showcase).not.toMatch(/<canvas/);
    expect(reveal).toMatch(/IntersectionObserver/);
    expect(reveal).not.toMatch(/ScrollTrigger/);
    expect(reveal).toMatch(/prefersReducedMotion/);
  });

  it("paints the framed hero immediately without a blocking curtain", () => {
    const layout = readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.module.css"), "utf8");
    expect(layout).not.toMatch(/CurtainPreloader/);
    expect(existsSync(path.join(root, "src/components/CurtainPreloader.tsx"))).toBe(false);
    expect(showcase).toMatch(/hero-phase 180ms/);
    expect(showcase).not.toMatch(/canvas/);
  });
});
