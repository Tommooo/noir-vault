import Link from "next/link";
import { ViewTransition } from "react";
import FramedPrint from "@/components/FramedPrint";
import { artworks } from "@/lib/artworks";
import { FROM_PRICE_LABEL } from "@/lib/site";

export default function GalleryGrid() {
  return (
    <section className="collection" id="editions">
      <div className="section-head">
        <div>
          <p className="kicker">Editions</p>
          <h2>All editions</h2>
        </div>
      </div>
      <div className="gallery-grid" data-testid="gallery-grid">
        {artworks.map((artwork, index) => (
          <Link
            key={artwork.slug}
            href={`/editions/${artwork.slug}`}
            className={`edition-card orient-${artwork.orientation} reveal-scroll`}
            style={{ ["--i" as string]: String(index) }}
            data-testid={`edition-card-${artwork.slug}`}
          >
            <span className="card-wall">
              <ViewTransition name={`art-${artwork.slug}`}>
                <FramedPrint
                  artwork={artwork}
                  sizes="(max-width: 760px) 78vw, (max-width: 1100px) 42vw, 28vw"
                />
              </ViewTransition>
            </span>
            <span className="card-meta">
              <em>{artwork.edition}</em>
              <strong>{artwork.name}</strong>
              <span>{artwork.line}</span>
              <span className="card-price" data-testid={`edition-price-${artwork.slug}`}>
                {FROM_PRICE_LABEL}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
