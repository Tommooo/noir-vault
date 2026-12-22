import Link from "next/link";

export default function NotFound() {
  return (
    <main className="confirm">
      <p className="kicker">Noir Vault</p>
      <h1>This page is not in the vault.</h1>
      <Link className="text-link" href="/">
        Return to Millionaire Loading
      </Link>
    </main>
  );
}
