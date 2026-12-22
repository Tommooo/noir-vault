export type Artwork = {
  slug: string;
  name: string;
  edition: string;
};

export const artworks = [
  { slug: "millionaire-loading", name: "Millionaire Loading", edition: "01" },
  { slug: "silent-leverage", name: "Silent Leverage", edition: "02" },
  { slug: "compounding-hours", name: "Compounding Hours", edition: "03" },
  { slug: "london-desk", name: "London Desk — 05:30", edition: "04" },
  { slug: "asymmetric-risk", name: "Asymmetric Risk", edition: "05" },
  { slug: "zero-excuses", name: "Zero Excuses", edition: "06" },
] as const satisfies readonly Artwork[];

export type ArtworkSlug = (typeof artworks)[number]["slug"];

export function isArtworkSlug(value: string): value is ArtworkSlug {
  return artworks.some((artwork) => artwork.slug === value);
}

export function getArtwork(slug: string) {
  return artworks.find((artwork) => artwork.slug === slug);
}
