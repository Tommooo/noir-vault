import { expect, test, type Page } from "@playwright/test";

async function scroll(page: Page, top: number) {
  await page.evaluate(async (y) => {
    window.scrollTo({ top: y, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, top);
}

async function frame(page: Page) {
  return page.getByTestId("vault-canvas").evaluate((c) => Number((c as HTMLCanvasElement).dataset.frame));
}

async function openingDistance(page: Page) {
  return page.locator("#vault-opening").evaluate((el) => el.clientHeight - window.innerHeight);
}

async function artworkCount(page: Page) {
  return page.locator("[data-testid='hero-print'] img[src*='millionaire-loading'], [data-testid='hero-print'] img[srcset*='millionaire-loading']").evaluateAll((images) =>
    images.filter((image) => {
      const node = image as HTMLImageElement;
      if (node.closest("dialog")) return false;
      const style = getComputedStyle(node);
      return style.visibility !== "hidden" && style.display !== "none" && node.getClientRects().length > 0;
    }).length,
  );
}

test("frame 0 of the closed vault paints immediately", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("curtain-preloader")).toHaveCount(0);
  await expect(page.getByTestId("vault-poster")).toBeVisible();
  await expect(page.getByTestId("vault-canvas")).toBeVisible();
  await expect.poll(() => frame(page)).toBe(0);
  await expect(page.getByTestId("vault-door-left")).toHaveCount(0);
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
});

test("the vault sequence scrubs forward, pours bills, rewinds, and reveals an intact framed print", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  const distance = await openingDistance(page);
  expect(distance).toBeGreaterThan(page.viewportSize()!.height);
  await expect.poll(() => frame(page)).toBe(0);

  await scroll(page, distance * 0.42);
  await expect.poll(() => frame(page)).toBe(Math.round(0.42 * 80));
  await expect(page.getByTestId("vault-curtain")).toBeVisible();

  await scroll(page, distance * 0.7);
  await expect.poll(() => frame(page)).toBe(Math.round(0.7 * 80));
  await expect
    .poll(async () =>
      page.getByTestId("vault-bills").locator("img").evaluateAll((nodes) =>
        nodes.some((node) => Number(getComputedStyle(node).opacity) > 0.2),
      ),
    )
    .toBe(true);

  await scroll(page, distance);
  await expect(page.getByTestId("vault-curtain")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
  expect(await artworkCount(page)).toBe(1);

  const printBox = await page.getByTestId("hero-print").boundingBox();
  expect(printBox).toBeTruthy();
  expect(printBox!.height).toBeGreaterThan(180);
  expect(printBox!.width).toBeGreaterThan(120);

  await scroll(page, distance * 0.7);
  await expect(page.getByTestId("vault-curtain")).toBeVisible();
  await expect.poll(() => frame(page)).toBe(Math.round(0.7 * 80));

  await scroll(page, distance * 0.42);
  await expect.poll(() => frame(page)).toBe(Math.round(0.42 * 80));

  await scroll(page, 0);
  await expect.poll(() => frame(page)).toBe(0);
  await expect(page.getByTestId("vault-cue")).toHaveCSS("opacity", "1");

  await scroll(page, distance);
  await expect(page.getByTestId("hero-print")).toBeVisible();
  expect(await artworkCount(page)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});

test("reduced motion jumps cleanly to the revealed framed poster", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("vault-opening")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
});
