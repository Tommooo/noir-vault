import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_POSTER_WIDTHS, IMAGE_WIDTHS, artworkSrcSet, heroPosterSrcSet } from "../../src/lib/artworks";
import { productJsonLd } from "../../src/lib/product-schema";
import { CANONICAL_SITE_URL, canonicalUrl, isSearchIndexable, OLD_SITE_URL, shopAddress } from "../../src/lib/site";

const root = path.resolve(__dirname, "../..");

describe("hero poster variants", () => {
  it("exposes four WebP files for the LCP poster", () => {
    expect(HERO_POSTER_WIDTHS).toEqual([640, 800, 960, 1280]);
    expect(IMAGE_WIDTHS).toContain(960);
    expect(heroPosterSrcSet()).toBe(
      "/images/real/millionaire-loading-640.webp 640w, /images/real/millionaire-loading-800.webp 800w, /images/real/millionaire-loading-960.webp 960w, /images/real/millionaire-loading-1280.webp 1280w",
    );
    expect(artworkSrcSet("millionaire-loading", "webp")).toContain("millionaire-loading-960.webp 960w");
    expect(artworkSrcSet("millionaire-loading", "avif")).toContain("millionaire-loading-960.avif 960w");

    for (const width of HERO_POSTER_WIDTHS) {
      const file = path.join(root, `public/images/real/millionaire-loading-${width}.webp`);
      expect(existsSync(file), file).toBe(true);
    }

    const poster1280 = statSync(path.join(root, "public/images/real/millionaire-loading-1280.webp")).size;
    const poster960 = statSync(path.join(root, "public/images/real/millionaire-loading-960.webp")).size;
    const poster640 = statSync(path.join(root, "public/images/real/millionaire-loading-640.webp")).size;
    // WebP is only the spare for old browsers. The poster is far more detailed than the last one, so it gets more room.
    expect(poster1280).toBeLessThan(300_000);
    expect(poster960).toBeLessThan(poster1280);
    expect(poster640).toBeLessThan(poster960);
    // These are the ones a modern iPhone loads first.
    expect(statSync(path.join(root, "public/images/real/millionaire-loading-800.avif")).size).toBeLessThan(115_000);
    expect(statSync(path.join(root, "public/images/real/millionaire-loading-960.avif")).size).toBeLessThan(150_000);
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

describe("search indexing", () => {
  it("keeps previews and local builds out of search, and the live shop in", () => {
    expect(isSearchIndexable("https://noir-vault-preview.onrender.com")).toBe(false);
    expect(isSearchIndexable("http://localhost:3000")).toBe(false);
    expect(isSearchIndexable(CANONICAL_SITE_URL)).toBe(true);
    expect(isSearchIndexable("https://www.noirvault.example")).toBe(true);
  });
});

describe("moving to a real domain", () => {
  it("uses the domain once it is set, and ignores anything that is not one", () => {
    expect(shopAddress("https://noirvault.uk/")).toBe("https://noirvault.uk");
    for (const wrong of [undefined, "", "noirvault.uk", "http://noirvault.uk", "http://localhost:3000", "https://noir-vault-preview.onrender.com"]) {
      expect(shopAddress(wrong)).toBe(OLD_SITE_URL);
    }
  });
});

describe("product JSON-LD", () => {
  it("describes Millionaire Loading with two GBP offers, shipping, and returns", () => {
    const schema = productJsonLd();
    expect(schema["@type"]).toBe("Product");
    expect(schema.name).toBe("Millionaire Loading");
    expect(schema.brand).toEqual({ "@type": "Brand", name: "Noir Vault" });
    expect(schema.image[0]).toBe("https://noir-vault-cemc.onrender.com/images/real/millionaire-loading-1280.webp");
    for (const image of schema.image) expect(existsSync(path.join(root, "public", new URL(image).pathname)), image).toBe(true);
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
      expect(offer.hasMerchantReturnPolicy.returnPolicyCategory).toBe("https://schema.org/MerchantReturnFiniteReturnWindow");
      expect(offer.hasMerchantReturnPolicy.merchantReturnDays).toBe(14);
      expect(offer.hasMerchantReturnPolicy.merchantReturnLink).toBe("https://noir-vault-cemc.onrender.com/returns");
    }
  });
});
