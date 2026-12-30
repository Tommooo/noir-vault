"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import LoadBar from "@/components/LoadBar";
import { writeStoredBag } from "@/lib/bag";
import { formatGBP } from "@/lib/pricing";
import { CONTACT_EMAIL, DELIVERY_TIME } from "@/lib/site";
import { noteStep } from "@/lib/steps";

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
    finishLabel?: string;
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

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    async function load() {
      const response = await fetch(`/api/orders/session?session_id=${encodeURIComponent(sessionId ?? "")}`);
      const data = (await response.json().catch(() => null)) as (SessionOrder & { error?: string }) | null;
      if (cancelled) return;
      if (!response.ok || !data) {
        setError("We couldn’t load your order. If you’ve paid, it’s still safe with us.");
        return;
      }
      setOrder(data);
      if (!data.paid) return;
      writeStoredBag([]);
      noteStep("paid", data.lines[0]?.sizeLabel === "A4" ? "a4" : "50x70");
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const paid = order?.paid;
  const first = order?.customer.name.trim().split(/\s+/)[0];

  if (!sessionId) {
    return (
      <main id="main" tabIndex={-1} className="confirm">
        <h1>No order here yet.</h1>
        <p>You’ll see your order on this page once you’ve paid.</p>
        <Link className="cta" href="/">
          See Millionaire Loading
        </Link>
      </main>
    );
  }

  return (
    <main id="main" tabIndex={-1} className="confirm">
      {/* The one place the bar ever fills. */}
      <LoadBar value={paid ? 1 : 0.63} />
      <h1>{paid ? "Loaded. It’s yours." : error ? "Order not loaded." : order ? "Payment not finished." : "Finding your order…"}</h1>
      {error && (
        <p role="alert">
          {error} Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we’ll check it for you.
        </p>
      )}
      {order && !paid && <p role="status">Stripe hasn’t confirmed a payment for this order, so nothing will be sent yet.</p>}
      {order && (
        <div className="confirm-card">
          {paid && (
            <p>
              Thank you{first ? `, ${first}` : ""}. Your order number is <strong>{order.orderId}</strong>.
            </p>
          )}
          <ul className="confirm-lines">
            {order.lines.map((line) => (
              <li key={`${line.name}-${line.sizeLabel}-${line.finishLabel ?? ""}`}>
                <span className="confirm-print">
                  <img src="/images/stack/front-sm.webp" alt="" width={72} height={99} />
                </span>
                <span>
                  {line.name}
                  <small>
                    {line.sizeLabel === "A4" ? "Small A4" : "Large 50 × 70 cm"}, {line.quantity === 1 ? "one print" : `${line.quantity} prints`}
                  </small>
                </span>
                <span>{formatGBP(line.linePence)}</span>
              </li>
            ))}
          </ul>
          <p className="confirm-total">
            <span>{order.shippingPence === 0 ? "Total, with free delivery" : `Total, with ${formatGBP(order.shippingPence)} delivery`}</span>
            <strong>{formatGBP(order.totalPence)}</strong>
          </p>
          {paid && (
            <>
              <h2>What happens next</h2>
              <ol className="confirm-steps">
                <li>We frame your print in the UK.</li>
                <li>We email your tracking details when it leaves the workshop.</li>
                <li>
                  It reaches{" "}
                  {order.customer.line1
                    ? `${order.customer.line1}, ${order.customer.city} ${order.customer.postcode}`
                    : "you"}{" "}
                  in {DELIVERY_TIME}.
                </li>
              </ol>
              <p>
                <Link href="/orders">Track your order</Link> any time, and see <Link href="/hanging">how to hang it</Link>{" "}
                before it lands.
              </p>
              <p>
                Something wrong? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with your order number.
              </p>
            </>
          )}
        </div>
      )}
      {(order || error) && (
        <Link className="cta" href="/">
          Back to the print
        </Link>
      )}
    </main>
  );
}
