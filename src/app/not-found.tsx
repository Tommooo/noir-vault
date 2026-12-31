import type { Metadata } from "next";
import Link from "next/link";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className={styles.lost}>
      <div>
        <h1>Page not found</h1>
        <p>The link may be old, or there’s a typo in the address.</p>
        <Link className="cta" href="/">
          Back to the shop
        </Link>
      </div>
    </main>
  );
}
