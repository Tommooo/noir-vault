export const SITE_NAME = "Noir Vault";
export const SITE_TITLE = "Full Disclosure, X-ray vault art print, framed — Noir Vault";
export const SITE_DESCRIPTION =
  "A locked vault, drawn like an airport X-ray: rolls of cash, gold bars, a passport and a watch. Framed in black wood. Small A4 £59, Large 50 × 70 cm £169, free UK mainland delivery.";
export const PROVENANCE = "Framed to order in the UK. Free tracked UK mainland delivery.";
export const DELIVERY_DAYS = { min: 3, max: 5 } as const;
export const DELIVERY_TIME = `${DELIVERY_DAYS.min}–${DELIVERY_DAYS.max} working days`;
/** UK law gives online buyers 14 days from delivery to change their mind. Set sizes don't count as made to measure. */
export const RETURN_DAYS = 14;
/**
 * Who the buyer is dealing with. UK law wants both shown before the shop sells. They appear once set.
 * They live in the host's settings, not here, because this code is public and an address may be a home.
 */
export const SELLER = {
  name: process.env.SELLER_NAME?.trim() ?? "",
  address: process.env.SELLER_ADDRESS?.trim() ?? "",
};
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "hello@noirvault.uk";
export const FROM_PRICE_LABEL = "From £59";
export const OLD_SITE_URL = "https://noir-vault-cemc.onrender.com";

/** The shop's one true address. Setting NEXT_PUBLIC_SITE_URL to a real domain moves everything over to it. */
export function shopAddress(setting: string | undefined) {
  try {
    const { protocol, hostname, origin } = new URL(setting?.trim() ?? "");
    if (protocol === "https:" && !hostname.endsWith(".onrender.com") && hostname !== "localhost") return origin;
  } catch {
    // Not set, or not an address.
  }
  return OLD_SITE_URL;
}

export const CANONICAL_SITE_URL = shopAddress(process.env.NEXT_PUBLIC_SITE_URL);

export function siteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return "http://localhost:3000";
}

/** Render preview builds must stay out of search. The live service and any custom domain stay in. */
export function isSearchIndexable(origin = siteUrl()) {
  const { hostname } = new URL(origin);
  if (hostname === new URL(OLD_SITE_URL).hostname) return CANONICAL_SITE_URL === OLD_SITE_URL;
  return hostname !== "localhost" && !hostname.endsWith(".onrender.com");
}

export function canonicalUrl(path: string) {
  if (!path || path === "/") return `${CANONICAL_SITE_URL}/`;
  return `${CANONICAL_SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export const HELP_LINKS = [
  { href: "/wall", label: "Try it on your wall" },
  { href: "/hanging", label: "How to hang it" },
  { href: "/what-size-art-above-a-sofa", label: "Size guide" },
  { href: "/gifts", label: "Gifts" },
  { href: "/office", label: "Offices" },
  { href: "/wallpaper", label: "Free wallpaper" },
  { href: "/orders", label: "Track an order" },
] as const;

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/returns", label: "Returns" },
  { href: "/shipping", label: "Shipping" },
] as const;
