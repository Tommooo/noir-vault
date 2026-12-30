import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET as readOrder } from "@/app/api/orders/session/route";
import { POST as track } from "@/app/api/orders/track/route";
import { POST as webhook } from "@/app/api/stripe/webhook/route";

const stripe = vi.hoisted(() => ({ retrieve: vi.fn(), list: vi.fn(), search: vi.fn() }));
vi.mock("stripe", async (load) => {
  const { default: Real } = await load<typeof import("stripe")>();
  return {
    default: class {
      static createFetchHttpClient = () => ({});
      // The real signature check, so a forged message is really refused.
      webhooks = new Real("sk_test_mock").webhooks;
      checkout = { sessions: { retrieve: stripe.retrieve, list: stripe.list } };
      paymentIntents = { search: stripe.search };
    },
  };
});

const SESSION = {
  id: "cs_test_1", livemode: false, created: Date.parse("2027-02-01T10:00:00Z") / 1000, payment_status: "paid",
  metadata: { order_id: "NV-204518" }, amount_subtotal: 16900, amount_total: 16900, shipping_cost: { amount_total: 0 },
  customer_details: { email: "sam@example.com", name: "Sam Carter", phone: "+447700900123" },
  collected_information: { shipping_details: { name: "Sam <b>Carter</b>", address: { line1: "14 Mill Lane", city: "Leeds", postal_code: "LS1 4AB", country: "GB" } } },
  line_items: { data: [{ quantity: 1, price: { unit_amount: 16900, product: { name: "Millionaire Loading", metadata: { artwork_id: "millionaire-loading", size_id: "50x70", finish_id: "matte-black", artwork_title: "Millionaire Loading" } } } }] },
};
const SECRET = "whsec_test";
const send = vi.fn();

function paidMessage(secret = SECRET) {
  const body = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.completed", data: { object: { id: "cs_test_1" } } });
  const at = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${at}.${body}`).digest("hex");
  return new Request("https://shop.test/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": `t=${at},v1=${signature}` } });
}

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("RESEND_API_KEY", "re_mock");
  vi.stubEnv("ORDER_EMAIL_FROM", "Noir Vault <orders@shop.test>");
  vi.stubEnv("ORDER_ALERT_TO", "thomas@shop.test");
  vi.stubGlobal("fetch", send);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  send.mockResolvedValue(new Response("{}"));
  stripe.retrieve.mockResolvedValue(SESSION);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const mock of [send, stripe.retrieve, stripe.list, stripe.search]) mock.mockReset();
});

it("emails the buyer and the shop once an order is paid", async () => {
  expect(await (await webhook(paidMessage())).json()).toEqual({ emailed: true });
  const sent = send.mock.calls.map(([, init]) => ({ ...JSON.parse(init.body), key: init.headers["Idempotency-Key"] }));
  const buyer = sent.find((email) => email.to[0] === "sam@example.com");
  const shop = sent.find((email) => email.to[0] === "thomas@shop.test");
  expect(sent).toHaveLength(2);
  expect(buyer).toMatchObject({ key: "cs_test_1-buyer", subject: "It’s yours: order NV-204518" });
  expect(buyer.text).toContain("1 × Millionaire Loading, Large 50 × 70 cm, framed in matte black: £169");
  expect(buyer.text).toContain("Expect it by Mon 8 Feb");
  expect(buyer.html).not.toContain("<b>Carter");
  expect(`${buyer.text}${buyer.html}`).not.toMatch(/eframe/i);
  expect(shop.subject).toBe("TEST Order NV-204518: £169");
  expect(shop.text).toContain("14 Mill Lane");
  expect(Buffer.from(shop.attachments[0].content, "base64").toString()).toContain("NV-204518");
});

it("refuses a forged message, and does nothing for an unpaid order", async () => {
  expect((await webhook(paidMessage("whsec_wrong"))).status).toBe(400);
  expect(stripe.retrieve).not.toHaveBeenCalled();
  stripe.retrieve.mockResolvedValue({ ...SESSION, payment_status: "unpaid" });
  expect(await (await webhook(paidMessage())).json()).toEqual({ ignored: true });
  expect(send).not.toHaveBeenCalled();
});

it("never emails a customer of another shop on the same Stripe account", async () => {
  for (const metadata of [{}, { order_id: "CAL-88" }, null]) {
    stripe.retrieve.mockResolvedValue({ ...SESSION, metadata });
    expect(await (await webhook(paidMessage())).json()).toEqual({ ignored: true });
    const shown = await readOrder(new Request("https://shop.test/api/orders/session?session_id=cs_test_1"));
    expect([shown.status, (await shown.text()).includes("Mill Lane")]).toEqual([404, false]);
  }
  expect(send).not.toHaveBeenCalled();
});

it("asks Stripe to try again when an email fails, and stays quiet until email is set up", async () => {
  send.mockResolvedValue(new Response("down", { status: 500 }));
  expect((await webhook(paidMessage())).status).toBe(500);
  send.mockClear();
  vi.stubEnv("RESEND_API_KEY", "");
  expect(await (await webhook(paidMessage())).json()).toEqual({ emailed: false });
  expect(send).not.toHaveBeenCalled();
});

let visitor = 0;
const ask = (order: string, email: string, from = `10.0.0.${++visitor}`) =>
  track(new Request("https://shop.test/api/orders/track", { method: "POST", body: JSON.stringify({ order, email }), headers: { "x-forwarded-for": from } }));

it("shows an order only to someone who knows its number and email", async () => {
  const payment = { id: "pi_1", created: SESSION.created, metadata: { items: "Millionaire Loading Large × 1", tracking: "" }, latest_charge: { refunded: false } };
  stripe.search.mockResolvedValue({ data: [payment] });
  stripe.list.mockResolvedValue({ data: [SESSION] });
  expect(await (await ask("nv-204518", " SAM@example.com ")).json()).toMatchObject({ state: "framing", due: "Mon 8 Feb", trackingUrl: null });

  payment.metadata.tracking = "https://track.example/abc";
  expect(await (await ask("NV-204518", "sam@example.com")).json()).toMatchObject({ state: "sent", trackingUrl: "https://track.example/abc" });
  payment.metadata.tracking = "javascript:alert(1)";
  expect(await (await ask("NV-204518", "sam@example.com")).json()).toMatchObject({ state: "sent", trackingUrl: null });

  const wrong = await ask("NV-204518", "someone@example.com");
  expect(wrong.status).toBe(404);
  expect(JSON.stringify(await wrong.json())).not.toContain("Mill Lane");
  expect((await ask("NV-1 OR 1", "sam@example.com")).status).toBe(400);
});

it("stops someone guessing order numbers", async () => {
  stripe.search.mockResolvedValue({ data: [] });
  const answers = [];
  for (let i = 0; i < 10; i++) answers.push((await ask(`NV-10000${i}`, "guess@example.com", "10.9.9.9")).status);
  expect(answers.filter((status) => status === 429)).toHaveLength(2);
});
