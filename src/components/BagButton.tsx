"use client";

import { useEffect, useRef } from "react";
import { useBag } from "@/components/BagProvider";

export default function BagButton() {
  const { count, opening, setOpen } = useBag();
  const badge = useRef<HTMLSpanElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const before = useRef(count);

  // When the drawer closes on a fuller bag, one drop of gold falls into the count.
  useEffect(() => {
    if (opening) return;
    const fuller = count > before.current;
    before.current = count;
    if (!fuller || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    drop.current?.animate(
      [
        { opacity: 1, transform: "translateY(-46px) scale(0.7, 1)" },
        { opacity: 1, transform: "translateY(-6px) scale(0.6, 1.35)", offset: 0.9, easing: "cubic-bezier(0.55, 0, 1, 0.6)" },
        { opacity: 0, transform: "translateY(0) scale(1.5, 0.3)" },
      ],
      { duration: 460, easing: "cubic-bezier(0.55, 0, 1, 0.6)" },
    );
    badge.current?.animate(
      [{ transform: "none" }, { transform: "scale(1.28, 0.82)", offset: 0.25 }, { transform: "scale(0.94, 1.08)", offset: 0.6 }, { transform: "none" }],
      { duration: 420, delay: 430, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
  }, [opening, count]);

  return (
    <button
      type="button"
      className="bag-btn"
      data-testid="bag-open"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      aria-label={count > 0 ? `Bag, ${count} ${count === 1 ? "item" : "items"}` : "Bag"}
    >
      Bag
      {count > 0 && (
        <span className="bag-count" ref={badge}>
          {count}
          <span className="bag-drop" ref={drop} aria-hidden="true" />
        </span>
      )}
    </button>
  );
}
