export const SITE_NAME = "Noir Vault";
export const SITE_TITLE = "Noir Vault — Collection 01 · six studies";
export const SITE_DESCRIPTION =
  "Six framed photographic studies in black and gold. Hand-framed in the UK. From £89. Explore scale and light in the wall studio.";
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
