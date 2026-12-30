import { afterEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/checkout/route";
import { stripeMode } from "@/lib/checkout";
import { checkoutOrigin } from "@/lib/stripe-server";

const create = vi.hoisted(() => vi.fn());
vi.mock("stripe", () => ({
  default: class {
    static createFetchHttpClient() {
      return {};
    }
    checkout = { sessions: { create } };
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  create.mockReset();
});

it("detects live and test Stripe keys from trimmed secret and restricted prefixes", () => {
  expect(stripeMode(undefined)).toBe("unset");
  expect(stripeMode("")).toBe("unset");
  expect(stripeMode("  sk_live_mock  ")).toBe("live");
  expect(stripeMode("rk_live_mock")).toBe("live");
  expect(stripeMode('"sk_live_quoted"')).toBe("live");
  expect(stripeMode("sk_test_mock")).toBe("test");
  expect(stripeMode("rk_test_mock")).toBe("test");
  expect(stripeMode("  sk_test_mock")).toBe("test");
});

it("reports live mode from GET /api/checkout when a live restricted key is configured", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", " rk_live_mock ");
  const response = await GET();
  expect(await response.json()).toEqual({
    configured: true,
    mode: "live",
    message: "Stripe live mode is configured.",
  });
});

it("reports test mode from GET /api/checkout for sk_test keys", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
  const response = await GET();
  expect(await response.json()).toMatchObject({
    configured: true,
    mode: "test",
  });
});

it("quotes free tracked UK mainland delivery in 3–5 working days in Stripe Checkout", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
  const url = "https://checkout.stripe.com/c/pay/cs_test_mock";
  create.mockResolvedValue({ url });
  const response = await POST(new Request("https://example.org/api/checkout", {
    method: "POST",
    body: JSON.stringify({ items: [{ artworkId: "millionaire-loading", quantity: 1 }] }),
  }));

  expect(await response.json()).toEqual({ url, mode: "test" });
  expect(create.mock.calls[0][0]).toMatchObject({
    shipping_address_collection: { allowed_countries: ["GB"] },
    shipping_options: [{
      shipping_rate_data: {
        display_name: "Free UK mainland tracked courier",
        fixed_amount: { amount: 0, currency: "gbp" },
        delivery_estimate: {
          minimum: { unit: "business_day", value: 3 },
          maximum: { unit: "business_day", value: 5 },
        },
      },
    }],
    success_url: "https://example.org/checkout/success?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: "https://example.org/?checkout=cancelled&size=50x70",
    adaptive_pricing: { enabled: false },
    branding_settings: {
      display_name: "Noir Vault",
      background_color: "#F0EFEC",
      button_color: "#15130F",
      border_style: "pill",
    },
    payment_intent_data: {
      description: expect.stringMatching(/^NV-\d{6}: 1 × Millionaire Loading, Large 50 × 70 cm, Matte Black$/),
      metadata: { items: "1 × Millionaire Loading, Large 50 × 70 cm, Matte Black" },
    },
    custom_text: {
      shipping_address: { message: "We deliver to UK mainland addresses only." },
      submit: { message: "Allow 3–5 working days for framing and delivery. You have 14 days from delivery to change your mind." },
    },
    line_items: [{
      price_data: {
        currency: "gbp",
        product_data: { images: ["https://example.org/images/stack/order.jpg"] },
      },
    }],
  });
});

it("puts our name on bank statements the one way Stripe allows for cards", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_mock");
  create.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_live_mock" });
  await POST(new Request("https://example.org/api/checkout", {
    method: "POST",
    body: JSON.stringify({ items: [{ artworkId: "millionaire-loading", quantity: 1 }] }),
  }));
  expect(create).toHaveBeenCalledTimes(1);
  const payment = create.mock.calls[0][0].payment_intent_data;
  expect(payment.statement_descriptor_suffix).toBe("NOIR VAULT");
  expect(payment).not.toHaveProperty("statement_descriptor");
});

it("lists every print on the payment, and names no single size for a mixed bag", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
  create.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_test_mock" });
  await POST(new Request("https://example.org/api/checkout", {
    method: "POST",
    body: JSON.stringify({ items: [
      { artworkId: "millionaire-loading", size: "a4", quantity: 2 },
      { artworkId: "millionaire-loading", size: "50x70", quantity: 1 },
    ] }),
  }));
  const session = create.mock.calls[0][0];
  expect(session.cancel_url).toBe("https://example.org/?checkout=cancelled");
  expect(session.payment_intent_data.metadata.items).toBe(
    "2 × Millionaire Loading, Small A4, Matte Black; 1 × Millionaire Loading, Large 50 × 70 cm, Matte Black",
  );
  expect(session.payment_intent_data.metadata.order_id).toBe(session.client_reference_id);
});

it("disables Stripe Adaptive Pricing so Checkout stays in GBP", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_mock");
  create.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_live_mock" });
  await POST(new Request("https://example.org/api/checkout", {
    method: "POST",
    body: JSON.stringify({ items: [{ artworkId: "millionaire-loading", quantity: 1 }] }),
  }));
  expect(create.mock.calls[0][0].adaptive_pricing).toEqual({ enabled: false });
});

it("builds success and cancel URLs from Origin when the header is present", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_mock");
  const url = "https://checkout.stripe.com/c/pay/cs_live_mock";
  create.mockResolvedValue({ url });
  const response = await POST(new Request("https://example.org/api/checkout", {
    method: "POST",
    headers: { Origin: "https://example.org" },
    body: JSON.stringify({ items: [{ artworkId: "millionaire-loading", size: "a4", quantity: 1 }] }),
  }));

  expect(await response.json()).toEqual({ url, mode: "live" });
  expect(create.mock.calls[0][0]).toMatchObject({
    success_url: "https://example.org/checkout/success?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: "https://example.org/?checkout=cancelled&size=a4",
    line_items: [{ price_data: { currency: "gbp", unit_amount: 5900 } }],
  });
});

it("builds checkout URLs without an Origin header, as in curl POSTs", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
  const url = "https://checkout.stripe.com/c/pay/cs_test_mock";
  create.mockResolvedValue({ url });
  const request = new Request("https://noir-vault.example/api/checkout", {
    method: "POST",
    headers: { host: "noir-vault.example" },
    body: JSON.stringify({ items: [{ artworkId: "millionaire-loading", size: "50x70", quantity: 1 }] }),
  });
  expect(request.headers.get("origin")).toBeNull();
  expect(checkoutOrigin(request)).toBe("https://noir-vault.example");

  const response = await POST(request);
  expect(await response.json()).toEqual({ url, mode: "test" });
  expect(create.mock.calls[0][0]).toMatchObject({
    success_url: "https://noir-vault.example/checkout/success?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: "https://noir-vault.example/?checkout=cancelled&size=50x70",
    line_items: [{ price_data: { currency: "gbp", unit_amount: 16900 } }],
  });
});

it("prices Small A4 at £59 and Large 50 × 70 cm at £169 in GBP", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "rk_live_mock");
  create.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_live_mock" });

  for (const [size, amount] of [["a4", 5900], ["50x70", 16900]] as const) {
    create.mockClear();
    const response = await POST(new Request("https://example.org/api/checkout", {
      method: "POST",
      body: JSON.stringify({ items: [{ artworkId: "millionaire-loading", size, finish: "matte-black", quantity: 1 }] }),
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ mode: "live" });
    expect(create.mock.calls[0][0].line_items[0].price_data).toMatchObject({
      currency: "gbp",
      unit_amount: amount,
    });
  }
});

it("uses a unique Stripe idempotency key for each checkout attempt", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
  create.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_test_mock" });
  const body = JSON.stringify({ items: [{ artworkId: "millionaire-loading", quantity: 1 }] });
  await POST(new Request("https://example.org/api/checkout", { method: "POST", body }));
  await POST(new Request("https://example.org/api/checkout", { method: "POST", body }));
  const first = create.mock.calls[0][1].idempotencyKey as string;
  const second = create.mock.calls[1][1].idempotencyKey as string;
  expect(first).toMatch(/^nv_checkout_/);
  expect(second).toMatch(/^nv_checkout_/);
  expect(first).not.toBe(second);
});

it("returns a live-mode error without the test-key hint when Stripe rejects a live checkout", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_mock");
  create.mockRejectedValue(Object.assign(new Error("Invalid URL"), { type: "StripeInvalidRequestError", statusCode: 400 }));
  const response = await POST(new Request("https://example.org/api/checkout", {
    method: "POST",
    body: JSON.stringify({ items: [{ artworkId: "millionaire-loading", quantity: 1 }] }),
  }));
  expect(response.status).toBe(502);
  expect(await response.json()).toEqual({
    error: "Stripe couldn’t start the checkout. Try again in a moment.",
    mode: "live",
  });
});
