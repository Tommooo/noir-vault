import Link from "next/link";
import ArrivalDate from "@/components/ArrivalDate";
import { DELIVERY_TIME } from "@/lib/site";
import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Shipping",
  description: `Free tracked UK mainland delivery on every Noir Vault print. Framed to order and with you in ${DELIVERY_TIME}.`,
  path: "/shipping",
});

export default function ShippingPage() {
  return (
    <LegalPage title="Shipping">
      <p>Every print is framed to order in the UK and delivered free to the UK mainland. We don’t deliver anywhere else yet. Not sure if your address counts? <Link href="/contact">Ask us</Link> before you order.</p>
      <h2>Timing</h2>
      <p>
        Allow {DELIVERY_TIME} from payment for framing and tracked courier delivery. We’ll email your tracking
        details when the parcel leaves the workshop.
      </p>
      <p>
        Order today and it should arrive <ArrivalDate />.
      </p>
      <h2>Cost</h2>
      <p>UK mainland delivery is free on both the Small A4 and Large 50 × 70 cm framed prints.</p>
      <h2>Packaging</h2>
      <p>Check the box and the frame when they arrive. If anything’s damaged, <Link href="/returns#damage">send us photos</Link> and we’ll repair, replace or refund it.</p>
    </LegalPage>
  );
}
