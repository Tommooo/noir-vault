import type { ReactNode } from "react";

export default function LegalPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main id="main" tabIndex={-1} className="legal-page">
      <h1 className="cut">{title}</h1>
      <div className="legal-copy">{children}</div>
    </main>
  );
}
