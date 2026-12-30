import { arrivalLabel } from "@/lib/arrival";
import { normalizeStripeKey } from "@/lib/checkout";
import { createLimiter, looksLikeEmail } from "@/lib/rate-limit";
import { stripeClient, stripeErrorDiagnostics } from "@/lib/stripe-server";

/** Order numbers are short, so nobody gets to sit and guess them. */
const tooMany = createLimiter({ tries: 8, everyone: 150, minutes: 10 });

const link = (value: string) => (/^https:\/\/[^\s"<>]+$/.test(value) ? value : null);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { order?: unknown; email?: unknown } | null;
  const order = typeof body?.order === "string" ? body.order.trim().toUpperCase() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^NV-\d{6}$/.test(order)) {
    return Response.json({ error: "Order numbers look like NV-123456. It’s in your order email." }, { status: 400 });
  }
  if (!looksLikeEmail(email)) return Response.json({ error: "Enter the email you ordered with." }, { status: 400 });
  if (tooMany(request, email)) {
    return Response.json({ error: "Too many tries. Wait ten minutes, then try again." }, { status: 429 });
  }
  const key = normalizeStripeKey(process.env.STRIPE_SECRET_KEY);
  if (!key) return Response.json({ error: "Order tracking is unavailable just now." }, { status: 503 });

  try {
    const stripe = stripeClient(key);
    const found = await stripe.paymentIntents.search({
      query: `metadata["order_id"]:"${order}" AND status:"succeeded"`,
      limit: 3,
      expand: ["data.latest_charge"],
    });
    for (const payment of found.data) {
      const session = (await stripe.checkout.sessions.list({ payment_intent: payment.id, limit: 1 })).data[0];
      if (session?.customer_details?.email?.trim().toLowerCase() !== email) continue;
      const charge = typeof payment.latest_charge === "object" ? payment.latest_charge : null;
      const tracking = payment.metadata.tracking?.trim() ?? "";
      return Response.json({
        order,
        items: payment.metadata.items ?? "",
        state: charge?.refunded ? "refunded" : tracking ? "sent" : "framing",
        due: arrivalLabel(new Date(payment.created * 1000)),
        tracking: tracking || null,
        trackingUrl: link(tracking),
      });
    }
    // The same answer whether the number or the email is wrong, so neither can be fished for.
    return Response.json(
      { error: "We can’t find that order. Check the number and email. A new order can take an hour to appear." },
      { status: 404 },
    );
  } catch (error) {
    console.error("Order tracking failed", stripeErrorDiagnostics(error));
    return Response.json({ error: "We couldn’t check just now. Try again in a minute." }, { status: 502 });
  }
}
