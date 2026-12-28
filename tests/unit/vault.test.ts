import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  VAULT_BILLS,
  VAULT_FRAME_COUNT,
  VAULT_POSTER_SRC,
  VAULT_SHEET_COUNT,
  billPose,
  vaultFrameIndex,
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

  it("keeps photographic bill overlays hidden until the vault opens, then reversible", () => {
    const closed = billPose(VAULT_BILLS[0], 0);
    const pouring = billPose(VAULT_BILLS[0], 0.7);
    const gone = billPose(VAULT_BILLS[0], 1);
    expect(closed.o).toBe(0);
    expect(pouring.o).toBeGreaterThan(0.4);
    expect(gone.o).toBe(0);
    expect(billPose(VAULT_BILLS[0], 0.7)).toEqual(pouring);
  });
});

describe("vault assets", () => {
  it("ships the instant closed-door poster, nine sprite sheets, and photographic bills", () => {
    expect(VAULT_POSTER_SRC).toBe("/images/v14/frame-000.webp");
    expect(existsSync(path.join(root, "public/images/v14/frame-000.webp"))).toBe(true);
    for (let sheet = 0; sheet < VAULT_SHEET_COUNT; sheet += 1) {
      expect(existsSync(path.join(root, `public${vaultSheetSrc(sheet)}`)), vaultSheetSrc(sheet)).toBe(true);
    }
    expect(existsSync(path.join(root, "public/images/v5/bill-flat.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/images/v5/bill-curled.png"))).toBe(true);
  });
});
