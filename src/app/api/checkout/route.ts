import { randomBytes } from "node:crypto";
import { DELIVERY_DAYS } from "@/lib/site";
import {
  normalizeCheckoutItems,
  normalizeStripeKey,
  productImageUrl,
  stripeLineItems,
  stripeMode,
  type CheckoutItem,
} from "@/lib/checkout";
import { checkoutOrigin, stripeClient, stripeErrorDiagnostics } from "@/lib/stripe-server";

function orderId() {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `NV-${n}`;
}

function checkoutIdempotencyKey() {
  return `nv_checkout_${randomBytes(16).toString("hex")}`;
}

export async function GET() {
  const key = normalizeStripeKey(process.env.STRIPE_SECRET_KEY);
  const mode = stripeMode(key);
  return Response.json({
    configured: mode !== "unset",
    mode,
    message:
      mode === "unset"
        ? "Checkout is unavailable just now."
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
  const key = normalizeStripeKey(process.env.STRIPE_SECRET_KEY);
  const mode = stripeMode(key);
  if (!key) {
    return Response.json(
      {
        error:
          "Checkout is unavailable just now. Your bag is saved. Please retry in a moment.",
        mode,
      },
      { status: 503 },
    );
  }

  const id = orderId();
  const origin = checkoutOrigin(request);

  try {
    const stripe = stripeClient(key);
    const baseSession = {
      mode: "payment" as const,
      locale: "en-GB" as const,
      client_reference_id: id,
      phone_number_collection: { enabled: true },
      metadata: { order_id: id, fulfilment: "uk-workshop", stripe_mode: mode },
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?checkout=cancelled`,
      shipping_address_collection: { allowed_countries: ["GB"] },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount" as const,
            display_name: quote.shippingPence === 0 ? "Free UK tracked courier" : "UK mainland courier",
            fixed_amount: { amount: quote.shippingPence, currency: "gbp" },
            delivery_estimate: {
              minimum: { unit: "business_day" as const, value: DELIVERY_DAYS.min },
              maximum: { unit: "business_day" as const, value: DELIVERY_DAYS.max },
            },
          },
        },
      ],
      line_items: stripeLineItems(quote, productImageUrl(origin)),
      adaptive_pricing: { enabled: false },
      payment_method_types: ["card"],
    };
    let session;
    try {
      session = await stripe.checkout.sessions.create(
        {
          ...baseSession,
          branding_settings: {
            display_name: "Noir Vault",
            background_color: "#0A0A0B",
            button_color: "#C8A96A",
            border_style: "rectangular",
          },
          payment_intent_data: { statement_descriptor: "NOIR VAULT" },
        },
        { idempotencyKey: checkoutIdempotencyKey() },
      );
    } catch (brandingError) {
      console.error("Stripe branded checkout rejected optional fields", stripeErrorDiagnostics(brandingError));
      session = await stripe.checkout.sessions.create(baseSession, { idempotencyKey: checkoutIdempotencyKey() });
    }

    if (!session.url) {
      console.error("Stripe checkout failed", { mode, reason: "missing_session_url" });
      return Response.json({ error: "Stripe didn’t return a checkout link.", mode }, { status: 502 });
    }

    return Response.json({ url: session.url, mode });
  } catch (error) {
    console.error("Stripe checkout failed", { mode, origin, ...stripeErrorDiagnostics(error) });
    const fallback =
      mode === "test"
        ? "Stripe test checkout couldn’t start. Check the test key, then retry. Your bag is saved."
        : "Stripe couldn’t start the checkout. Try again in a moment.";
    return Response.json({ error: fallback, mode }, { status: 502 });
  }
}
