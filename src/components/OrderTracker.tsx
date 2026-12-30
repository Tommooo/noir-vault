"use client";

import { useState, type FormEvent } from "react";

type Found = {
  order: string;
  items: string;
  state: "framing" | "sent" | "refunded";
  due: string;
  tracking: string | null;
  trackingUrl: string | null;
};

const SAY: Record<Found["state"], string> = {
  framing: "We’re framing it",
  sent: "It’s on its way",
  refunded: "This order was refunded",
};

export default function OrderTracker() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<Found | null>(null);

  async function look(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setFound(null);
    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: form.get("order"), email: form.get("email") }),
        signal: AbortSignal.timeout(20_000),
      });
      const data = (await response.json()) as Found & { error?: string };
      if (response.ok) setFound(data);
      else setError(data.error ?? "We couldn’t check just now. Try again in a minute.");
    } catch {
      setError("We couldn’t check just now. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="form" onSubmit={look}>
        <label className="field">
          Order number
          <input name="order" required placeholder="NV-123456…" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </label>
        <label className="field">
          Email you ordered with
          <input name="email" type="email" required autoComplete="email" spellCheck={false} />
        </label>
        {error ? (
          <p role="alert" className="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="cta" disabled={busy}>
          {busy ? "Checking…" : "Find my order"}
        </button>
      </form>
      <div role="status">
        {found ? (
          <>
            <h2>{SAY[found.state]}</h2>
            <p>
              {found.order}: {found.items}.
            </p>
            {found.state !== "refunded" ? <p>It should arrive by {found.due}.</p> : null}
            {found.state === "sent" ? (
              found.trackingUrl ? (
                <p>
                  <a href={found.trackingUrl} target="_blank" rel="noopener noreferrer">
                    Follow the parcel
                  </a>
                </p>
              ) : (
                <p>Tracking number: {found.tracking}</p>
              )
            ) : null}
          </>
        ) : null}
      </div>
    </>
  );
}
