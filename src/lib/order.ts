import type { CartQuote } from "@/lib/pricing";

export const ORDER_STORAGE_KEY = "noirvault-order";

export type OrderCustomer = {
  name: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
};

export type OrderSnapshot = {
  id: string;
  demo: boolean;
  createdAt: string;
  lines: Array<{
    slug: string;
    sizeId: string;
    finishId: string;
    name: string;
    sizeLabel: string;
    finishLabel: string;
    widthMm: number;
    heightMm: number;
    quantity: number;
    unitPence: number;
    linePence: number;
  }>;
  goodsPence: number;
  shippingPence: number;
  totalPence: number;
  customer?: OrderCustomer;
};

export function toSnapshot(
  quote: CartQuote,
  extra: { id: string; demo: boolean; createdAt: string },
): OrderSnapshot {
  return {
    ...extra,
    lines: quote.lines.map((line) => ({
      slug: line.slug,
      sizeId: line.sizeId,
      finishId: line.finishId,
      name: line.name,
      sizeLabel: line.sizeLabel,
      finishLabel: line.finishLabel,
      widthMm: line.widthMm,
      heightMm: line.heightMm,
      quantity: line.quantity,
      unitPence: line.unitPence,
      linePence: line.linePence,
    })),
    goodsPence: quote.goodsPence,
    shippingPence: quote.shippingPence,
    totalPence: quote.totalPence,
  };
}
