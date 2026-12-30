import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const styles = ["GoldFilm", "ProductShowcase", "CartDrawer", "ArtworkViewer"].map((name) => read(`src/components/${name}.module.css`));
const css = [read("src/app/globals.css"), ...styles].join("\n");

describe("page motion", () => {
  it("keeps scrolling native, without wheel or touch hijacking", () => {
    const shot = read("src/components/GoldFilm.tsx");
    expect(shot).not.toMatch(/"wheel"|"touchmove"|"touchstart"|scrollTo|scrollBy/);
    // The one preventDefault asks the browser to give the graphics card back. It has nothing to do with scrolling.
    expect(shot.match(/preventDefault/g)).toHaveLength(1);
    expect(shot).toMatch(/"scroll", nudge, \{ passive: true \}/);
  });

  it("pins with CSS alone, so the page cannot jitter behind a script", () => {
    expect(styles[0]).toMatch(/position:\s*sticky/);
    expect(styles[0]).toMatch(/100lvh/);
  });

  it("moves only what the graphics chip can move cheaply", () => {
    expect(css).not.toMatch(/backdrop-filter|drop-shadow|transition:\s*all|filter:\s*blur/);
    const moved = [...css.matchAll(/transition:\s*([^;]+);/g)].map((match) => match[1]).join(",");
    expect(moved).not.toMatch(/\b(width|height|top|left|margin|padding)\b/);
  });

  it("respects reduced motion everywhere it animates", () => {
    for (const sheet of styles) expect(sheet).toMatch(/prefers-reduced-motion/);
    expect(read("src/components/GoldFilm.tsx")).toMatch(/prefers-reduced-motion: reduce/);
  });

  it("allows for iPhone toolbars and safe areas", () => {
    expect(styles[1]).toMatch(/100svh/);
    expect(styles[1]).toMatch(/var\(--safe-bottom\)/);
  });

  it("ships no 3D or animation library", () => {
    const { dependencies } = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
    expect(Object.keys(dependencies).sort()).toEqual(["@fontsource-variable/mona-sans", "next", "react", "react-dom", "stripe", "uqr"]);
  });
});
