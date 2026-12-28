import Picture from "@/components/Picture";
import { DEFAULT_FINISH_ID, getFinish, type FinishId } from "@/lib/finishes";
import { FRAME_FACE_MM, getSize, overallMm, type SizeId } from "@/lib/sizes";
import styles from "./FramedPrint.module.css";

export default function FramedPrint({
  sizes,
  priority = false,
  sizeId = "50x70",
  finishId = DEFAULT_FINISH_ID,
  alt,
}: {
  sizes: string;
  priority?: boolean;
  sizeId?: SizeId;
  finishId?: FinishId;
  alt?: string;
}) {
  const { widthMm, heightMm } = overallMm(getSize(sizeId));
  const finish = getFinish(finishId);

  return (
    <div
      className={styles.frame}
      data-finish={finish.id}
      style={{
        aspectRatio: `${widthMm} / ${heightMm}`,
        ["--rail" as string]: `${(100 * FRAME_FACE_MM) / widthMm}%`,
        ["--rail-y" as string]: `${(100 * FRAME_FACE_MM) / heightMm}%`,
        ["--frame-swatch" as string]: finish.swatch,
        ["--frame-edge" as string]: finish.edge,
      }}
    >
      <div className={styles.glass}>
        <Picture sizes={sizes} priority={priority} alt={alt} />
      </div>
    </div>
  );
}
