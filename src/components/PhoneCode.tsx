import { encode } from "uqr";
import { canonicalUrl } from "@/lib/site";

/** A square code a phone's camera can read, drawn as one shape. Computers show it, because the wall view needs a phone. */
export default function PhoneCode({ path }: { path: string }) {
  const { data, size } = encode(canonicalUrl(path), { ecc: "M", border: 2 });
  const shape = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Code that opens this page on your phone" shapeRendering="crispEdges">
      <path fill="#fff" d={`M0 0h${size}v${size}h-${size}z`} />
      <path fill="#15130f" d={shape} />
    </svg>
  );
}
