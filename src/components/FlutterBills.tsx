import styles from "./FlutterBills.module.css";

const BILL_FLAT = { width: 960, height: 403 };
const BILL_CURLED = { width: 825, height: 473 };

const notes = [
  { side: "left", shape: "curled", tone: "near" },
  { side: "left", shape: "flat", tone: "far" },
  { side: "left", shape: "curled", tone: "mid" },
  { side: "right", shape: "flat", tone: "far" },
  { side: "right", shape: "curled", tone: "near" },
] as const;

function spriteSize(shape: "flat" | "curled") {
  return shape === "flat" ? BILL_FLAT : BILL_CURLED;
}

export default function FlutterBills() {
  return (
    <div className={styles.field} data-testid="flutter-bills" aria-hidden="true">
      {notes.map(({ side, shape, tone }, i) => {
        const size = spriteSize(shape);
        return (
          <span key={i} className={styles[side]} data-tone={tone} data-shape={shape}>
            <img
              alt=""
              src={`/images/v5/bill-${shape}.webp`}
              width={size.width}
              height={size.height}
              decoding="async"
              loading="eager"
              fetchPriority="high"
            />
          </span>
        );
      })}
    </div>
  );
}
