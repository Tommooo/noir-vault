import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Delivery",
  description: "UK tracked delivery for Noir Vault framed editions. Free UK courier over £80.",
  path: "/delivery",
});

export default function DeliveryPage() {
  return (
    <LegalPage kicker="Noir Vault · UK" title="Delivery">
      <p>
        Every Collection 01 edition is made to order and hand-framed in the UK. We currently deliver to UK mainland
        addresses only.
      </p>
      <h2>Timing</h2>
      <p>
        Framing and dispatch usually take a few working days after payment. UK tracked courier delivery is estimated at
        5–8 business days from dispatch. You will receive tracking by email once the parcel is with the courier.
      </p>
      <h2>Cost</h2>
      <p>
        UK tracked courier is free on orders of £80 or more. Every framed edition is £89 or more, so a single edition
        qualifies for free UK delivery.
      </p>
      <h2>Packaging</h2>
      <p>Each frame is packed to travel. Please inspect the parcel on arrival and contact us promptly if it arrives damaged.</p>
    </LegalPage>
  );
}
