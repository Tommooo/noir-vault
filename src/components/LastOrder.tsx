"use client";

import { useSyncExternalStore } from "react";
import { nextOccasion } from "@/lib/occasions";

const never = () => () => {};

/** "For Valentine’s Day, order by Wed 3 Feb." Worked out from the visitor's own date, so it never goes stale. */
export default function LastOrder() {
  const line = useSyncExternalStore(
    never,
    () => {
      const next = nextOccasion(new Date());
      return next ? `For ${next.name}, order by ${next.orderBy}.` : "";
    },
    () => "",
  );
  return <span data-testid="last-order">{line}</span>;
}
