import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import EditionPurchase from "@/components/EditionPurchase";
import { adjacentArtworks, artworks, getArtwork } from "@/lib/artworks";
import { pageMetadata } from "@/lib/metadata";

export function generateStaticParams() {
  return artworks.map((artwork) => ({ slug: artwork.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const artwork = getArtwork(slug);
  if (!artwork) return { title: "Edition" };
  return pageMetadata({
    title: artwork.name,
    description: `${artwork.story} Hand-framed in the UK. From £89.`,
    path: `/editions/${artwork.slug}`,
  });
}

export default async function EditionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const artwork = getArtwork(slug);
  if (!artwork) notFound();
  const { prev, next } = adjacentArtworks(slug);

  return (
    <main className="edition-page">
      <nav className="edition-nav" aria-label="Edition">
        <Link href={`/editions/${prev.slug}`} data-testid="edition-prev">
          ← {prev.name}
        </Link>
        <Link href="/#editions">
          <span className="desktop-only">Collection 01 · six studies</span>
          <span className="mobile-only">Collection</span>
        </Link>
        <Link href={`/editions/${next.slug}`} data-testid="edition-next">
          {next.name} →
        </Link>
      </nav>
      <EditionPurchase artwork={artwork} />
    </main>
  );
}
