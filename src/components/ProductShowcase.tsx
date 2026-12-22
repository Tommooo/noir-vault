"use client";

import { useEffect, useRef, useState } from "react";
import FramedPrint from "@/components/FramedPrint";
import { useBag } from "@/components/BagProvider";
import { PRODUCT } from "@/lib/artworks";
import { checkout } from "@/lib/client-checkout";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import {
  DEFAULT_SIZE_ID,
  formatDimensions,
  getSize,
  scaleAgainst,
  SIZES,
  type SizeId,
} from "@/lib/sizes";

const HERO_SIZES = "(max-width: 899px) 78vw, 36vw";
const LARGEST: SizeId = "A1";

export default function ProductShowcase() {
  const { add } = useBag();
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState("");
  const wallRef = useRef<HTMLElement>(null);
  const size = getSize(sizeId);
  const scale = scaleAgainst(sizeId, LARGEST);

  useEffect(() => {
    const node = wallRef.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.style.setProperty("--reveal", "1");
      return;
    }
    let frame = 0;
    const update = () => {
      const rect = node.getBoundingClientRect();
      const view = window.innerHeight || 1;
      const raw = 1 - Math.min(1, Math.max(0, (rect.top - view * 0.18) / (view * 0.7)));
      node.style.setProperty("--reveal", raw.toFixed(3));
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  async function buyNow() {
    setBuying(true);
    setError("");
    try {
      await checkout([
        { artworkId: PRODUCT.slug, size: sizeId, finish: DEFAULT_FINISH_ID, quantity: 1 },
      ]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout unavailable. Please retry.");
      setBuying(false);
    }
  }

  return (
    <>
      <section className="hero" id="top">
        <div className="hero-stage">
          <div className="wall-plaster" aria-hidden="true" />
          <div
            className="hero-print"
            data-testid="hero-print"
            data-size={sizeId}
            data-scale={scale.toFixed(3)}
            style={{ ["--s" as string]: String(scale) }}
          >
            <FramedPrint sizes={HERO_SIZES} priority />
          </div>
          <p className="dimension" data-testid="dimension-indicator">
            {formatDimensions(size, PRODUCT.orientation)}
          </p>
        </div>

        <div className="buy-panel">
          <h1>Millionaire Loading</h1>
          <p className="lede">Framed archival print · 20mm matte black wood</p>
          <p className="price" data-testid="live-price" key={sizeId}>
            {formatGBP(size.pricePence)}
          </p>
          <div className="size-row" role="group" aria-label="Print size">
            {SIZES.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`size-${item.id}`}
                aria-pressed={sizeId === item.id}
                onClick={() => setSizeId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="buy-actions">
            <button type="button" className="cta" data-testid="buy-now" disabled={buying} onClick={() => void buyNow()}>
              {buying ? "Connecting…" : "Buy Now"}
            </button>
            <button
              type="button"
              className="quiet-btn"
              data-testid="add-to-bag"
              onClick={() => add({ artworkId: PRODUCT.slug, size: sizeId, finish: DEFAULT_FINISH_ID, quantity: 1 })}
            >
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
      </section>

      <section className="wall-band" ref={wallRef} data-testid="wall-band">
        <div className="room">
          <div className="room-wall" aria-hidden="true" />
          <div
            className="room-print"
            data-testid="wall-print"
            data-size={sizeId}
            data-scale={scale.toFixed(3)}
            style={{ ["--s" as string]: String(scale) }}
          >
            <FramedPrint sizes="(max-width: 899px) 42vw, 18vw" />
          </div>
          <div className="sofa" aria-hidden="true" />
        </div>
        <div className="wall-toggle" role="group" aria-label="Wall scale">
          {SIZES.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`wall-size-${item.id}`}
              aria-pressed={sizeId === item.id}
              onClick={() => setSizeId(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
