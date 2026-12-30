import type Stripe from "stripe";
import { normalizeStripeKey } from "@/lib/checkout";
import { buyerEmail, emailReady, sendEmail, shopEmail } from "@/lib/order-email";
import { isOurs, orderFromSession, SESSION_DETAILS } from "@/lib/paid-order";
import { stripeClient, stripeErrorDiagnostics } from "@/lib/stripe-server";

/**
 * Stripe calls this the moment an order is paid. It emails the buyer and the shop.
 * Any failure answers 500, so Stripe tries again for up to three days.
 */
export async function POST(request: Request) {
  const key = normalizeStripeKey(process.env.STRIPE_SECRET_KEY);
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!key || !secret) return Response.json({ error: "Not set up." }, { status: 503 });

  const stripe = stripeClient(key);
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await request.text(),
      request.headers.get("stripe-signature") ?? "",
      secret,
    );
  } catch {
    return Response.json({ error: "Bad signature." }, { status: 400 });
  }
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
    return Response.json({ ignored: true });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(event.data.object.id, SESSION_DETAILS);
    if (!isOurs(session)) return Response.json({ ignored: true });
    const order = orderFromSession(session);
    if (!order.paid) return Response.json({ ignored: true });
    console.log(JSON.stringify({ nv: "order", id: order.id, totalPence: order.totalPence, test: order.demo }));
    if (!emailReady()) return Response.json({ emailed: false });
    const shop = process.env.ORDER_ALERT_TO?.trim();
    await Promise.all([
      order.customer.email ? sendEmail(buyerEmail(order), `${event.data.object.id}-buyer`) : null,
      shop ? sendEmail(shopEmail(order, shop), `${event.data.object.id}-shop`) : null,
    ]);
    return Response.json({ emailed: true });
  } catch (error) {
    console.error("Order email failed", stripeErrorDiagnostics(error));
    return Response.json({ error: "Try again." }, { status: 500 });
  }
}
