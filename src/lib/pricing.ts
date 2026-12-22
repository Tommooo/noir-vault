export const FREE_SHIPPING_PENCE = 8000;
export const SHIPPING_PENCE = 895;

const whole = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

const precise = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatGBP(pence: number) {
  const pounds = pence / 100;
  return Number.isInteger(pounds) ? whole.format(pounds) : precise.format(pounds);
}

export type QuoteInput = {
  slug: string;
  sizeId: string;
  finishId: string;
  name: string;
  sizeLabel: string;
  finishLabel: string;
  widthMm: number;
  heightMm: number;
  unitPence: number;
  quantity: number;
};

export type QuoteLine = QuoteInput & {
  linePence: number;
};

export type CartQuote = {
  lines: QuoteLine[];
  quantity: number;
  goodsPence: number;
  shippingPence: number;
  totalPence: number;
  remainingForFreeShippingPence: number;
  freeShipping: boolean;
};

export function quoteCart(input: QuoteInput[]): CartQuote {
  const lines = input.map((line) => ({
    ...line,
    linePence: line.unitPence * line.quantity,
  }));
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const goodsPence = lines.reduce((sum, line) => sum + line.linePence, 0);
  const freeShipping = goodsPence >= FREE_SHIPPING_PENCE;
  const shippingPence = goodsPence === 0 || freeShipping ? 0 : SHIPPING_PENCE;

  return {
    lines,
    quantity,
    goodsPence,
    shippingPence,
    totalPence: goodsPence + shippingPence,
    remainingForFreeShippingPence: goodsPence === 0 ? FREE_SHIPPING_PENCE : Math.max(0, FREE_SHIPPING_PENCE - goodsPence),
    freeShipping,
  };
}
