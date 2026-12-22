import { describe, expect, it } from "vitest";
import { restoreBag, addBagLine, lineKey } from "../../src/lib/bag";
import { normalizeCheckoutItems, stripeLineItems, skuFor } from "../../src/lib/checkout";
import { toEframeCsv } from "../../src/lib/eframe";
import { SIZES } from "../../src/lib/sizes";

describe("pricing ladder", () => {
  it("keeps the v3 GBP sizes", () => {
    expect(SIZES.map((size) => [size.id, size.pricePence])).toEqual([
      ["A3", 8900],
      ["A2", 13900],
      ["50x70", 16900],
      ["A1", 18900],
      ["70x100", 24900],
      ["A0", 34900],
    ]);
  });
});

describe("bag restore", () => {
  it("defaults legacy bags to Matte Black", () => {
    const lines = restoreBag(
      JSON.stringify([{ artworkId: "millionaire-loading", size: "50x70", quantity: 1 }]),
    );
    expect(lines).toEqual([
      { artworkId: "millionaire-loading", size: "50x70", finish: "matte-black", quantity: 1 },
    ]);
  });

  it("keeps distinct finishes as separate lines", () => {
    const lines = restoreBag(
      JSON.stringify([
        { artworkId: "silent-leverage", size: "A2", finish: "matte-black", quantity: 1 },
        { artworkId: "silent-leverage", size: "A2", finish: "natural-oak", quantity: 2 },
      ]),
    );
    expect(lines).toHaveLength(2);
    expect(lineKey(lines[0])).not.toBe(lineKey(lines[1]));
  });

  it("does not merge different finishes when adding", () => {
    const next = addBagLine(
      [{ artworkId: "zero-excuses", size: "50x70", finish: "matte-black", quantity: 1 }],
      { artworkId: "zero-excuses", size: "50x70", finish: "smoked-walnut", quantity: 1 },
    );
    expect(next).toHaveLength(2);
  });
});

describe("checkout payload", () => {
  it("keeps size and finish combinations as separate Stripe lines", () => {
    const built = normalizeCheckoutItems([
      { artworkId: "london-desk", size: "50x70", finish: "matte-black", quantity: 1, lighting: "led" },
      { artworkId: "london-desk", size: "50x70", finish: "natural-oak", quantity: 1 },
      { artworkId: "london-desk", size: "A1", finish: "matte-black", quantity: 1 },
    ]);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.quote.lines).toHaveLength(3);
    const items = stripeLineItems(built.quote);
    expect(items.map((item) => item.price_data.product_data.metadata.sku)).toEqual([
      skuFor("london-desk", "50x70", "matte-black"),
      skuFor("london-desk", "50x70", "natural-oak"),
      skuFor("london-desk", "A1", "matte-black"),
    ]);
    const payload = JSON.stringify(items);
    expect(payload).not.toMatch(/led|lighting/i);
  });
});

describe("eFrame CSV", () => {
  it("exports separate rows per finish and omits lighting", () => {
    const csv = toEframeCsv({
      id: "NV-100001",
      demo: false,
      createdAt: "2026-12-22T12:00:00.000Z",
      goodsPence: 33800,
      shippingPence: 0,
      totalPence: 33800,
      lines: [
        {
          slug: "asymmetric-risk",
          sizeId: "50x70",
          finishId: "matte-black",
          name: "Asymmetric Risk",
          sizeLabel: "50×70 cm",
          finishLabel: "Matte Black",
          widthMm: 500,
          heightMm: 700,
          quantity: 1,
          unitPence: 16900,
          linePence: 16900,
        },
        {
          slug: "asymmetric-risk",
          sizeId: "50x70",
          finishId: "smoked-walnut",
          name: "Asymmetric Risk",
          sizeLabel: "50×70 cm",
          finishLabel: "Smoked Walnut",
          widthMm: 500,
          heightMm: 700,
          quantity: 1,
          unitPence: 16900,
          linePence: 16900,
        },
      ],
    });
    expect(csv).toContain("NV-asymmetric-risk-50x70-matte-black");
    expect(csv).toContain("NV-asymmetric-risk-50x70-smoked-walnut");
    expect(csv).toContain("Matte black wood gallery moulding");
    expect(csv).toContain("Smoked walnut wood gallery moulding");
    expect(csv.toLowerCase()).not.toContain("led");
    expect(csv.toLowerCase()).not.toContain("lighting");
  });
});
