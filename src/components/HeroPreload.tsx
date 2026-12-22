import { artworkSrcSet, type Artwork } from "@/lib/artworks";

export default function HeroPreload({
  artwork,
  sizes,
}: {
  artwork: Artwork;
  sizes: string;
}) {
  return (
    <link
      rel="preload"
      as="image"
      type="image/avif"
      imageSrcSet={artworkSrcSet(artwork.slug, "avif")}
      imageSizes={sizes}
      fetchPriority="high"
    />
  );
}
