import Link from "next/link";
import { notFound } from "next/navigation";
import EditionPurchase from "@/components/EditionPurchase";
import { adjacentArtworks, artworks, getArtwork } from "@/lib/artworks";

export function generateStaticParams() {
  return artworks.map((artwork) => ({ slug: artwork.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const artwork = getArtwork(slug);
  if (!artwork) return { title: "Edition — Noir Vault" };
  return {
    title: `${artwork.name} — Noir Vault`,
    description: artwork.story,
  };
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
      <footer className="site-footer">
        <p>Noir Vault · London</p>
        <p>Hand-framed in the UK · Free UK tracked courier</p>
      </footer>
    </main>
  );
}
