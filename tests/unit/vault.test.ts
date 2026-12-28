import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  VAULT_DISSOLVE_MS,
  VAULT_DURATION_MS,
  VAULT_REVEAL_AT_MS,
  VAULT_SKIP_ARM_MS,
  VAULT_POSTER_AVIF,
  VAULT_POSTER_SRC,
  VAULT_VIDEO_SRC,
  isDownwardSwipe,
  isTap,
  shouldSkipPlayback,
} from "../../src/lib/vault";

const root = path.resolve(__dirname, "../..");

describe("vault trigger helpers", () => {
  it("treats a short downward swipe as the opening trigger", () => {
    expect(isDownwardSwipe(400, 390)).toBe(false);
    expect(isDownwardSwipe(400, 382)).toBe(true);
    expect(isTap(20, 40, 24, 46)).toBe(true);
    expect(isTap(20, 40, 20, 80)).toBe(false);
  });

  it("skips only after playback is armed", () => {
    expect(shouldSkipPlayback("idle", true)).toBe(false);
    expect(shouldSkipPlayback("playing", false)).toBe(false);
    expect(shouldSkipPlayback("playing", true)).toBe(true);
    expect(shouldSkipPlayback("revealing", true)).toBe(true);
    expect(VAULT_DURATION_MS).toBeGreaterThanOrEqual(1800);
    expect(VAULT_DURATION_MS).toBeLessThanOrEqual(2400);
    expect(VAULT_REVEAL_AT_MS).toBeGreaterThanOrEqual(1450);
    expect(VAULT_REVEAL_AT_MS).toBeLessThanOrEqual(1600);
    expect(VAULT_DISSOLVE_MS).toBeGreaterThanOrEqual(350);
    expect(VAULT_DISSOLVE_MS).toBeLessThanOrEqual(450);
    expect(VAULT_SKIP_ARM_MS).toBeGreaterThanOrEqual(600);
  });
});

describe("vault assets", () => {
  it("ships the instant closed-door poster and the 1080p opening video", () => {
    expect(VAULT_POSTER_SRC).toBe("/images/v15/frame-000.webp");
    expect(VAULT_POSTER_AVIF).toBe("/images/v15/frame-000.avif");
    expect(VAULT_VIDEO_SRC).toBe("/videos/vault-open.mp4");
    expect(existsSync(path.join(root, "public/images/v15/frame-000.webp"))).toBe(true);
    expect(existsSync(path.join(root, "public/images/v15/frame-000.avif"))).toBe(true);
    expect(existsSync(path.join(root, "public/videos/vault-open.mp4"))).toBe(true);
    expect(statSync(path.join(root, "public/videos/vault-open.mp4")).size).toBeLessThan(1.8 * 1024 * 1024);
  });
});
