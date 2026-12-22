import Stripe from "stripe";
import { toEframeCsv } from "@/lib/eframe";
import { DEFAULT_FINISH_ID, getFinish, isFinishId, resolveFinishId } from "@/lib/finishes";
import type { OrderCustomer, OrderSnapshot } from "@/lib/order";
import { getSize, isSizeId } from "@/lib/sizes";

function customerFrom(session: Stripe.Checkout.Session): OrderCustomer {
  const shipping = session.collected_information?.shipping_details;
  const address = shipping?.address;
  const details = session.customer_details;
  return {
    name: shipping?.name ?? details?.name ?? "",
    email: details?.email ?? "",
    phone: details?.phone ?? "",
    line1: address?.line1 ?? "",
    line2: address?.line2 ?? "",
    city: address?.city ?? "",
    postcode: address?.postal_code ?? "",
    country: address?.country ?? "",
  };
}

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim() ?? "";
  if (!sessionId.startsWith("cs_")) {
    return Response.json({ error: "Missing a Stripe session." }, { status: 400 });
  }

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    return Response.json(
      { error: "Stripe isn’t configured yet, so there is no paid order to export." },
      { status: 503 },
    );
  }

  try {
    const stripe = new Stripe(key);
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items.data.price.product"],
    });

    if (session.payment_status !== "paid") {
      return Response.json({ error: "That Stripe session is not paid." }, { status: 402 });
    }

    const lines = session.line_items?.data ?? [];
    const snapshotLines: OrderSnapshot["lines"] = [];
    for (const line of lines) {
      const product = line.price?.product;
      if (!product || typeof product === "string" || product.deleted) continue;
      const sizeId = product.metadata?.size_id ?? "";
      const slug = product.metadata?.artwork_id ?? "";
      if (!slug || !isSizeId(sizeId)) continue;
      const finishId = resolveFinishId(product.metadata?.finish_id ?? DEFAULT_FINISH_ID);
      const finish = getFinish(isFinishId(finishId) ? finishId : DEFAULT_FINISH_ID);
      const size = getSize(sizeId);
      const quantity = line.quantity ?? 0;
      const unitPence = line.price?.unit_amount ?? size.pricePence;
      snapshotLines.push({
        slug,
        sizeId,
        finishId: finish.id,
        name: product.metadata?.artwork_title || product.name,
        sizeLabel: size.label,
        finishLabel: finish.label,
        widthMm: size.widthMm,
        heightMm: size.heightMm,
        quantity,
        unitPence,
        linePence: unitPence * quantity,
      });
    }

    if (snapshotLines.length === 0) {
      return Response.json({ error: "That paid session has no vault editions to export." }, { status: 422 });
    }

    const goodsPence = snapshotLines.reduce((sum, line) => sum + line.linePence, 0);
    const shippingPence = session.shipping_cost?.amount_total ?? 0;
    const order: OrderSnapshot = {
      id: session.metadata?.order_id || session.client_reference_id || session.id,
      demo: false,
      createdAt: new Date((session.created ?? 0) * 1000).toISOString(),
      lines: snapshotLines,
      goodsPence,
      shippingPence,
      totalPence: session.amount_total ?? goodsPence + shippingPence,
      customer: customerFrom(session),
    };

    const csv = toEframeCsv(order);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${order.id}-eframe.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    console.error("eFrame CSV export failed", message);
    return Response.json({ error: "That Stripe session could not be exported." }, { status: 502 });
  }
}
