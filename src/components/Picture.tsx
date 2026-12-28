import { artworkSrcSet, heroPosterSrcSet, PRODUCT } from "@/lib/artworks";

export default function Picture({
  sizes,
  priority = false,
  className,
  alt = PRODUCT.alt,
}: {
  sizes: string;
  priority?: boolean;
  className?: string;
  alt?: string;
}) {
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={artworkSrcSet(PRODUCT.slug, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={artworkSrcSet(PRODUCT.slug, "webp")} sizes={sizes} />
      <img
        src="/images/v5/millionaire-loading-v5-1280.webp"
        srcSet={heroPosterSrcSet()}
        alt={alt}
        width={PRODUCT.width}
        height={PRODUCT.height}
        sizes={sizes}
        fetchPriority={priority ? "high" : "auto"}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
      />
    </picture>
  );
}
