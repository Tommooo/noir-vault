import { FRAME_FACE_MM } from "@/lib/sizes";
import type { OrderSnapshot } from "@/lib/order";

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

const NOTE =
  "White-label drop-ship via eFrame UK. Portrait giclée on fine-art paper. Matte black wood gallery moulding, 20mm face. No mount. Clarity+ acrylic. Ready to hang. Do not include framer branding. Ship to the customer address.";

function cell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function pounds(pence: number) {
  return (pence / 100).toFixed(2);
}

export function toEframeCsv(order: OrderSnapshot) {
  const customer = order.customer;
  const rows = order.lines.map((line, index) => [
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
    `NV-${line.slug}-${line.sizeId}`,
    line.name,
    "portrait",
    line.widthMm,
    line.heightMm,
    line.widthMm + FRAME_FACE_MM * 2,
    line.heightMm + FRAME_FACE_MM * 2,
    FRAME_FACE_MM,
    "Matte black wood gallery moulding",
    "None",
    "Clarity+ acrylic",
    "Fine-art giclée",
    line.quantity,
    pounds(line.unitPence),
    pounds(line.linePence),
    index === 0 ? pounds(order.shippingPence) : "",
    index === 0 ? pounds(order.totalPence) : "",
    "GBP",
    NOTE,
  ]);

  return `\uFEFF${[HEADERS.join(","), ...rows.map((row) => row.map(cell).join(","))].join("\n")}\n`;
}
