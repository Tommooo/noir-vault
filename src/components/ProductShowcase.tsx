"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { preconnect } from "react-dom";
import ArrivalDate from "@/components/ArrivalDate";
import ArtworkViewer from "@/components/ArtworkViewer";
import { useBag } from "@/components/BagProvider";
import Glass from "@/components/Glass";
import Photo from "@/components/Photo";
import ShareButton from "@/components/ShareButton";
import WallView from "@/components/WallView";
import { PRODUCT } from "@/lib/artworks";
import { checkout, STRIPE_CHECKOUT } from "@/lib/client-checkout";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { haptic } from "@/lib/haptics";
import { formatGBP } from "@/lib/pricing";
import { DELIVERY_TIME, RETURN_DAYS } from "@/lib/site";
import { noteStep } from "@/lib/steps";
import { DEFAULT_SIZE_ID, formatDimensions, getSize, isSizeId, normalizeSizeId, SIZES, type SizeId } from "@/lib/sizes";
import styles from "./ProductShowcase.module.css";

type BuySource = "hero" | "guide" | "sticky" | "final";

const SIZE_NAMES: Record<SizeId, string> = { a4: "Small A4", "50x70": "Large" };
const SIZE_FOR: Record<SizeId, string> = { a4: "Desk, shelf, hallway.", "50x70": "Owns the wall." };
/** Opens the line to Stripe's page as a hand reaches for the button. */
const warm = () => preconnect(STRIPE_CHECKOUT);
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
          onPointerEnter={warm}
          onFocus={warm}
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
      <Link className={styles.delivery} href="/shipping">
        Free UK mainland delivery <ArrivalDate />
      </Link>
      <p className={styles.dims}>
        {children} <Link href="/returns">{RETURN_DAYS} days to return it</Link>.
      </p>
    </>
  );
}

export default function ProductShowcase({ questions, phoneCode }: { questions: ReactNode; phoneCode: ReactNode }) {
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [buying, setBuying] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const [nearClose, setNearClose] = useState(false);
  const [error, setError] = useState<{ source: BuySource; message: string } | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const heroBuy = useRef<HTMLButtonElement>(null);
  const closing = useRef<HTMLHeadingElement>(null);
  const lamp = useRef<HTMLSpanElement>(null);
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
      warm();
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

  // The bar steps in only while neither set of purchase buttons is on screen, and leaves before the closing heading arrives.
  useEffect(() => {
    const first = heroBuy.current;
    const last = closing.current;
    if (!first || !last) return;
    // The far margins make a jump straight past the buttons count, not only a slow scroll. Buttons behind the header count as gone.
    const above = new IntersectionObserver((entries) => setPastHero(!entries.at(-1)!.isIntersecting), { rootMargin: "-76px 0px 99999px" });
    const below = new IntersectionObserver((entries) => setNearClose(entries.at(-1)!.isIntersecting), { rootMargin: "99999px 0px 90px" });
    above.observe(first);
    below.observe(last);
    return () => {
      above.disconnect();
      below.disconnect();
    };
  }, []);

  // The desk lamp comes on once, as the last picture arrives.
  useEffect(() => {
    const shade = lamp.current!;
    shade.dataset.lamp = "off";
    const arrives = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        shade.dataset.lamp = "on";
        arrives.disconnect();
      },
      { rootMargin: "0px 0px -38% 0px" },
    );
    arrives.observe(shade);
    return () => arrives.disconnect();
  }, []);

  const sticky = pastHero && !nearClose;

  return (
    <>
      <Glass
        first={
          <div id="product" className={styles.hero} data-testid="product-hero">
            <h1 id="print-title" className="cut" data-title>
              {PRODUCT.name}
              <span className={styles.base} data-base aria-hidden="true" />
            </h1>
            <div className={styles.label} data-testid="buy-dock" data-order>
              <p className={styles.lead}>
                <strong>Shot at. Still standing.</strong> Framed art print, ready to hang.
              </p>
              <PurchaseControls
                {...controls}
                buyRef={heroBuy}
                error={error?.source === "hero" ? error.message : undefined}
                notice={cancelled ? "Checkout closed. You haven’t been charged." : undefined}
              >
                <span data-testid="dimension-indicator">{formatDimensions(size, PRODUCT.orientation)}</span> in a matte black wood frame.
              </PurchaseControls>
            </div>
          </div>
        }
        closer={<ArtworkViewer />}
      />

      <section id="craft" className={styles.craft} data-testid="details-specs" aria-labelledby="craft-title">
        <Photo
          name="corner-noir"
          width={2400}
          height={1350}
          sizes="(max-width: 899px) 100vw, 50vw"
          alt="A corner of the frame up close: black wood, clear acrylic, and the fine lines of the engraving behind it"
        />
        <div>
          <h2 id="craft-title" className="cut">What you get</h2>
          <dl className={styles.facts}>
            <div>
              <dt>The print</dt>
              <dd>Our own engraving of Franklin, after the painting by Duplessis. The glass and the bullet are built in 3D. It’s all printed together, in archival pigment ink on fine-art paper.</dd>
            </div>
            <div>
              <dt>The frame</dt>
              <dd>Matte black wood, 20&nbsp;mm wide. Clear acrylic front, no cracks. Ready to hang.</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>
                Framed to order in the UK. <span className={styles.whole}>{DELIVERY_TIME}</span>, tracked, free to the UK mainland.
              </dd>
            </div>
            <div>
              <dt>Returns</dt>
              <dd>
                {RETURN_DAYS} days from delivery to change your mind. <Link href="/returns">How returns work</Link>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section id="size-guide" className={styles.guide} aria-labelledby="size-title">
        <div className={styles.sofa} data-testid="size-drawing" data-size={sizeId}>
          <div className={styles.view}>
            {(["50x70", "a4"] as const).map((id) => (
              <div key={id} className={styles.hung} data-size={id} data-on={sizeId === id} aria-hidden={sizeId !== id}>
                <Photo
                  name={id === "a4" ? "sofa-small-noir" : "sofa-large-noir"}
                  tall
                  width={2400}
                  height={1659}
                  widths={[1400, 2400]}
                  sizes="(max-width: 899px) 100vw, 64vw"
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
          <h2 id="size-title" className="cut">
            Two sizes
          </h2>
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
                <span>
                  {formatDimensions(option, PRODUCT.orientation)}. {SIZE_FOR[option.id]}
                </span>
                <span>{formatGBP(option.pricePence)}</span>
              </button>
            ))}
          </div>
          <WallView sizeId={sizeId} name={SIZE_NAMES[sizeId]} onBuy={buyFromWall} />
          <div className={styles.phoneCode} data-testid="phone-code">
            {phoneCode}
            <p>Scan this to see it on your own wall, at true size.</p>
          </div>
          <p className={styles.more}>
            <Link href="/wall">Try it on your wall colour</Link>
            <ShareButton />
          </p>
          <p className={styles.note}>Rooms are computer renders. The print is shown at true size.</p>
          {error?.source === "guide" ? (
            <p role="alert" className={`alert ${styles.guideAlert}`}>
              {error.message}
            </p>
          ) : null}
        </div>
      </section>

      {questions}

      <section className={styles.close} data-testid="closing-cta" aria-labelledby="close-title">
        <Photo name="desk-noir" tall width={2400} height={1600} sizes="100vw" alt="" />
        <span className={styles.lamp} ref={lamp} aria-hidden="true" />
        <div className={styles.closing}>
          <h2 id="close-title" className="cut" ref={closing}>
            Your move
          </h2>
          <div className={styles.order}>
            <PurchaseControls {...controls} final error={error?.source === "final" ? error.message : undefined}>
              Print, frame and delivery, all in the price. Card, Apple Pay or Google Pay.
            </PurchaseControls>
          </div>
        </div>
      </section>

      <div className={styles.sticky} data-testid="sticky-buy" data-visible={sticky} inert={!sticky}>
        <p>
          {SIZE_NAMES[sizeId]}, {formatGBP(size.pricePence)}
          <a href="#size-guide">Change size</a>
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
