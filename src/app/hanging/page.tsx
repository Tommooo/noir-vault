import Link from "next/link";
import GuidePage from "@/components/GuidePage";
import Photo from "@/components/Photo";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "How to hang a framed print",
  description: "How high to hang a framed print, which fixing to use, and how to get it level. A short guide from Noir Vault.",
  path: "/hanging",
});

export default function HangingPage() {
  return (
    <GuidePage
      title="How to hang it"
      lead="Ten minutes, a pencil, a tape measure and a level. The one in your phone is fine."
      picture={
        <Photo name="bed" tall width={2400} height={1323} sizes="100vw" alt="The Large print hung over a bed, with a small lamp above it" />
      }
    >
      <h2>How high</h2>
      <p>
        Put the middle of the print about 150 cm from the floor. That’s roughly eye level, and it’s where galleries tend to
        hang things. Over a sofa, a bed or a table, go by the furniture instead: leave 15 to 25 cm between its top and the
        bottom of the frame.
      </p>
      <h2>Before you start</h2>
      <ol>
        <li>Unpack it on something soft, face up. Look over the frame and the front while the box is still there.</li>
        <li>Turn it over and check what it hangs from, so you know what the hook has to hold.</li>
        <li>
          Weigh it. Stand on the bathroom scales with it, then without it. Choose a hook rated for at least twice the
          difference.
        </li>
      </ol>
      <h2>Which fixing</h2>
      <p>
        Tap the wall. A hollow sound means plasterboard, which needs a plasterboard fixing. A dull, solid sound means brick or
        block, which needs a drilled hole, a plug and a screw. The packet will say how much each one holds.
      </p>
      <p>Check for pipes and cables first, above all in line with sockets, switches and radiators.</p>
      <h2>Getting it level</h2>
      <ol>
        <li>Hold the print where you want it and mark the top edge lightly in pencil.</li>
        <li>Measure from the top of the frame down to the point it hangs from. Measure the same distance below your mark.</li>
        <li>Fix the hook there, hang the print, and set a level along the top.</li>
      </ol>
      <h2>Keeping it looking new</h2>
      <p>
        Dust it with a dry microfibre cloth. Skip glass cleaner, because it can cloud acrylic. Keep any print out of direct
        sun and away from steam if you can.
      </p>
      <h2>If something isn’t right</h2>
      <p>
        If the frame or the print arrived damaged, don’t hang it. <Link href="/returns#damage">Send us photos</Link> or email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>, and we’ll repair, replace or refund it.
      </p>
      <Link className="cta" href="/">
        See Millionaire Loading
      </Link>
    </GuidePage>
  );
}
