import Picture from "@/components/Picture";
import type { Artwork } from "@/lib/artworks";
import { FRAME_FACE_MM, getSize, orientedSize, type SizeId } from "@/lib/sizes";
import { cx } from "@/lib/cx";

export default function FramedPrint({
  artwork,
  sizeId = "A3",
  sizes,
  priority = false,
  className,
  reveal = false,
}: {
  artwork: Artwork;
  sizeId?: SizeId;
  sizes: string;
  priority?: boolean;
  className?: string;
  reveal?: boolean;
}) {
  const print = orientedSize(getSize(sizeId), artwork.orientation);
  return (
    <div
      className={cx("framed", `orient-${artwork.orientation}`, reveal && "reveal", className)}
      style={{
        ["--print-w-mm" as string]: String(print.widthMm),
        ["--print-h-mm" as string]: String(print.heightMm),
        ["--face-mm" as string]: String(FRAME_FACE_MM),
        ["--aspect" as string]: `${print.widthMm} / ${print.heightMm}`,
      }}
    >
      <div className="framed-moulding">
        <span className="mitre mitre-tl" aria-hidden="true" />
        <span className="mitre mitre-tr" aria-hidden="true" />
        <span className="mitre mitre-bl" aria-hidden="true" />
        <span className="mitre mitre-br" aria-hidden="true" />
        <div className="framed-rebate">
          <Picture artwork={artwork} sizes={sizes} priority={priority} />
        </div>
      </div>
    </div>
  );
}
