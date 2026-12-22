import Link from "next/link";
import { Fragment } from "react";
import { LEGAL_LINKS } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>© Noir Vault</p>
      <nav aria-label="Store information">
        {LEGAL_LINKS.map((link, index) => (
          <Fragment key={link.href}>
            {index > 0 && <span aria-hidden="true">·</span>}
            <Link href={link.href}>{link.label}</Link>
          </Fragment>
        ))}
      </nav>
    </footer>
  );
}
