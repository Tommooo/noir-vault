import type { SizeId } from "@/lib/sizes";

export const IMAGE_WIDTHS = [320, 640, 818] as const;
export const ART_WIDTH = 818;
export const ART_HEIGHT = 1106;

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
  alt: "Millionaire Loading shadow-box artwork with banded $100 stacks, a key fob, a gold bar, a pistol, and a pile of banknotes inside a white LED perimeter",
  sizes: ["A3", "A2", "50x70", "A1"],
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
  if (width <= 320) return 320;
  if (width <= 640) return 640;
  return 960;
}

export function artworkFile(slug: string, width: number, format: "avif" | "webp") {
  return `/images/v5/${slug}-v5-${fileWidth(width)}.${format}`;
}

export function artworkSrcSet(slug: string, format: "avif" | "webp") {
  return IMAGE_WIDTHS.map((width) => `${artworkFile(slug, width, format)} ${width}w`).join(", ");
}

export function artworkSrc(slug: string, size: "full" | "sm" = "full") {
  return artworkFile(slug, size === "sm" ? 320 : 640, "webp");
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
  return artwork?.sizes[artwork.sizes.length - 1] ?? "A1";
}
