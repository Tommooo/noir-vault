import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Contact",
  description: "Contact Noir Vault about Collection 01 orders, delivery, or returns.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <LegalPage kicker="Noir Vault · UK" title="Contact">
      <p>
        For orders, delivery, damaged frames, or privacy requests, email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p>
        Include your order number if you have one. We aim to reply within two UK working days. This inbox is for customer
        care; it is not a live framing desk.
      </p>
      <p>Noir Vault · London · Hand-framed in the UK</p>
    </LegalPage>
  );
}
