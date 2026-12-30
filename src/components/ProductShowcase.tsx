"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import ArrivalDate from "@/components/ArrivalDate";
import ArtworkViewer from "@/components/ArtworkViewer";
import { useBag } from "@/components/BagProvider";
import GoldFilm from "@/components/GoldFilm";
import Photo from "@/components/Photo";
import ShareButton from "@/components/ShareButton";
import TurnView from "@/components/TurnView";
import WallView from "@/components/WallView";
import { PRODUCT } from "@/lib/artworks";
import { checkout } from "@/lib/client-checkout";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { haptic } from "@/lib/haptics";
import { formatGBP } from "@/lib/pricing";
import { DELIVERY_TIME } from "@/lib/site";
import { noteStep } from "@/lib/steps";
import { DEFAULT_SIZE_ID, formatDimensions, getSize, isSizeId, normalizeSizeId, overallMm, SIZES, type SizeId } from "@/lib/sizes";
import styles from "./ProductShowcase.module.css";

type BuySource = "hero" | "guide" | "sticky" | "final";

const SIZE_NAMES: Record<SizeId, string> = { a4: "Small A4", "50x70": "Large" };
const LARGE_WIDTH = overallMm(getSize("50x70")).widthMm;
/** How wide each framed print is next to the Large one, so both hang at true scale. */
const trueScale = (id: SizeId) => overallMm(getSize(id)).widthMm / LARGE_WIDTH;

/** Pictures of both sizes, framed. They run past the frame to make room for its shadow. */
const FRAMED: Record<SizeId, { name: string; width: number; height: number }> = {
  a4: { name: "framed-sm", width: 1400, height: 1733 },
  "50x70": { name: "framed-lg", width: 1400, height: 1789 },
};

type Controls = {
  sizeId: SizeId;
  buying: boolean;
  onSelect: (id: SizeId) => void;
  buyNow: (source: BuySource) => void;
  addToBag: () => void;
};

function PurchaseControls({
  sizeId,
  buying,
  onSelect,
  buyNow,
  addToBag,
  buyRef,
  error,
  notice,
  final = false,
}: Controls & { buyRef?: Ref<HTMLButtonElement>; error?: string; notice?: string; final?: boolean }) {
  const prefix = final ? "final-" : "";
  const suffix = final ? "-final" : "";
  return (
    <>
      <div className={styles.sizes} role="group" aria-label="Print size">
        {SIZES.map((size) => (
          <button
            key={size.id}
            type="button"
            data-testid={`${prefix}size-${size.id}`}
            aria-pressed={sizeId === size.id}
            disabled={buying}
            onClick={() => onSelect(size.id)}
          >
            {SIZE_NAMES[size.id]}, {formatGBP(size.pricePence)}
          </button>
        ))}
      </div>
      <div className={styles.actions}>
        <button
          ref={buyRef}
          type="button"
          className="cta"
          data-testid={`buy-now${suffix}`}
          disabled={buying}
          onClick={() => buyNow(final ? "final" : "hero")}
        >
          {buying ? "Connecting…" : "Buy now"}
        </button>
        <button
          type="button"
          className="quiet-btn"
          data-testid={`add-to-bag${suffix}`}
          disabled={buying}
          onClick={addToBag}
        >
          Add to bag
        </button>
      </div>
      {error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : notice ? (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      ) : null}
      <Link className={styles.delivery} href="/shipping">
        Free UK mainland delivery&nbsp;<ArrivalDate />
      </Link>
    </>
  );
}

export default function ProductShowcase({ questions, phoneCode }: { questions: ReactNode; phoneCode: ReactNode }) {
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [buying, setBuying] = useState(false);
  const [filmHidesIt, setFilmHidesIt] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const [nearClose, setNearClose] = useState(false);
  const [error, setError] = useState<{ source: BuySource; message: string } | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const heroBuy = useRef<HTMLButtonElement>(null);
  const closeOrder = useRef<HTMLDivElement>(null);
  const { add } = useBag();
  const size = getSize(sizeId);
  const item = { artworkId: PRODUCT.slug, size: sizeId, finish: DEFAULT_FINISH_ID, quantity: 1 };

  const buyNow = useCallback(async (source: BuySource) => {
    haptic("select", true);
    noteStep("buy", sizeId);
    setBuying(true);
    setError(null);
    setCancelled(false);
    try {
      await checkout([{ artworkId: PRODUCT.slug, size: sizeId, finish: DEFAULT_FINISH_ID, quantity: 1 }]);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Checkout unavailable. Please retry.";
      const qaPreview = process.env.NEXT_PUBLIC_VAULT_QA === "1";
      setError({
        source,
        message: !qaPreview && /preview only/i.test(message) ? "Checkout unavailable. Please retry." : message,
      });
    } finally {
      setBuying(false);
    }
  }, [sizeId]);
  const buyFromWall = useCallback(() => void buyNow("guide"), [buyNow]);

  // `/?size=a4` opens on the small print, for adverts and for coming back from a cancelled checkout.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const wanted = normalizeSizeId(query.get("size") ?? "");
    const back = query.get("checkout") === "cancelled";
    if (!isSizeId(wanted) && !back) return;
    const frame = requestAnimationFrame(() => {
      if (isSizeId(wanted)) setSizeId(wanted);
      if (!back) return;
      setCancelled(true);
      // A refresh shouldn't say it again.
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const controls: Controls = {
    sizeId,
    buying,
    buyNow,
    onSelect(id) {
      haptic("select", true);
      setError(null);
      setSizeId(id);
      noteStep("size", id);
    },
    addToBag() {
      haptic("select", true);
      setError(null);
      add(item);
    },
  };

  // The bar steps in only while neither set of purchase buttons is on screen.
  useEffect(() => {
    const first = heroBuy.current;
    const last = closeOrder.current;
    if (!first || !last) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === first) setPastHero(!entry.isIntersecting && entry.boundingClientRect.top < 76);
        if (entry.target === last) setNearClose(entry.isIntersecting || entry.boundingClientRect.top < 0);
      }
      // Buttons behind the header count as gone.
    }, { rootMargin: "-76px 0px 0px" });
    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, []);

  const sticky = (pastHero || filmHidesIt) && !nearClose;

  return (
    <>
      <section id="product" aria-labelledby="print-title" data-testid="product-hero">
        <GoldFilm
          sizeId={sizeId}
          onHidden={setFilmHidesIt}
          still={
            <Photo
              name="room"
              tall
              width={2400}
              height={1523}
              sizes="100vw"
              alt="Liquid Assets in its matte black frame, on a sunlit white wall above a black leather sofa"
            />
          }
          enlarge={<ArtworkViewer />}
        >
          <div className={styles.order} data-testid="buy-dock">
            <h1 id="print-title">{PRODUCT.name}</h1>
            <p className={styles.lead}>A framed art print of melting gold.</p>
            <p className={styles.dims} data-end>
              <span data-testid="dimension-indicator">{formatDimensions(size, PRODUCT.orientation)}</span>, framed in
              matte black wood
            </p>
            <PurchaseControls
              {...controls}
              buyRef={heroBuy}
              error={error?.source === "hero" ? error.message : undefined}
              notice={cancelled ? "Checkout closed. You haven’t been charged." : undefined}
            />
          </div>
        </GoldFilm>
      </section>

      <section id="craft" className={styles.craft} data-testid="details-specs" aria-labelledby="craft-title">
        <div className={styles.stamp}>
          <div className={styles.words}>
            <h2 id="craft-title">Look closer</h2>
            <h3>Archival pigment print</h3>
            <p>Printed on fine-art paper, behind clear acrylic.</p>
          </div>
          <Photo
            name="stamp"
            width={2400}
            height={1800}
            sizes="(max-width: 899px) 110vw, 66vw"
            alt="The top of the framed print from the left, with Noir Vault stamped into the gold bar"
          />
        </div>
        <div className={styles.night}>
          <Photo
            name="night"
            width={2400}
            height={1800}
            sizes="(max-width: 899px) 150vh, 100vw"
            alt="The print in a dark study at night, over a slatted walnut cabinet with a lamp"
          />
          <div className={styles.words}>
            <h3>Framed to order in the UK</h3>
            <p>Allow {DELIVERY_TIME} for framing and tracked delivery.</p>
          </div>
        </div>
        <div className={styles.corner}>
          <Photo
            name="corner"
            width={2400}
            height={1800}
            sizes="(max-width: 899px) 110vw, 66vw"
            alt="The bottom corner of the black wood frame, where the last drop rings out across the pool"
          />
          <div className={styles.words}>
            <h3>20&nbsp;mm wood frame</h3>
            <p>Matte black, and ready to hang when it arrives.</p>
            <TurnView />
          </div>
        </div>
      </section>

      <section id="size-guide" className={styles.guide} aria-labelledby="size-title">
        <h2 id="size-title">Two sizes, true to scale</h2>
        <div className={styles.pair} data-testid="size-drawing">
          {SIZES.map((option) => (
            <button
              key={option.id}
              type="button"
              className={styles.option}
              aria-pressed={sizeId === option.id}
              disabled={buying}
              onClick={() => controls.onSelect(option.id)}
              style={{ "--scale": trueScale(option.id) } as CSSProperties}
            >
              <span className={styles.hung}>
                <Photo {...FRAMED[option.id]} widths={[400, 800, 1400]} sizes="(max-width: 899px) 72vw, 560px" alt="" />
              </span>
              <span className={styles.caption}>
                <strong>{SIZE_NAMES[option.id]}</strong>
                <span>{formatDimensions(option, PRODUCT.orientation)}</span>
                <span>{formatGBP(option.pricePence)}</span>
              </span>
            </button>
          ))}
        </div>
        <WallView sizeId={sizeId} name={SIZE_NAMES[sizeId]} onBuy={buyFromWall} />
        <div className={styles.phoneCode} data-testid="phone-code">
          {phoneCode}
          <p>
            Point your phone’s camera here to see it on your own wall, at true size.
          </p>
        </div>
        <p className={styles.more}>
          <Link href="/wall">Try it on a coloured wall</Link>
          <ShareButton />
        </p>
        {error?.source === "guide" ? (
          <p role="alert" className={`alert ${styles.guideAlert}`}>
            {error.message}
          </p>
        ) : null}
        <p className={styles.note}>
          The room pictures are computer renders. Liquid Assets is a printed picture and contains no gold.
        </p>
      </section>

      {questions}

      <section className={styles.close} data-testid="closing-cta" aria-labelledby="close-title">
        <div className={styles.pour} aria-hidden="true">
          <Photo name="pour" width={2400} height={3360} sizes="(max-width: 899px) 100vw, 75vh" alt="" />
        </div>
        <div className={styles.closing}>
          <h2 id="close-title">Put it on your wall</h2>
          <div className={styles.order} ref={closeOrder}>
            <PurchaseControls {...controls} final error={error?.source === "final" ? error.message : undefined} />
            <p className={styles.pay}>
              The price covers the print, the frame and delivery. Pay by card, Apple Pay or Google Pay.
            </p>
          </div>
        </div>
      </section>

      <div className={styles.sticky} data-testid="sticky-buy" data-visible={sticky} inert={!sticky}>
        <p>
          {SIZE_NAMES[sizeId]}, {formatGBP(size.pricePence)}
        </p>
        <button type="button" className="cta" data-testid="buy-now-sticky" disabled={buying} onClick={() => buyNow("sticky")}>
          {buying ? "Connecting…" : "Buy now"}
        </button>
        {error?.source === "sticky" ? (
          <p role="alert" className="alert">
            {error.message}
          </p>
        ) : null}
      </div>
    </>
  );
}
