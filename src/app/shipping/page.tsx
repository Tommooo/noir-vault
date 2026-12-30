import Link from "next/link";
import { DELIVERY_TIME } from "@/lib/site";
import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Shipping",
  description: "UK shipping for the Noir Vault Millionaire Loading framed print. Free UK mainland delivery.",
  path: "/shipping",
});

export default function ShippingPage() {
  return (
    <LegalPage title="Shipping">
      <p>Millionaire Loading is framed to order in the UK. We currently deliver to UK mainland addresses only. If you’re not sure yours counts, <Link href="/contact">ask us</Link> before you order.</p>
      <h2>Timing</h2>
      <p>
        Allow {DELIVERY_TIME} from payment for framing and tracked courier delivery. We’ll email your tracking
        details when the parcel leaves the workshop.
      </p>
      <h2>Cost</h2>
      <p>UK mainland delivery is free on both the Small A4 and Large 50 × 70 cm framed prints.</p>
      <h2>Packaging</h2>
      <p>Each frame is packed to travel. Please inspect the parcel on arrival and contact us promptly if it arrives damaged.</p>
    </LegalPage>
  );
}
