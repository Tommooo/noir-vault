export type Artwork = {
  slug: string;
  name: string;
  edition: string;
  line: string;
  story: string;
  room: string;
  alt: string;
};

export const artworks = [
  {
    slug: "millionaire-loading",
    name: "Millionaire Loading",
    edition: "01",
    line: "A marble portrait, interrupted by gold leaf.",
    story:
      "A classical bust in profile, the eyes covered by a torn band of gold leaf. Quiet, frontal, and made to hold a wall.",
    room: "Home office or lounge",
    alt: "Marble bust in profile with gold leaf across the eyes",
  },
  {
    slug: "silent-leverage",
    name: "Silent Leverage",
    edition: "02",
    line: "A black king, balanced on a gold beam.",
    story:
      "A chess king in near-silhouette, lit along one edge, resting on a single gold plane. Still, exact, and spare.",
    room: "Study or library wall",
    alt: "Black chess king balanced on a gold beam",
  },
  {
    slug: "compounding-hours",
    name: "Compounding Hours",
    edition: "03",
    line: "Gold dust falling through an hourglass.",
    story:
      "An ornate hourglass with gold dust gathered in the lower chamber. A study of time, weight, and patience.",
    room: "Office or dining room",
    alt: "Ornate hourglass with falling gold dust",
  },
  {
    slug: "london-desk",
    name: "London Desk — 05:30",
    edition: "04",
    line: "The City at first light, in gold.",
    story:
      "London’s skyline under a low gold sun, the river holding the reflection. A London piece for a desk or hallway.",
    room: "Hallway or home office",
    alt: "London skyline at sunrise in gold light",
  },
  {
    slug: "asymmetric-risk",
    name: "Asymmetric Risk",
    edition: "05",
    line: "A tightrope walker against a gold eclipse.",
    story:
      "A single figure on a wire, set against a dark disc with a gold corona. Scale, nerve, and a great deal of empty ground.",
    room: "Living room or stair wall",
    alt: "Tightrope walker silhouetted against a gold eclipse",
  },
  {
    slug: "zero-excuses",
    name: "Zero Excuses",
    edition: "06",
    line: "A rearing horse with a golden mane.",
    story:
      "A black horse rising out of darkness, the mane catching gold. Strong at large sizes, and calm enough for a sitting room.",
    room: "Living room or gym-office",
    alt: "Rearing black horse with a golden mane",
  },
] as const satisfies readonly Artwork[];

export type ArtworkSlug = (typeof artworks)[number]["slug"];

export function isArtworkSlug(value: string): value is ArtworkSlug {
  return artworks.some((artwork) => artwork.slug === value);
}

export function getArtwork(slug: string) {
  return artworks.find((artwork) => artwork.slug === slug);
}

export function artworkSrc(slug: string, size: "full" | "sm" = "full") {
  return size === "sm" ? `/images/art/${slug}-sm.webp` : `/images/art/${slug}.webp`;
}

export function adjacentArtworks(slug: string) {
  const index = artworks.findIndex((artwork) => artwork.slug === slug);
  if (index < 0) return { prev: artworks[artworks.length - 1], next: artworks[0] };
  return {
    prev: artworks[(index + artworks.length - 1) % artworks.length],
    next: artworks[(index + 1) % artworks.length],
  };
}
