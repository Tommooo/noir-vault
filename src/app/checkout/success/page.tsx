import type { Metadata } from "next";
import { Suspense } from "react";
import { SuccessView } from "@/components/success-view";

export const metadata: Metadata = {
  title: "Order confirmed — Noir Vault",
  description: "Your Noir Vault order, and the eFrame sheet for fulfilment.",
};

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="confirm">
          <p className="kicker">Confirming the order.</p>
        </main>
      }
    >
      <SuccessView />
    </Suspense>
  );
}
