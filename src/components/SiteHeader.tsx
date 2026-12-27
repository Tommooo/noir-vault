import Link from "next/link";
import BagButton from "@/components/BagButton";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        NOIR VAULT
      </Link>
      <nav aria-label="Product">
        <Link href="/#product">Print</Link>
        <Link href="/#size-guide">Sizes</Link>
        <Link href="/#craft">Details</Link>
      </nav>
      <BagButton />
    </header>
  );
}
