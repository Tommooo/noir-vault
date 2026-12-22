import Link from "next/link";
import { LEGAL_LINKS } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <p>Noir Vault · London</p>
        <p>Collection 01 · six studies · Hand-framed in the UK</p>
      </div>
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
