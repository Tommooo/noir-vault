import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import EditionPurchase from "@/components/EditionPurchase";
import FramedPrint from "@/components/FramedPrint";
import HeroPreload from "@/components/HeroPreload";
import { adjacentArtworks, artworks, artworkDetail, getArtwork } from "@/lib/artworks";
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
    description: `${artwork.story} Framed to order in the UK. From £89.`,
    path: `/editions/${artwork.slug}`,
  });
}

export default async function EditionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const artwork = getArtwork(slug);
  if (!artwork) notFound();
  const { prev, next } = adjacentArtworks(slug);
  const others = artworks.filter((item) => item.slug !== artwork.slug).slice(0, 3);

  return (
    <main className="edition-page">
      <HeroPreload artwork={artwork} sizes="(max-width: 899px) 86vw, 42vw" />
      <nav className="edition-nav" aria-label="Edition">
        <Link href={`/editions/${prev.slug}`} data-testid="edition-prev">
          ← {prev.name}
        </Link>
        <Link href="/#editions">Editions</Link>
        <Link href={`/editions/${next.slug}`} data-testid="edition-next">
          {next.name} →
        </Link>
      </nav>
      <EditionPurchase artwork={artwork} />
      <figure className="detail-crop">
        <picture>
          <source type="image/avif" srcSet={artworkDetail(artwork.slug, "avif")} />
          <img
            src={artworkDetail(artwork.slug, "webp")}
            alt={`Detail from ${artwork.name}`}
            width={640}
            height={640}
            loading="lazy"
            decoding="async"
          />
        </picture>
        <figcaption>
          <p className="kicker">Detail</p>
          <p>
            {artwork.photographer}, {artwork.year}. {artwork.medium}.
          </p>
        </figcaption>
      </figure>
      <section className="edition-more">
        <div className="section-head">
          <h2>Other editions</h2>
        </div>
        <div className="more-grid">
          {others.map((item) => (
            <Link key={item.slug} href={`/editions/${item.slug}`} className="edition-card">
              <span className="card-wall">
                <FramedPrint artwork={item} sizes="(max-width: 760px) 78vw, 28vw" />
              </span>
              <span className="card-meta">
                <em>{item.edition}</em>
                <strong>{item.name}</strong>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
