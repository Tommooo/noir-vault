import { describe, expect, it } from "vitest";
import { restoreBag, addBagLine, lineKey } from "../../src/lib/bag";
import { normalizeCheckoutItems, stripeLineItems, skuFor } from "../../src/lib/checkout";
import { toFulfilmentCsv } from "../../src/lib/fulfilment-csv";
import { isPurchasableFinish } from "../../src/lib/finishes";
import { isSizeAvailable } from "../../src/lib/artworks";
import { SIZES } from "../../src/lib/sizes";

describe("pricing ladder", () => {
  it("keeps the GBP sizes", () => {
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

describe("print size availability", () => {
  it("offers large sizes only where the source photograph can print cleanly", () => {
    expect(isSizeAvailable("fog-study-toronto-dominion", "A0")).toBe(true);
    expect(isSizeAvailable("rooftop-geometry", "A2")).toBe(true);
    expect(isSizeAvailable("rooftop-geometry", "50x70")).toBe(false);
    expect(isSizeAvailable("karnak-colonnade", "A1")).toBe(false);
    expect(isSizeAvailable("mediterranean-horizon-mount-agde", "50x70")).toBe(true);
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
  it("defaults legacy bags to Matte Black", () => {
    const lines = restoreBag(
      JSON.stringify([{ artworkId: "fog-study-toronto-dominion", size: "50x70", quantity: 1 }]),
    );
    expect(lines).toEqual([
      { artworkId: "fog-study-toronto-dominion", size: "50x70", finish: "matte-black", quantity: 1 },
    ]);
  });

  it("coerces unconfirmed finishes back to Matte Black", () => {
    const lines = restoreBag(
      JSON.stringify([
        { artworkId: "rooftop-geometry", size: "A2", finish: "matte-black", quantity: 1 },
        { artworkId: "rooftop-geometry", size: "A2", finish: "natural-oak", quantity: 2 },
      ]),
    );
    expect(lines).toEqual([
      { artworkId: "rooftop-geometry", size: "A2", finish: "matte-black", quantity: 3 },
    ]);
  });

  it("does not add coming-soon finishes", () => {
    const next = addBagLine(
      [{ artworkId: "el-capitan", size: "50x70", finish: "matte-black", quantity: 1 }],
      { artworkId: "el-capitan", size: "50x70", finish: "smoked-walnut", quantity: 1 },
    );
    expect(next).toHaveLength(1);
    expect(lineKey(next[0])).toBe("el-capitan:50x70:matte-black");
  });
});

describe("checkout payload", () => {
  it("keeps size combinations as separate Stripe lines and rejects coming-soon finishes", () => {
    const blocked = normalizeCheckoutItems([
      { artworkId: "crystal-palace-upper-gallery", size: "50x70", finish: "natural-oak", quantity: 1 },
    ]);
    expect(blocked.ok).toBe(false);

    const oversized = normalizeCheckoutItems([
      { artworkId: "rooftop-geometry", size: "A0", finish: "matte-black", quantity: 1 },
    ]);
    expect(oversized.ok).toBe(false);

    const built = normalizeCheckoutItems([
      { artworkId: "crystal-palace-upper-gallery", size: "50x70", finish: "matte-black", quantity: 1, lighting: "led" },
      { artworkId: "crystal-palace-upper-gallery", size: "A2", finish: "matte-black", quantity: 1 },
    ]);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.quote.lines).toHaveLength(2);
    const items = stripeLineItems(built.quote);
    expect(items.map((item) => item.price_data.product_data.metadata.sku)).toEqual([
      skuFor("crystal-palace-upper-gallery", "50x70", "matte-black"),
      skuFor("crystal-palace-upper-gallery", "A2", "matte-black"),
    ]);
    const payload = JSON.stringify(items);
    expect(payload).not.toMatch(/led|lighting/i);
    expect(payload.toLowerCase()).not.toContain("eframe");
  });

  it("swaps print dimensions for the landscape edition", () => {
    const built = normalizeCheckoutItems([
      { artworkId: "mediterranean-horizon-mount-agde", size: "A3", finish: "matte-black", quantity: 1 },
    ]);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.quote.lines[0]?.widthMm).toBe(420);
    expect(built.quote.lines[0]?.heightMm).toBe(297);
  });
});

describe("fulfilment CSV helper", () => {
  it("exports rows without lighting and without a public supplier name", () => {
    const csv = toFulfilmentCsv({
      id: "NV-100001",
      demo: false,
      createdAt: "2026-12-22T12:00:00.000Z",
      goodsPence: 33800,
      shippingPence: 0,
      totalPence: 33800,
      lines: [
        {
          slug: "el-capitan",
          sizeId: "50x70",
          finishId: "matte-black",
          name: "El Capitan",
          sizeLabel: "50×70 cm",
          finishLabel: "Matte Black",
          widthMm: 500,
          heightMm: 700,
          quantity: 1,
          unitPence: 16900,
          linePence: 16900,
        },
        {
          slug: "el-capitan",
          sizeId: "A2",
          finishId: "matte-black",
          name: "El Capitan",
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
    expect(csv).toContain("NV-el-capitan-50x70-matte-black");
    expect(csv).toContain("NV-el-capitan-A2-matte-black");
    expect(csv).toContain("Matte black wood gallery moulding");
    expect(csv.toLowerCase()).not.toContain("led");
    expect(csv.toLowerCase()).not.toContain("lighting");
    expect(csv.toLowerCase()).not.toContain("eframe");
  });
});
