import { expect, test, type Page } from "@playwright/test";

async function notes(page: Page) {
  return page.getByTestId("vault-curtain").locator("span:visible").evaluateAll((nodes) =>
    nodes.map((node) => {
      const img = node.querySelector("img")!;
      const rect = img.getBoundingClientRect();
      const transform = new DOMMatrix(getComputedStyle(node).transform);
      return {
        src: img.getAttribute("src"),
        pixels: img.naturalWidth,
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        angle: Math.atan2(transform.b, transform.a),
        scale: Math.hypot(transform.a, transform.b),
      };
    }),
  );
}

async function scroll(page: Page, top: number) {
  await page.evaluate(async (y) => {
    window.scrollTo({ top: y, behavior: "instant" });
    // Wait for the scroll callback and the next paint, including on WebKit.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, top);
}

async function expectProduct(page: Page) {
  await expect(page.getByTestId("vault-curtain")).toBeHidden();
  await expect(page.locator("#product > div")).toHaveCSS("transform", "none");
  await expect(page.getByTestId("hero-print")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("buy-now")).toHaveAccessibleName("Buy Now — £169");
  await expect(page.getByTestId("sticky-buy")).not.toBeInViewport();
  // A released hero transform must not cause WebKit to scroll again.
  const offset = await page.locator("#product").evaluate((node) => node.getBoundingClientRect().top);
  expect(Math.abs(offset)).toBeLessThanOrEqual(1);
}

test("the full vault parts at 40%, settles on the product and rewinds with Reduce Motion", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const curtain = page.getByTestId("vault-curtain");
  const cue = page.getByRole("button", { name: /scroll to reveal/i });
  const { width, height } = page.viewportSize()!;
  const distance = await page.locator("#vault-opening").evaluate((el) => el.clientHeight);
  expect(distance / height).toBeGreaterThanOrEqual(0.7);
  expect(distance / height).toBeLessThanOrEqual(0.95);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(curtain).toHaveCSS("height", `${height}px`);
  await expect(cue).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("bag-open")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".site-header nav")).toBeHidden();
  await expect(page.getByTestId("sticky-buy")).not.toBeInViewport();
  const start = await notes(page);
  expect(start.length).toBeGreaterThanOrEqual(30);
  expect(start.every((bill) => bill.pixels >= 825 && /^\/images\/v5\/bill-(flat|curled)\.webp$/.test(bill.src!))).toBe(true);
  // Require multiple layers in each quadrant, including both sides of the fold.
  for (const x of [true, false]) {
    for (const y of [true, false]) {
      expect(start.filter((bill) => (bill.x < width / 2) === x && (bill.y < height / 2) === y).length).toBeGreaterThan(4);
    }
  }
  await page.screenshot({ path: info.outputPath("opening.png"), scale: "css" });

  await scroll(page, distance * 0.4);
  const mid = await notes(page);
  expect(mid).toHaveLength(start.length);
  expect(mid.every((bill, i) => bill.y > start[i].y && bill.scale < 1 && bill.angle !== start[i].angle)).toBe(true);
  expect(mid.every((bill) => Math.abs(bill.x - width / 2) > width * 0.2)).toBe(true);
  await expect(curtain.locator("button")).toHaveCSS("opacity", "0");
  await expect(page.locator(".brand")).toBeInViewport();
  await expect(page.getByTestId("sticky-buy")).not.toBeInViewport();
  await page.screenshot({ path: info.outputPath("cascade-40.png"), scale: "css" });

  await scroll(page, distance);
  await expectProduct(page);
  await page.screenshot({ path: info.outputPath("hero.png"), scale: "css" });
  await scroll(page, 0);
  await expect(cue).toHaveCSS("opacity", "1");
  expect(await notes(page)).toEqual(start);
});

test("the bag opens over the vault and tapping the cue lands directly on the hero", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.getByTestId("bag-open").click();
  await expect(page.getByTestId("bag-drawer")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const cue = page.getByRole("button", { name: /scroll to reveal/i });
  if (isMobile) await cue.tap();
  else await cue.click();
  await expectProduct(page);
});
