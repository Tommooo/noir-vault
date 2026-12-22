"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Minus, Plus, X } from "lucide-react";
import Image from "next/image";
import { Line, product, gbp, checkout } from "./catalog";
export default function LuxuryCartDrawer({
  open,
  close,
  lines,
  update,
}: {
  open: boolean;
  close: () => void;
  lines: Line[];
  update: (v: Line[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion(),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  const [seenOpen, setSeenOpen] = useState(open);
  if (open !== seenOpen) {
    setSeenOpen(open);
    if (open) report("");
  }
  useEffect(() => {
    if (open) {
      dialog.current!.showModal();
    }
    if (!open && dialog.current?.open) {
      if (reduce) dialog.current.close();
      else {
        const timer = window.setTimeout(() => dialog.current?.close(), 900);
        return () => window.clearTimeout(timer);
      }
    }
  }, [open, reduce]);
  useEffect(() => {
    if (!open) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    }
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [open, close]);
  const total = lines.reduce(
    (n, l) => n + product(l).format.price * l.quantity,
    0,
  );
  const threshold = Number(process.env.NEXT_PUBLIC_FREE_UK_GBP || 80);
  function change(line: Line, delta: number) {
    update(
      lines
        .map((l) => (l === line ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Shopping bag"
      data-lenis-prevent
      className="drawer"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) close();
      }}
    >
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: open ? "0%" : "100%" }}
        transition={
          reduce
            ? { duration: 0 }
            : { type: "spring", stiffness: 320, damping: 36 }
        }
        onAnimationComplete={() => {
          if (!open) dialog.current?.close();
        }}
      >
        <div className="caption">
          <h2>Your bag</h2>
          <button disabled={busy} onClick={close} aria-label="Close bag">
            <X />
          </button>
        </div>
        <p>
          {total >= threshold
            ? "Free UK courier included"
            : gbp(threshold - total) + " to free UK courier"}
        </p>
        <progress
          aria-label="Free UK courier"
          value={Math.min(total, threshold)}
          max={threshold}
        />
        <div className="items">
          {!lines.length && <p>Your bag is empty.</p>}
          {lines.map((l) => {
            const { art, format } = product(l);
            return (
              <article key={art.id + l.size}>
                <Image src={art.src} width={74} height={111} alt="" />
                <div>
                  {art.title}
                  <p>
                    {format.w} × {format.h} cm
                  </p>
                  <div className="qty">
                    <button
                      aria-label={"Decrease " + art.title}
                      disabled={busy}
                      onClick={() => change(l, -1)}
                    >
                      <Minus size={15} />
                    </button>
                    {l.quantity}
                    <button
                      disabled={busy || l.quantity >= 99}
                      aria-label={"Increase " + art.title}
                      onClick={() => change(l, 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
                <div>
                  {gbp(format.price * l.quantity)}
                  <button
                    disabled={busy}
                    aria-label={"Remove " + art.title}
                    onClick={() => change(l, -l.quantity)}
                  >
                    <X size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        <p className="caption" aria-live="polite">
          Subtotal <strong>{gbp(total)}</strong>
        </p>
        {error && <p role="alert">{error}</p>}
        <button
          className="cta label"
          disabled={!total || busy}
          onClick={async () => {
            wait(true);
            report("");
            try {
              await checkout(lines);
            } catch (cause) {
              report(
                cause instanceof Error && cause.message
                  ? cause.message
                  : "Checkout unavailable. Your bag is saved. Please retry.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          {busy ? "Connecting…" : "Checkout with Stripe"}
        </button>
      </motion.div>
    </dialog>
  );
}
