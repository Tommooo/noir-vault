import { randomBytes, randomInt } from "node:crypto";
import { DELIVERY_DAYS, DELIVERY_TIME, RETURN_DAYS } from "@/lib/site";
import {
  normalizeCheckoutItems,
  normalizeStripeKey,
  orderSummary,
  productImageUrl,
  stripeLineItems,
  stripeMode,
  type CheckoutItem,
} from "@/lib/checkout";
import { cleanSource } from "@/lib/steps";
import { checkoutOrigin, stripeClient, stripeErrorDiagnostics } from "@/lib/stripe-server";

function orderId() {
  return `NV-${randomInt(100000, 1000000)}`;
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
  let payload: { items?: CheckoutItem[]; from?: unknown };
  try {
    payload = (await request.json()) as { items?: CheckoutItem[]; from?: unknown };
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
  const summary = orderSummary(quote);
  const from = cleanSource(payload.from);
  // Coming back from Stripe keeps the size they were buying.
  const size = quote.lines.length === 1 ? `&size=${quote.lines[0].sizeId}` : "";

  try {
    const stripe = stripeClient(key);
    const baseSession = {
      mode: "payment" as const,
      locale: "en-GB" as const,
      client_reference_id: id,
      phone_number_collection: { enabled: true },
      metadata: { order_id: id, fulfilment: "uk-workshop", stripe_mode: mode },
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?checkout=cancelled${size}`,
      payment_intent_data: {
        // Follows the account's own name on a bank statement. Ten letters is the most Stripe always has room for.
        statement_descriptor_suffix: "NOIR VAULT",
        description: `${id}: ${summary}`.slice(0, 1000),
        metadata: { order_id: id, items: summary.slice(0, 500), ...(from ? { from } : {}) },
      },
      custom_text: {
        shipping_address: { message: "We deliver to UK mainland addresses only." },
        submit: {
          message: `Allow ${DELIVERY_TIME} for framing and delivery. You have ${RETURN_DAYS} days from delivery to change your mind.`,
        },
      },
      shipping_address_collection: { allowed_countries: ["GB"] },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount" as const,
            display_name: quote.shippingPence === 0 ? "Free UK mainland tracked courier" : "UK mainland courier",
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
            background_color: "#F0EFEC",
            button_color: "#15130F",
            border_style: "pill",
            font_family: "inter",
          },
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
