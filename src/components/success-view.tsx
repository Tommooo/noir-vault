"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { gbp } from "@/components/catalog";

type SessionOrder = {
  paid: boolean;
  orderId: string;
  customer: {
    name: string;
    line1: string;
    city: string;
    postcode: string;
  };
  lines: Array<{
    name: string;
    sizeLabel: string;
    quantity: number;
    linePence: number;
  }>;
  shippingPence: number;
  totalPence: number;
  error?: string;
};

export function SuccessView() {
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  const [order, setOrder] = useState<SessionOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    async function load() {
      const response = await fetch(
        `/api/orders/session?session_id=${encodeURIComponent(sessionId ?? "")}`,
      );
      const data = (await response.json().catch(() => null)) as
        | (SessionOrder & { error?: string })
        | null;
      if (cancelled) return;
      if (!response.ok || !data) {
        setError(data?.error || "That Stripe session could not be read.");
        return;
      }
      setOrder(data);
      if (data.paid) {
        try {
          localStorage.removeItem("nv.bag.v2");
        } catch {
          /* bag stays if storage is blocked */
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  async function download() {
    if (!sessionId) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/orders/eframe-csv?session_id=${encodeURIComponent(sessionId)}`,
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(data?.error || "The eFrame sheet could not be downloaded.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${order?.orderId ?? "noir-vault"}-eframe.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="confirm">
      <p className="label kicker">Noir Vault</p>
      <h1>{order?.paid ? "The order is placed." : "Confirming the order."}</h1>
      {!sessionId && (
        <p>
          Checkout starts from the bag, with Stripe. Nothing is confirmed on
          this page without a paid session.
        </p>
      )}
      {sessionId && !order && !error && <p>Reading the Stripe session.</p>}
      {error && <p role="alert">{error}</p>}
      {order && (
        <div className="confirmCard">
          <p className="label">{order.orderId}</p>
          <p className="confirmTotal">{gbp(order.totalPence / 100)}</p>
          <ul>
            {order.lines.map((line) => (
              <li key={`${line.name}-${line.sizeLabel}`}>
                <span>
                  {line.name}
                  <small>
                    {line.sizeLabel} · ×{line.quantity}
                  </small>
                </span>
                <span>{gbp(line.linePence / 100)}</span>
              </li>
            ))}
          </ul>
          <p>
            UK courier{" "}
            {order.shippingPence === 0
              ? "included"
              : gbp(order.shippingPence / 100)}
          </p>
          <p>
            {order.customer.line1
              ? `${order.customer.name}, ${order.customer.line1}, ${order.customer.city} ${order.customer.postcode}`
              : "The shipping address arrives with the Stripe payment."}
          </p>
          {order.paid && (
            <button
              className="cta label"
              disabled={busy}
              onClick={() => void download()}
            >
              {busy ? "Preparing sheet…" : "Download eFrame sheet"}
            </button>
          )}
          <p className="scale">
            White-label sheet for eFrame UK. The shop does not send the order to
            the framer.
          </p>
        </div>
      )}
      <Link className="cta label" href="/">
        Back to the vault
      </Link>
    </main>
  );
}
