import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("scroll compositor", () => {
  it("keeps showcase scroll reveals on IntersectionObserver with zero scroll listeners", () => {
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.tsx"), "utf8");
    expect(showcase).not.toMatch(/getBoundingClientRect|addEventListener\("scroll"/);
    expect(showcase).not.toMatch(/FlutterBills/);
    expect(showcase).toMatch(/IntersectionObserver/);
  });

  it("drives the 81-frame 9-sheet canvas vault sequence from one frame callback with off-thread bitmap decoding", () => {
    const opening = readFileSync(path.join(root, "src/components/VaultOpening.tsx"), "utf8");
    const preload = readFileSync(path.join(root, "src/components/HeroPreload.tsx"), "utf8");
    expect(opening.match(/requestAnimationFrame\(/g)).toHaveLength(1);
    expect(opening).toMatch(/FRAME_COUNT = 81/);
    expect(opening).toMatch(/SHEET_COUNT = 9/);
    expect(opening).toMatch(/createImageBitmap/);
    expect(opening).toMatch(/<canvas/);
    expect(opening).toMatch(/\/images\/v13\/sheet-/);
    expect(opening).toMatch(/prefers-reduced-motion: reduce/);
    expect(opening).not.toMatch(/VaultBurst|preserve-3d|data-bolt/);
    expect(preload).toMatch(/\/images\/v13\/frame-000\.webp/);
    expect(preload).not.toMatch(/bill-(flat|curled)\.webp/);
  });
});
