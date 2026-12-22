"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

const HERO_SIZES = "(max-width: 899px) min(58vw, 280px), min(34vw, 520px)";
const SCALE_SIZES = "(max-width: 899px) 46vw, 340px";

function SizeToggle({
  sizeId,
  onSelect,
  buying,
  final = false,
}: {
  sizeId: SizeId;
  onSelect: (id: SizeId) => void;
  buying: boolean;
  final?: boolean;
}) {
  return (
    <div className={styles.sizes} role="group" aria-label="Print size" data-active={sizeId}>
      <span className={styles.thumb} aria-hidden="true" />
      {SIZES.map((size) => (
        <button
          key={size.id}
          type="button"
          data-testid={`${final ? "final-" : ""}size-${size.id}`}
          aria-pressed={sizeId === size.id}
          disabled={buying}
          onClick={() => onSelect(size.id)}
        >
          <span>
            {size.id === "a4" ? "Small · A4" : "Large · 50×70"}
          </span>
          <strong>{formatGBP(size.pricePence)}</strong>
          <small>{formatDimensions(size, PRODUCT.orientation)}</small>
        </button>
      ))}
    </div>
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
      <SizeToggle sizeId={sizeId} onSelect={onSelect} buying={buying} final={final} />
      <div className={styles.actions}>
        <button type="button" className="cta" data-testid={final ? "buy-now-final" : "buy-now"} disabled={buying} onClick={() => buyNow(final)}>
          {buying ? "Connecting…" : final ? (
            <>
              Buy Now <span aria-hidden="true">—</span> {formatGBP(size.pricePence)}
            </>
          ) : (
            "Buy Now"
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
      <Link className={styles.delivery} href="/shipping">
        Free tracked UK delivery · {DELIVERY_TIME}
      </Link>
    </>
  );
}

function SizeComparison({
  sizeId,
  onSelect,
  buying,
}: {
  sizeId: SizeId;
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
              <FramedPrint sizes={SCALE_SIZES} sizeId={size.id} />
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
    title: "20mm Solid Matte Black Wood",
    copy: "Mitred corners, museum-tight joinery, ready to hang.",
    icon: (
      <SpecIcon>
        <path d="M6 22V8.5L14 4l8 4.5V22" stroke="currentColor" strokeWidth="1.4" />
        <path d="M6 8.5 14 13l8-4.5M14 13v9" stroke="currentColor" strokeWidth="1.4" />
      </SpecIcon>
    ),
  },
  {
    title: "310gsm Archival Cotton Rag",
    copy: "Pigment print on museum cotton, rich blacks, no glare.",
    icon: (
      <SpecIcon>
        <rect x="6" y="5" width="16" height="18" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
        <path d="M9.5 10h9M9.5 14h9M9.5 18h6" stroke="currentColor" strokeWidth="1.4" />
      </SpecIcon>
    ),
  },
  {
    title: "Shatterproof Gallery Glazing",
    copy: "UV acrylic pane, crystal clear, safer than glass.",
    icon: (
      <SpecIcon>
        <rect x="5.5" y="5.5" width="17" height="17" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 18.5 18.5 8" stroke="currentColor" strokeWidth="1.4" />
        <path d="M11 20.5 20.5 11" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
      </SpecIcon>
    ),
  },
  {
    title: `Free Tracked UK Courier · ${DELIVERY_TIME}`,
    copy: "Packed flat, tracked to the door across UK mainland.",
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
  const [buying, setBuying] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [error, setError] = useState<{ final: boolean; message: string } | null>(null);
  const story = useRef<HTMLDivElement>(null);
  const { add } = useBag();
  const size = getSize(sizeId);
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

  useEffect(() => {
    const hero = document.querySelector<HTMLElement>("[data-testid='buy-dock']");
    const close = document.querySelector<HTMLElement>("[data-testid='closing-cta']");
    if (!hero || !close) return;
    let heroVisible = true;
    let closeVisible = false;
    const sync = () => setSticky(!heroVisible && !closeVisible);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === hero) heroVisible = entry.isIntersecting;
          if (entry.target === close) closeVisible = entry.isIntersecting;
        }
        sync();
      },
      { threshold: 0.08 },
    );
    observer.observe(hero);
    observer.observe(close);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const nodes = Array.from(story.current?.querySelectorAll<HTMLElement>("[data-phase]") ?? []);
    const reveal = (node: Element) => node.classList.add(styles.revealed);

    document.documentElement.dataset.motion = "on";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          reveal(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    nodes.forEach((node) => observer.observe(node));
    const fallback = window.setTimeout(() => nodes.forEach(reveal), 2600);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
      delete document.documentElement.dataset.motion;
    };
  }, []);

  return (
    <>
      <HeroPreload sizes={HERO_SIZES} />
      <FlutterBills />
      <section className={styles.hero} aria-labelledby="print-title">
        <div className={styles.scene}>
          <div className={styles.stage}>
            <div className={`hero-print ${styles.print}`} data-testid="hero-print" data-size={sizeId}>
              <FramedPrint sizes={HERO_SIZES} priority sizeId={sizeId} />
            </div>
            <ArtworkViewer />
          </div>
        </div>
        <div className={`buy-dock ${styles.order}`} data-testid="buy-dock">
          <p className="kicker">Framed archival print</p>
          <h1 id="print-title">Millionaire Loading</h1>
          <p className={styles.finish}>20 mm matte black wood</p>
          <PurchaseControls {...controls} error={!error?.final ? error?.message : undefined} />
        </div>
      </section>

      <div ref={story} className={styles.story}>
        <section id="size-guide" className={styles.guide} data-testid="checkout-beat" aria-labelledby="size-title">
          <div className={styles.guideCopy} data-phase>
            <p className="kicker">True scale</p>
            <h2 id="size-title">Two sizes</h2>
            <p className={styles.measure}>
              {size.widthCm} × {size.heightCm} cm print, 20 mm frame
            </p>
          </div>
          <div data-phase style={{ ["--stagger" as string]: "90ms" } as CSSProperties}>
            <SizeComparison sizeId={sizeId} onSelect={controls.onSelect} buying={buying} />
          </div>
        </section>

        <section id="craft" className={styles.craft} aria-labelledby="craft-title">
          <div data-phase>
            <p className="kicker">The object</p>
            <h2 id="craft-title">Made to hang</h2>
          </div>
          <ul className={styles.specs} data-testid="details-specs">
            {SPECS.map((spec, index) => (
              <li key={spec.title} data-phase style={{ ["--stagger" as string]: `${index * 90}ms` } as CSSProperties}>
                {spec.icon}
                <strong>{spec.title}</strong>
                <span>{spec.copy}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.close} data-testid="closing-cta" aria-labelledby="close-title">
          <div className={styles.order} data-phase>
            <p className="kicker">{PRODUCT.name}</p>
            <h2 id="close-title">Collect the print</h2>
            <PurchaseControls {...controls} final error={error?.final ? error.message : undefined} />
          </div>
        </section>
      </div>

      <div
        className={styles.sticky}
        data-testid="sticky-buy"
        data-visible={sticky ? "true" : "false"}
        aria-hidden={!sticky}
      >
        <p>
          {size.id === "a4" ? "Small" : "Large"} · {formatGBP(size.pricePence)}
        </p>
        <button
          type="button"
          className="cta"
          data-testid="buy-now-sticky"
          disabled={buying || !sticky}
          onClick={() => buyNow(false)}
        >
          {buying ? "Connecting…" : "Buy Now"}
        </button>
      </div>
    </>
  );
}
