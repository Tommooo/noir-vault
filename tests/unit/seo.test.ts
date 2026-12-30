import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_POSTER_WIDTHS, IMAGE_WIDTHS, artworkSrcSet, heroPosterSrcSet } from "../../src/lib/artworks";
import { productJsonLd } from "../../src/lib/product-schema";
import { CANONICAL_SITE_URL, canonicalUrl, isSearchIndexable, OLD_SITE_URL, shopAddress } from "../../src/lib/site";

const root = path.resolve(__dirname, "../..");

describe("hero poster variants", () => {
  it("exposes four WebP files of the poster, and a light first picture", () => {
    expect(HERO_POSTER_WIDTHS).toEqual([640, 800, 960, 1280]);
    expect(IMAGE_WIDTHS).toContain(960);
    expect(heroPosterSrcSet()).toBe(
      "/images/xray/full-disclosure-640.webp 640w, /images/xray/full-disclosure-800.webp 800w, /images/xray/full-disclosure-960.webp 960w, /images/xray/full-disclosure-1280.webp 1280w",
    );
    expect(artworkSrcSet("full-disclosure", "webp")).toContain("full-disclosure-960.webp 960w");
    expect(artworkSrcSet("full-disclosure", "avif")).toContain("full-disclosure-960.avif 960w");

    for (const width of HERO_POSTER_WIDTHS) {
      const file = path.join(root, `public/images/xray/full-disclosure-${width}.webp`);
      expect(existsSync(file), file).toBe(true);
    }

    const poster1280 = statSync(path.join(root, "public/images/xray/full-disclosure-1280.webp")).size;
    const poster960 = statSync(path.join(root, "public/images/xray/full-disclosure-960.webp")).size;
    const poster640 = statSync(path.join(root, "public/images/xray/full-disclosure-640.webp")).size;
    // WebP is only the spare for old browsers.
    expect(poster1280).toBeLessThan(220_000);
    expect(poster960).toBeLessThan(poster1280);
    expect(poster640).toBeLessThan(poster960);
    // These are the ones a phone or a computer shows first, before the live X-ray is ready.
    expect(statSync(path.join(root, "public/images/xray/front-1000.avif")).size).toBeLessThan(45_000);
    expect(statSync(path.join(root, "public/images/xray/front-2000.avif")).size).toBeLessThan(100_000);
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
  it("describes Full Disclosure with two GBP offers, shipping, and returns", () => {
    const schema = productJsonLd();
    expect(schema["@type"]).toBe("Product");
    expect(schema.name).toBe("Full Disclosure");
    expect(schema.brand).toEqual({ "@type": "Brand", name: "Noir Vault" });
    expect(schema.image[0]).toBe("https://noir-vault-cemc.onrender.com/images/xray/full-disclosure-1280.webp");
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
