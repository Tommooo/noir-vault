import type { SizeId } from "@/lib/sizes";

export const IMAGE_WIDTHS = [320, 640, 960, 1400] as const;

export type Artwork = {
  slug: string;
  name: string;
  edition: string;
  photographer: string;
  year: string;
  medium: "Archival pigment print";
  orientation: "portrait" | "landscape";
  width: number;
  height: number;
  line: string;
  story: string;
  alt: string;
  sizes: readonly SizeId[];
};

export const artworks = [
  {
    slug: "fog-study-toronto-dominion",
    name: "Fog Study, Toronto-Dominion",
    edition: "01",
    photographer: "Balthazar Korab",
    year: "1973",
    medium: "Archival pigment print",
    orientation: "portrait",
    width: 5339,
    height: 6878,
    line: "Mies van der Rohe’s towers in fog, Toronto, 1973.",
    story:
      "Balthazar Korab photographed the Toronto-Dominion Centre in 1973. The towers dissolve into fog above the dark pavilion, and a long exposure draws the traffic as light trails.",
    alt: "Toronto-Dominion Centre towers dissolving into fog above a dark glass pavilion, photographed by Balthazar Korab in 1973",
    sizes: ["A3", "A2", "50x70", "A1", "70x100", "A0"],
  },
  {
    slug: "rooftop-geometry",
    name: "Rooftop Geometry",
    edition: "02",
    photographer: "Morton Schamberg",
    year: "1917",
    medium: "Archival pigment print",
    orientation: "portrait",
    width: 2752,
    height: 3437,
    line: "A downward view over New York rooftops, 1917.",
    story:
      "Morton Schamberg’s 1917 photograph looks steeply down across New York rooftops. Skylights, chimneys, and hard diagonal shadows make a study of light on ordinary buildings.",
    alt: "Steep downward view of New York rooftops, skylights, and chimneys, photographed by Morton Schamberg in 1917",
    sizes: ["A3", "A2"],
  },
  {
    slug: "crystal-palace-upper-gallery",
    name: "Crystal Palace, Upper Gallery",
    edition: "03",
    photographer: "Philip Henry Delamotte",
    year: "1854",
    medium: "Archival pigment print",
    orientation: "portrait",
    width: 3076,
    height: 3680,
    line: "Iron girders and circular openings, London, 1854.",
    story:
      "Philip Henry Delamotte photographed the upper gallery of the Crystal Palace in London in 1854. Iron girders and circular openings repeat down a long perspective, with scaffolding still in place.",
    alt: "Upper gallery of the Crystal Palace in London, with iron girders and circular openings, photographed by Philip Henry Delamotte in 1854",
    sizes: ["A3", "A2", "50x70"],
  },
  {
    slug: "karnak-colonnade",
    name: "Karnak Colonnade",
    edition: "04",
    photographer: "Félix Teynard",
    year: "1851–52",
    medium: "Archival pigment print",
    orientation: "portrait",
    width: 2862,
    height: 3470,
    line: "Carved columns and hard shadow at Karnak, 1851–52.",
    story:
      "Félix Teynard photographed the central colonnade of the hypostyle hall at Karnak in 1851–52. Massive carved columns stand in hard cast shadow against a bright sky.",
    alt: "Carved stone columns of the Karnak colonnade in hard shadow, photographed by Félix Teynard in 1851–52",
    sizes: ["A3", "A2"],
  },
  {
    slug: "mediterranean-horizon-mount-agde",
    name: "Mediterranean Horizon, Mount Agde",
    edition: "05",
    photographer: "Gustave Le Gray",
    year: "1857",
    medium: "Archival pigment print",
    orientation: "landscape",
    width: 3922,
    height: 2982,
    line: "A dark sea under a high cloud sky, 1857.",
    story:
      "Gustave Le Gray made this Mediterranean view in 1857 from two glass negatives. A calm, dark sea sits under a towering cloud sky, with a low horizon and a distant headland.",
    alt: "Dark Mediterranean sea under a high cloud sky, with Mount Agde on the horizon, photographed by Gustave Le Gray in 1857",
    sizes: ["A3", "A2", "50x70"],
  },
  {
    slug: "el-capitan",
    name: "El Capitan",
    edition: "06",
    photographer: "Carleton E. Watkins",
    year: "1865–66",
    medium: "Archival pigment print",
    orientation: "portrait",
    width: 2966,
    height: 3848,
    line: "Granite cliff above the Merced River, Yosemite, 1865–66.",
    story:
      "Carleton E. Watkins photographed El Capitan in Yosemite in 1865–66. The granite face rises above the river and pines, with a pale sky and a quiet foreground.",
    alt: "El Capitan granite cliff above a river and pines in Yosemite, photographed by Carleton E. Watkins in 1865–66",
    sizes: ["A3", "A2", "50x70"],
  },
] as const satisfies readonly Artwork[];

export type ArtworkSlug = (typeof artworks)[number]["slug"];

export function isArtworkSlug(value: string): value is ArtworkSlug {
  return artworks.some((artwork) => artwork.slug === value);
}

export function getArtwork(slug: string) {
  return artworks.find((artwork) => artwork.slug === slug);
}

export function artworkFile(slug: string, width: number, format: "avif" | "webp") {
  return `/images/v4/${slug}-v4-${width}.${format}`;
}

export function artworkDetail(slug: string, format: "avif" | "webp" = "webp") {
  return `/images/v4/${slug}-v4-detail.${format}`;
}

export function artworkSrcSet(slug: string, format: "avif" | "webp") {
  return IMAGE_WIDTHS.map((width) => `${artworkFile(slug, width, format)} ${width}w`).join(", ");
}

export function artworkSrc(slug: string, size: "full" | "sm" = "full") {
  return artworkFile(slug, size === "sm" ? 320 : 960, "webp");
}

export function isSizeAvailable(slug: string, sizeId: string) {
  const artwork = getArtwork(slug);
  return Boolean(artwork && (artwork.sizes as readonly string[]).includes(sizeId));
}

export function defaultSizeFor(slug: string): SizeId {
  const artwork = getArtwork(slug);
  return artwork?.sizes[0] ?? "A3";
}

export function largestSizeFor(slug: string): SizeId {
  const artwork = getArtwork(slug);
  return artwork?.sizes[artwork.sizes.length - 1] ?? "A3";
}

export function adjacentArtworks(slug: string) {
  const index = artworks.findIndex((artwork) => artwork.slug === slug);
  if (index < 0) return { prev: artworks[artworks.length - 1], next: artworks[0] };
  return {
    prev: artworks[(index + artworks.length - 1) % artworks.length],
    next: artworks[(index + 1) % artworks.length],
  };
}
