"use client";

import { useBag } from "@/components/BagProvider";

export default function BagButton() {
  const { count, setOpen } = useBag();
  return (
    <button type="button" className="bag-btn" data-testid="bag-open" onClick={() => setOpen(true)}>
      Bag{count > 0 ? <span>{count}</span> : null}
    </button>
  );
}
