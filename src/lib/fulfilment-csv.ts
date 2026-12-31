import { getArtwork } from "@/lib/artworks";
import { DEFAULT_FINISH_ID, getFinish, isFinishId } from "@/lib/finishes";
import { FRAME_ADDS_MM, FRAME_FACE_MM } from "@/lib/sizes";
import type { OrderSnapshot } from "@/lib/order";
import { skuFor } from "@/lib/checkout";

const HEADERS = [
  "order_id",
  "created_at",
  "payment",
  "customer_name",
  "email",
  "phone",
  "address_line1",
  "address_line2",
  "city",
  "postcode",
  "country",
  "sku",
  "artwork_title",
  "orientation",
  "print_width_mm",
  "print_height_mm",
  "overall_width_mm",
  "overall_height_mm",
  "frame_face_mm",
  "frame_finish",
  "mount",
  "glazing",
  "paper",
  "quantity",
  "unit_price_gbp",
  "line_total_gbp",
  "shipping_gbp",
  "order_total_gbp",
  "currency",
  "fulfilment_notes",
] as const;

function noteFor(finishId: string) {
  const finish = isFinishId(finishId) ? getFinish(finishId) : getFinish(DEFAULT_FINISH_ID);
  return `White-label drop-ship via our UK framing workshop. Archival pigment print on fine-art paper. ${finish.moulding}. No mount. Clear acrylic front. Ready to hang. Do not include framer branding. Ship to the customer address.`;
}

/** A buyer types their own name and address, and a spreadsheet runs any cell that starts like a formula. */
const plain = (value: string | number) => (typeof value === "string" && /^(?:\s*[=+\-@]|[\t\r])/.test(value) ? `'${value}` : String(value));

function cell(value: string | number) {
  return `"${plain(value).replaceAll('"', '""')}"`;
}

function pounds(pence: number) {
  return (pence / 100).toFixed(2);
}

export function toFulfilmentCsv(order: OrderSnapshot) {
  const customer = order.customer;
  const rows = order.lines.map((line, index) => {
    const finishId = isFinishId(line.finishId) ? line.finishId : DEFAULT_FINISH_ID;
    const finish = getFinish(finishId);
    const orientation = getArtwork(line.slug)?.orientation ?? "portrait";
    return [
      order.id,
      order.createdAt,
      order.demo ? "demo-no-charge" : "stripe",
      customer?.name ?? "",
      customer?.email ?? "",
      customer?.phone ?? "",
      customer?.line1 ?? "",
      customer?.line2 ?? "",
      customer?.city ?? "",
      customer?.postcode ?? "",
      customer?.country ?? "",
      skuFor(line.slug, line.sizeId, finishId),
      line.name,
      orientation,
      line.widthMm,
      line.heightMm,
      line.widthMm + FRAME_ADDS_MM,
      line.heightMm + FRAME_ADDS_MM,
      FRAME_FACE_MM,
      finish.moulding,
      "None",
      "Clear acrylic",
      "Archival pigment print",
      line.quantity,
      pounds(line.unitPence),
      pounds(line.linePence),
      index === 0 ? pounds(order.shippingPence) : "",
      index === 0 ? pounds(order.totalPence) : "",
      "GBP",
      noteFor(finishId),
    ];
  });

  return `\uFEFF${[HEADERS.join(","), ...rows.map((row) => row.map(cell).join(","))].join("\n")}\n`;
}
