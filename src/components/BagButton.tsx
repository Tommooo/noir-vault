"use client";

import { useBag } from "@/components/BagProvider";

export function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M4.5 7.5h15l1 13a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" />
      <path d="M8.5 10V6a3.5 3.5 0 0 1 7 0v4" strokeLinecap="round" />
    </svg>
  );
}

export default function BagButton() {
  const { count, setOpen } = useBag();
  return (
    <button
      type="button"
      className="bag-btn"
      data-testid="bag-open"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      aria-label={count > 0 ? `Bag, ${count} items` : "Bag"}
    >
      <BagIcon />
      <span className="bag-label">Bag</span>
      {count > 0 && <span className="bag-count">{count}</span>}
    </button>
  );
}
