import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Terms",
  description: "Terms of sale for the Noir Vault Millionaire Loading framed print.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage kicker="Noir Vault · UK" title="Terms">
      <p>These terms cover purchases from the Noir Vault storefront. UK law applies.</p>
      <h2>The print</h2>
      <p>
        The current piece is Millionaire Loading, an archival print framed in 20 mm matte-black wood. It is sold as Small
        A4 (21 × 30 cm) or Large 50 × 70 cm, and made to order in the UK.
      </p>
      <h2>Prices and payment</h2>
      <p>
        Prices are in pounds sterling and include the framed print. UK delivery is free. Payment is taken by Stripe. An
        order is confirmed only after Stripe reports a successful payment.
      </p>
      <h2>Made to order</h2>
      <p>
        Each print is produced after you order. Please confirm Small A4 or Large 50 × 70 cm before checkout. Shipping and
        returns are set out on the{" "}
        <Link href="/shipping">shipping</Link> and <Link href="/returns">returns</Link> pages, including the 14-day note
        for made-to-order goods and replacements for damaged or defective frames.
      </p>
      <h2>Contact</h2>
      <p>
        Questions about an order: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
