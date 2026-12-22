import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/checkout/route";

const create = vi.hoisted(() => vi.fn());
vi.mock("stripe", () => ({
  default: class {
    checkout = { sessions: { create } };
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  create.mockReset();
});

it("quotes free tracked UK delivery in 3–5 working days in Stripe Checkout", async () => {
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
        display_name: "Free UK tracked courier",
        fixed_amount: { amount: 0, currency: "gbp" },
        delivery_estimate: {
          minimum: { unit: "business_day", value: 3 },
          maximum: { unit: "business_day", value: 5 },
        },
      },
    }],
    success_url: "https://example.org/checkout/success?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: "https://example.org/?checkout=cancelled",
  });
});
