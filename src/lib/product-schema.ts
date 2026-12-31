import { PRODUCT } from "@/lib/artworks";
import { skuFor } from "@/lib/checkout";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { CANONICAL_SITE_URL, CONTACT_EMAIL, DELIVERY_DAYS, RETURN_DAYS, SITE_DESCRIPTION, SITE_NAME, canonicalUrl } from "@/lib/site";
import { SIZES, formatDimensions } from "@/lib/sizes";

/** The poster first, then the product photo and two rooms. */
const PRODUCT_IMAGES = ["nice-try-1280.webp", "order.jpg", "desk-noir-1400.webp", "sofa-large-noir-1400.webp"].map(
  (file) => `${CANONICAL_SITE_URL}/images/print/${file}`,
);
const RETURNS_URL = canonicalUrl("/returns");

function offerName(size: (typeof SIZES)[number]) {
  if (size.id === "a4") return "Small A4 21 × 30 cm";
  return "Large 50 × 70 cm";
}

function shippingDetails() {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: {
      "@type": "MonetaryAmount",
      value: 0,
      currency: "GBP",
    },
    shippingDestination: {
      "@type": "DefinedRegion",
      addressCountry: "GB",
    },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      transitTime: {
        "@type": "QuantitativeValue",
        minValue: DELIVERY_DAYS.min,
        maxValue: DELIVERY_DAYS.max,
        unitCode: "DAY",
      },
    },
  };
}

function merchantReturnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "GB",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: RETURN_DAYS,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
    merchantReturnLink: RETURNS_URL,
  };
}

export function productJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: PRODUCT.name,
    description: SITE_DESCRIPTION,
    image: PRODUCT_IMAGES,
    material: "Archival pigment print on fine-art paper, matte black wood frame, clear acrylic",
    color: "Black",
    brand: { "@type": "Brand", name: SITE_NAME },
    sku: skuFor(PRODUCT.slug, "50x70", DEFAULT_FINISH_ID),
    offers: SIZES.map((size) => ({
      "@type": "Offer",
      name: offerName(size),
      sku: skuFor(PRODUCT.slug, size.id, DEFAULT_FINISH_ID),
      url: canonicalUrl("/"),
      price: String(size.pricePence / 100),
      priceCurrency: "GBP",
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      description: `${PRODUCT.name} framed print, ${formatDimensions(size, PRODUCT.orientation)}`,
      shippingDetails: shippingDetails(),
      hasMerchantReturnPolicy: merchantReturnPolicy(),
    })),
  };
}

/** The shop itself, so search engines can tie the name, the logo and the address together. */
export function storeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: SITE_NAME,
    url: canonicalUrl("/"),
    logo: canonicalUrl("/icon.png"),
    email: CONTACT_EMAIL,
    hasMerchantReturnPolicy: merchantReturnPolicy(),
  };
}

export function productJsonLdScript() {
  return JSON.stringify([productJsonLd(), storeJsonLd()]).replace(/</g, "\\u003c");
}
