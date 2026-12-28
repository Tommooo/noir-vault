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

async function artworkCount(page: import("@playwright/test").Page) {
  return page.locator("[data-testid='hero-print'] img[src*='millionaire-loading'], [data-testid='hero-print'] img[srcset*='millionaire-loading']").evaluateAll((images) =>
    images.filter((image) => {
      const node = image as HTMLImageElement;
      if (node.closest("dialog")) return false;
      const style = getComputedStyle(node);
      return style.visibility !== "hidden" && style.display !== "none" && node.getClientRects().length > 0;
    }).length,
  );
}

test("the framed print is the opening view and stays intact while scrolling", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await skipCurtain(page);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  await expect(page.getByTestId("vault-door-left")).toHaveCount(0);
  await expect(page.getByTestId("vault-opening")).toHaveCount(0);
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("hero-print").locator("img")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();

  const printBox = await page.getByTestId("hero-print").boundingBox();
  expect(printBox).toBeTruthy();
  expect(printBox!.height).toBeGreaterThan(180);
  expect(printBox!.width).toBeGreaterThan(120);
  expect(await artworkCount(page)).toBe(1);

  const startY = await page.evaluate(() => window.scrollY);
  const bottom = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

  for (let cycle = 0; cycle < 3; cycle += 1) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round(bottom * 0.45));
    await expect(page.getByTestId("hero-print")).toBeAttached();
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), bottom);
    await expect(page.getByTestId("buy-now-final")).toBeVisible();
    await expect
      .poll(async () =>
        page.locator("[data-testid=closing-cta] [data-reveal]").evaluate((node) => getComputedStyle(node).opacity),
      )
      .toBe("1");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.getByTestId("hero-print")).toBeVisible();
    await expect(page.getByTestId("buy-now")).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(8);
  }

  expect(await page.evaluate(() => window.scrollY)).toBe(startY);
  expect(await artworkCount(page)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});

test("reduced motion still shows the framed print and purchase controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await skipCurtain(page);
  await page.goto("/");
  await expect(page.getByTestId("vault-door-left")).toHaveCount(0);
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
});
