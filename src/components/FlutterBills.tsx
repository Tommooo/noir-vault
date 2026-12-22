import styles from "./FlutterBills.module.css";

const BILL_FLAT = { width: 960, height: 403 };
const BILL_CURLED = { width: 825, height: 473 };

const notes = [
  { lane: "left", shape: "curled", plane: "near" },
  { lane: "left", shape: "flat", plane: "far" },
  { lane: "left", shape: "curled", plane: "mid" },
  { lane: "right", shape: "flat", plane: "near" },
  { lane: "right", shape: "curled", plane: "far" },
  { lane: "right", shape: "flat", plane: "mid" },
  { lane: "left", shape: "curled", plane: "mid" },
  { lane: "left", shape: "flat", plane: "far" },
  { lane: "right", shape: "curled", plane: "near" },
  { lane: "right", shape: "flat", plane: "mid" },
  { lane: "left", shape: "curled", plane: "far" },
  { lane: "right", shape: "flat", plane: "near" },
] as const;

function spriteSize(shape: "flat" | "curled") {
  return shape === "flat" ? BILL_FLAT : BILL_CURLED;
}

function Bill({
  shape,
  plane,
  index,
}: {
  shape: "flat" | "curled";
  plane: "near" | "mid" | "far";
  index: number;
}) {
  const size = spriteSize(shape);
  return (
    <span data-bill={index} data-plane={plane} data-shape={shape}>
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
}

export default function FlutterBills() {
  return (
    <div className={styles.field} data-testid="flutter-bills" aria-hidden="true">
      <div className={styles.lane} data-side="left">
        {notes.map((note, i) =>
          note.lane === "left" ? <Bill key={i} shape={note.shape} plane={note.plane} index={i + 1} /> : null,
        )}
      </div>
      <div className={styles.lane} data-side="right">
        {notes.map((note, i) =>
          note.lane === "right" ? <Bill key={i} shape={note.shape} plane={note.plane} index={i + 1} /> : null,
        )}
      </div>
    </div>
  );
}
