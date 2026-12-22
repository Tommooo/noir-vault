import Picture from "@/components/Picture";
import { FRAME_FACE_MM, getSize, overallMm, type SizeId } from "@/lib/sizes";
import styles from "./FramedPrint.module.css";

export default function FramedPrint({
  sizes,
  priority = false,
  sizeId = "50x70",
}: {
  sizes: string;
  priority?: boolean;
  sizeId?: SizeId;
}) {
  const { widthMm, heightMm } = overallMm(getSize(sizeId));

  return (
    <div
      className={styles.frame}
      style={{
        aspectRatio: `${widthMm} / ${heightMm}`,
        ["--rail" as string]: `${(100 * FRAME_FACE_MM) / widthMm}%`,
        ["--rail-y" as string]: `${(100 * FRAME_FACE_MM) / heightMm}%`,
      }}
    >
      <div className={styles.glass}>
        <Picture sizes={sizes} priority={priority} />
      </div>
    </div>
  );
}
