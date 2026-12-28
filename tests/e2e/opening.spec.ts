import { expect, test, type Page } from "@playwright/test";

async function scroll(page: Page, top: number) {
  await page.evaluate(async (y) => {
    window.scrollTo({ top: y, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, top);
}

async function waitForCanvas(page: Page) {
  const canvas = page.getByTestId("vault-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 25000 });
  await expect(page.locator("[data-painted='true']")).toBeVisible({ timeout: 15000 });
  await expect(canvas).toBeVisible({ timeout: 15000 });
  return canvas;
}

async function progress(page: Page) {
  return page.getByTestId("vault-canvas").evaluate((node) => Number((node as HTMLCanvasElement).dataset.progress ?? "0"));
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

async function settleProgress(page: Page, expected: number) {
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeGreaterThan(expected - 0.05);
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeLessThan(expected + 0.05);
}

test("the real-time WebGL vault paints immediately at native DPR", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/");
  await expect(page.getByTestId("curtain-preloader")).toHaveCount(0);
  const canvas = await waitForCanvas(page);
  await expect(page.getByTestId("vault-cue")).toContainText(/scroll to unlock/i);
  await expect(page.getByTestId("vault-door-left")).toHaveCount(0);
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  await expect(page.locator("img[src*='sheet-'], img[src*='frame-000'], video")).toHaveCount(0);

  const info = await canvas.evaluate((node) => {
    const el = node as HTMLCanvasElement;
    const dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
    return {
      width: el.width,
      height: el.height,
      cssWidth: el.clientWidth,
      cssHeight: el.clientHeight,
      dpr,
      engine: el.dataset.engine ?? "",
    };
  });
  expect(info.engine).toMatch(/three\.js/i);
  expect(info.width).toBeGreaterThanOrEqual(Math.round(info.cssWidth * info.dpr) - 2);
  expect(info.height).toBeGreaterThanOrEqual(Math.round(info.cssHeight * info.dpr) - 2);
  expect(await progress(page)).toBeLessThan(0.02);

  const stage = await page.getByTestId("vault-curtain").evaluate((node) => getComputedStyle(node).position);
  expect(stage).toBe("fixed");
  expect(errors).toEqual([]);
});

test("scroll choreographs wheel, door, and camera, then reveals an intact framed print", async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await waitForCanvas(page);

  const distance = await openingDistance(page);
  expect(distance).toBeGreaterThan(page.viewportSize()!.height);

  await scroll(page, distance * 0.22);
  await settleProgress(page, 0.22);
  await expect(page.getByTestId("vault-curtain")).toBeVisible();
  await expect(page.getByTestId("vault-curtain")).toHaveAttribute("data-phase", "unlock");

  await scroll(page, distance * 0.5);
  await settleProgress(page, 0.5);
  await expect(page.getByTestId("vault-curtain")).toHaveAttribute("data-phase", "swing");
  await expect(page.getByTestId("vault-bills")).toHaveCount(0);

  await scroll(page, distance * 0.87);
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeGreaterThan(0.85);
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeLessThan(0.89);
  const crossfade = await page.getByTestId("vault-curtain").evaluate((node) => Number(getComputedStyle(node).opacity));
  expect(crossfade).toBeGreaterThan(0.2);
  expect(crossfade).toBeLessThan(0.8);
  await expect(page.getByTestId("vault-curtain")).toBeVisible();

  await scroll(page, distance);
  await expect.poll(async () => progress(page), { timeout: 20000 }).toBeGreaterThan(0.995);
  await expect(page.getByTestId("vault-curtain")).toHaveCSS("opacity", "0");
  await expect.poll(async () => page.evaluate(() => document.documentElement.dataset.vault), { timeout: 20000 }).toBe("done");
  await expect(page.getByTestId("vault-curtain")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
  expect(await artworkCount(page)).toBe(1);

  const printBox = await page.getByTestId("hero-print").boundingBox();
  expect(printBox).toBeTruthy();
  expect(printBox!.height).toBeGreaterThan(180);
  expect(printBox!.width).toBeGreaterThan(120);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(overflow).toBe(false);

  await scroll(page, distance * 0.5);
  await settleProgress(page, 0.5);
  await expect(page.getByTestId("vault-curtain")).toBeVisible();

  await scroll(page, 0);
  await settleProgress(page, 0);
  await expect(page.getByTestId("vault-cue")).toHaveCSS("opacity", "1");

  await scroll(page, distance);
  await expect(page.getByTestId("hero-print")).toBeVisible();
  expect(await artworkCount(page)).toBe(1);
  expect(errors).toEqual([]);
});

test("reduced motion jumps cleanly to the revealed framed poster", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("vault-opening")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
});
