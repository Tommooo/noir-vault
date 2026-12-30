import type { Metadata } from "next";
import Link from "next/link";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className={styles.lost}>
      <picture>
        <source type="image/avif" srcSet="/images/liquid/lost.avif" />
        <img src="/images/liquid/lost.webp" width={1200} height={1474} alt="A melting gold bar stamped 404" />
      </picture>
      <div>
        <h1>This page melted</h1>
        <p>The link is old, or there’s a typo in the address.</p>
        <Link className="cta" href="/">
          See Liquid Assets
        </Link>
      </div>
    </main>
  );
}
