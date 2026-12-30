import { Suspense } from "react";
import { SuccessView } from "@/components/success-view";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Order confirmed",
  description: "Your Noir Vault order is confirmed. Framed to order in the UK.",
  path: "/checkout/success",
  index: false,
});

export default function Page() {
  return (
    <Suspense
      fallback={
        <main id="main" tabIndex={-1} className="confirm">
          <h1>Confirming the order.</h1>
        </main>
      }
    >
      <SuccessView />
    </Suspense>
  );
}
