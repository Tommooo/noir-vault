import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Privacy",
  description: "How Noir Vault uses order, payment, and contact details for UK fulfilment.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalPage kicker="Noir Vault · UK" title="Privacy">
      <p>
        This notice explains what we collect when you browse or buy from Noir Vault, and why. We keep it short and
        specific to this shop.
      </p>
      <h2>What we collect</h2>
      <p>
        If you place an order, Stripe Checkout collects your name, email, phone number, and UK delivery address so the
        payment can be taken and the framed edition can be sent to you. We do not store card numbers on this site.
      </p>
      <p>
        The bag is saved in your browser so a refresh does not empty it. That stays on your device.
      </p>
      <h2>How we use it</h2>
      <p>
        Order details are used to take payment, confirm the order, arrange UK framing and courier delivery, and reply if
        you contact us. We do not sell customer data.
      </p>
      <h2>Who processes it</h2>
      <p>
        Stripe processes the payment. Our UK framing workshop and courier receive the details needed to make and deliver
        the order. Hosting providers process technical logs needed to run the site.
      </p>
      <h2>Your rights</h2>
      <p>
        Under UK GDPR you can ask to see, correct, or delete personal data we hold, subject to records we must keep for
        tax or legal reasons. Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
