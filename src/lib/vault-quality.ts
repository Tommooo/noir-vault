export type VaultQuality = {
  tier: "high" | "balanced";
  dpr: number;
  fog: boolean;
  textureSize: number;
  antialias: boolean;
  shafts: boolean;
  dust: boolean;
};

let chosen: VaultQuality | null = null;

export function pickVaultQuality(): VaultQuality {
  if (chosen) return chosen;
  const memory = typeof navigator !== "undefined" ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8) : 8;
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 8 : 8;
  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const balanced = memory <= 4 || (coarse && cores <= 4);
  const ratio = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const width = typeof window !== "undefined" ? window.innerWidth || 390 : 390;
  const height = typeof window !== "undefined" ? window.innerHeight || 844 : 844;
  const mobile = coarse || width < 900;
  const pixelCap = Math.sqrt(800000 / Math.max(1, width * height));
  chosen = {
    tier: balanced ? "balanced" : "high",
    dpr: mobile ? Math.min(ratio, 1.5, pixelCap) : Math.min(2, Math.max(1, ratio)),
    fog: false,
    textureSize: balanced || coarse ? 512 : 1024,
    antialias: !coarse,
    shafts: false,
    dust: false,
  };
  return chosen;
}
