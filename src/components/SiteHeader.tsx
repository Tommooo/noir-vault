import Link from "next/link";
import BagButton from "@/components/BagButton";
import MobileMenu from "@/components/MobileMenu";

const PRIMARY_LINKS = [
  { href: "/#editions", label: "Editions" },
  { href: "/#framing", label: "Framing" },
  { href: "/delivery", label: "Delivery" },
] as const;

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        Noir Vault
      </Link>
      <nav className="desktop-nav" aria-label="Primary">
        {PRIMARY_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="header-actions">
        <MobileMenu />
        <BagButton />
      </div>
    </header>
  );
}
