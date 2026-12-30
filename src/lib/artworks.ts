import type { SizeId } from "@/lib/sizes";

export const IMAGE_WIDTHS = [640, 960, 1280, 1636, 2454] as const;
export const HERO_POSTER_WIDTHS = [640, 960, 1280] as const;
export const ART_WIDTH = 2454;
export const ART_HEIGHT = 3460;

export type Artwork = {
  slug: string;
  name: string;
  medium: "Archival pigment print";
  orientation: "portrait" | "landscape";
  width: number;
  height: number;
  alt: string;
  sizes: readonly SizeId[];
};

export const PRODUCT = {
  slug: "millionaire-loading",
  name: "Millionaire Loading",
  medium: "Archival pigment print",
  orientation: "portrait",
  width: ART_WIDTH,
  height: ART_HEIGHT,
  alt: "Millionaire Loading: a white loading bar stuck at 63%, over banded cash, a car key, a gold bar and a gun, above a deep pile of hundred-dollar-style notes",
  sizes: ["a4", "50x70"],
} as const satisfies Artwork;

export const artworks = [PRODUCT] as const;

export type ArtworkSlug = (typeof artworks)[number]["slug"];

export function isArtworkSlug(value: string): value is ArtworkSlug {
  return artworks.some((artwork) => artwork.slug === value);
}

export function getArtwork(slug: string) {
  return artworks.find((artwork) => artwork.slug === slug);
}

function fileWidth(width: number) {
  if (width <= 640) return 640;
  if (width <= 960) return 960;
  if (width <= 1280) return 1280;
  if (width <= 1636) return 1636;
  return 2454;
}

export function artworkFile(slug: string, width: number, format: "avif" | "webp") {
  return `/images/ml/${slug}-${fileWidth(width)}.${format}`;
}

export function artworkSrcSet(slug: string, format: "avif" | "webp") {
  return IMAGE_WIDTHS.map((width) => `${artworkFile(slug, width, format)} ${width}w`).join(", ");
}

export function heroPosterSrcSet() {
  return HERO_POSTER_WIDTHS.map((width) => `/images/ml/${PRODUCT.slug}-${width}.webp ${width}w`).join(", ");
}

export function artworkSrc(slug: string, size: "full" | "sm" = "full") {
  return artworkFile(slug, size === "sm" ? 640 : 1280, "webp");
}

export function isSizeAvailable(slug: string, sizeId: string) {
  const artwork = getArtwork(slug);
  return Boolean(artwork && (artwork.sizes as readonly string[]).includes(sizeId));
}

export function defaultSizeFor(slug: string): SizeId {
  const artwork = getArtwork(slug);
  return artwork?.sizes.includes("50x70") ? "50x70" : (artwork?.sizes[0] ?? "50x70");
}

export function largestSizeFor(slug: string): SizeId {
  const artwork = getArtwork(slug);
  return artwork?.sizes[artwork.sizes.length - 1] ?? "50x70";
}
