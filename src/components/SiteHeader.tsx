import Link from "next/link";
import BagButton from "@/components/BagButton";
import SoundButton from "@/components/SoundButton";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" translate="no">
        Noir Vault
      </Link>
      <nav aria-label="Product">
        <Link href="/#craft">Details</Link>
        <Link href="/#size-guide">Sizes</Link>
        <Link href="/#questions">Questions</Link>
      </nav>
      <SoundButton />
      <BagButton />
    </header>
  );
}
