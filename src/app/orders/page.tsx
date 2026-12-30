import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import OrderTracker from "@/components/OrderTracker";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Track an order",
  description: "Check where your Noir Vault order is with your order number and email.",
  path: "/orders",
  index: false,
});

export default function OrdersPage() {
  return (
    <LegalPage title="Track an order">
      <p>Your order number starts with NV. It’s on your confirmation page.</p>
      <OrderTracker />
      <p>
        Can’t find it, or something’s wrong? <Link href="/contact">Get in touch</Link>.
      </p>
    </LegalPage>
  );
}
