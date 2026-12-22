import Link from "next/link";
import BagButton from "@/components/BagButton";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        NOIR VAULT
      </Link>
      <BagButton />
    </header>
  );
}
