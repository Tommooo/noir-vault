import { artworkSrcSet, type Artwork } from "@/lib/artworks";

export default function Picture({
  artwork,
  sizes,
  priority = false,
  className,
}: {
  artwork: Artwork;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={artworkSrcSet(artwork.slug, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={artworkSrcSet(artwork.slug, "webp")} sizes={sizes} />
      <img
        src={`/images/v4/${artwork.slug}-v4-640.webp`}
        alt={artwork.alt}
        width={artwork.width}
        height={artwork.height}
        sizes={sizes}
        fetchPriority={priority ? "high" : "auto"}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
      />
    </picture>
  );
}
