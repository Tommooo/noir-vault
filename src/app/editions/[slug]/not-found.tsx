import Link from "next/link";

export default function NotFound() {
  return (
    <main className="confirm">
      <p className="kicker">Noir Vault</p>
      <h1>That edition is not in Collection 01.</h1>
      <Link className="cta" href="/#editions">
        Return to the six studies
      </Link>
    </main>
  );
}
