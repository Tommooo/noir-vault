import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  VAULT_FRAME_COUNT,
  VAULT_POSTER_SRC,
  VAULT_SHEET_COUNT,
  vaultApertureScale,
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
