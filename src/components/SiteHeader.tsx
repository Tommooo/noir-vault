import Link from "next/link";
import BagButton from "@/components/BagButton";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        <svg aria-hidden="true" viewBox="0 0 38 30" width="36" height="30" fill="currentColor">
          <path d="M1 3h7l16 20V3h2v24h-4L6 7v20H4V5zm12 0h5l10 20 7-20h2l-9 24h-2z" />
        </svg>
        NOIR VAULT
      </Link>
      <nav aria-label="Product">
        <Link href="/#details">Details</Link>
        <Link href="/#size-guide">Size guide</Link>
      </nav>
      <BagButton />
    </header>
  );
}
