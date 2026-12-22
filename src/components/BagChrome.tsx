"use client";

import dynamic from "next/dynamic";
import { useBag } from "@/components/BagProvider";

const CartDrawer = dynamic(() => import("@/components/CartDrawer"), { ssr: false });

export default function BagChrome() {
  const { open } = useBag();
  if (!open) return null;
  return <CartDrawer />;
}
