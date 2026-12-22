export const editions = [
  [
    "millionaire-loading",
    "Millionaire Loading",
    "Gold leaf across the eyes of a marble portrait",
  ],
  ["silent-leverage", "Silent Leverage", "Black chess king balanced on gold"],
  [
    "compounding-hours",
    "Compounding Hours",
    "Gold dust falling through an hourglass",
  ],
  ["london-desk", "London Desk — 05:30", "London skyline at sunrise"],
  [
    "asymmetric-risk",
    "Asymmetric Risk",
    "A tightrope walker against a gold eclipse",
  ],
  ["zero-excuses", "Zero Excuses", "A rearing black horse with a golden mane"],
].map(([id, title, alt], i) => ({
  id,
  title,
  alt,
  no: String(i + 1).padStart(2, "0"),
  src: "/images/art/" + id + ".png",
}));
export const sizes = [
  { id: "A2", w: 42, h: 59.4, price: 139 },
  { id: "50x70", w: 50, h: 70, price: 169 },
  { id: "A1", w: 59.4, h: 84.1, price: 199 },
  { id: "60x90", w: 60, h: 90, price: 219 },
  { id: "70x100", w: 70, h: 100, price: 249 },
];
export type Line = { artworkId: string; size: string; quantity: number };
export function product(item: Line) {
  return {
    art: editions.find((a) => a.id === item.artworkId)!,
    format: sizes.find((s) => s.id === item.size)!,
  };
}
export function restore(raw: string | null): Line[] {
  const lines: Line[] = JSON.parse(raw || "[]");
  if (!Array.isArray(lines) || lines.length > 30) return [];
  const keys = new Set();
  return lines
    .filter((l) => {
      if (
        !l ||
        !Number.isInteger(l.quantity) ||
        l.quantity < 1 ||
        l.quantity > 99
      )
        return false;
      const { art, format } = product(l);
      const k = l.artworkId + l.size;
      if (!art || !format || keys.has(k)) return false;
      keys.add(k);
      return true;
    })
    .map(({ artworkId, size, quantity }) => ({ artworkId, size, quantity }));
}
export const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
export async function checkout(items: Line[]) {
  const response = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await response.json().catch(() => null)) as
    | { url?: string; error?: string }
    | null;
  if (!response.ok || !data?.url) {
    throw Error(
      data?.error ||
        "Checkout unavailable. Your bag is saved. Please retry.",
    );
  }
  const url = new URL(data.url);
  if (url.origin !== "https://checkout.stripe.com") {
    throw Error("Checkout unavailable. Your bag is saved. Please retry.");
  }
  window.location.assign(url.href);
}
