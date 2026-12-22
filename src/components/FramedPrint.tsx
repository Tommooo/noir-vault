import Picture from "@/components/Picture";
import { ART_HEIGHT, ART_WIDTH } from "@/lib/artworks";
import { FRAME_FACE_MM } from "@/lib/sizes";
import { cx } from "@/lib/cx";

export default function FramedPrint({
  sizes,
  priority = false,
  className,
  printWidthMm = 500,
  printHeightMm = 700,
}: {
  sizes: string;
  priority?: boolean;
  className?: string;
  printWidthMm?: number;
  printHeightMm?: number;
}) {
  return (
    <div
      className={cx("framed", className)}
      style={{
        ["--print-w-mm" as string]: String(printWidthMm),
        ["--print-h-mm" as string]: String(printHeightMm),
        ["--face-mm" as string]: String(FRAME_FACE_MM),
        ["--aspect" as string]: `${ART_WIDTH} / ${ART_HEIGHT}`,
      }}
    >
      <div className="frame-glow" aria-hidden="true" />
      <div className="framed-moulding">
        <span className="mitre mitre-tl" aria-hidden="true" />
        <span className="mitre mitre-tr" aria-hidden="true" />
        <span className="mitre mitre-bl" aria-hidden="true" />
        <span className="mitre mitre-br" aria-hidden="true" />
        <div className="frame-sheen" aria-hidden="true" />
        <div className="framed-rebate">
          <Picture sizes={sizes} priority={priority} />
        </div>
      </div>
    </div>
  );
}
