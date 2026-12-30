import LegalPage from "@/components/LegalPage";
import { PRODUCT } from "@/lib/artworks";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL, RETURN_DAYS } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Returns",
  description: "14 days from delivery to send your Noir Vault print back, and what happens if it arrives damaged.",
  path: "/returns",
});

const DAMAGE = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Damaged print, order NV-")}&body=${encodeURIComponent(
  "Order number:\nWhat’s wrong:\n\nPhotos attached:\n1. The whole front\n2. The damage, close up\n3. The box, outside\n4. The label on the box\n",
)}`;

const email = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function ReturnsPage() {
  return (
    <LegalPage title="Returns">
      <p>
        You have {RETURN_DAYS} days from delivery to change your mind, for any reason. This sits alongside your rights
        under UK consumer law and doesn’t replace them.
      </p>
      <h2>Changing your mind</h2>
      <p>
        Email {email} within {RETURN_DAYS} days of your print arriving and tell us you want to cancel. You can also cancel
        before it arrives. We’ll reply with the return address.
      </p>
      <p>
        Send the print back within {RETURN_DAYS} days of that email, in its original packaging if you can. You pay the
        return postage. We suggest a tracked service.
      </p>
      <h2>Your refund</h2>
      <p>
        We refund the full price to the card you paid with. We do it within {RETURN_DAYS} days of getting the print back,
        or of seeing proof that you’ve posted it if that comes first. We may take something off if the print has been
        damaged by more handling than you needed to look it over.
      </p>
      <h2 id="damage">Damaged or faulty prints</h2>
      <p>
        If your print arrives damaged or isn’t as described, email {email} with photos of the frame and its packaging.
        We’ll repair, replace, or refund it, and we’ll cover the cost of sending it back.
      </p>
      <p>Four photos help us sort it quickly: the whole front, the damage close up, the outside of the box, and its label.</p>
      <a className="quiet-btn" href={DAMAGE}>
        Report damage by email
      </a>
      <h2>Cancellation form</h2>
      <p>You don’t have to use this wording, but you can copy it into your email if it helps.</p>
      <blockquote>
        To Noir Vault, {CONTACT_EMAIL}. I give notice that I cancel my contract of sale for the following goods: {PRODUCT.name}{" "}
        framed print, [size]. Ordered on [date], received on [date]. [Your name], [your address], [today’s date].
      </blockquote>
    </LegalPage>
  );
}
