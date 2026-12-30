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
        For orders, shipping, damaged frames, or privacy requests, email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p>
        Include your order number if you have one. We aim to reply within two UK working days.
      </p>
      {SELLER.name && SELLER.address ? (
        <p>
          Noir Vault is run by {SELLER.name}, {SELLER.address}.
        </p>
      ) : null}
    </LegalPage>
  );
}
