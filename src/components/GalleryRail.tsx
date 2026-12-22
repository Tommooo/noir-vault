"use client";

import Link from "next/link";
import { useRef } from "react";
import { artworks, artworkSrc } from "@/lib/artworks";
import { FROM_PRICE_LABEL } from "@/lib/site";

export default function GalleryRail() {
  const rail = useRef<HTMLDivElement>(null);

  function scrollByCard(direction: number) {
    const node = rail.current;
    if (!node) return;
    const card = node.querySelector<HTMLElement>("[data-edition-card]");
    const amount = (card?.offsetWidth ?? 280) + 24;
    node.scrollBy({ left: direction * amount, behavior: "smooth" });
  }

  return (
    <section className="collection" id="editions">
      <div className="section-head">
        <div>
          <p className="kicker">Collection 01 · six studies</p>
          <h2>The editions</h2>
        </div>
        <div className="rail-nav desktop-only">
          <button type="button" data-testid="gallery-prev" aria-label="Previous edition" onClick={() => scrollByCard(-1)}>
            Prev
          </button>
          <button type="button" data-testid="gallery-next" aria-label="Next edition" onClick={() => scrollByCard(1)}>
            Next
          </button>
        </div>
      </div>
      <div className="rail" ref={rail} data-testid="gallery-rail">
        {artworks.map((artwork) => (
          <Link
            key={artwork.slug}
            href={`/editions/${artwork.slug}`}
            className="edition-card"
            data-edition-card
            data-testid={`edition-card-${artwork.slug}`}
          >
            <span className="card-frame">
              <img
                src={artworkSrc(artwork.slug, "sm")}
                srcSet={`${artworkSrc(artwork.slug, "sm")} 540w, ${artworkSrc(artwork.slug)} 900w`}
                sizes="(max-width: 760px) 72vw, 28vw"
                alt={artwork.alt}
                width={540}
                height={810}
                loading="lazy"
                decoding="async"
              />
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
      <p className="swipe-hint mobile-only">Swipe to see all six studies</p>
    </section>
  );
}
