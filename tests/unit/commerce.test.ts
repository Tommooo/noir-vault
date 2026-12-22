import { describe, expect, it } from "vitest";
import { restoreBag, addBagLine, lineKey } from "../../src/lib/bag";
import { normalizeCheckoutItems, stripeLineItems, skuFor } from "../../src/lib/checkout";
import { toFulfilmentCsv } from "../../src/lib/fulfilment-csv";
import { isPurchasableFinish } from "../../src/lib/finishes";
import { isSizeAvailable, PRODUCT } from "../../src/lib/artworks";
import { SIZES } from "../../src/lib/sizes";

describe("pricing ladder", () => {
  it("keeps the v5 GBP sizes", () => {
    expect(SIZES.map((size) => [size.id, size.pricePence])).toEqual([
      ["A3", 8900],
      ["A2", 13900],
      ["50x70", 16900],
      ["A1", 19900],
    ]);
  });
});

describe("single product", () => {
  it("offers Millionaire Loading in the four framed sizes", () => {
    expect(PRODUCT.slug).toBe("millionaire-loading");
    expect(isSizeAvailable("millionaire-loading", "A3")).toBe(true);
    expect(isSizeAvailable("millionaire-loading", "50x70")).toBe(true);
    expect(isSizeAvailable("millionaire-loading", "A1")).toBe(true);
    expect(isSizeAvailable("millionaire-loading", "A0")).toBe(false);
    expect(isSizeAvailable("fog-study-toronto-dominion", "A3")).toBe(false);
  });
});

describe("finishes", () => {
  it("only Matte Black is purchasable", () => {
    expect(isPurchasableFinish("matte-black")).toBe(true);
    expect(isPurchasableFinish("natural-oak")).toBe(false);
    expect(isPurchasableFinish("smoked-walnut")).toBe(false);
  });
});

describe("bag restore", () => {
  it("keeps Millionaire Loading lines and drops retired editions", () => {
    const lines = restoreBag(
      JSON.stringify([
        { artworkId: "millionaire-loading", size: "50x70", quantity: 1 },
        { artworkId: "fog-study-toronto-dominion", size: "A3", quantity: 1 },
      ]),
    );
    expect(lines).toEqual([
      { artworkId: "millionaire-loading", size: "50x70", finish: "matte-black", quantity: 1 },
    ]);
  });

  it("does not add unknown finishes", () => {
    const next = addBagLine(
      [{ artworkId: "millionaire-loading", size: "A2", finish: "matte-black", quantity: 1 }],
      { artworkId: "millionaire-loading", size: "A2", finish: "natural-oak" as "matte-black", quantity: 1 },
    );
    expect(next).toHaveLength(1);
    expect(lineKey(next[0])).toBe("millionaire-loading:A2:matte-black");
  });
});

describe("checkout payload", () => {
  it("validates size and price server-side and keeps sizes as separate Stripe lines", () => {
    const blocked = normalizeCheckoutItems([
      { artworkId: "millionaire-loading", size: "A0", finish: "matte-black", quantity: 1 },
    ]);
    expect(blocked.ok).toBe(false);

    const retired = normalizeCheckoutItems([
      { artworkId: "el-capitan", size: "A3", finish: "matte-black", quantity: 1 },
    ]);
    expect(retired.ok).toBe(false);

    const built = normalizeCheckoutItems([
      { artworkId: "millionaire-loading", size: "50x70", finish: "matte-black", quantity: 1, lighting: "led" },
      { artworkId: "millionaire-loading", size: "A2", finish: "matte-black", quantity: 1 },
    ]);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.quote.lines).toHaveLength(2);
    expect(built.quote.lines.map((line) => line.unitPence)).toEqual([16900, 13900]);
    expect(built.quote.shippingPence).toBe(0);
    const items = stripeLineItems(built.quote);
    expect(items.map((item) => item.price_data.product_data.metadata.sku)).toEqual([
      skuFor("millionaire-loading", "50x70", "matte-black"),
      skuFor("millionaire-loading", "A2", "matte-black"),
    ]);
    const payload = JSON.stringify(items);
    expect(payload).not.toMatch(/led|lighting/i);
    expect(payload.toLowerCase()).not.toContain("eframe");
  });
});

describe("fulfilment CSV helper", () => {
  it("exports rows without lighting and without a public supplier name", () => {
    const csv = toFulfilmentCsv({
      id: "NV-100001",
      demo: false,
      createdAt: "2026-12-22T12:00:00.000Z",
      goodsPence: 30800,
      shippingPence: 0,
      totalPence: 30800,
      lines: [
        {
          slug: "millionaire-loading",
          sizeId: "50x70",
          finishId: "matte-black",
          name: "Millionaire Loading",
          sizeLabel: "50×70",
          finishLabel: "Matte Black",
          widthMm: 500,
          heightMm: 700,
          quantity: 1,
          unitPence: 16900,
          linePence: 16900,
        },
        {
          slug: "millionaire-loading",
          sizeId: "A2",
          finishId: "matte-black",
          name: "Millionaire Loading",
          sizeLabel: "A2",
          finishLabel: "Matte Black",
          widthMm: 420,
          heightMm: 594,
          quantity: 1,
          unitPence: 13900,
          linePence: 13900,
        },
      ],
    });
    expect(csv).toContain("NV-millionaire-loading-50x70-matte-black");
    expect(csv).toContain("NV-millionaire-loading-A2-matte-black");
    expect(csv).toContain("Matte black wood gallery moulding");
    expect(csv.toLowerCase()).not.toContain("led");
    expect(csv.toLowerCase()).not.toContain("lighting");
    expect(csv.toLowerCase()).not.toContain("eframe");
  });
});
