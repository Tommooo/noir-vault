import type { Metadata } from "next";
import Link from "next/link";
import LoadBar from "@/components/LoadBar";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className={`${styles.lost} night`}>
      <div>
        <LoadBar className={styles.bar} value={0.63} />
        <h1>This one won’t load</h1>
        <p>The link is old, or there’s a typo in the address.</p>
        <Link className="cta" href="/">
          See Millionaire Loading
        </Link>
      </div>
    </main>
  );
}
