import { artworkSrcSet, heroPosterSrcSet, PRODUCT } from "@/lib/artworks";

export default function Picture({
  sizes,
  priority = false,
  className,
}: {
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={artworkSrcSet(PRODUCT.slug, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={artworkSrcSet(PRODUCT.slug, "webp")} sizes={sizes} />
      <img
        src="/images/v5/millionaire-loading-v5-1280.webp"
        srcSet={heroPosterSrcSet()}
        alt={PRODUCT.alt}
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
