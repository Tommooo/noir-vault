import { normalizeStripeKey } from "@/lib/checkout";
import { isOurs, orderFromSession, SESSION_DETAILS } from "@/lib/paid-order";
import { stripeClient, stripeErrorDiagnostics } from "@/lib/stripe-server";

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim() ?? "";
  if (!sessionId.startsWith("cs_")) {
    return Response.json({ error: "Missing a Stripe session." }, { status: 400 });
  }

  const key = normalizeStripeKey(process.env.STRIPE_SECRET_KEY);
  if (!key) {
    return Response.json(
      { error: "Stripe isn’t configured yet, so this session cannot be read." },
      { status: 503 },
    );
  }

  try {
    const session = await stripeClient(key).checkout.sessions.retrieve(sessionId, SESSION_DETAILS);
    if (!isOurs(session)) return Response.json({ error: "That isn’t one of our orders." }, { status: 404 });
    const order = orderFromSession(session);
    const { name, line1, city, postcode } = order.customer;
    return Response.json({
      paid: order.paid,
      orderId: order.id,
      customer: { name, line1, city, postcode },
      lines: order.lines.map(({ name: title, sizeLabel, finishLabel, quantity, linePence }) => ({
        name: title,
        sizeLabel,
        finishLabel,
        quantity,
        linePence,
      })),
      shippingPence: order.shippingPence,
      totalPence: order.totalPence,
    });
  } catch (error) {
    console.error("Stripe session lookup failed", stripeErrorDiagnostics(error));
    return Response.json({ error: "That Stripe session could not be read." }, { status: 502 });
  }
}
