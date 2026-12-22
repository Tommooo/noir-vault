"use client";

import { useState } from "react";
import FramedPrint from "@/components/FramedPrint";
import { useBag } from "@/components/BagProvider";
import { PRODUCT } from "@/lib/artworks";
import { checkout } from "@/lib/client-checkout";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { DEFAULT_SIZE_ID, formatDimensions, getSize } from "@/lib/sizes";

const HERO_SIZES = "(max-width: 899px) 78vw, 34vw";

export default function ProductShowcase() {
  const { add } = useBag();
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState("");
  const size = getSize(DEFAULT_SIZE_ID);
  const price = formatGBP(size.pricePence);
  const dimensions = formatDimensions(size, PRODUCT.orientation);

  async function buyNow() {
    setBuying(true);
    setError("");
    try {
      await checkout([
        { artworkId: PRODUCT.slug, size: DEFAULT_SIZE_ID, finish: DEFAULT_FINISH_ID, quantity: 1 },
      ]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout unavailable. Please retry.");
      setBuying(false);
    }
  }

  function addToBag() {
    add({ artworkId: PRODUCT.slug, size: DEFAULT_SIZE_ID, finish: DEFAULT_FINISH_ID, quantity: 1 });
  }

  return (
    <>
      <section className="cinema" id="top">
        <div className="cinema-track" data-cinema-track>
          <div className="cinema-stage" data-cinema-stage>
            <div className="hero-print" data-testid="hero-print" data-keepout data-size={DEFAULT_SIZE_ID}>
              <FramedPrint sizes={HERO_SIZES} priority />
            </div>
            <div className="buy-dock" data-keepout data-testid="buy-dock">
              <h1>Millionaire Loading</h1>
              <p className="offer">
                <span data-testid="dimension-indicator">{dimensions}</span>
                <span aria-hidden="true"> · </span>
                <span className="price" data-testid="live-price">
                  {price}
                </span>
              </p>
              <div className="buy-actions" data-keepout>
                <button type="button" className="cta" data-testid="buy-now" disabled={buying} onClick={() => void buyNow()}>
                  {buying ? "Connecting…" : "Buy Now"}
                </button>
                <button type="button" className="quiet-btn" data-testid="add-to-bag" onClick={addToBag}>
                  Add to Bag
                </button>
              </div>
              {error && (
                <p role="alert" className="alert">
                  {error}
                </p>
              )}
              <p className="quiet-note">Free UK delivery · Framed to order in 3–5 days</p>
            </div>
          </div>
        </div>
      </section>

      <section className="checkout-beat" data-testid="checkout-beat" data-keepout data-phase>
        <p className="kicker">Noir Vault</p>
        <h2>Millionaire Loading</h2>
        <p className="offer">
          50 × 70 cm · {price}
        </p>
        <div className="buy-actions" data-keepout>
          <button type="button" className="cta" data-testid="buy-now-final" disabled={buying} onClick={() => void buyNow()}>
            {buying ? "Connecting…" : "Buy Now"}
          </button>
          <button type="button" className="quiet-btn" data-testid="add-to-bag-final" onClick={addToBag}>
            Add to Bag
          </button>
        </div>
        <p className="quiet-note">Free UK delivery · Framed to order in 3–5 days</p>
      </section>
    </>
  );
}
