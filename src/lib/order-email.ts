import { arrivalLabel } from "@/lib/arrival";
import { toFulfilmentCsv } from "@/lib/fulfilment-csv";
import type { PaidOrder } from "@/lib/paid-order";
import { formatGBP } from "@/lib/pricing";
import { CONTACT_EMAIL, RETURN_DAYS, SELLER, canonicalUrl } from "@/lib/site";

export type Email = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: { filename: string; content: string }[];
};

const esc = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const sizeName = (label: string) => (label === "A4" ? "Small A4 (21 × 30 cm)" : "Large 50 × 70 cm");
const lineText = (line: PaidOrder["lines"][number]) => `${line.quantity} × ${line.name}, ${sizeName(line.sizeLabel)}, framed in satin black`;
const place = ({ customer: c }: PaidOrder) => [c.name, c.line1, c.line2, c.city, c.postcode].filter(Boolean);

/** What the buyer gets. It carries the details UK law wants them to have in writing. */
export function buyerEmail(order: PaidOrder): Email {
  const due = arrivalLabel(new Date(order.createdAt));
  const first = order.customer.name.trim().split(/\s+/)[0];
  const seller = SELLER.name && SELLER.address ? `Noir Vault is run by ${SELLER.name}, ${SELLER.address}.` : "";
  const parts = [
    `Thank you${first ? `, ${first}` : ""}. Your order number is ${order.id}.`,
    `We frame your print in the UK, then send it by tracked courier. Expect it by ${due}.`,
  ];
  const cancel = `You can change your mind for any reason until ${RETURN_DAYS} days after it arrives. How returns work: ${canonicalUrl("/returns")}`;
  const damage = `If it arrives damaged, reply to this email with photos and we’ll repair, replace or refund it.`;
  const track = `${canonicalUrl("/orders")}`;
  const hang = `${canonicalUrl("/hanging")}`;
  const text = [
    "Order confirmed",
    ...parts,
    order.lines.map((line) => `${lineText(line)}: ${formatGBP(line.linePence)}`).join("\n"),
    `Delivery: ${order.shippingPence ? formatGBP(order.shippingPence) : "free"}\nTotal paid: ${formatGBP(order.totalPence)}`,
    `Going to:\n${place(order).join("\n")}`,
    `Track it: ${track}\nHow to hang it: ${hang}`,
    cancel,
    damage,
    [`Noir Vault, ${CONTACT_EMAIL}`, seller].filter(Boolean).join("\n"),
  ].join("\n\n");

  const row = (left: string, right: string, strong = false) =>
    `<tr><td style="padding:12px 0;border-top:1px solid #d5d8d3;${strong ? "font-weight:600" : ""}">${left}</td><td style="padding:12px 0;border-top:1px solid #d5d8d3;text-align:right;white-space:nowrap;${strong ? "font-weight:600" : ""}">${right}</td></tr>`;
  const link = (href: string, label: string) => `<a href="${href}" style="color:#000000">${label}</a>`;
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Your order ${esc(order.id)}</title></head>
<body style="margin:0;background:#fbfbf7;color:#000000;font:17px/1.55 'Helvetica Neue',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left"><tr><td>
<p style="margin:0 0 28px;font-size:19px;font-weight:800;letter-spacing:-0.03em">Noir Vault</p>
<h1 style="margin:0 0 20px;font-size:32px;line-height:1.1;letter-spacing:-0.035em">Order confirmed</h1>
${parts.map((part) => `<p style="margin:0 0 14px">${esc(part)}</p>`).join("\n")}
<img src="${canonicalUrl("/images/franklin/order.jpg")}" width="560" alt="The print in its satin black frame" style="display:block;width:100%;height:auto;margin:26px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${order.lines.map((line) => row(esc(lineText(line)), formatGBP(line.linePence))).join("\n")}
${row("Tracked UK delivery", order.shippingPence ? formatGBP(order.shippingPence) : "Free")}
${row("Total paid", formatGBP(order.totalPence), true)}
</table>
<p style="margin:26px 0 14px">Going to:<br>${place(order).map(esc).join("<br>")}</p>
<p style="margin:0 0 14px">${link(track, "Track your order")} &nbsp; ${link(hang, "How to hang it")}</p>
<p style="margin:0 0 14px">You can change your mind for any reason until ${RETURN_DAYS} days after it arrives. ${link(canonicalUrl("/returns"), "How returns work")}</p>
<p style="margin:0 0 28px">${damage}</p>
<p style="margin:0;color:#545a60;font-size:15px">Noir Vault, ${esc(CONTACT_EMAIL)}${seller ? `<br>${esc(seller)}` : ""}</p>
</td></tr></table></td></tr></table></body></html>`;
  return { to: order.customer.email, subject: `Order confirmed: ${order.id}`, text, html };
}

/** What the shop gets: everything the framer needs, plus the same as a sheet. */
export function shopEmail(order: PaidOrder, to: string): Email {
  return {
    to,
    subject: `${order.demo ? "TEST " : ""}Order ${order.id}: ${formatGBP(order.totalPence)}`,
    text: [
      order.demo ? "This is a Stripe test order. Don’t make it." : "New paid order. Send this to the framer today.",
      order.lines.map(lineText).join("\n"),
      place(order).join("\n"),
      `Phone: ${order.customer.phone || "none given"}\nEmail: ${order.customer.email}`,
      `Due by ${arrivalLabel(new Date(order.createdAt))}.`,
      `When it ships, open the payment in Stripe, choose Edit metadata, and add "tracking" with the tracking link. The buyer then sees it on ${canonicalUrl("/orders")}.`,
    ].join("\n\n"),
    attachments: [{ filename: `${order.id}.csv`, content: Buffer.from(toFulfilmentCsv(order), "utf8").toString("base64") }],
  };
}

/** Emails stay off until both of these are set. */
export const emailReady = () => Boolean(process.env.RESEND_API_KEY?.trim() && process.env.ORDER_EMAIL_FROM?.trim());

/** Sends through Resend. The key is stable, so Stripe repeating itself never sends an email twice. */
export async function sendEmail(email: Email, key: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim()}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ ...email, from: process.env.ORDER_EMAIL_FROM?.trim(), to: [email.to], reply_to: [CONTACT_EMAIL] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Email not sent: ${response.status} ${(await response.text()).slice(0, 200)}`);
}
