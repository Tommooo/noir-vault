import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Returns",
  description: "UK returns, 14-day cancellation, and damaged or defective replacements for Noir Vault editions.",
  path: "/returns",
});

export default function ReturnsPage() {
  return (
    <LegalPage kicker="Noir Vault · UK" title="Returns">
      <p>
        These notes follow UK consumer law, including the Consumer Contracts Regulations 2013 and the Consumer Rights Act
        2015. They do not affect your statutory rights.
      </p>
      <h2>14-day cancellation</h2>
      <p>
        If you buy online, you usually have 14 days from delivery to cancel a distance contract and return unused goods.
        Noir Vault editions are made to order and framed to the size you choose. Once production has started, the
        made-to-order exemption may apply, and a change-of-mind return may not be available.
      </p>
      <p>
        If you need to cancel before framing begins, email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with your order number as soon as you can.
      </p>
      <h2>Damaged or defective editions</h2>
      <p>
        If an edition arrives damaged, or is not as described, we will repair, replace, or refund it. Contact us within a
        reasonable time, ideally with photographs of the packaging and the frame. This cover is separate from any
        change-of-mind window.
      </p>
      <h2>How to reach us</h2>
      <p>
        Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use the <Link href="/contact">contact page</Link>.
      </p>
    </LegalPage>
  );
}
