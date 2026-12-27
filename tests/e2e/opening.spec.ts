import { expect, test } from "@playwright/test";

async function skipCurtain(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("nv.curtain", "1");
    } catch {
      /* ignore */
    }
  });
}

test("the vault aperture opens with scroll and lands on the gallery hero", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await skipCurtain(page);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  const opening = page.getByTestId("vault-opening");
  const left = page.getByTestId("vault-door-left");
  const print = page.getByTestId("opening-print");
  await expect(opening).toBeVisible();
  await expect(print).toBeVisible();
  await expect(page.getByTestId("opening-print").locator("img")).toBeVisible();

  const startX = await left.evaluate((node) => node.getBoundingClientRect().x);
  const distance = await opening.evaluate((node) => node.clientHeight - window.innerHeight);
  expect(distance).toBeGreaterThan(200);

  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), distance * 0.55);
  await expect.poll(async () => left.evaluate((node) => node.getBoundingClientRect().x)).toBeLessThan(startX - 20);

  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), distance + 24);
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});

test("reduced motion skips the pinned vault scrub", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await skipCurtain(page);
  await page.goto("/");
  await expect(page.getByTestId("vault-door-left")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
});
