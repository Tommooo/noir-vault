"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import BagButton from "@/components/BagButton";

function goToPrint(event: MouseEvent<HTMLAnchorElement>) {
  if (window.location.pathname !== "/") return;
  const opening = document.getElementById("vault-opening");
  const heading = document.getElementById("print-title");
  if (!opening || !heading) return;
  event.preventDefault();
  const distance = Math.max(0, opening.clientHeight - window.innerHeight);
  const top = opening.getBoundingClientRect().top + window.scrollY + distance;
  window.scrollTo({ top, behavior: "instant" });
  heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
  const header = document.querySelector<HTMLElement>(".site-header");
  const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
  const headingTop = heading.getBoundingClientRect().top;
  if (headingTop < headerBottom + 8) {
    window.scrollTo({ top: window.scrollY + headingTop - headerBottom - 12, behavior: "instant" });
    heading.focus({ preventScroll: true });
  }
  history.replaceState(null, "", "/#product");
}

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        NOIR VAULT
      </Link>
      <nav aria-label="Product">
        <Link href="/#product" data-testid="view-print" onClick={goToPrint}>
          View print · from £59
        </Link>
        <Link href="/#craft">Details</Link>
        <Link href="/#size-guide">Sizes</Link>
      </nav>
      <BagButton />
    </header>
  );
}
