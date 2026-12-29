"use client";

import { useBag } from "@/components/BagProvider";
import CartDrawer from "@/components/CartDrawer";

export default function BagChrome() {
  const { open } = useBag();
  if (!open) return null;
  return <CartDrawer />;
}
