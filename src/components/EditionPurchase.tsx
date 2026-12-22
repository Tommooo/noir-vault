"use client";

import { useState } from "react";
import TiltFrame from "@/components/TiltFrame";
import WallStudio from "@/components/WallStudio";
import { useBag } from "@/components/BagProvider";
import type { Artwork } from "@/lib/artworks";
import { DEFAULT_FINISH_ID, FINISHES, type FinishId } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { DEFAULT_SIZE_ID, SIZES, getSize, type SizeId } from "@/lib/sizes";

export default function EditionPurchase({ artwork }: { artwork: Artwork }) {
  const { add } = useBag();
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [finishId, setFinishId] = useState<FinishId>(DEFAULT_FINISH_ID);
  const size = getSize(sizeId);
  const finish = FINISHES.find((item) => item.id === finishId)!;

  return (
    <>
      <section className="edition-hero">
        <div className="edition-visual">
          <TiltFrame slug={artwork.slug} alt={artwork.alt} finish={finishId} priority />
        </div>
        <div className="edition-buy">
          <p className="kicker">
            Collection 01 · six studies · {artwork.edition}
          </p>
          <h1>{artwork.name}</h1>
          <p className="lede">{artwork.story}</p>
          <p className="price">{formatGBP(size.pricePence)}</p>
          <fieldset>
            <legend>Size</legend>
            <div className="choice-grid">
              {SIZES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`size-${item.id}`}
                  aria-pressed={sizeId === item.id}
                  onClick={() => setSizeId(item.id)}
                >
                  <strong>{item.label}</strong>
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
            <li>20 mm wood frame, {finish.label.toLowerCase()}</li>
            <li>Clarity+ museum-grade acrylic</li>
            <li>Archival giclée print, no mount</li>
            <li>Hand-framed in the UK</li>
            <li>Free UK tracked courier</li>
          </ul>
        </div>
      </section>
      <WallStudio slug={artwork.slug} alt={artwork.alt} sizeId={sizeId} finishId={finishId} />
    </>
  );
}
