import Stripe from "stripe";
import { DEFAULT_FINISH_ID, getFinish, resolveFinishId } from "@/lib/finishes";
import type { OrderCustomer } from "@/lib/order";
import { getSize, isSizeId } from "@/lib/sizes";

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim() ?? "";
  if (!sessionId.startsWith("cs_")) {
    return Response.json({ error: "Missing a Stripe session." }, { status: 400 });
  }

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    return Response.json(
      { error: "Stripe isn’t configured yet, so this session cannot be read." },
      { status: 503 },
    );
  }

  try {
    const stripe = new Stripe(key);
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items.data.price.product"],
    });
    const shipping = session.collected_information?.shipping_details;
    const address = shipping?.address;
    const details = session.customer_details;
    const customer: OrderCustomer = {
      name: shipping?.name ?? details?.name ?? "",
      email: details?.email ?? "",
      phone: details?.phone ?? "",
      line1: address?.line1 ?? "",
      line2: address?.line2 ?? "",
      city: address?.city ?? "",
      postcode: address?.postal_code ?? "",
      country: address?.country ?? "",
    };

    const lines = [];
    for (const line of session.line_items?.data ?? []) {
      const product = line.price?.product;
      if (!product || typeof product === "string" || product.deleted) continue;
      const sizeId = product.metadata?.size_id ?? "";
      const size = isSizeId(sizeId) ? getSize(sizeId) : null;
      const finish = getFinish(resolveFinishId(product.metadata?.finish_id ?? DEFAULT_FINISH_ID));
      lines.push({
        name: product.metadata?.artwork_title || product.name,
        sizeLabel: size?.label ?? sizeId,
        finishLabel: finish.label,
        quantity: line.quantity ?? 0,
        linePence: (line.price?.unit_amount ?? 0) * (line.quantity ?? 0),
      });
    }

    return Response.json({
      paid: session.payment_status === "paid",
      orderId: session.metadata?.order_id || session.client_reference_id || session.id,
      customer,
      lines,
      shippingPence: session.shipping_cost?.amount_total ?? 0,
      totalPence: session.amount_total ?? 0,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    console.error("Stripe session lookup failed", message);
    return Response.json({ error: "That Stripe session could not be read." }, { status: 502 });
  }
}
