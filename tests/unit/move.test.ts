import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const redirects = async () => (await import("../../next.config")).default.redirects!();
const hosts = (rules: Awaited<ReturnType<typeof redirects>>) => rules.flatMap((rule) => (rule.has ?? []).map((has) => has.value));

it("sends the old addresses to the shop's own domain once it is set", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://noirvault.uk");
  const rules = await redirects();
  expect(hosts(rules)).toEqual(["noir-vault-cemc.onrender.com", "noir-vault-preview.onrender.com"]);
  expect(rules[0]).toMatchObject({ destination: "https://noirvault.uk/:path", permanent: true });
  // The health check and Stripe's messages stay where they are.
  expect(rules[0].source).toContain("(?!api/)");
});

it("leaves everything alone until then", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
  expect(hosts(await redirects())).toEqual([]);
});
