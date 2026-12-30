import type { ReactNode } from "react";

/** A page that helps with one thing. An optional picture runs the full width above the words. */
export default function GuidePage({ title, lead, picture, children }: { title: string; lead: ReactNode; picture?: ReactNode; children: ReactNode }) {
  return (
    <main id="main" tabIndex={-1} className="guide-page" data-picture={picture ? true : undefined}>
      <header>
        <h1 className="cut">{title}</h1>
        <p>{lead}</p>
      </header>
      {picture ? <div className="guide-picture">{picture}</div> : null}
      <div className="legal-copy">{children}</div>
    </main>
  );
}
