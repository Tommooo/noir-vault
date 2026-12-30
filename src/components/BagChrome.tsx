"use client";

import { useBag } from "@/components/BagProvider";
import CartDrawer from "@/components/CartDrawer";

export default function BagChrome() {
  const { opening } = useBag();
  if (!opening) return null;
  return <CartDrawer key={opening} />;
}
