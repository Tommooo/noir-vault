import { getArtwork, isArtworkSlug, isSizeAvailable } from "@/lib/artworks";
import { DEFAULT_FINISH_ID, getFinish, isFinishId, isPurchasableFinish } from "@/lib/finishes";
import { quoteCart, type CartQuote, type QuoteInput } from "@/lib/pricing";
import { DEFAULT_SIZE_ID, getSize, isSizeId, MAX_LINES, MAX_QTY, normalizeSizeId, orientedSize } from "@/lib/sizes";

export type CheckoutItem = {
  artworkId?: unknown;
  size?: unknown;
  finish?: unknown;
  quantity?: unknown;
  lighting?: unknown;
  led?: unknown;
};

export type NormalizedLine = {
  slug: string;
  sizeId: string;
  finishId: string;
  quantity: number;
};

export type CheckoutBuild =
  | { ok: true; quote: CartQuote; lines: NormalizedLine[] }
  | { ok: false; error: string; status: number };

export function skuFor(slug: string, sizeId: string, finishId: string) {
  return `NV-${slug}-${sizeId}-${finishId}`;
}

export function normalizeCheckoutItems(items: CheckoutItem[]): CheckoutBuild {
  if (items.length === 0) {
    return { ok: false, error: "The bag is empty.", status: 400 };
  }
  if (items.length > MAX_LINES) {
    return { ok: false, error: "That’s more lines than we can check out at once.", status: 400 };
  }

  const merged = new Map<string, NormalizedLine>();
  for (const item of items) {
    if (!item || typeof item.artworkId !== "string" || !isArtworkSlug(item.artworkId)) {
      return { ok: false, error: "That print isn’t in the vault.", status: 400 };
    }
    const rawSize = item.size == null || item.size === "" ? DEFAULT_SIZE_ID : item.size;
    const sizeId = typeof rawSize === "string" ? normalizeSizeId(rawSize) : rawSize;
    if (typeof sizeId !== "string" || !isSizeId(sizeId) || !isSizeAvailable(item.artworkId, sizeId)) {
      return { ok: false, error: "Choose Small A4 or Large 50 × 70 cm.", status: 400 };
    }
    if (item.finish != null && (typeof item.finish !== "string" || !isFinishId(item.finish))) {
      return { ok: false, error: "Choose the matte-black frame.", status: 400 };
    }
    if (item.finish != null && !isPurchasableFinish(item.finish)) {
      return { ok: false, error: "Choose the matte-black frame.", status: 400 };
    }
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
      return { ok: false, error: "Choose between 1 and 99 of this print.", status: 400 };
    }
    const finishId = item.finish == null ? DEFAULT_FINISH_ID : item.finish;
    if (!isPurchasableFinish(finishId)) {
      return { ok: false, error: "Choose the matte-black frame.", status: 400 };
    }
    const key = `${item.artworkId}:${sizeId}:${finishId}`;
    const existing = merged.get(key);
    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > MAX_QTY) {
      return { ok: false, error: "Choose between 1 and 99 of this print.", status: 400 };
    }
    merged.set(key, { slug: item.artworkId, sizeId, finishId, quantity: nextQty });
  }

  const input: QuoteInput[] = [];
  for (const line of merged.values()) {
    const artwork = getArtwork(line.slug);
    if (!artwork || !isSizeId(line.sizeId) || !isFinishId(line.finishId)) continue;
    const size = getSize(line.sizeId);
    const finish = getFinish(line.finishId);
    const print = orientedSize(size, artwork.orientation);
    input.push({
      slug: artwork.slug,
      sizeId: size.id,
      finishId: finish.id,
      name: artwork.name,
      sizeLabel: size.label,
      finishLabel: finish.label,
      widthMm: print.widthMm,
      heightMm: print.heightMm,
      unitPence: size.pricePence,
      quantity: line.quantity,
    });
  }

  return { ok: true, quote: quoteCart(input), lines: [...merged.values()] };
}

export function productImageUrl(origin: string) {
  return `${origin.replace(/\/$/, "")}/images/franklin/order.jpg`;
}

/** One line that says what to make, so an order can be read straight off the Stripe payment. */
export function orderSummary(quote: CartQuote) {
  return quote.lines
    .map((line) => `${line.quantity} × ${line.name}, ${line.sizeId === "a4" ? "Small A4" : "Large 50 × 70 cm"}, ${line.finishLabel}`)
    .join("; ");
}

export function stripeLineItems(quote: CartQuote, imageUrl?: string) {
  return quote.lines.map((line) => {
    const finish = isFinishId(line.finishId) ? getFinish(line.finishId) : getFinish(DEFAULT_FINISH_ID);
    return {
      quantity: line.quantity,
      price_data: {
        currency: "gbp" as const,
        unit_amount: line.unitPence,
        product_data: {
          name: `${line.name}, ${line.sizeId === "a4" ? "Small A4" : "Large 50 × 70 cm"}, framed`,
          description: `Archival pigment print, ${finish.moulding}, no mount, clear acrylic front. Print ${line.widthMm}×${line.heightMm}mm.`,
          ...(imageUrl ? { images: [imageUrl] } : {}),
          metadata: {
            sku: skuFor(line.slug, line.sizeId, line.finishId),
            artwork_id: line.slug,
            artwork_title: line.name,
            size_id: line.sizeId,
            finish_id: line.finishId,
            print_width_mm: String(line.widthMm),
            print_height_mm: String(line.heightMm),
            frame: finish.id,
            fulfilment: "uk-workshop",
          },
        },
      },
    };
  });
}

export function normalizeStripeKey(key: string | undefined) {
  let value = key?.trim() ?? "";
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

export function stripeMode(key: string | undefined) {
  const value = normalizeStripeKey(key);
  if (!value) return "unset" as const;
  if (value.startsWith("sk_live_") || value.startsWith("rk_live_")) return "live" as const;
  if (value.startsWith("sk_test_") || value.startsWith("rk_test_")) return "test" as const;
  return "test" as const;
}
