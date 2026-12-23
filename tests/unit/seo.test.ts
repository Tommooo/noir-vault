import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_POSTER_WIDTHS, IMAGE_WIDTHS, artworkSrcSet, heroPosterSrcSet } from "../../src/lib/artworks";
import { productJsonLd } from "../../src/lib/product-schema";
import { CANONICAL_SITE_URL, canonicalUrl } from "../../src/lib/site";

const root = path.resolve(__dirname, "../..");

describe("hero poster variants", () => {
  it("exposes 640w, 960w, and 1280w WebP files for the LCP poster", () => {
    expect(HERO_POSTER_WIDTHS).toEqual([640, 960, 1280]);
    expect(IMAGE_WIDTHS).toContain(960);
    expect(heroPosterSrcSet()).toBe(
      "/images/v5/millionaire-loading-v5-640.webp 640w, /images/v5/millionaire-loading-v5-960.webp 960w, /images/v5/millionaire-loading-v5-1280.webp 1280w",
    );
    expect(artworkSrcSet("millionaire-loading", "webp")).toContain("millionaire-loading-v5-960.webp 960w");
    expect(artworkSrcSet("millionaire-loading", "avif")).toContain("millionaire-loading-v5-960.avif 960w");

    for (const width of HERO_POSTER_WIDTHS) {
      const file = path.join(root, `public/images/v5/millionaire-loading-v5-${width}.webp`);
      expect(existsSync(file), file).toBe(true);
    }

    const poster1280 = statSync(path.join(root, "public/images/v5/millionaire-loading-v5-1280.webp")).size;
    const poster960 = statSync(path.join(root, "public/images/v5/millionaire-loading-v5-960.webp")).size;
    const poster640 = statSync(path.join(root, "public/images/v5/millionaire-loading-v5-640.webp")).size;
    expect(poster1280).toBe(534518);
    expect(poster960).toBeLessThan(poster1280);
    expect(poster640).toBeLessThan(poster960);
  });
});

describe("canonical URLs", () => {
  it("uses the production origin for storefront and legal pages", () => {
    expect(CANONICAL_SITE_URL).toBe("https://noir-vault-cemc.onrender.com");
    expect(canonicalUrl("/")).toBe("https://noir-vault-cemc.onrender.com/");
    expect(canonicalUrl("/shipping")).toBe("https://noir-vault-cemc.onrender.com/shipping");
    expect(canonicalUrl("/privacy")).toBe("https://noir-vault-cemc.onrender.com/privacy");
    expect(canonicalUrl("/terms")).toBe("https://noir-vault-cemc.onrender.com/terms");
    expect(canonicalUrl("/returns")).toBe("https://noir-vault-cemc.onrender.com/returns");
  });
});

describe("product JSON-LD", () => {
  it("describes Millionaire Loading with two GBP offers, shipping, and returns", () => {
    const schema = productJsonLd();
    expect(schema["@type"]).toBe("Product");
    expect(schema.name).toBe("Millionaire Loading");
    expect(schema.brand).toEqual({ "@type": "Brand", name: "Noir Vault" });
    expect(schema.image).toBe("https://noir-vault-cemc.onrender.com/images/v5/millionaire-loading-v5-1280.webp");
    expect(schema.offers).toHaveLength(2);
    expect(schema.offers.map((offer) => [offer.name, offer.price, offer.priceCurrency, offer.availability])).toEqual([
      ["Small A4 21 × 30 cm", "59", "GBP", "https://schema.org/InStock"],
      ["Large 50 × 70 cm", "169", "GBP", "https://schema.org/InStock"],
    ]);
    for (const offer of schema.offers) {
      expect(offer.shippingDetails.shippingRate).toEqual({
        "@type": "MonetaryAmount",
        value: 0,
        currency: "GBP",
      });
      expect(offer.shippingDetails.shippingDestination.addressCountry).toBe("GB");
      expect(offer.shippingDetails.deliveryTime.transitTime.minValue).toBe(3);
      expect(offer.shippingDetails.deliveryTime.transitTime.maxValue).toBe(5);
      expect(offer.hasMerchantReturnPolicy.merchantReturnLink).toBe("https://noir-vault-cemc.onrender.com/returns");
    }
  });
});
