import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Shipping",
  description: "UK shipping for the Noir Vault Millionaire Loading framed print. Free UK delivery.",
  path: "/shipping",
});

export default function ShippingPage() {
  return (
    <LegalPage kicker="Noir Vault · UK" title="Shipping">
      <p>Millionaire Loading is framed to order in the UK. We currently deliver to UK mainland addresses only.</p>
      <h2>Timing</h2>
      <p>
        Framing usually takes 3–5 days after payment. UK tracked courier delivery follows dispatch. You will receive
        tracking by email once the parcel is with the courier.
      </p>
      <h2>Cost</h2>
      <p>UK delivery is free. Every framed size is £89 or more, so a single print qualifies.</p>
      <h2>Packaging</h2>
      <p>Each frame is packed to travel. Please inspect the parcel on arrival and contact us promptly if it arrives damaged.</p>
    </LegalPage>
  );
}
