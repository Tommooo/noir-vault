import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL, SELLER } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Contact",
  description: "Contact Noir Vault about orders, shipping, or returns.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <LegalPage title="Contact">
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We aim to reply within two UK working days. Include your order
        number if you have one.
      </p>
      <h2>Faster than email</h2>
      <ul>
        <li>
          <Link href="/orders">Track an order</Link>
        </li>
        <li>
          <Link href="/returns#damage">Report damage</Link>
        </li>
        <li>
          <Link href="/returns">Send something back</Link>
        </li>
        <li>
          <Link href="/#questions">Read the common questions</Link>
        </li>
      </ul>
      {SELLER.name && SELLER.address ? (
        <p>
          Noir Vault is run by {SELLER.name}, {SELLER.address}.
        </p>
      ) : null}
    </LegalPage>
  );
}
