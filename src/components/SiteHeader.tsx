"use client";

import Link from "next/link";
import { useBag } from "@/components/BagProvider";

export default function SiteHeader() {
  const { count, setOpen } = useBag();
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        Noir Vault
      </Link>
      <nav>
        <Link href="/#editions">Collection</Link>
        <Link href="/editions/millionaire-loading">Editions</Link>
        <Link href="/#craft">Craft</Link>
      </nav>
      <button type="button" className="bag-btn" data-testid="bag-open" onClick={() => setOpen(true)}>
        Bag <span>{count}</span>
      </button>
    </header>
  );
}
