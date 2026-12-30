"use client";

import { useEffect, useRef, useState } from "react";
import { artworkSrc, getArtwork } from "@/lib/artworks";
import { lineKey, type BagLine } from "@/lib/bag";
import { getFinish } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { PROVENANCE } from "@/lib/site";
import { formatDimensions, getSize, MAX_QTY } from "@/lib/sizes";
import { checkout, stripeStatus } from "@/lib/client-checkout";
import { noteStep } from "@/lib/steps";
import { useBag } from "@/components/BagProvider";
import styles from "./CartDrawer.module.css";

export default function CartDrawer() {
  const { setOpen, lines, update } = useBag();
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modeNote, setModeNote] = useState("");

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    let cancelled = false;
    void stripeStatus()
      .then((status) => {
        if (cancelled || !status || status.mode === "live") return;
        setModeNote(
          status.mode === "test"
            ? "Stripe test mode. No payment will be taken."
            : "Stripe checkout is currently unavailable.",
        );
      })
      .catch(() => {
        // The checkout request can still succeed if this optional status check fails.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const goods = lines.reduce((sum, line) => sum + getSize(line.size).pricePence * line.quantity, 0);

  function change(target: BagLine, delta: number) {
    setError("");
    update(
      lines
        .map((line) =>
          lineKey(line) === lineKey(target) ? { ...line, quantity: line.quantity + delta } : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  async function startCheckout() {
    setBusy(true);
    setError("");
    noteStep("buy", lines[0]?.size);
    try {
      await checkout(lines);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout unavailable. Your bag is saved. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  async function close() {
    const node = dialog.current;
    // Leaves the way it came in. Escape skips this and closes at once.
    if (node && panel.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const away = getComputedStyle(panel.current).getPropertyValue("--away");
      node.dataset.closing = "true";
      await panel.current
        .animate({ transform: away }, { duration: 240, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" })
        .finished.catch(() => {});
    }
    node?.close();
  }

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-testid="bag-drawer"
      aria-label="Shopping bag"
      onClose={(event) => {
        if (event.currentTarget.isConnected && !event.currentTarget.open) setOpen(false);
      }}
    >
      <div className={styles.panel} ref={panel}>
        <div className={styles.header}>
          <h2>Bag</h2>
          <button type="button" aria-label="Close" onClick={close}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m5 5 14 14M19 5 5 19" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        </div>

        {lines.map((line) => {
          const artwork = getArtwork(line.artworkId);
          const size = getSize(line.size);
          const finish = getFinish(line.finish);
          if (!artwork) return null;
          return (
            <article
              key={lineKey(line)}
              aria-label={`${artwork.name}, ${size.label}`}
              data-testid={`bag-line-${line.artworkId}-${line.size}-${line.finish}`}
              className={styles.line}
            >
              <img src={artworkSrc(artwork.slug, "sm")} alt="" width={80} height={112} />
              <div className={styles.row}>
                <strong>{artwork.name}</strong>
                <span>{formatGBP(size.pricePence * line.quantity)}</span>
              </div>
              <p>
                {size.name.replace(" · ", " ")}, {formatDimensions(size, artwork.orientation)}
                <br />
                {finish.label}
              </p>
              <div className={styles.row}>
                <div className={styles.qty}>
                  <button
                    type="button"
                    aria-label={`Decrease ${artwork.name}`}
                    disabled={busy}
                    onClick={() => change(line, -1)}
                  >
                    −
                  </button>
                  <span>{line.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Increase ${artwork.name}`}
                    disabled={busy || line.quantity >= MAX_QTY}
                    onClick={() => change(line, 1)}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={`Remove ${artwork.name}`}
                  disabled={busy}
                  onClick={() => change(line, -line.quantity)}
                >
                  Remove
                </button>
              </div>
            </article>
          );
        })}

        {lines.length === 0 ? (
          <div className={styles.empty}>
            <p role="status">Nothing taken yet.</p>
            <button type="button" className="cta" onClick={close}>
              Continue shopping
            </button>
          </div>
        ) : (
          <div className={styles.summary}>
            <div className={styles.row} aria-live="polite" aria-atomic="true">
              Subtotal <strong>{formatGBP(goods)}</strong>
            </div>
            <p>{PROVENANCE}</p>
            {error ? <p role="alert" className="alert">{error}</p> : modeNote && <p>{modeNote}</p>}
            <button type="button" className="cta" data-testid="checkout-btn" disabled={busy} onClick={startCheckout}>
              {busy ? "Connecting…" : "Checkout with Stripe"}
            </button>
          </div>
        )}
      </div>
      <button type="button" tabIndex={-1} className={styles.backdrop} aria-label="Close bag" onClick={close} />
    </dialog>
  );
}
