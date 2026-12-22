"use client";

import Link from "next/link";
import { useState } from "react";
import { useBag } from "@/components/BagProvider";
import { LEGAL_LINKS } from "@/lib/site";

const PRIMARY_LINKS = [
  { href: "/#editions", label: "Collection" },
  { href: "/editions/millionaire-loading", label: "Editions" },
  { href: "/#craft", label: "Craft" },
] as const;

export default function SiteHeader() {
  const { count, setOpen } = useBag();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header">
      <Link className="brand" href="/" onClick={() => setMenuOpen(false)}>
        Noir Vault
      </Link>
      <nav className="desktop-nav" aria-label="Primary">
        {PRIMARY_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="header-actions">
        <button
          type="button"
          className="menu-btn mobile-only"
          data-testid="mobile-menu-btn"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          onClick={() => setMenuOpen((value) => !value)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
        <button type="button" className="bag-btn" data-testid="bag-open" onClick={() => setOpen(true)}>
          Bag <span>{count}</span>
        </button>
      </div>
      {menuOpen && (
        <nav className="mobile-nav" id="mobile-nav" data-testid="mobile-nav" aria-label="Mobile">
          {PRIMARY_LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>
              {link.label}
            </Link>
          ))}
          {LEGAL_LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
