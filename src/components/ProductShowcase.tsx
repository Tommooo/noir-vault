"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import ArrivalDate from "@/components/ArrivalDate";
import { useBag } from "@/components/BagProvider";
import Dive from "@/components/Dive";
import LoadBar from "@/components/LoadBar";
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
import { DEFAULT_SIZE_ID, formatDimensions, getSize, isSizeId, normalizeSizeId, SIZES, type SizeId } from "@/lib/sizes";
import styles from "./ProductShowcase.module.css";

type BuySource = "hero" | "guide" | "sticky" | "final";

const DETAIL_WIDTHS = [900, 1800];
const DETAILS = [
  { name: "detail-gold", caption: "Sand-blasted gold with a mirror rim", alt: "The gold bar up close, its raised lettering polished bright" },
  { name: "detail-slide", caption: "Our name, engraved in the slide", alt: "The pistol’s black steel slide with Noir Vault engraved along it" },
  { name: "detail-notes", caption: "Every note creased its own way", alt: "Loose hundred-dollar-style notes heaped up, their corners curling" },
  { name: "detail-bar", caption: "The exact spot it gets stuck", alt: "The end of the white loading bar at 63%, glowing over black honeycomb" },
] as const;
const SIZE_NAMES: Record<SizeId, string> = { a4: "Small A4", "50x70": "Large" };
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
  children,
}: Controls & { buyRef?: Ref<HTMLButtonElement>; error?: string; notice?: string; final?: boolean; children: ReactNode }) {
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
            <span>{SIZE_NAMES[size.id]}</span> <strong>{formatGBP(size.pricePence)}</strong>
          </button>
        ))}
      </div>
      <div className={styles.actions}>
        <button
          ref={buyRef}
          type="button"
          className="cta"
          data-testid={`buy-now${suffix}`}
          data-busy={buying || undefined}
          disabled={buying}
          onClick={() => buyNow(final ? "final" : "hero")}
        >
          <span>{buying ? "Connecting…" : "Buy now"}</span>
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
      <p className={styles.dims}>{children}</p>
      <Link className={styles.delivery} href="/shipping">
        Free UK mainland delivery <ArrivalDate />
      </Link>
    </>
  );
}

export default function ProductShowcase({ questions, phoneCode }: { questions: ReactNode; phoneCode: ReactNode }) {
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [buying, setBuying] = useState(false);
  const [orderGone, setOrderGone] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const [nearClose, setNearClose] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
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
    // The far margins make a jump straight past the buttons count, not only a slow scroll. Buttons behind the header count as gone.
    const above = new IntersectionObserver((entries) => setPastHero(!entries.at(-1)!.isIntersecting), { rootMargin: "-76px 0px 99999px" });
    const below = new IntersectionObserver((entries) => {
      const reached = entries.at(-1)!.isIntersecting;
      setNearClose(reached);
      if (reached) setAtEnd(true);
    }, { rootMargin: "99999px 0px 0px" });
    above.observe(first);
    below.observe(last);
    return () => {
      above.disconnect();
      below.disconnect();
    };
  }, []);

  const sticky = (pastHero || orderGone) && !nearClose;

  return (
    <>
      <LoadBar className={styles.progress} />
      <section id="product" aria-labelledby="print-title" data-testid="product-hero">
        <Dive onHidden={setOrderGone}>
          <div className={styles.order} data-testid="buy-dock">
            <h1 id="print-title">{PRODUCT.name}</h1>
            <p className={styles.lead}>The bar stops at 63%. The rest is on you.</p>
            <PurchaseControls
              {...controls}
              buyRef={heroBuy}
              error={error?.source === "hero" ? error.message : undefined}
              notice={cancelled ? "Checkout closed. You haven’t been charged." : undefined}
            >
              <span data-testid="dimension-indicator">{formatDimensions(size, PRODUCT.orientation)}</span> art print, framed in
              matte black wood
            </PurchaseControls>
          </div>
        </Dive>
      </section>

      <section id="craft" className={`${styles.craft} night`} data-testid="details-specs" aria-labelledby="craft-title">
        <div className={styles.corner}>
          <Photo
            name="corner"
            tall
            width={2400}
            height={1350}
            sizes="100vw"
            alt="A corner of the frame up close: brushed black wood, with the printed notes sharp behind clear acrylic"
          />
        </div>
        <div className={styles.door}>
          <h2 id="craft-title">What turns up at your door</h2>
          <dl className={styles.facts}>
            <div>
              <dt>The print</dt>
              <dd>Archival pigment ink on fine-art paper. It’s flat: all the depth is in the picture.</dd>
            </div>
            <div>
              <dt>The frame</dt>
              <dd>Matte black wood, 20&nbsp;mm wide, with a clear acrylic front. It arrives ready to hang.</dd>
            </div>
            <div>
              <dt>The glow</dt>
              <dd>Printed, not wired. It doesn’t light up, so there’s nothing to plug in.</dd>
            </div>
            <div>
              <dt>The wait</dt>
              <dd>
                Framed to order in the UK. Allow {DELIVERY_TIME}, tracked, and free to the UK mainland.
              </dd>
            </div>
          </dl>
          <TurnView />
        </div>
      </section>

      <section className={`${styles.details} night`} aria-labelledby="details-title">
        <header>
          <h2 id="details-title">Get closer</h2>
          <p>We built and lit the whole scene in 3D. The print itself is flat, and these are details from it.</p>
        </header>
        <ul className={styles.shots} tabIndex={0} aria-label="Close-ups of the artwork">
          {DETAILS.map(({ name, alt, caption }) => (
            <li key={name}>
              <figure>
                <Photo name={name} width={1800} height={1440} widths={DETAIL_WIDTHS} sizes="(max-width: 899px) 82vw, 56vw" alt={alt} />
                <figcaption>{caption}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      <section id="size-guide" className={`${styles.guide} night`} aria-labelledby="size-title">
        <div className={styles.sofa} data-testid="size-drawing" data-size={sizeId}>
          <div className={styles.view}>
            {(["50x70", "a4"] as const).map((id) => (
              <div key={id} className={styles.hung} data-size={id} data-on={sizeId === id} aria-hidden={sizeId !== id}>
                <Photo
                  name={id === "a4" ? "sofa-small" : "sofa-large"}
                  tall
                  width={2400}
                  height={1659}
                  widths={[1400, 2400]}
                  sizes="100vw"
                  alt={`The ${SIZE_NAMES[id]} print on a concrete wall above a black leather sofa, shown to scale`}
                />
                <span className={styles.across} aria-hidden="true">
                  <b>{getSize(id).widthCm} cm</b>
                </span>
                <span className={styles.down} aria-hidden="true">
                  <b>{getSize(id).heightCm} cm</b>
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.choose}>
          <h2 id="size-title">How big do you want it?</h2>
          <div className={styles.options} role="group" aria-label="Compare sizes">
            {SIZES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={sizeId === option.id}
                disabled={buying}
                onClick={() => controls.onSelect(option.id)}
              >
                <strong>{SIZE_NAMES[option.id]}</strong>
                <span>{formatDimensions(option, PRODUCT.orientation)}</span>
                <span>{formatGBP(option.pricePence)}</span>
              </button>
            ))}
          </div>
          <WallView sizeId={sizeId} name={SIZE_NAMES[sizeId]} onBuy={buyFromWall} />
          <div className={styles.phoneCode} data-testid="phone-code">
            {phoneCode}
            <p>Point your phone’s camera here to see it on your own wall, at true size.</p>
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
        </div>
      </section>

      <section className={`${styles.rooms} night`} aria-label="The print in three rooms">
        <figure className={styles.study}>
          <Photo
            name="night"
            width={2400}
            height={1800}
            sizes="(max-width: 899px) 150vw, 100vw"
            alt="The print in a dark study at night, over a slatted walnut cabinet with a lamp"
          />
          <figcaption>
            <h2>Made for dark rooms</h2>
            <p>Give it one lamp and it does the rest.</p>
          </figcaption>
        </figure>
        <figure className={styles.desk}>
          <Photo
            name="office"
            width={2400}
            height={1800}
            sizes="(max-width: 899px) 100vw, 58vw"
            alt="The print on a dark green wall behind a steel desk with a black lamp"
          />
          <figcaption>Behind a desk, it’s in every video call.</figcaption>
        </figure>
        <figure className={styles.hall}>
          <Photo
            name="hallway"
            width={2400}
            height={1800}
            sizes="(max-width: 899px) 100vw, 42vw"
            alt="The print in a bright hallway above a slim black table"
          />
          <figcaption>In a hallway, it’s the first thing people see.</figcaption>
        </figure>
        <p className={styles.note}>The room pictures are computer renders, with the print at its true size.</p>
      </section>

      {questions}

      <section className={`${styles.close} night`} data-testid="closing-cta" aria-labelledby="close-title">
        <div className={styles.closing}>
          <h2 id="close-title">{buying ? "Loading the rest" : "Your order fills the rest"}</h2>
          <LoadBar className={styles.big} value={buying ? 1 : atEnd ? 0.63 : 0} />
          <div className={styles.order} ref={closeOrder}>
            <PurchaseControls {...controls} final error={error?.source === "final" ? error.message : undefined}>
              The price covers the print, the frame and delivery. Pay by card, Apple Pay or Google Pay.
            </PurchaseControls>
          </div>
        </div>
        <div className={styles.pile} aria-hidden="true">
          <Photo name="pile" tall width={2400} height={1350} sizes="100vw" alt="" />
        </div>
      </section>

      <div className={`${styles.sticky} night`} data-testid="sticky-buy" data-visible={sticky} inert={!sticky}>
        <p>
          {SIZE_NAMES[sizeId]}, {formatGBP(size.pricePence)}
        </p>
        <button type="button" className="cta" data-testid="buy-now-sticky" data-busy={buying || undefined} disabled={buying} onClick={() => buyNow("sticky")}>
          <span>{buying ? "Connecting…" : "Buy now"}</span>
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
