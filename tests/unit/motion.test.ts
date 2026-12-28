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
    expect(scroll).toMatch(/data-vault/);
    expect(scroll).toMatch(/lenis\.stop\(\)/);
    expect(motion).toMatch(/pointer: coarse/);
    expect(motion).toMatch(/prefers-reduced-motion/);
  });

  it("plays a trigger-and-play vault video without a manual scrub track or bill stickers", () => {
    expect(existsSync(path.join(root, "src/components/VaultOpening.tsx"))).toBe(true);
    const vault = readFileSync(path.join(root, "src/components/VaultOpening.tsx"), "utf8");
    const vaultLib = readFileSync(path.join(root, "src/lib/vault.ts"), "utf8");
    const css = readFileSync(path.join(root, "src/components/VaultOpening.module.css"), "utf8");
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.tsx"), "utf8");
    const reveal = readFileSync(path.join(root, "src/components/Reveal.tsx"), "utf8");
    expect(showcase).toMatch(/VaultOpening/);
    expect(showcase).toMatch(/hero-print/);
    expect(showcase).not.toMatch(/ScrollTrigger/);
    expect(vault).toMatch(/video\.play\(|videoEl\.play\(/);
    expect(vault).toMatch(/playsInline/);
    expect(vault).toMatch(/<video/);
    expect(vaultLib).toMatch(/vault-open\.mp4/);
    expect(vaultLib).not.toMatch(/bill-flat\.png/);
    expect(vault).not.toMatch(/bill-flat/);
    expect(vault).not.toMatch(/ScrollTrigger/);
    expect(vault).toMatch(/window\.scrollTo\(0,\s*0\)/);
    expect(vault).not.toMatch(/window\.scrollY/);
    expect(css).toMatch(/100svh/);
    expect(css).toMatch(/object-fit:\s*contain/);
    expect(css).not.toMatch(/object-fit:\s*cover/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).not.toMatch(/220svh/);
    expect(reveal).toMatch(/IntersectionObserver/);
    expect(reveal).not.toMatch(/ScrollTrigger/);
    expect(reveal).toMatch(/prefersReducedMotion/);
  });

  it("paints vault frame 0 immediately without a blocking curtain", () => {
    const layout = readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
    const vault = readFileSync(path.join(root, "src/components/VaultOpening.tsx"), "utf8");
    const vaultLib = readFileSync(path.join(root, "src/lib/vault.ts"), "utf8");
    expect(layout).not.toMatch(/CurtainPreloader/);
    expect(existsSync(path.join(root, "src/components/CurtainPreloader.tsx"))).toBe(false);
    expect(vaultLib).toMatch(/frame-000\.webp/);
    expect(vault).toMatch(/fetchPriority="high"/);
  });
});
