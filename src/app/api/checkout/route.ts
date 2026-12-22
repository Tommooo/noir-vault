import { createHash } from "node:crypto";
import Stripe from "stripe";
import { getArtwork, isArtworkSlug } from "@/lib/artworks";
import { quoteCart, type QuoteInput } from "@/lib/pricing";
import { getSize, isSizeId, MAX_LINES, MAX_QTY } from "@/lib/sizes";

type Item = { artworkId?: unknown; size?: unknown; quantity?: unknown };

function originFrom(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

function orderId() {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `NV-${n}`;
}

export async function POST(request: Request) {
  let payload: { items?: Item[] };
  try {
    payload = (await request.json()) as { items?: Item[] };
  } catch {
    return Response.json({ error: "We couldn’t read that bag." }, { status: 400 });
  }

  const items = Array.isArray(payload.items) ? payload.items : [];
  if (items.length === 0) {
    return Response.json({ error: "The bag is empty." }, { status: 400 });
  }
  if (items.length > MAX_LINES) {
    return Response.json({ error: "That’s more lines than we can check out at once." }, { status: 400 });
  }

  const merged = new Map<string, { slug: string; sizeId: string; quantity: number }>();
  for (const item of items) {
    if (!item || typeof item.artworkId !== "string" || !isArtworkSlug(item.artworkId)) {
      return Response.json({ error: "One of those editions isn’t in the vault." }, { status: 400 });
    }
    if (typeof item.size !== "string" || !isSizeId(item.size)) {
      return Response.json({ error: "Choose a size for each edition." }, { status: 400 });
    }
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
      return Response.json({ error: "Choose between 1 and 99 of each size." }, { status: 400 });
    }
    const key = `${item.artworkId}:${item.size}`;
    const existing = merged.get(key);
    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > MAX_QTY) {
      return Response.json({ error: "Choose between 1 and 99 of each size." }, { status: 400 });
    }
    merged.set(key, { slug: item.artworkId, sizeId: item.size, quantity: nextQty });
  }

  const input: QuoteInput[] = [];
  for (const line of merged.values()) {
    const artwork = getArtwork(line.slug);
    if (!artwork || !isSizeId(line.sizeId)) continue;
    const size = getSize(line.sizeId);
    input.push({
      slug: artwork.slug,
      sizeId: size.id,
      name: artwork.name,
      sizeLabel: size.label,
      widthMm: size.widthMm,
      heightMm: size.heightMm,
      unitPence: size.pricePence,
      quantity: line.quantity,
    });
  }

  const quote = quoteCart(input);
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    return Response.json(
      {
        error:
          "Stripe isn’t configured yet. Add STRIPE_SECRET_KEY before checkout can take payment. Your bag is saved.",
      },
      { status: 503 },
    );
  }

  const id = orderId();
  const idempotencyKey = createHash("sha256")
    .update(
      JSON.stringify({
        items: quote.lines.map((line) => [line.slug, line.sizeId, line.quantity]),
        shipping: quote.shippingPence,
        minute: Math.floor(Date.now() / 60000),
      }),
    )
    .digest("hex");

  try {
    const stripe = new Stripe(key);
    const origin = originFrom(request);
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        locale: "en-GB",
        client_reference_id: id,
        phone_number_collection: { enabled: true },
        metadata: { order_id: id, fulfilment: "eframe-uk" },
        success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?checkout=cancelled`,
        shipping_address_collection: { allowed_countries: ["GB"] },
        shipping_options: [
          {
            shipping_rate_data: {
              type: "fixed_amount",
              display_name: quote.shippingPence === 0 ? "Free UK tracked courier" : "UK mainland courier",
              fixed_amount: { amount: quote.shippingPence, currency: "gbp" },
              delivery_estimate: {
                minimum: { unit: "business_day", value: 5 },
                maximum: { unit: "business_day", value: 8 },
              },
            },
          },
        ],
        line_items: quote.lines.map((line) => ({
          quantity: line.quantity,
          price_data: {
            currency: "gbp",
            unit_amount: line.unitPence,
            product_data: {
              name: `${line.name} — ${line.sizeLabel}`,
              description: `Portrait giclée, matte-black 20mm gallery frame, no mount, Clarity+ acrylic. Print ${line.widthMm}×${line.heightMm}mm.`,
              metadata: {
                sku: `NV-${line.slug}-${line.sizeId}`,
                artwork_id: line.slug,
                artwork_title: line.name,
                size_id: line.sizeId,
                print_width_mm: String(line.widthMm),
                print_height_mm: String(line.heightMm),
                frame: "matte-black-20mm",
                fulfilment: "eframe-uk",
              },
            },
          },
        })),
      },
      { idempotencyKey },
    );

    if (!session.url) {
      return Response.json({ error: "Stripe didn’t return a checkout link." }, { status: 502 });
    }

    return Response.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    console.error("Stripe checkout failed", message);
    return Response.json({ error: "Stripe couldn’t start the checkout. Try again in a moment." }, { status: 502 });
  }
}
