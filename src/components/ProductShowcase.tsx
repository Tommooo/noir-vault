"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import ArtworkViewer from "@/components/ArtworkViewer";
import { BagIcon } from "@/components/BagButton";
import { useBag } from "@/components/BagProvider";
import FramedPrint from "@/components/FramedPrint";
import HeroPreload from "@/components/HeroPreload";
import Reveal from "@/components/Reveal";
import VaultOpening from "@/components/VaultOpening";
import { HERO_IMAGE_SIZES, PRODUCT } from "@/lib/artworks";
import { checkout } from "@/lib/client-checkout";
import { DEFAULT_FINISH_ID, FINISHES, getFinish, type FinishId } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { DELIVERY_TIME } from "@/lib/site";
import { DEFAULT_SIZE_ID, formatDimensions, getSize, overallMm, SIZES, type SizeId } from "@/lib/sizes";
import styles from "./ProductShowcase.module.css";

const HERO_SIZES = HERO_IMAGE_SIZES;
const GALLERY_SIZES = "(max-width: 899px) 86vw, 42vw";
const SCALE_SIZES = "(max-width: 899px) 46vw, 340px";
type BuySource = "hero" | "sticky" | "final";

function SizeToggle({
  sizeId,
  onSelect,
  buying,
  prefix = "",
}: {
  sizeId: SizeId;
  onSelect: (id: SizeId) => void;
  buying: boolean;
  prefix?: string;
}) {
  return (
    <div className={styles.sizes} role="group" aria-label="Print size" data-active={sizeId}>
      <span className={styles.thumb} aria-hidden="true" />
      {SIZES.map((size) => (
        <button
          key={size.id}
          type="button"
          data-testid={`${prefix}size-${size.id}`}
          aria-pressed={sizeId === size.id}
          disabled={buying}
          onClick={() => onSelect(size.id)}
        >
          <span>{size.name}</span>
          <strong>{formatGBP(size.pricePence)}</strong>
          <small>{formatDimensions(size, PRODUCT.orientation)}</small>
        </button>
      ))}
    </div>
  );
}

function FinishToggle({
  finishId,
  onSelect,
  buying,
  prefix = "",
}: {
  finishId: FinishId;
  onSelect: (id: FinishId) => void;
  buying: boolean;
  prefix?: string;
}) {
  return (
    <div className={styles.finishes} role="group" aria-label="Frame finish">
      {FINISHES.map((finish) => (
        <button
          key={finish.id}
          type="button"
          data-testid={`${prefix}finish-${finish.id}`}
          aria-pressed={finishId === finish.id}
          disabled={buying}
          onClick={() => onSelect(finish.id)}
        >
          <span className={styles.swatch} style={{ background: finish.swatch }} aria-hidden="true" />
          <span>{finish.label}</span>
        </button>
      ))}
    </div>
  );
}

function PurchaseControls({
  buyRef,
  buyLabel,
  sizeId,
  finishId,
  onSelect,
  onFinish,
  buying,
  buyNow,
  addToBag,
  error,
  final = false,
}: {
  buyRef: Ref<HTMLButtonElement>;
  buyLabel: string;
  sizeId: SizeId;
  finishId: FinishId;
  onSelect: (id: SizeId) => void;
  onFinish: (id: FinishId) => void;
  buying: boolean;
  buyNow: (source: BuySource) => void;
  addToBag: () => void;
  error?: string;
  final?: boolean;
}) {
  const size = getSize(sizeId);
  return (
    <>
      {!final && (
        <p className={styles.meta}>
          <span data-testid="dimension-indicator">{formatDimensions(size, PRODUCT.orientation)}</span>
          <span aria-hidden="true">·</span>
          <span data-testid="live-price" aria-live="polite">
            {formatGBP(size.pricePence)}
          </span>
        </p>
      )}
      <SizeToggle sizeId={sizeId} onSelect={onSelect} buying={buying} prefix={final ? "final-" : ""} />
      <FinishToggle finishId={finishId} onSelect={onFinish} buying={buying} prefix={final ? "final-" : ""} />
      <div className={styles.actions}>
        <button
          ref={buyRef}
          type="button"
          className="cta"
          data-testid={final ? "buy-now-final" : "buy-now"}
          disabled={buying}
          onClick={() => buyNow(final ? "final" : "hero")}
        >
          {buyLabel}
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
      <Link className={styles.delivery} href="/shipping">
        Free tracked UK delivery · {DELIVERY_TIME}
      </Link>
    </>
  );
}

function SizeComparison({
  sizeId,
  finishId,
  onSelect,
  buying,
}: {
  sizeId: SizeId;
  finishId: FinishId;
  onSelect: (id: SizeId) => void;
  buying: boolean;
}) {
  const large = overallMm(getSize("50x70"));
  return (
    <div className={styles.comparison} data-testid="size-drawing">
      {SIZES.map((size) => {
        const { widthMm, heightMm } = overallMm(size);
        const selected = sizeId === size.id;
        return (
          <button
            key={size.id}
            type="button"
            className={styles.scaleFrame}
            data-selected={selected}
            aria-pressed={selected}
            aria-label={`${size.id === "a4" ? "Small A4" : "Large Statement"} ${size.widthCm} × ${size.heightCm} cm`}
            disabled={buying}
            onClick={() => onSelect(size.id)}
            data-size={size.id}
            style={{
              ["--scale" as string]: `${widthMm / large.widthMm}`,
              aspectRatio: `${widthMm} / ${heightMm}`,
            }}
          >
            <span className={styles.preview} aria-hidden="true">
              <FramedPrint sizes={SCALE_SIZES} sizeId={size.id} finishId={finishId} />
            </span>
            <span className={styles.calloutX} aria-hidden="true">
              {size.widthCm} cm
            </span>
            <span className={styles.calloutY} aria-hidden="true">
              {size.heightCm} cm
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SpecIcon({ children }: { children: ReactNode }) {
  return (
    <svg className={styles.specIcon} width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {children}
    </svg>
  );
}

const SPECS = [
  {
    title: "20mm Matte Black Wood",
    copy: "Mitred corners",
    icon: (
      <SpecIcon>
        <path d="M6 22V8.5L14 4l8 4.5V22" stroke="currentColor" strokeWidth="1.4" />
        <path d="M6 8.5 14 13l8-4.5M14 13v9" stroke="currentColor" strokeWidth="1.4" />
      </SpecIcon>
    ),
  },
  {
    title: "310gsm Cotton Rag",
    copy: "Archival pigment ink",
    icon: (
      <SpecIcon>
        <rect x="6" y="5" width="16" height="18" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
        <path d="M9.5 10h9M9.5 14h9M9.5 18h6" stroke="currentColor" strokeWidth="1.4" />
      </SpecIcon>
    ),
  },
  {
    title: "UV Gallery Glazing",
    copy: "Shatterproof acrylic",
    icon: (
      <SpecIcon>
        <rect x="5.5" y="5.5" width="17" height="17" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 18.5 18.5 8" stroke="currentColor" strokeWidth="1.4" />
        <path d="M11 20.5 20.5 11" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
      </SpecIcon>
    ),
  },
  {
    title: "Free Tracked UK Delivery",
    copy: DELIVERY_TIME,
    icon: (
      <SpecIcon>
        <path d="M4.5 18.5h2.2M18.8 18.5H23V11l-3.2-4H14v11.5" stroke="currentColor" strokeWidth="1.4" />
        <path d="M4.5 8.5H14v10" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="9.2" cy="19.2" r="1.8" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="19.4" cy="19.2" r="1.8" stroke="currentColor" strokeWidth="1.4" />
      </SpecIcon>
    ),
  },
] as const;

export default function ProductShowcase() {
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [finishId, setFinishId] = useState<FinishId>(DEFAULT_FINISH_ID);
  const [buying, setBuying] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [error, setError] = useState<{ source: BuySource; message: string } | null>(null);
  const heroBuy = useRef<HTMLButtonElement>(null);
  const finalBuy = useRef<HTMLButtonElement>(null);
  const { add } = useBag();
  const size = getSize(sizeId);
  const finish = getFinish(finishId);
  const item = { artworkId: PRODUCT.slug, size: sizeId, finish: finishId, quantity: 1 };

  async function buyNow(source: BuySource) {
    setBuying(true);
    setError(null);
    try {
      await checkout([item]);
    } catch (cause) {
      setError({ source, message: cause instanceof Error ? cause.message : "Checkout unavailable. Please retry." });
    } finally {
      setBuying(false);
    }
  }

  const controls = {
    sizeId,
    finishId,
    buying,
    buyLabel: buying ? "Connecting…" : `Buy Now — ${formatGBP(size.pricePence)}`,
    buyNow,
    onSelect(id: SizeId) {
      setError(null);
      setSizeId(id);
    },
    onFinish(id: FinishId) {
      setError(null);
      setFinishId(id);
    },
    addToBag() {
      setError(null);
      add(item);
    },
  };

  useEffect(() => {
    const hero = heroBuy.current;
    const close = finalBuy.current;
    const opening = document.getElementById("vault-opening");
    if (!hero || !close || !opening || typeof IntersectionObserver === "undefined") return;

    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setSticky(visible.size === 0);
    });
    observer.observe(opening);
    observer.observe(hero);
    observer.observe(close);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <HeroPreload sizes={HERO_SIZES} />
      <VaultOpening>
        <section className={styles.hero} aria-labelledby="print-title">
          <div className={styles.scene}>
            <div className={styles.stage}>
              <div className={`hero-print ${styles.print}`} data-testid="hero-print" data-size={sizeId} data-finish={finishId}>
                <FramedPrint sizes={HERO_SIZES} priority sizeId={sizeId} finishId={finishId} />
              </div>
              <ArtworkViewer />
            </div>
          </div>
          <div className={`buy-dock ${styles.order}`} data-testid="buy-dock">
            <p className="kicker">Framed archival print</p>
            <h1 id="print-title">Millionaire <em>Loading</em></h1>
            <p className={styles.finish}>{finish.note}</p>
            <PurchaseControls {...controls} buyRef={heroBuy} error={error?.source === "hero" ? error.message : undefined} />
          </div>
        </section>
      </VaultOpening>

      <div className={styles.story}>
        <section id="gallery" className={styles.collection} aria-labelledby="gallery-title">
          <Reveal>
            <p className="kicker">The collection</p>
            <h2 id="gallery-title">Framed editions</h2>
            <p className={styles.lede}>One archival work, hung as a gallery object. Choose the scale, then inspect the frame.</p>
          </Reveal>
          <div className={styles.grid} data-testid="edition-grid">
            <Reveal className={styles.cardWide}>
              <button
                type="button"
                className={styles.card}
                data-testid="edition-large"
                onClick={() => controls.onSelect("50x70")}
              >
                <span className={styles.cardArt}>
                  <FramedPrint sizes={GALLERY_SIZES} sizeId="50x70" finishId={finishId} />
                </span>
                <span className={styles.cardMeta}>
                  <strong>Large · 50 × 70 cm</strong>
                  <span>{formatGBP(getSize("50x70").pricePence)}</span>
                </span>
              </button>
            </Reveal>
            <Reveal className={styles.cardTall} delay={0.08}>
              <button
                type="button"
                className={styles.card}
                data-testid="edition-small"
                onClick={() => controls.onSelect("a4")}
              >
                <span className={styles.cardArt}>
                  <FramedPrint sizes={GALLERY_SIZES} sizeId="a4" finishId={finishId} />
                </span>
                <span className={styles.cardMeta}>
                  <strong>Small · A4</strong>
                  <span>{formatGBP(getSize("a4").pricePence)}</span>
                </span>
              </button>
            </Reveal>
            <Reveal className={styles.cardNote} delay={0.12}>
              <article className={styles.note}>
                <p className="kicker">Inspector</p>
                <h3>Made to hang</h3>
                <p>20 mm matte-black wood, cotton rag, and UV gallery glazing. Framed to order in the UK.</p>
              </article>
            </Reveal>
          </div>
        </section>

        <section id="inspector" className={styles.inspector} data-testid="edition-inspector" aria-labelledby="inspector-title">
          <Reveal>
            <p className="kicker">Edition inspector</p>
            <h2 id="inspector-title">Choose the frame</h2>
          </Reveal>
          <div className={styles.inspectStage}>
            <div className={styles.inspectPrint} data-size={sizeId} data-finish={finishId}>
              <FramedPrint sizes={GALLERY_SIZES} sizeId={sizeId} finishId={finishId} />
            </div>
            <div className={styles.inspectCopy}>
              <p className={styles.meta}>
                <span>{formatDimensions(size, PRODUCT.orientation)}</span>
                <span aria-hidden="true">·</span>
                <span>{formatGBP(size.pricePence)}</span>
              </p>
              <SizeToggle sizeId={sizeId} onSelect={controls.onSelect} buying={buying} prefix="inspect-" />
              <FinishToggle finishId={finishId} onSelect={controls.onFinish} buying={buying} prefix="inspect-" />
              <p className={styles.finishNote}>{finish.note}</p>
            </div>
          </div>
        </section>

        <section id="size-guide" className={styles.guide} data-testid="checkout-beat" aria-labelledby="size-title">
          <Reveal>
            <p className="kicker">True scale</p>
            <h2 id="size-title">Two sizes</h2>
            <p className={styles.measure}>
              {size.widthCm} × {size.heightCm} cm print, 20 mm frame
            </p>
          </Reveal>
          <Reveal delay={0.08}>
            <SizeComparison sizeId={sizeId} finishId={finishId} onSelect={controls.onSelect} buying={buying} />
          </Reveal>
        </section>

        <section id="craft" className={styles.craft} aria-labelledby="craft-title">
          <Reveal>
            <p className="kicker">The object</p>
            <h2 id="craft-title">Made to hang</h2>
          </Reveal>
          <ul className={styles.specs} data-testid="details-specs">
            {SPECS.map((spec, index) => (
              <li key={spec.title}>
                <Reveal delay={index * 0.06}>
                  {spec.icon}
                  <strong>{spec.title}</strong>
                  <span>{spec.copy}</span>
                </Reveal>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.close} data-testid="closing-cta" aria-labelledby="close-title">
          <Reveal className={styles.order}>
            <p className="kicker">{PRODUCT.name}</p>
            <h2 id="close-title">Collect the print</h2>
            <PurchaseControls {...controls} buyRef={finalBuy} final error={error?.source === "final" ? error.message : undefined} />
          </Reveal>
        </section>
      </div>

      <div
        className={styles.sticky}
        data-testid="sticky-buy"
        data-visible={sticky ? "true" : "false"}
        aria-hidden={!sticky}
      >
        <p>
          {size.name}
          <span>{formatDimensions(size, PRODUCT.orientation)}</span>
        </p>
        <button
          type="button"
          className="cta"
          data-testid="buy-now-sticky"
          disabled={buying || !sticky}
          onClick={() => buyNow("sticky")}
        >
          {controls.buyLabel}
        </button>
        {error?.source === "sticky" && <p role="alert" className="alert">{error.message}</p>}
      </div>
    </>
  );
}
