import { PRODUCT } from "@/lib/artworks";
import { skuFor } from "@/lib/checkout";
import { DEFAULT_FINISH_ID } from "@/lib/finishes";
import { canonicalUrl, SITE_NAME } from "@/lib/site";
import { formatDimensions, SIZES } from "@/lib/sizes";

export const dynamic = "force-static";

const esc = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Both sizes in the form Google Shopping reads. Give Merchant Center this address and it keeps itself up to date. */
export function GET() {
  const items = SIZES.map((size) => {
    const dimensions = formatDimensions(size, PRODUCT.orientation);
    const fields = {
      id: skuFor(PRODUCT.slug, size.id, DEFAULT_FINISH_ID),
      item_group_id: PRODUCT.slug,
      title: `${PRODUCT.name} framed art print, loading bar and cash, ${dimensions}`,
      description: `A framed art print of a loading bar stuck at 63% over banded cash, a car key, a gold bar, a gun and a pile of notes. Archival pigment print on fine-art paper, ${dimensions}, in a 20 mm matte black wood frame behind clear acrylic. Framed to order in the UK. It is a printed picture and does not light up.`,
      link: canonicalUrl(`/?size=${size.id}&from=google-shopping`),
      image_link: canonicalUrl("/images/real/order.jpg"),
      availability: "in_stock",
      price: `${(size.pricePence / 100).toFixed(2)} GBP`,
      brand: SITE_NAME,
      condition: "new",
      identifier_exists: "no",
      size: dimensions,
      color: "Black/Green",
      material: "Wood",
      google_product_category: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork",
    };
    const more = ["night-1400.webp", "office-1400.webp", "corner-1400.webp"].map((file) => `<g:additional_image_link>${esc(canonicalUrl(`/images/real/${file}`))}</g:additional_image_link>`).join("");
    const tags = Object.entries(fields).map(([name, value]) => `<g:${name}>${esc(value)}</g:${name}>`);
    return `<item>${tags.join("")}${more}<g:shipping><g:country>GB</g:country><g:price>0.00 GBP</g:price></g:shipping></item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${SITE_NAME}</title><link>${esc(canonicalUrl("/"))}</link><description>${PRODUCT.name}, framed to order in the UK.</description>${items.join("")}</channel></rss>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
