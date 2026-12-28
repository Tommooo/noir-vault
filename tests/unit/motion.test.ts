import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("gallery motion", () => {
  it("uses Lenis on desktop wheel input and leaves touch scrolling native", () => {
    const scroll = readFileSync(path.join(root, "src/components/SmoothScroll.tsx"), "utf8");
    const motion = readFileSync(path.join(root, "src/lib/motion.ts"), "utf8");
    const css = readFileSync(path.join(root, "src/app/globals.css"), "utf8");
    expect(scroll).toMatch(/from "lenis"/);
    expect(scroll).toMatch(/syncTouch: false/);
    expect(scroll).toMatch(/smoothWheel: true/);
    expect(scroll).toMatch(/ignoreMobileResize: true/);
    expect(motion).toMatch(/pointer: coarse/);
    expect(motion).toMatch(/prefers-reduced-motion/);
    expect(css).toMatch(/animation-timeline:\s*scroll\(root block\)/);
  });

  it("drives a fixed WebGL vault from damped native scroll without a sticky curtain", () => {
    expect(existsSync(path.join(root, "src/components/VaultOpening.tsx"))).toBe(true);
    const vault = readFileSync(path.join(root, "src/components/VaultOpening.tsx"), "utf8");
    const vaultLib = readFileSync(path.join(root, "src/lib/vault.ts"), "utf8");
    const css = readFileSync(path.join(root, "src/components/VaultOpening.module.css"), "utf8");
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.tsx"), "utf8");
    const reveal = readFileSync(path.join(root, "src/components/Reveal.tsx"), "utf8");
    expect(showcase).toMatch(/VaultOpening/);
    expect(showcase).toMatch(/hero-print/);
    expect(showcase).toMatch(/--act2/);
    expect(showcase).toMatch(/requestAnimationFrame/);
    expect(vault).toMatch(/window\.scrollY/);
    expect(vault).toMatch(/VaultScene/);
    expect(vault).toMatch(/damp\(/);
    expect(vaultLib).toMatch(/1 - Math\.exp\(-lambda \* Math\.max\(0, dt\)\)/);
    expect(vault).toMatch(/Math\.min\(0\.25/);
    expect(vault).not.toMatch(/sheet-/);
    expect(vault).not.toMatch(/vault-bills/);
    expect(vault).not.toMatch(/ScrollTrigger/);
    expect(vault).not.toMatch(/pin:/);
    expect(css).toMatch(/position:\s*fixed/);
    expect(css).not.toMatch(/position:\s*sticky/);
    expect(css).toMatch(/100svh/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(reveal).toMatch(/IntersectionObserver/);
    expect(reveal).not.toMatch(/ScrollTrigger/);
    expect(reveal).toMatch(/prefersReducedMotion/);
  });

  it("paints the WebGL vault immediately without a blocking curtain or poster swap", () => {
    const layout = readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
    const vault = readFileSync(path.join(root, "src/components/VaultOpening.tsx"), "utf8");
    const scene = readFileSync(path.join(root, "src/components/VaultScene.tsx"), "utf8");
    expect(layout).not.toMatch(/CurtainPreloader/);
    expect(existsSync(path.join(root, "src/components/CurtainPreloader.tsx"))).toBe(false);
    expect(vault).not.toMatch(/frame-000/);
    expect(vault).toMatch(/Scroll to unlock/);
    expect(scene).toMatch(/<Canvas/);
  });
});
