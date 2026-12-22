import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Terms",
  description: "Terms of sale for Noir Vault Collection 01 framed editions.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage kicker="Noir Vault · UK" title="Terms">
      <p>These terms cover purchases from the Noir Vault storefront. UK law applies.</p>
      <h2>The editions</h2>
      <p>
        Collection 01 is six photographic studies, printed as archival giclée and hand-framed in the UK. Matte Black 20 mm
        UK timber is the finish available to order. Natural Oak and Smoked Walnut are shown as coming soon and cannot be
        purchased yet.
      </p>
      <h2>Prices and payment</h2>
      <p>
        Prices are in pounds sterling and include the framed edition. UK tracked courier is free over £80. Payment is
        taken by Stripe. An order is confirmed only after Stripe reports a successful payment.
      </p>
      <h2>Made to order</h2>
      <p>
        Each edition is produced after you order. Please check size and finish before checkout. Delivery and returns are
        set out on the <Link href="/delivery">delivery</Link> and <Link href="/returns">returns</Link> pages, including
        the 14-day note for made-to-order goods and replacements for damaged or defective frames.
      </p>
      <h2>Contact</h2>
      <p>
        Questions about an order: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
