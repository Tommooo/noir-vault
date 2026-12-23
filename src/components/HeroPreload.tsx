import { artworkSrcSet, PRODUCT } from "@/lib/artworks";

export default function HeroPreload({ sizes }: { sizes: string }) {
  return (
    <>
      <link
        rel="preload"
        as="image"
        type="image/avif"
        imageSrcSet={artworkSrcSet(PRODUCT.slug, "avif")}
        imageSizes={sizes}
      />
      <link rel="preload" as="image" type="image/webp" href="/images/v11/frame-000.webp" fetchPriority="high" />
      <link rel="preload" as="image" type="image/webp" href="/images/v5/bill-flat.webp" />
      <link rel="preload" as="image" type="image/webp" href="/images/v5/bill-curled.webp" />
    </>
  );
}
