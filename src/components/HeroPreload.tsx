import { artworkSrcSet, PRODUCT } from "@/lib/artworks";
import { VAULT_POSTER_AVIF, VAULT_POSTER_SRC } from "@/lib/vault";

export default function HeroPreload({ sizes }: { sizes: string }) {
  return (
    <>
      <link rel="preload" as="image" href={VAULT_POSTER_AVIF} type="image/avif" fetchPriority="high" />
      <link rel="preload" as="image" href={VAULT_POSTER_SRC} fetchPriority="high" />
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
