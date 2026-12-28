import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getSize, overallMm } from "../../src/lib/sizes";
import {
  VAULT_FRAME_COUNT,
  VAULT_POSTER_SRC,
  VAULT_SHEET_COUNT,
  vaultApertureScale,
  vaultCopyReveal,
  vaultCurtainOpacity,
  vaultFrameIndex,
  vaultPrintReveal,
  vaultProgress,
  vaultSheetSrc,
} from "../../src/lib/vault";

const root = path.resolve(__dirname, "../..");

describe("vault scroll mapper", () => {
  it("maps scroll position onto a reversible 0–1 progress value", () => {
    expect(vaultProgress(0, 0, 1000)).toBe(0);
    expect(vaultProgress(500, 0, 1000)).toBe(0.5);
    expect(vaultProgress(1000, 0, 1000)).toBe(1);
    expect(vaultProgress(200, 0, 1000)).toBe(vaultProgress(200, 0, 1000));
    expect(vaultFrameIndex(0)).toBe(0);
    expect(vaultFrameIndex(1)).toBe(VAULT_FRAME_COUNT - 1);
    expect(vaultFrameIndex(0.45)).toBe(Math.round(0.45 * (VAULT_FRAME_COUNT - 1)));
  });

  it("pushes through the open aperture and raises the framed print without a hard cut", () => {
    expect(vaultApertureScale(0)).toBe(1);
    expect(vaultApertureScale(1)).toBeCloseTo(1.35, 5);
    expect(vaultPrintReveal(0.2).opacity).toBe(0);
    expect(vaultPrintReveal(1).opacity).toBe(1);
    expect(vaultPrintReveal(1).scale).toBeCloseTo(1, 5);
    expect(vaultPrintReveal(0.74).lift).toBe(28);
  });

  it("holds Act 2 copy until the vault curtain falls below 0.15 opacity", () => {
    expect(vaultCurtainOpacity(0.94)).toBeGreaterThan(0.15);
    expect(vaultCopyReveal(0.94)).toBe(0);
    expect(vaultCurtainOpacity(1)).toBe(0);
    expect(vaultCopyReveal(1)).toBe(1);
  });
});

describe("true-scale comparison", () => {
  it("keeps Small A4 at the framed physical ratio of Large", () => {
    const a4 = overallMm(getSize("a4"));
    const large = overallMm(getSize("50x70"));
    const ratio = a4.widthMm / large.widthMm;
    expect(ratio).toBeGreaterThan(0.44);
    expect(ratio).toBeLessThan(0.47);
    const showcase = readFileSync(path.join(root, "src/components/ProductShowcase.tsx"), "utf8");
    expect(showcase).toMatch(/--scale" as string\]: `\$\{widthMm \/ large\.widthMm\}`/);
    expect(showcase).not.toMatch(/morph/);
    expect(showcase).toMatch(/selected \? 1\.04 : 0\.96/);
  });
});

describe("vault assets", () => {
  it("ships the instant closed-door poster and six bill-free sprite sheets", () => {
    expect(VAULT_FRAME_COUNT).toBe(54);
    expect(VAULT_SHEET_COUNT).toBe(6);
    expect(VAULT_POSTER_SRC).toBe("/images/v14/frame-000.webp");
    expect(existsSync(path.join(root, "public/images/v14/frame-000.webp"))).toBe(true);
    for (let sheet = 0; sheet < VAULT_SHEET_COUNT; sheet += 1) {
      expect(existsSync(path.join(root, `public${vaultSheetSrc(sheet)}`)), vaultSheetSrc(sheet)).toBe(true);
    }
    expect(existsSync(path.join(root, "public/images/v14/sheet-6.webp"))).toBe(false);
    expect(existsSync(path.join(root, "public/images/v14/macro-mitre.webp"))).toBe(true);
    expect(existsSync(path.join(root, "public/images/v14/macro-paper.webp"))).toBe(true);
    expect(existsSync(path.join(root, "public/images/v14/macro-ink.webp"))).toBe(true);
  });
});
