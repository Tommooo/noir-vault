import Link from "next/link";
import GuidePage from "@/components/GuidePage";
import Photo from "@/components/Photo";
import SofaScale from "@/components/SofaScale";
import { pageMetadata } from "@/lib/metadata";
import { formatGBP } from "@/lib/pricing";
import { getSize, overallMm, type SizeId } from "@/lib/sizes";

export const metadata = pageMetadata({
  title: "What size art goes above a sofa?",
  description: "Aim for about two thirds of the sofa’s width, 15 to 25 cm above it. Set your sofa’s width and see it drawn to scale.",
  path: "/what-size-art-above-a-sofa",
});

const framed = (id: SizeId) => {
  const { widthMm, heightMm } = overallMm(getSize(id));
  return `${widthMm / 10} × ${heightMm / 10} cm`;
};

export default function SofaGuidePage() {
  return (
    <GuidePage
      title="What size art goes above a sofa?"
      lead="Aim for about two thirds of the sofa’s width, and leave 15 to 25 cm between the sofa and the frame. For a two-metre sofa, that’s around 130 cm of art."
      picture={
        <Photo
          name="sofa-large-noir"
          tall
          width={2400}
          height={1659}
          widths={[1400, 2400]}
          sizes="100vw"
          alt="The Large print above a black leather sofa, on a concrete wall"
        />
      }
    >
      <h2>See it for your sofa</h2>
      <SofaScale />
      <h2>When one print is enough</h2>
      <p>
        Two thirds is for filling a wall. A single print with space around it does a different job: it gives the room one
        thing to look at. That works best when the picture is bold and the wall is plain. Hang it in line with the middle of
        the sofa, or over one end with a lamp at the other.
      </p>
      <h2>Two or three together</h2>
      <p>Keep the gaps small, about 6 cm, so they read as one piece. Line up the tops, not the middles.</p>
      <h2>Above a bed</h2>
      <p>The same rule works, with the width of the headboard in place of the sofa.</p>
      <figure>
        <Photo name="desk-noir" width={2400} height={1600} sizes="(max-width: 760px) 100vw, 672px" alt="The Large print on a dark wall over a desk, under a black lamp" />
        <figcaption>The Large, hung on its own over a desk.</figcaption>
      </figure>
      <h2>Above a desk or in a hallway</h2>
      <p>
        You see these from closer up, so smaller is fine. The middle of the print wants to be near eye level: about 150 cm
        from the floor if you walk past it.
      </p>
      <h2>Our two sizes, with the frame</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Print</th>
            <th scope="col">Framed size</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Large</td>
            <td>{framed("50x70")}</td>
            <td>{formatGBP(getSize("50x70").pricePence)}</td>
          </tr>
          <tr>
            <td>Small A4</td>
            <td>{framed("a4")}</td>
            <td>{formatGBP(getSize("a4").pricePence)}</td>
          </tr>
        </tbody>
      </table>
      <p>
        Not sure? <Link href="/wall">Try either size on a photo of your own wall</Link>. The room pictures here are computer
        renders, with the print at its true size.
      </p>
      <Link className="cta" href="/">
        See Nice Try
      </Link>
    </GuidePage>
  );
}
