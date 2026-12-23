import { expect, test, type Page } from "@playwright/test";

async function scroll(page: Page, top: number) {
  await page.evaluate(async (y) => {
    window.scrollTo({ top: y, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, top);
  // Allow the damped canvas scrubber to settle on the target frame.
  await page.waitForTimeout(900);
}

async function frame(page: Page) {
  return page.getByTestId("vault-canvas").evaluate((c) => Number((c as HTMLCanvasElement).dataset.frame));
}

async function expectProduct(page: Page) {
  await expect(page.getByTestId("vault-curtain")).toBeHidden();
  await expect(page.locator("#product > div")).toHaveCSS("transform", "none");
  await expect(page.getByTestId("hero-print")).toBeInViewport({ ratio: 1 });
  for (const id of ["size-a4", "size-50x70", "buy-now", "add-to-bag"]) {
    const button = page.getByTestId(id);
    await expect(button).toBeInViewport({ ratio: 1 });
    const clear = await button.evaluate((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(clear, id).toBe(true);
  }
  await expect(page.getByTestId("buy-now")).toHaveAccessibleName("Buy Now — £169");
  await expect(page.getByTestId("sticky-buy")).not.toBeInViewport();
  const offset = await page.locator("#product").evaluate((node) => node.getBoundingClientRect().top);
  expect(Math.abs(offset)).toBeLessThanOrEqual(1);
}

test("the canvas vault sequence scrubs forward and rewinds with scroll", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const curtain = page.getByTestId("vault-curtain");
  const canvas = page.getByTestId("vault-canvas");
  const cue = page.getByRole("button", { name: /scroll to unlock/i });
  const bag = page.getByTestId("bag-open").locator("svg");
  const { height } = page.viewportSize()!;
  const distance = await page.locator("#vault-opening").evaluate((el, stage) => el.clientHeight - stage, height);
  const capture = (file: string) => page.screenshot({ path: info.outputPath(file), scale: "css" });

  expect(distance).toBeGreaterThan(height);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(curtain).toHaveCSS("height", `${height}px`);
  await expect(curtain).toHaveCSS("position", "sticky");
  await expect(page.locator("#product > div")).toHaveJSProperty("inert", true);
  await expect(canvas).toBeVisible();
  await expect(cue).toBeInViewport({ ratio: 1 });
  await expect(bag).toBeInViewport({ ratio: 1 });
  await expect.poll(() => frame(page)).toBe(0);
  // No CSS-3D door or DOM bill sprites remain in the opening.
  expect(await curtain.locator('[data-testid="vault-door"], [data-testid="vault-burst"], [data-bolt]').count()).toBe(0);
  const iconX = await bag.evaluate((node) => node.getBoundingClientRect().x);
  await capture("opening.png");

  await scroll(page, distance * 0.45);
  await expect.poll(() => frame(page)).toBe(Math.round(0.45 * 89));
  await capture("opening-45.png");

  await scroll(page, distance * 0.75);
  await expect.poll(() => frame(page)).toBe(Math.round(0.75 * 89));
  await capture("money-75.png");

  await scroll(page, distance);
  await expectProduct(page);
  expect(await bag.evaluate((node) => node.getBoundingClientRect().x)).toBe(iconX);
  await capture("hero.png");

  await scroll(page, distance * 0.45);
  await expect(curtain).toBeVisible();
  await expect.poll(() => frame(page)).toBe(Math.round(0.45 * 89));
  await scroll(page, 0);
  await expect(cue).toHaveCSS("opacity", "1");
  await expect.poll(() => frame(page)).toBe(0);
  expect(await bag.evaluate((node) => node.getBoundingClientRect().x)).toBe(iconX);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await capture("rewind.png");
  expect(errors).toEqual([]);
});

test("the bag opens over the vault and tapping the cue lands directly on the hero", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.getByTestId("bag-open").click();
  await expect(page.getByTestId("bag-drawer")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const cue = page.getByRole("button", { name: /scroll to unlock/i });
  if (isMobile) await cue.tap();
  else await cue.click();
  await expectProduct(page);
});
