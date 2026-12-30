import type { Metadata } from "next";
import Link from "next/link";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className={styles.lost}>
      <div>
        <h1>This vault is empty</h1>
        <p>The link is old, or there’s a typo in the address.</p>
        <Link className="cta" href="/">
          See Full Disclosure
        </Link>
      </div>
    </main>
  );
}
