import Link from "next/link";
import GuidePage from "@/components/GuidePage";
import Photo from "@/components/Photo";
import { pageMetadata } from "@/lib/metadata";
import { formatGBP } from "@/lib/pricing";
import { CONTACT_EMAIL } from "@/lib/site";
import { getSize } from "@/lib/sizes";

export const metadata = pageMetadata({
  title: "Framed art for offices",
  description: "Millionaire Loading for offices, studios and reception walls. Framed in the UK, delivered ready to hang. Ask about five or more.",
  path: "/office",
});

const ORDER = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Office order")}&body=${encodeURIComponent(
  "How many Large (50 × 70 cm):\nHow many Small (A4):\nDelivery postcode:\nDate you need them by:\nCompany name:\n",
)}`;

export default function OfficePage() {
  return (
    <GuidePage
      title="For the wall behind the desk"
      lead="A loading bar stuck at 63% over a pile of cash. It says what everyone in the room is thinking."
      picture={
        <Photo name="office" width={2400} height={1800} sizes="100vw" alt="The Large print on a dark green office wall, above a steel desk with a black lamp" />
      }
    >
      <h2>Where it works</h2>
      <p>
        Behind a desk it shows up on every video call. In reception or a meeting room, the Large holds a wall by itself. It
        sits behind clear acrylic in a black wood frame. The print shows a handgun outline beside the cash, so check that
        suits your visitors.
      </p>
      <h2>One to four</h2>
      <p>
        Order on the site. The Large is {formatGBP(getSize("50x70").pricePence)} and the Small A4 is {formatGBP(getSize("a4").pricePence)}, with free UK
        mainland delivery.
      </p>
      <h2>Five or more</h2>
      <p>
        Email us how many, which sizes, where they’re going and when you need them. We’ll reply with a price and a date.
      </p>
      <a className="cta" href={ORDER}>
        Email about five or more
      </a>
      <p>
        Want to see it in the room first? <Link href="/wall">Try it on a photo of your wall</Link>.
      </p>
    </GuidePage>
  );
}
