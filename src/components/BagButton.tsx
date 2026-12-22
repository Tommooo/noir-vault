"use client";

import { useBag } from "@/components/BagProvider";

export default function BagButton() {
  const { count, setOpen } = useBag();
  return (
    <button type="button" className="bag-btn" data-testid="bag-open" onClick={() => setOpen(true)} aria-label="Bag">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path
          d="M7 8V7a5 5 0 0 1 10 0v1h2.2a1 1 0 0 1 1 1.1l-1.1 11A2 2 0 0 1 17.1 22H6.9a2 2 0 0 1-2-1.9L3.8 9.1A1 1 0 0 1 4.8 8H7Zm2 0h6V7a3 3 0 0 0-6 0v1Z"
          fill="currentColor"
        />
      </svg>
      {count > 0 ? <span>{count}</span> : null}
    </button>
  );
}
