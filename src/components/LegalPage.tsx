import type { ReactNode } from "react";

export default function LegalPage({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="legal-page">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <div className="legal-copy">{children}</div>
    </main>
  );
}
