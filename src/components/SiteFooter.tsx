import Link from "next/link";
import { LEGAL_LINKS } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="site-footer" data-phase>
      <p>© Noir Vault</p>
      <nav aria-label="Store information">
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
