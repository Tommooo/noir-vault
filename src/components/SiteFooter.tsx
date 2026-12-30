import Link from "next/link";
import { HELP_LINKS, LEGAL_LINKS } from "@/lib/site";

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
      <p>© Noir Vault</p>
      <nav aria-label="Store information">
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
        <Link href="/contact">Contact</Link>
      </nav>
    </footer>
  );
}
