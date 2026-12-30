import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const styles = ["Glass", "ProductShowcase", "CartDrawer", "ArtworkViewer"].map((name) => read(`src/components/${name}.module.css`));
const css = [read("src/app/globals.css"), ...styles].join("\n");

describe("page motion", () => {
  it("keeps scrolling native, without wheel or touch hijacking", () => {
    for (const file of ["Glass", "ProductShowcase"]) {
      expect(read(`src/components/${file}.tsx`)).not.toMatch(/"wheel"|"touchmove"|"touchstart"|scrollTo|scrollBy/);
    }
    // The ride only ever reads how far down the page is. Passive listeners cannot hold the page back.
    const ride = read("src/components/Glass.tsx");
    expect(ride.match(/"scroll", \w+, \{ passive: true \}/g)).toHaveLength(1);
    expect(ride.match(/addEventListener\("scroll"/g)).toHaveLength(1);
  });

  it("moves only what the graphics chip can move cheaply", () => {
    expect(css).not.toMatch(/backdrop-filter|drop-shadow|transition:\s*all|filter:\s*blur/);
    const moved = [...css.matchAll(/transition:\s*([^;]+);/g)].map((match) => match[1]).join(",");
    expect(moved).not.toMatch(/\b(width|height|top|left|margin|padding)\b/);
  });

  it("respects reduced motion everywhere it animates", () => {
    for (const sheet of styles) expect(sheet).toMatch(/prefers-reduced-motion/);
    expect(read("src/components/Glass.tsx")).toMatch(/prefers-reduced-motion: reduce/);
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
