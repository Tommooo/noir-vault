"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import ArtworkViewer from "@/components/ArtworkViewer";
import { BagIcon } from "@/components/BagButton";
import { useBag } from "@/components/BagProvider";
import FramedPrint from "@/components/FramedPrint";
import HeroPreload from "@/components/HeroPreload";
import VaultOpening from "@/components/VaultOpening";
import { HERO_IMAGE_SIZES, PRODUCT } from "@/lib/artworks";
import { checkout } from "@/lib/client-checkout";
import { DEFAULT_FINISH_ID, type FinishId } from "@/lib/finishes";
import { haptic } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { formatGBP } from "@/lib/pricing";
import { subscribeScrollDrive } from "@/lib/scroll-drive";
import { clamp01 } from "@/lib/vault";
import { DEFAULT_SIZE_ID, formatDimensions, getSize, overallMm, SIZES, type SizeId } from "@/lib/sizes";
import styles from "./ProductShowcase.module.css";

const HERO_SIZES = HERO_IMAGE_SIZES;
const SIZE_GUIDE_SIZES = "(max-width: 899px) 42vw, 280px";
const PROVENANCE = "Framed to order in the UK · Free tracked delivery";
type BuySource = "hero" | "sticky" | "final";

const MACROS = [
  {
    id: "mitre",
    src: "/images/craft/macro-mitre.webp",
    callout: "Mitred 20 mm corner",
  },
  {
    id: "paper",
    src: "/images/craft/macro-paper.webp",
    callout: "Cotton rag, obsidian blacks",
  },
  {
    id: "ink",
    src: "/images/craft/macro-ink.webp",
    callout: "Crisp metallic ink",
  },
] as const;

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
          onClick={() => {
            haptic("select", true);
            onSelect(size.id);
          }}
        >
          <span>{size.name}</span>
          <strong>{formatGBP(size.pricePence)}</strong>
          <small>{formatDimensions(size, PRODUCT.orientation)}</small>
        </button>
      ))}
    </div>
  );
}

function PurchaseControls({
  buyRef,
  buyLabel,
  sizeId,
  onSelect,
  buying,
  buyNow,
  addToBag,
  error,
  final = false,
}: {
  buyRef: Ref<HTMLButtonElement>;
  buyLabel: string;
  sizeId: SizeId;
  onSelect: (id: SizeId) => void;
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
          <span className={styles.priceSlot}>
            <span data-testid="live-price" className={styles.priceLive} aria-live="polite">
              {formatGBP(size.pricePence)}
            </span>
            <span className={styles.priceRoll} data-size={sizeId} aria-hidden="true">
              <span>£59</span>
              <span>£169</span>
            </span>
          </span>
        </p>
      )}
      <SizeToggle sizeId={sizeId} onSelect={onSelect} buying={buying} prefix={final ? "final-" : ""} />
      <p className={styles.finishNote} data-testid={final ? "final-finish-note" : "finish-note"}>
        20 mm Matte Black wood frame
      </p>
      <div className={styles.actions}>
        <button
          ref={buyRef}
          type="button"
          className={`cta ${styles.press}`}
          data-testid={final ? "buy-now-final" : "buy-now"}
          data-busy={buying ? "true" : "false"}
          disabled={buying}
          onClick={() => buyNow(final ? "final" : "hero")}
        >
          <span className={styles.buyCopy}>{buyLabel}</span>
          <span className={styles.spinner} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`quiet-btn ${styles.press}`}
          data-testid={final ? "add-to-bag-final" : "add-to-bag"}
          disabled={buying}
          onClick={() => {
            haptic("select", true);
            addToBag();
          }}
        >
          <BagIcon />
          Add to Bag
        </button>
      </div>
      {error && <p role="alert" className="alert">{error}</p>}
      <Link className={styles.delivery} href="/shipping">
        {PROVENANCE}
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
              ["--emphasis" as string]: `${selected ? 1.04 : 0.96}`,
              ["--frame-ratio" as string]: `${widthMm} / ${heightMm}`,
            }}
          >
            <span className={styles.preview} aria-hidden="true">
              <FramedPrint sizes={SIZE_GUIDE_SIZES} sizeId={size.id} alt="" />
            </span>
            <span className={styles.sizeCaption}>
              <strong>{size.id === "a4" ? "Small A4" : "Large"}</strong>
              <span>
                {size.widthCm} × {size.heightCm} cm · {formatGBP(size.pricePence)}
              </span>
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

export default function ProductShowcase() {
  const [sizeId, setSizeId] = useState<SizeId>(DEFAULT_SIZE_ID);
  const [finishId] = useState<FinishId>(DEFAULT_FINISH_ID);
  const [buying, setBuying] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [error, setError] = useState<{ source: BuySource; message: string } | null>(null);
  const heroBuy = useRef<HTMLButtonElement>(null);
  const finalBuy = useRef<HTMLButtonElement>(null);
  const closeOrder = useRef<HTMLDivElement>(null);
  const stickyBar = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const craft = useRef<HTMLElement>(null);
  const craftPin = useRef<HTMLDivElement>(null);
  const acquire = useRef<HTMLElement>(null);
  const macroStage = useRef<HTMLDivElement>(null);
  const { add } = useBag();
  const size = getSize(sizeId);
  const item = { artworkId: PRODUCT.slug, size: sizeId, finish: finishId, quantity: 1 };

  async function buyNow(source: BuySource) {
    haptic("select", true);
    setBuying(true);
    setError(null);
    try {
      await checkout([item]);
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
    addToBag() {
      setError(null);
      add(item);
    },
  };

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (prefersReducedMotion()) {
      root.style.setProperty("--act2", "1");
      root.style.setProperty("--act3", "1");
      root.style.setProperty("--act4", "1");
      root.style.setProperty("--tilt", "0");
      root.style.setProperty("--sheen", "0.2");
      return;
    }

    let heroTop = 0;
    let craftTop = 0;
    let craftHeight = 1;
    let craftPinHeight = 1;
    let acquireTop = 0;
    let lastMacro = -1;
    let lastAct2 = "";
    let lastAct3 = "";
    let lastAct4 = "";
    let lastSheen = "";
    let lastPin = "";
    let vh = window.innerHeight;
    const cacheLayout = () => {
      const y = window.scrollY;
      vh = window.innerHeight;
      if (hero.current) heroTop = hero.current.getBoundingClientRect().top + y;
      if (craft.current) {
        craftTop = craft.current.getBoundingClientRect().top + y;
        craftHeight = craft.current.offsetHeight;
      }
      if (craftPin.current) craftPinHeight = craftPin.current.offsetHeight || vh;
      if (acquire.current) acquireTop = acquire.current.getBoundingClientRect().top + y;
    };
    const paintMacro = (index: number) => {
      if (index === lastMacro) return;
      lastMacro = index;
      const stage = macroStage.current;
      if (!stage) return;
      stage.dataset.macro = String(index);
      const plates = stage.querySelectorAll<HTMLElement>("[data-active]");
      for (let i = 0; i < plates.length; i += 1) {
        plates[i].dataset.active = i === index ? "true" : "false";
      }
    };
    const paint = (y: number) => {
      if (hero.current) {
        const top = heroTop - y;
        const progress = clamp01((vh * 0.92 - top) / (vh * 0.55));
        const act2 = progress.toFixed(4);
        if (act2 !== lastAct2) {
          lastAct2 = act2;
          root.style.setProperty("--act2", act2);
        }
        const sheen = (0.12 + progress * 0.28).toFixed(3);
        if (sheen !== lastSheen) {
          lastSheen = sheen;
          root.style.setProperty("--sheen", sheen);
        }
      }
      if (craft.current) {
        const top = craft.current.getBoundingClientRect().top;
        const travel = Math.max(1, craftHeight - craftPinHeight);
        const pin = Math.max(0, Math.min(travel, -top));
        const pinText = `${pin.toFixed(2)}px`;
        if (pinText !== lastPin) {
          lastPin = pinText;
          root.style.setProperty("--craft-pin", pinText);
        }
        const progress = clamp01(-top / travel);
        const act3 = progress.toFixed(4);
        if (act3 !== lastAct3) {
          lastAct3 = act3;
          root.style.setProperty("--act3", act3);
        }
        paintMacro(Math.min(2, Math.floor(progress * 2.999)));
        if (top < vh && top + craftHeight > 0) {
          const sheen = (0.18 + Math.sin(progress * Math.PI) * 0.32).toFixed(3);
          if (sheen !== lastSheen) {
            lastSheen = sheen;
            root.style.setProperty("--sheen", sheen);
          }
        }
      }
      if (acquire.current) {
        const top = acquireTop - y;
        const progress = clamp01((vh * 0.86 - top) / (vh * 0.5));
        const act4 = progress.toFixed(4);
        if (act4 !== lastAct4) {
          lastAct4 = act4;
          root.style.setProperty("--act4", act4);
        }
      }
    };
    const onResize = () => {
      cacheLayout();
      paint(window.scrollY);
    };
    const vaultObserver = new MutationObserver(() => {
      cacheLayout();
      paint(window.scrollY);
    });
    vaultObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-vault"] });

    cacheLayout();
    paint(window.scrollY);
    const stopDrive = subscribeScrollDrive((scrollY) => {
      paint(scrollY);
    });
    const onScroll = () => paint(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("scrollend", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const layoutObserver = new ResizeObserver(onResize);
    if (hero.current) layoutObserver.observe(hero.current);
    if (craft.current) layoutObserver.observe(craft.current);
    if (acquire.current) layoutObserver.observe(acquire.current);
    const craftView = new IntersectionObserver(() => paint(window.scrollY), { threshold: [0, 0.01, 0.5, 1] });
    if (craft.current) craftView.observe(craft.current);
    return () => {
      stopDrive();
      layoutObserver.disconnect();
      craftView.disconnect();
      vaultObserver.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("scrollend", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    const heroButton = heroBuy.current;
    const close = finalBuy.current;
    const closeBlock = closeOrder.current;
    const bar = stickyBar.current;
    const footer = document.querySelector<HTMLElement>(".site-footer");
    if (!heroButton || !close || !closeBlock || !bar) return;

    let heroGone = false;
    let footerNear = false;
    let lastSticky: boolean | null = null;
    let vh = window.innerHeight;
    let barHeight = bar.offsetHeight;
    let heroTop = 0;
    let heroBottom = 0;
    let footerTop = Number.POSITIVE_INFINITY;
    const closeTops: number[] = [];
    const closeBottoms: number[] = [];
    const cacheSticky = () => {
      const y = window.scrollY;
      vh = window.innerHeight;
      barHeight = bar.offsetHeight;
      const heroBox = heroButton.getBoundingClientRect();
      heroTop = heroBox.top + y;
      heroBottom = heroBox.bottom + y;
      closeTops.length = 0;
      closeBottoms.length = 0;
      const nodes = closeBlock.querySelectorAll<HTMLElement>(
        "[data-testid='final-size-a4'], [data-testid='final-size-50x70'], [data-testid='buy-now-final'], [data-testid='add-to-bag-final']",
      );
      for (let i = 0; i < nodes.length; i += 1) {
        const box = nodes[i].getBoundingClientRect();
        closeTops.push(box.top + y);
        closeBottoms.push(box.bottom + y);
      }
      if (footer) footerTop = footer.getBoundingClientRect().top + y;
    };
    const closeControlsNeedClearance = (_scrollY: number) => {
      const barTop = vh - barHeight;
      const hideLine = barTop - 56;
      const nodes = closeBlock.querySelectorAll<HTMLElement>(
        "[data-testid='final-size-a4'], [data-testid='final-size-50x70'], [data-testid='buy-now-final'], [data-testid='add-to-bag-final']",
      );
      for (let i = 0; i < nodes.length; i += 1) {
        const box = nodes[i].getBoundingClientRect();
        const visible = box.top + box.height > 0 && box.top < vh;
        if (visible && box.top + box.height > hideLine && box.top < vh) return true;
      }
      return false;
    };
    const applySticky = (scrollY = window.scrollY) => {
      const heroBox = heroButton.getBoundingClientRect();
      heroGone = heroBox.top + heroBox.height < 0 || heroBox.top > vh;
      footerNear = footer ? footer.getBoundingClientRect().top < vh : false;
      const vaultScrubbing = document.documentElement.dataset.vault === "scrub";
      const next = !vaultScrubbing && heroGone && !footerNear && !closeControlsNeedClearance(scrollY);
      bar.dataset.visible = next ? "true" : "false";
      bar.setAttribute("aria-hidden", next ? "false" : "true");
      if (lastSticky !== next) {
        lastSticky = next;
        setSticky(next);
      }
    };
    cacheSticky();
    const vaultObserver = new MutationObserver(() => {
      cacheSticky();
      applySticky();
    });
    vaultObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-vault"] });
    const stickyLayout = new ResizeObserver(() => {
      cacheSticky();
      applySticky();
    });
    stickyLayout.observe(heroButton);
    stickyLayout.observe(closeBlock);
    stickyLayout.observe(document.body);
    const closeView = new IntersectionObserver(() => applySticky(window.scrollY), { threshold: [0, 0.01, 0.25, 0.5, 1] });
    closeView.observe(closeBlock);
    const stopDrive = subscribeScrollDrive((scrollY) => {
      applySticky(scrollY);
    });
    const onScroll = () => applySticky(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("scrollend", onScroll, { passive: true });
    const onResize = () => {
      cacheSticky();
      applySticky();
    };
    window.addEventListener("resize", onResize);
    applySticky();
    return () => {
      stopDrive();
      vaultObserver.disconnect();
      stickyLayout.disconnect();
      closeView.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("scrollend", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <VaultOpening>
      <HeroPreload sizes={HERO_SIZES} />
      <div className={styles.spotlight} aria-hidden="true" />
      <section
        id="product"
        ref={hero}
        className={styles.hero}
        aria-labelledby="print-title"
        data-testid="product-hero"
        data-act="2"
      >
        <div className={styles.scene}>
          <div className={styles.stage}>
            <div className={`hero-print ${styles.print}`} data-testid="hero-print" data-size={sizeId} data-finish={finishId}>
              <span className={styles.specular} aria-hidden="true" />
              <FramedPrint sizes={HERO_SIZES} priority sizeId={sizeId} finishId={finishId} />
              <ArtworkViewer />
            </div>
          </div>
        </div>
        <div className={`buy-dock ${styles.order}`} data-testid="buy-dock">
          <p className="kicker">Framed archival print</p>
          <h1 id="print-title">
            <span className={styles.mask}>
              <span>Millionaire</span>
            </span>{" "}
            <span className={styles.mask}>
              <em>Loading</em>
            </span>
          </h1>
          <PurchaseControls {...controls} buyRef={heroBuy} error={error?.source === "hero" ? error.message : undefined} />
        </div>
      </section>

      <section id="craft" ref={craft} className={styles.craft} aria-labelledby="craft-title" data-act="3">
        <div className={styles.craftPin} ref={craftPin}>
          <p className="kicker">The object</p>
          <h2 id="craft-title">Made to hang</h2>
          <div className={styles.macroStage} data-macro="0" ref={macroStage}>
            <div className={styles.macroPrint}>
              <FramedPrint sizes={HERO_SIZES} sizeId={sizeId} finishId={finishId} alt="" />
            </div>
            <div className={styles.macroPlates} data-testid="details-specs">
              {MACROS.map((item, index) => (
                <figure key={item.id} className={styles.macroPlate} data-active={index === 0 ? "true" : "false"}>
                  <img src={item.src} alt="" width={1400} height={1400} />
                  <figcaption>{item.callout}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section
        id="size-guide"
        ref={acquire}
        className={styles.guide}
        data-testid="checkout-beat"
        aria-labelledby="size-title"
        data-act="4"
      >
        <p className="kicker">True scale</p>
        <h2 id="size-title">Two sizes</h2>
        <p className={styles.measure} data-testid="size-guide-copy">
          <span>21 × 30 cm & 50 × 70 cm</span>
          <span>20 mm matte-black frame</span>
        </p>
        <SizeComparison sizeId={sizeId} onSelect={controls.onSelect} buying={buying} />
      </section>

      <section className={styles.close} data-testid="closing-cta" aria-labelledby="close-title">
        <div className={styles.order} ref={closeOrder}>
          <p className="kicker">{PRODUCT.name}</p>
          <h2 id="close-title">Collect the print</h2>
          <PurchaseControls {...controls} buyRef={finalBuy} final error={error?.source === "final" ? error.message : undefined} />
        </div>
      </section>

      <div
        ref={stickyBar}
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
          className={`cta ${styles.press}`}
          data-testid="buy-now-sticky"
          data-busy={buying ? "true" : "false"}
          disabled={buying}
          onClick={() => buyNow("sticky")}
        >
          <span className={styles.buyCopy}>{controls.buyLabel}</span>
          <span className={styles.spinner} aria-hidden="true" />
        </button>
        {error?.source === "sticky" && <p role="alert" className="alert">{error.message}</p>}
      </div>
    </VaultOpening>
  );
}
