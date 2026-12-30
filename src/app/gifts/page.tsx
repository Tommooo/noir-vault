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
  title: "A framed gift that looks like money",
  description: "Give a framed art print of a melting gold bar. £59 or £169, already framed, with free UK mainland delivery straight to them.",
  path: "/gifts",
});

export default function GiftsPage() {
  return (
    <GuidePage
      title="Give them a gold bar"
      lead="For the new flat, the new job, or the friend who talks about money. It arrives framed, so there’s nothing left for them to do but hang it."
      picture={
        <Photo name="bedroom" width={2400} height={1800} sizes="100vw" alt="The Large print above a double bed, on a pale wall" />
      }
    >
      <h2>Which size to give</h2>
      <p>
        Give the Small A4 at {formatGBP(getSize("a4").pricePence)} if you don’t know their walls. It suits a shelf, a desk or a narrow
        space. Give the Large at {formatGBP(getSize("50x70").pricePence)} when you know where it’s going.
      </p>
      <h2>Sending it straight to them</h2>
      <p>
        Put their address in at checkout and your own email. The receipt goes to you. We deliver to UK mainland addresses,
        free.
      </p>
      <h2>Need it by a date?</h2>
      <p>
        Order today and it should arrive <ArrivalDate />. <LastOrder /> If your date is tighter than that, <Link href="/contact">ask us</Link>{" "}
        before you order.
      </p>
      <h2>If they’d rather choose</h2>
      <p>
        You have {RETURN_DAYS} days from delivery to change your mind, so there’s time to find out.{" "}
        <Link href="/returns">How returns work</Link>
      </p>
      <Link className="cta" href="/">
        See Liquid Assets
      </Link>
      <p>
        Hoping someone buys it for you? <ShareButton label="Send them the link" />
      </p>
    </GuidePage>
  );
}
