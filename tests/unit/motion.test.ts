import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("scroll compositor", () => {
  it("keeps bill motion on CSS transforms with no layout reads", () => {
    const bills = readFileSync(path.join(root, "src/components/FlutterBills.tsx"), "utf8");
    const css = readFileSync(path.join(root, "src/components/FlutterBills.module.css"), "utf8");
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.tsx"), "utf8");
    expect(bills).not.toMatch(/getBoundingClientRect|addEventListener\("scroll"|requestAnimationFrame/);
    expect(showcase).not.toMatch(/getBoundingClientRect|addEventListener\("scroll"/);
    expect(css).toMatch(/translate3d/);
    expect(css).toMatch(/will-change:\s*transform/);
    expect(css).not.toMatch(/filter:\s*(blur|drop-shadow)/);
    expect(css).not.toMatch(/box-shadow/);
  });
});
