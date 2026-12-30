import Link from "next/link";
import ArrivalDate from "@/components/ArrivalDate";
import GuidePage from "@/components/GuidePage";
import LastOrder from "@/components/LastOrder";
import Photo from "@/components/Photo";
import ShareButton from "@/components/ShareButton";
import { pageMetadata } from "@/lib/metadata";
import { formatGBP } from "@/lib/pricing";
import { RETURN_DAYS } from "@/lib/site";
import { getSize } from "@/lib/sizes";

export const metadata = pageMetadata({
  title: "Money art gifts, framed",
  description: "Give Nice Try, a framed banknote portrait with a bullet stopped on the glass, all of it printed. £59 or £169, ready to hang, free UK mainland delivery.",
  path: "/gifts",
});

export default function GiftsPage() {
  return (
    <GuidePage
      title="A gift with nerve"
      lead="New flat, new business, big birthday. It arrives framed, so all they do is hang it."
      picture={
        <Photo name="desk-noir" tall width={2400} height={1600} sizes="100vw" alt="The Large print on a dark wall over a desk, under a black lamp" />
      }
    >
      <h2>Which size to give</h2>
      <p>
        Don’t know their walls? Go Small A4 at {formatGBP(getSize("a4").pricePence)}. It fits a shelf, a desk or a narrow space. Know
        exactly where it’s going? Go Large at {formatGBP(getSize("50x70").pricePence)}.
      </p>
      <h2>Send it straight to them</h2>
      <p>
        Use their address and your email at checkout. The receipt goes to you. Delivery is free to the UK mainland.
      </p>
      <h2>Need it by a date?</h2>
      <p>
        Order today and it should arrive <ArrivalDate />. <LastOrder /> Cutting it closer than that? <Link href="/contact">Ask us</Link>{" "}
        before you order.
      </p>
      <h2>If it’s not their thing</h2>
      <p>
        You have {RETURN_DAYS} days from delivery to send it back.{" "}
        <Link href="/returns">How returns work</Link>
      </p>
      <Link className="cta" href="/">
        See Nice Try
      </Link>
      <p>
        Want it yourself? <ShareButton label="Send them the link" />
      </p>
    </GuidePage>
  );
}
