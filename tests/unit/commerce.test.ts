import { describe, expect, it } from "vitest";
import { restoreBag, addBagLine, lineKey } from "../../src/lib/bag";
import { normalizeCheckoutItems, stripeLineItems, skuFor, stripeMode } from "../../src/lib/checkout";
import { toFulfilmentCsv } from "../../src/lib/fulfilment-csv";
import { isPurchasableFinish } from "../../src/lib/finishes";
import { isSizeAvailable, PRODUCT } from "../../src/lib/artworks";
import { SIZES } from "../../src/lib/sizes";

describe("pricing", () => {
  it("sells Small A4 at £59 and Large 50 × 70 cm at £169", () => {
    expect(SIZES.map((size) => [size.id, size.pricePence])).toEqual([
      ["a4", 5900],
      ["50x70", 16900],
    ]);
  });
});

describe("stripe mode", () => {
  it("treats live secret and restricted keys as live after trimming", () => {
    expect(stripeMode("sk_live_abc")).toBe("live");
    expect(stripeMode(" rk_live_abc ")).toBe("live");
    expect(stripeMode("sk_test_abc")).toBe("test");
  });
});

describe("single product", () => {
  it("offers Millionaire Loading in A4 and 50 × 70 cm only", () => {
    expect(PRODUCT.slug).toBe("millionaire-loading");
    expect(isSizeAvailable("millionaire-loading", "a4")).toBe(true);
    expect(isSizeAvailable("millionaire-loading", "50x70")).toBe(true);
    expect(isSizeAvailable("millionaire-loading", "A3")).toBe(false);
    expect(isSizeAvailable("millionaire-loading", "A2")).toBe(false);
    expect(isSizeAvailable("millionaire-loading", "A1")).toBe(false);
    expect(isSizeAvailable("fog-study-toronto-dominion", "50x70")).toBe(false);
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
  it("keeps A4 and 50 × 70 lines and drops retired sizes and editions", () => {
    const lines = restoreBag(
      JSON.stringify([
        { artworkId: "millionaire-loading", size: "A4", quantity: 1 },
        { artworkId: "millionaire-loading", size: "50x70", quantity: 1 },
        { artworkId: "millionaire-loading", size: "A3", quantity: 1 },
        { artworkId: "fog-study-toronto-dominion", size: "A3", quantity: 1 },
      ]),
    );
    expect(lines).toEqual([
      { artworkId: "millionaire-loading", size: "a4", finish: "matte-black", quantity: 1 },
      { artworkId: "millionaire-loading", size: "50x70", finish: "matte-black", quantity: 1 },
    ]);
  });

  it("does not add unknown finishes", () => {
    const next = addBagLine(
      [{ artworkId: "millionaire-loading", size: "50x70", finish: "matte-black", quantity: 1 }],
      { artworkId: "millionaire-loading", size: "50x70", finish: "natural-oak" as "matte-black", quantity: 1 },
    );
    expect(next).toHaveLength(1);
    expect(lineKey(next[0])).toBe("millionaire-loading:50x70:matte-black");
  });
});

describe("checkout payload", () => {
  it("defaults to 50 × 70 cm, prices both sizes server-side, and maps SKUs", () => {
    const blocked = normalizeCheckoutItems([
      { artworkId: "millionaire-loading", size: "A2", finish: "matte-black", quantity: 1 },
    ]);
    expect(blocked.ok).toBe(false);

    const retired = normalizeCheckoutItems([
      { artworkId: "el-capitan", size: "50x70", finish: "matte-black", quantity: 1 },
    ]);
    expect(retired.ok).toBe(false);

    const built = normalizeCheckoutItems([
      { artworkId: "millionaire-loading", finish: "matte-black", quantity: 1, lighting: "led" },
      { artworkId: "millionaire-loading", size: "A4", finish: "matte-black", quantity: 1 },
    ]);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.quote.lines).toHaveLength(2);
    expect(built.quote.lines.map((line) => [line.sizeId, line.unitPence])).toEqual([
      ["50x70", 16900],
      ["a4", 5900],
    ]);
    expect(built.quote.shippingPence).toBe(0);
    const items = stripeLineItems(built.quote);
    expect(items.map((item) => item.price_data.product_data.metadata.sku)).toEqual([
      skuFor("millionaire-loading", "50x70", "matte-black"),
      skuFor("millionaire-loading", "a4", "matte-black"),
    ]);
    expect(skuFor("millionaire-loading", "a4", "matte-black")).toBe("NV-millionaire-loading-a4-matte-black");
    expect(skuFor("millionaire-loading", "50x70", "matte-black")).toBe("NV-millionaire-loading-50x70-matte-black");
    const payload = JSON.stringify(items);
    expect(payload).not.toMatch(/led|lighting/i);
    expect(payload.toLowerCase()).not.toContain("eframe");
  });

  it("keeps free UK delivery on a single A4 print", () => {
    const built = normalizeCheckoutItems([
      { artworkId: "millionaire-loading", size: "a4", finish: "matte-black", quantity: 1 },
    ]);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.quote.goodsPence).toBe(5900);
    expect(built.quote.shippingPence).toBe(0);
  });
});

describe("fulfilment CSV helper", () => {
  it("exports rows without lighting and without a public supplier name", () => {
    const csv = toFulfilmentCsv({
      id: "NV-100001",
      demo: false,
      createdAt: "2026-12-22T12:00:00.000Z",
      goodsPence: 22800,
      shippingPence: 0,
      totalPence: 22800,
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
          sizeId: "a4",
          finishId: "matte-black",
          name: "Millionaire Loading",
          sizeLabel: "A4",
          finishLabel: "Matte Black",
          widthMm: 210,
          heightMm: 300,
          quantity: 1,
          unitPence: 5900,
          linePence: 5900,
        },
      ],
    });
    expect(csv).toContain("NV-millionaire-loading-50x70-matte-black");
    expect(csv).toContain("NV-millionaire-loading-a4-matte-black");
    expect(csv).toContain("Matte black wood gallery moulding");
    expect(csv.toLowerCase()).not.toContain("led");
    expect(csv.toLowerCase()).not.toContain("lighting");
    expect(csv.toLowerCase()).not.toContain("eframe");
  });
});
