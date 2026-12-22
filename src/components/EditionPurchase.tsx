"use client";

import { useMemo, useState } from "react";
import WallStage from "@/components/WallStage";
import { useBag } from "@/components/BagProvider";
import type { Artwork } from "@/lib/artworks";
import { DEFAULT_FINISH_ID, FINISHES, type FinishId } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { formatDimensions, getSize, SIZES, type SizeId } from "@/lib/sizes";

export default function EditionPurchase({ artwork }: { artwork: Artwork }) {
  const { add } = useBag();
  const available = useMemo(() => SIZES.filter((size) => artwork.sizes.includes(size.id)), [artwork.sizes]);
  const [sizeId, setSizeId] = useState<SizeId>(available[0]?.id ?? "A3");
  const [finishId, setFinishId] = useState<FinishId>(DEFAULT_FINISH_ID);
  const size = getSize(sizeId);
  const finish = FINISHES.find((item) => item.id === finishId)!;
  const largestSizeId = available[available.length - 1]?.id ?? "A3";

  function moveSize(direction: number) {
    const index = available.findIndex((item) => item.id === sizeId);
    const next = available[(index + direction + available.length) % available.length];
    if (next) setSizeId(next.id);
  }

  return (
    <>
      <section className="edition-hero">
        <div className="edition-visual">
          <p className="kicker">Size on the wall</p>
          <WallStage artwork={artwork} sizeId={sizeId} largestSizeId={largestSizeId} />
          <p className="muted">Choose a size to see it to scale.</p>
        </div>
        <div className="edition-buy">
          <p className="kicker">
            {artwork.edition} · {artwork.photographer}, {artwork.year}
          </p>
          <h1>{artwork.name}</h1>
          <p className="lede">{artwork.story}</p>
          <p className="price">{formatGBP(size.pricePence)}</p>
          <fieldset
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                moveSize(1);
              }
              if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                moveSize(-1);
              }
            }}
          >
            <legend>Size</legend>
            <div className="choice-grid" role="radiogroup" aria-label="Print size">
              {available.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  data-testid={`size-${item.id}`}
                  aria-checked={sizeId === item.id}
                  aria-pressed={sizeId === item.id}
                  onClick={() => setSizeId(item.id)}
                >
                  <strong>{item.label}</strong>
                  <span>{formatDimensions(item, artwork.orientation)}</span>
                  <span>{formatGBP(item.pricePence)}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Frame finish</legend>
            <div className="choice-grid finishes">
              {FINISHES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`finish-${item.id}`}
                  aria-pressed={finishId === item.id}
                  disabled={!item.confirmed}
                  onClick={() => {
                    if (!item.confirmed) return;
                    setFinishId(item.id);
                  }}
                >
                  <i style={{ background: item.swatch }} />
                  <strong>{item.label}</strong>
                  {!item.confirmed && <span className="coming-soon">Coming soon</span>}
                </button>
              ))}
            </div>
            <p className="muted">{finish.note}</p>
          </fieldset>
          <button
            type="button"
            className="cta"
            data-testid="add-to-bag"
            onClick={() => add({ artworkId: artwork.slug, size: sizeId, finish: finishId, quantity: 1 })}
          >
            Add to bag · {formatGBP(size.pricePence)}
          </button>
          <ul className="specs">
            <li>20 mm matte-black wood frame</li>
            <li>Clarity+ acrylic glaze</li>
            <li>Archival pigment print, no mount</li>
            <li>Framed to order in the UK</li>
            <li>Free UK tracked courier</li>
          </ul>
        </div>
      </section>
    </>
  );
}
