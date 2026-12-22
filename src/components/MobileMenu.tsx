"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LEGAL_LINKS } from "@/lib/site";

const PRIMARY_LINKS = [
  { href: "/#editions", label: "Editions" },
  { href: "/#framing", label: "Framing" },
  { href: "/delivery", label: "Delivery" },
] as const;

export default function MobileMenu() {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname]);

  function close() {
    if (menu.current) menu.current.open = false;
  }

  return (
    <details className="mobile-menu mobile-only" ref={menu}>
      <summary className="menu-btn" data-testid="mobile-menu-btn">
        Menu
      </summary>
      <nav className="mobile-nav" id="mobile-nav" data-testid="mobile-nav" aria-label="Mobile">
        {PRIMARY_LINKS.map((link) => (
          <Link key={link.href} href={link.href} onClick={close}>
            {link.label}
          </Link>
        ))}
        {LEGAL_LINKS.filter((link) => link.href !== "/delivery").map((link) => (
          <Link key={link.href} href={link.href} onClick={close}>
            {link.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
