"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import ArtworkViewer from "@/components/ArtworkViewer";
import { BagIcon } from "@/components/BagButton";
import { useBag } from "@/components/BagProvider";
import FlutterBills from "@/components/FlutterBills";
import FramedPrint from "@/components/FramedPrint";
import HeroPreload from "@/components/HeroPreload";
import { PRODUCT } from "@/lib/artworks";
import { checkout } from "@/lib/client-checkout";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { DELIVERY_TIME } from "@/lib/site";
import { DEFAULT_SIZE_ID, formatDimensions, getSize, overallMm, SIZES, type SizeId } from "@/lib/sizes";
import styles from "./ProductShowcase.module.css";

const HERO_SIZES = "(max-width: 899px) min(64vw, 420px), min(33vw, 550px)";

function Delivery() {
  return (
    <Link className={styles.delivery} href="/shipping">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d="M3.5 17H2V5h13v12H8m7-9h4l3 4v5h-1.5m-5.5 0h1m-1-5h7" />
        <circle cx="5.75" cy="17.5" r="2.25" />
        <circle cx="18.25" cy="17.5" r="2.25" />
      </svg>
      Free tracked UK delivery <span>·</span> {DELIVERY_TIME}
    </Link>
  );
}

function PurchaseControls({
  sizeId,
  onSelect,
  buying,
  buyNow,
  addToBag,
  error,
  final = false,
}: {
  sizeId: SizeId;
  onSelect: (id: SizeId) => void;
  buying: boolean;
  buyNow: (final: boolean) => void;
  addToBag: () => void;
  error?: string;
  final?: boolean;
}) {
  return (
    <>
      <div className={styles.sizes} role="group" aria-label="Print size">
        {SIZES.map((size) => (
          <button
            key={size.id}
            type="button"
            data-testid={`${final ? "final-" : ""}size-${size.id}`}
            aria-pressed={sizeId === size.id}
            disabled={buying}
            onClick={() => onSelect(size.id)}
          >
            <span>{size.name}</span>
            <strong>{formatGBP(size.pricePence)}</strong>
            <small data-testid={!final && size.id === sizeId ? "dimension-indicator" : undefined}>
              {formatDimensions(size, PRODUCT.orientation)}
            </small>
          </button>
        ))}
      </div>
      <div className={styles.actions}>
        <button type="button" className="cta" data-testid={final ? "buy-now-final" : "buy-now"} disabled={buying} onClick={() => buyNow(final)}>
          {buying ? "Connecting…" : (
            <>
              Buy Now <span aria-hidden="true">—</span>
              <span data-testid={final ? undefined : "live-price"} aria-live="polite">
                {formatGBP(getSize(sizeId).pricePence)}
              </span>
            </>
          )}
        </button>
        <button
          type="button"
          className="quiet-btn"
          data-testid={final ? "add-to-bag-final" : "add-to-bag"}
          disabled={buying}
          onClick={addToBag}
        >
          <BagIcon />
          Add to Bag
        </button>
      </div>
      {error && <p role="alert" className="alert">{error}</p>}
      <Delivery />
    </>
  );
}

function SizeDrawing({ sizeId }: { sizeId: SizeId }) {
  const large = overallMm(getSize("50x70"));
  return (
    <div className={styles.drawing} data-testid="size-drawing" aria-hidden="true">
      {SIZES.map((size) => {
        const { widthMm, heightMm } = overallMm(size);
        return (
          <div
            key={size.id}
            className={styles.outline}
            data-selected={sizeId === size.id}
            style={{ width: `${100 * widthMm / large.widthMm}%`, height: `${100 * heightMm / large.heightMm}%` }}
          >
            <span>{widthMm / 10} cm</span>
            <span>{heightMm / 10} cm</span>
          </div>
        );
      })}
    </div>
  );
}

export default function ProductShowcase() {
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const { widthMm, heightMm } = overallMm(getSize(sizeId));
  const story = useRef<HTMLDivElement>(null);
  const { add } = useBag();
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState<{ final: boolean; message: string } | null>(null);
  const item = { artworkId: PRODUCT.slug, size: sizeId, finish: DEFAULT_FINISH_ID, quantity: 1 };

  async function buyNow(final: boolean) {
    setBuying(true);
    setError(null);
    try {
      await checkout([item]);
    } catch (cause) {
      setError({ final, message: cause instanceof Error ? cause.message : "Checkout unavailable. Please retry." });
    } finally {
      setBuying(false);
    }
  }

  const controls = {
    sizeId,
    buying,
    buyNow,
    onSelect(id: SizeId) {
      setError(null);
      setSizeId(id);
    },
    addToBag() {
      setError(null);
      add(item);
    },
  };

  useLayoutEffect(() => {
    const nodes = Array.from(story.current?.querySelectorAll<HTMLElement>("[data-phase]") ?? []);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const reveal = (node: Element) => node.classList.add(styles.revealed);

    if (reduce.matches) {
      nodes.forEach(reveal);
      return;
    }

    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) reveal(node);
    });
    document.documentElement.dataset.motion = "on";

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          reveal(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -4% 0px" },
    );
    nodes.forEach((node) => {
      if (!node.classList.contains(styles.revealed)) observer.observe(node);
    });
    const fallback = window.setTimeout(() => nodes.forEach(reveal), 2200);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
      delete document.documentElement.dataset.motion;
    };
  }, []);

  return (
    <>
      <HeroPreload sizes={HERO_SIZES} />
      <section className={styles.hero} aria-labelledby="print-title">
        <div className={styles.scene}>
          <FlutterBills />
          <div className={`hero-print ${styles.print}`} data-testid="hero-print" data-size={sizeId}>
            <FramedPrint sizes={HERO_SIZES} priority sizeId={sizeId} />
          </div>
          <ArtworkViewer />
        </div>
        <div className={`buy-dock ${styles.order}`} data-testid="buy-dock">
          <p className="kicker">Framed archival print</p>
          <h1 id="print-title">Millionaire <em>Loading</em></h1>
          <p className={styles.finish}>20 mm matte black solid wood frame</p>
          <PurchaseControls {...controls} error={!error?.final ? error?.message : undefined} />
        </div>
        <a href="#details" className={styles.explore}>
          The details
          <svg width="16" height="18" viewBox="0 0 16 18" fill="none" stroke="currentColor" aria-hidden="true">
            <path d="M8 1v15M2 10l6 6 6-6" />
          </svg>
        </a>
      </section>

      <div ref={story} className={styles.story}>
        <section id="details" className={styles.materials} aria-labelledby="details-title">
          <div className={styles.macro} data-testid="details-macro" aria-hidden="true" data-phase>
            <div><FramedPrint sizes="(max-width: 899px) min(98vw, 420px), 860px" /></div>
          </div>
          <div className={styles.specs} data-testid="details-specs" data-phase>
            <p className="kicker">Framed in the UK</p>
            <h2 id="details-title">The <em>details</em></h2>
            <dl>
              <div>
                <dt>Print</dt>
                <dd>Archival pigment on museum-grade matte paper</dd>
              </div>
              <div>
                <dt>Frame</dt>
                <dd>20 mm solid wood with a matte black finish</dd>
              </div>
              <div>
                <dt>Glazing</dt>
                <dd>Clear, shatterproof glazing</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>Free tracked UK courier in {DELIVERY_TIME}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section id="size-guide" className={styles.guide} data-testid="checkout-beat" aria-labelledby="size-title">
          <div className={styles.comparison} data-phase>
            <SizeDrawing sizeId={sizeId} />
          </div>
          <div className={styles.order} data-testid="closing-cta" data-phase>
            <p className="kicker">{PRODUCT.name}</p>
            <h2 id="size-title">Size <em>guide</em></h2>
            <p className={styles.measure} aria-live="polite">
              {widthMm / 10} × {heightMm / 10} cm including the frame
            </p>
            <PurchaseControls {...controls} final error={error?.final ? error.message : undefined} />
          </div>
        </section>
      </div>
      <FlutterBills variant="drift" />
    </>
  );
}
