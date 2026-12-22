export const SITE_NAME = "Noir Vault";
export const SITE_TITLE = "Noir Vault — Framed photographic prints, made in the UK";
export const SITE_DESCRIPTION =
  "Photographic prints, framed to order in the UK in a 20 mm matte-black wood frame. Six editions, from £89, with free UK delivery.";
export const CONTACT_EMAIL = "tmburningham-nbqnxx@mail.grokbot.com";
export const FROM_PRICE_LABEL = "From £89";

export function siteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return "http://localhost:3000";
}

export const LEGAL_LINKS = [
  { href: "/delivery", label: "Delivery" },
  { href: "/returns", label: "Returns" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/contact", label: "Contact" },
] as const;
