import { createHash } from "node:crypto";
import Stripe from "stripe";
import { DELIVERY_DAYS } from "@/lib/site";
import { normalizeCheckoutItems, stripeLineItems, stripeMode, type CheckoutItem } from "@/lib/checkout";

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

export async function GET() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  const mode = stripeMode(key);
  return Response.json({
    configured: mode !== "unset",
    mode,
    message:
      mode === "unset"
        ? "Stripe isn’t configured yet. Add STRIPE_SECRET_KEY before checkout can take payment."
        : mode === "test"
          ? "Stripe test mode is configured. Checkout will not take a live payment."
          : "Stripe live mode is configured.",
  });
}

export async function POST(request: Request) {
  let payload: { items?: CheckoutItem[]; lighting?: unknown; led?: unknown };
  try {
    payload = (await request.json()) as { items?: CheckoutItem[]; lighting?: unknown; led?: unknown };
  } catch {
    return Response.json({ error: "We couldn’t read that bag." }, { status: 400 });
  }

  const built = normalizeCheckoutItems(Array.isArray(payload.items) ? payload.items : []);
  if (!built.ok) {
    return Response.json({ error: built.error }, { status: built.status });
  }

  const quote = built.quote;
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  const mode = stripeMode(key);
  if (!key) {
    return Response.json(
      {
        error:
          "Stripe isn’t configured yet. Add STRIPE_SECRET_KEY before checkout can take payment. Your bag is saved.",
        mode,
      },
      { status: 503 },
    );
  }

  const id = orderId();
  const idempotencyKey = createHash("sha256")
    .update(
      JSON.stringify({
        items: quote.lines.map((line) => [line.slug, line.sizeId, line.finishId, line.quantity]),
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
        metadata: { order_id: id, fulfilment: "uk-workshop", stripe_mode: mode },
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
                minimum: { unit: "business_day", value: DELIVERY_DAYS.min },
                maximum: { unit: "business_day", value: DELIVERY_DAYS.max },
              },
            },
          },
        ],
        line_items: stripeLineItems(quote),
      },
      { idempotencyKey },
    );

    if (!session.url) {
      return Response.json({ error: "Stripe didn’t return a checkout link." }, { status: 502 });
    }

    return Response.json({ url: session.url, mode });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    console.error("Stripe checkout failed", message);
    const fallback =
      mode === "test"
        ? "Stripe test checkout couldn’t start. Check the test key, then retry. Your bag is saved."
        : "Stripe couldn’t start the checkout. Try again in a moment.";
    return Response.json({ error: fallback, mode }, { status: 502 });
  }
}
