import Link from "next/link";

export default function NotFound() {
  return (
    <main className="confirm">
      <p className="kicker">Noir Vault</p>
      <h1>That edition is not in the current list.</h1>
      <Link className="text-link" href="/#editions">
        Return to all editions
      </Link>
    </main>
  );
}
