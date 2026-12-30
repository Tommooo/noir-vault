"use client";

import { useEffect, useRef } from "react";
import { useBag } from "@/components/BagProvider";

export default function BagButton() {
  const { count, opening, setOpen } = useBag();
  const badge = useRef<HTMLSpanElement>(null);
  const before = useRef(count);

  // When the drawer closes on a fuller bag, the count gives a small bounce.
  useEffect(() => {
    if (opening) return;
    const fuller = count > before.current;
    before.current = count;
    if (!fuller || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    badge.current?.animate(
      [{ transform: "none" }, { transform: "scale(1.28, 0.82)", offset: 0.25 }, { transform: "scale(0.94, 1.08)", offset: 0.6 }, { transform: "none" }],
      { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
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
        </span>
      )}
    </button>
  );
}
