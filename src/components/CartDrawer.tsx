"use client";

import { useEffect, useState } from "react";
import { artworkSrc, getArtwork } from "@/lib/artworks";
import { lineKey, type BagLine } from "@/lib/bag";
import { getFinish } from "@/lib/finishes";
import { formatGBP } from "@/lib/pricing";
import { getSize } from "@/lib/sizes";
import { checkout, stripeStatus } from "@/lib/client-checkout";
import { useBag } from "@/components/BagProvider";

export default function CartDrawer() {
  const { open, setOpen, lines, update } = useBag();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modeNote, setModeNote] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void stripeStatus().then((status) => {
      if (cancelled || !status) return;
      setModeNote(status.message);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const goods = lines.reduce((sum, line) => sum + getSize(line.size).pricePence * line.quantity, 0);

  function change(target: BagLine, delta: number) {
    update(
      lines
        .map((line) =>
          lineKey(line) === lineKey(target) ? { ...line, quantity: line.quantity + delta } : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  if (!open) return null;

  return (
    <div className="drawer-root" data-testid="bag-drawer">
      <button type="button" className="drawer-backdrop" aria-label="Close bag" onClick={() => setOpen(false)} />
      <aside className="drawer" role="dialog" aria-label="Shopping bag">
        <div className="drawer-head">
          <h2>Bag</h2>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
        <p className="muted">
          {goods >= 8000 ? "Free UK tracked courier included." : "UK courier is free over £80."}
        </p>
        <div className="drawer-lines">
          {lines.length === 0 && <p>Your bag is empty.</p>}
          {lines.map((line) => {
            const artwork = getArtwork(line.artworkId);
            const size = getSize(line.size);
            const finish = getFinish(line.finish);
            if (!artwork) return null;
            return (
              <article key={lineKey(line)} data-testid={`bag-line-${line.artworkId}-${line.size}-${line.finish}`}>
                <img
                  className={artwork.orientation === "landscape" ? "thumb-landscape" : undefined}
                  src={artworkSrc(artwork.slug, "sm")}
                  alt=""
                  width={artwork.orientation === "landscape" ? 108 : 72}
                  height={artwork.orientation === "landscape" ? 82 : 108}
                />
                <div>
                  <strong>{artwork.name}</strong>
                  <p>
                    {size.label} · {finish.label}
                  </p>
                  <div className="qty">
                    <button type="button" aria-label={`Decrease ${artwork.name}`} onClick={() => change(line, -1)}>
                      −
                    </button>
                    <span>{line.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${artwork.name}`}
                      disabled={line.quantity >= 99}
                      onClick={() => change(line, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="line-price">
                  {formatGBP(size.pricePence * line.quantity)}
                  <button type="button" aria-label={`Remove ${artwork.name}`} onClick={() => change(line, -line.quantity)}>
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        <p className="subtotal">
          Subtotal <strong>{formatGBP(goods)}</strong>
        </p>
        {modeNote && <p className="muted">{modeNote}</p>}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className="cta"
          data-testid="checkout-btn"
          disabled={!goods || busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await checkout(lines);
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : "Checkout unavailable. Your bag is saved. Please retry.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Connecting…" : "Checkout with Stripe"}
        </button>
      </aside>
    </div>
  );
}
