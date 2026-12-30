import type Stripe from "stripe";
import { DEFAULT_FINISH_ID, getFinish, resolveFinishId } from "@/lib/finishes";
import type { OrderCustomer, OrderSnapshot } from "@/lib/order";
import { getSize, isSizeId } from "@/lib/sizes";

export type PaidOrder = OrderSnapshot & { paid: boolean; customer: OrderCustomer };

export const SESSION_DETAILS = { expand: ["line_items.data.price.product"] };

/** The Stripe account also takes money for other shops. Only orders made by our own checkout carry one of our numbers. */
export const isOurs = (session: Stripe.Checkout.Session) => /^NV-\d{6}$/.test(session.metadata?.order_id ?? "");

/** Reads an order back out of Stripe, which is the only place orders are kept. */
export function orderFromSession(session: Stripe.Checkout.Session): PaidOrder {
  const shipping = session.collected_information?.shipping_details;
  const address = shipping?.address;
  const details = session.customer_details;
  const lines: OrderSnapshot["lines"] = [];
  for (const line of session.line_items?.data ?? []) {
    const product = line.price?.product;
    if (!product || typeof product === "string" || product.deleted) continue;
    const sizeId = product.metadata?.size_id ?? "";
    const size = isSizeId(sizeId) ? getSize(sizeId) : null;
    const finish = getFinish(resolveFinishId(product.metadata?.finish_id ?? DEFAULT_FINISH_ID));
    const unitPence = line.price?.unit_amount ?? 0;
    const quantity = line.quantity ?? 0;
    lines.push({
      slug: product.metadata?.artwork_id ?? "",
      sizeId,
      finishId: finish.id,
      name: product.metadata?.artwork_title || product.name,
      sizeLabel: size?.label ?? sizeId,
      finishLabel: finish.label,
      widthMm: size?.widthMm ?? 0,
      heightMm: size?.heightMm ?? 0,
      quantity,
      unitPence,
      linePence: unitPence * quantity,
    });
  }
  return {
    paid: session.payment_status === "paid",
    id: session.metadata?.order_id || session.client_reference_id || session.id,
    demo: !session.livemode,
    createdAt: new Date((session.created ?? 0) * 1000).toISOString(),
    lines,
    goodsPence: session.amount_subtotal ?? 0,
    shippingPence: session.shipping_cost?.amount_total ?? 0,
    totalPence: session.amount_total ?? 0,
    customer: {
      name: shipping?.name ?? details?.name ?? "",
      email: details?.email ?? "",
      phone: details?.phone ?? "",
      line1: address?.line1 ?? "",
      line2: address?.line2 ?? "",
      city: address?.city ?? "",
      postcode: address?.postal_code ?? "",
      country: address?.country ?? "",
    },
  };
}
