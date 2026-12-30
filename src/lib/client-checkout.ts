import type { BagLine } from "@/lib/bag";
import { visitSource } from "@/lib/steps";

export const STRIPE_CHECKOUT = "https://checkout.stripe.com";

export async function checkout(items: BagLine[]) {
  const response = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: items.map(({ artworkId, size, finish, quantity }) => ({
        artworkId,
        size,
        finish,
        quantity,
      })),
      from: visitSource(),
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await response.json().catch(() => null)) as
    | { url?: string; error?: string }
    | null;
  if (!response.ok || !data?.url) {
    throw Error(data?.error || "Checkout unavailable. Your bag is saved. Please retry.");
  }
  const url = new URL(data.url);
  if (url.origin !== STRIPE_CHECKOUT) {
    throw Error("Checkout unavailable. Your bag is saved. Please retry.");
  }
  window.location.assign(url.href);
}

export async function stripeStatus() {
  const response = await fetch("/api/checkout");
  return (await response.json().catch(() => null)) as
    | { configured: boolean; mode: "unset" | "test" | "live"; message: string }
    | null;
}
