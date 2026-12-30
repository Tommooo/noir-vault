import Link from "next/link";
import { CONTACT_EMAIL, HELP_LINKS, LEGAL_LINKS } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav aria-label="Help and ideas">
        {HELP_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Store information">
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
        <Link href="/contact">Contact</Link>
      </nav>
      <p>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        <br />
        Framed to order in the UK. Payments by Stripe.
        <br />© {new Date().getFullYear()} Noir Vault
      </p>
      <p className="sign cut" aria-hidden="true">
        Noir Vault
      </p>
    </footer>
  );
}
