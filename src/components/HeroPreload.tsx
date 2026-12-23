import { artworkSrcSet, PRODUCT } from "@/lib/artworks";

export default function HeroPreload({ sizes }: { sizes: string }) {
  return (
    <>
      <link rel="preload" as="image" type="image/webp" href="/images/v12/frame-000.webp" fetchPriority="high" />
      <link
        rel="preload"
        as="image"
        type="image/avif"
        imageSrcSet={artworkSrcSet(PRODUCT.slug, "avif")}
        imageSizes={sizes}
      />
    </>
  );
}
