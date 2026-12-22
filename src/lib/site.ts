export const SITE_NAME = "Noir Vault";
export const SITE_TITLE = "Noir Vault — Millionaire Loading";
export const SITE_DESCRIPTION =
  "Millionaire Loading, a framed archival print in 20mm matte black wood. Small A4 £59 or Large 50 × 70 cm £169, with free UK delivery.";
export const CONTACT_EMAIL = "tmburningham-nbqnxx@mail.grokbot.com";
export const FROM_PRICE_LABEL = "From £59";

export function siteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return "http://localhost:3000";
}

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/returns", label: "Returns" },
  { href: "/shipping", label: "Shipping" },
] as const;
