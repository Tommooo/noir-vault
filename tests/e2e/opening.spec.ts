import { expect, test, type Page } from "@playwright/test";

async function scroll(page: Page, top: number) {
  await page.evaluate(async (y) => {
    window.scrollTo({ top: y, behavior: "instant" });
    // Wait for the scroll callback and the next paint, including on WebKit.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, top);
}

async function mechanism(page: Page) {
  return page.getByTestId("vault-curtain").evaluate((scene) => {
    const transform = (node: Element) => getComputedStyle(node).transform;
    const door = scene.querySelector('[data-testid="vault-door"]')!;
    const wheel = scene.querySelector('[data-testid="vault-wheel"]')!;
    return {
      wheel: transform(wheel),
      door: transform(door),
      bolts: Array.from(scene.querySelectorAll("[data-bolt]"), transform),
    };
  });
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
  // A released hero transform must not cause WebKit to scroll again.
  const offset = await page.locator("#product").evaluate((node) => node.getBoundingClientRect().top);
  expect(Math.abs(offset)).toBeLessThanOrEqual(1);
}

test("the vault unlocks, swings open, releases bills and rewinds with Reduce Motion", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const curtain = page.getByTestId("vault-curtain");
  const rain = page.getByTestId("vault-burst").locator("div > span:not([data-note])").first();
  const cue = page.getByRole("button", { name: /scroll to unlock/i });
  const bag = page.getByTestId("bag-open").locator("svg");
  const { width, height } = page.viewportSize()!;
  const distance = await page.locator("#vault-opening").evaluate((el) => el.clientHeight);
  const capture = (file: string) => page.screenshot({ path: info.outputPath(file), scale: "css" });

  expect(distance).toBeGreaterThan(height);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(curtain).toHaveCSS("height", `${height}px`);
  await expect(page.locator("#product > div")).toHaveJSProperty("inert", true);
  // WebKit reports the unprojected intersection area on a raised 3D
  // layer. Check all four edges of the wheel in screen coordinates.
  const wheel = page.getByTestId("vault-wheel");
  await expect(wheel).toBeVisible();
  const rect = (await wheel.boundingBox())!;
  expect(rect.width).toBeGreaterThan(Math.min(width, height) * 0.25);
  expect(rect.x).toBeGreaterThan(0);
  expect(rect.y).toBeGreaterThan(0);
  expect(rect.x + rect.width).toBeLessThan(width);
  expect(rect.y + rect.height).toBeLessThan(height);
  await expect(cue).toBeInViewport({ ratio: 1 });
  await expect(rain).toHaveCSS("animation-play-state", "paused");
  await expect(bag).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".site-header nav")).toBeHidden();
  await expect(page.getByTestId("sticky-buy")).not.toBeInViewport();
  const iconX = await bag.evaluate((node) => node.getBoundingClientRect().x);
  const closed = await mechanism(page);
  expect(closed.bolts.length).toBeGreaterThanOrEqual(2);
  await capture("opening.png");

  // Check rotation mid-turn as a full revolution has the original matrix.
  await scroll(page, distance * 0.1);
  expect((await mechanism(page)).wheel).not.toBe(closed.wheel);
  await scroll(page, distance * 0.2);
  const unlocked = await mechanism(page);
  expect(unlocked.bolts.every((bolt, i) => bolt !== closed.bolts[i])).toBe(true);
  await expect(curtain.locator("button")).toHaveCSS("opacity", "0");
  await capture("unlock-20.png");

  await scroll(page, distance * 0.45);
  const swing = await mechanism(page);
  expect(swing.door).toMatch(/^matrix3d/);
  expect(swing.door).not.toBe(unlocked.door);
  await capture("swing-45.png");

  await scroll(page, distance * 0.7);
  await expect(rain).toHaveCSS("animation-play-state", "running");
  const bills = await page.getByTestId("vault-burst").locator("[data-note]").evaluateAll((notes) =>
    notes.map((note) => {
      const img = note.querySelector("img")!;
      const rect = img.getBoundingClientRect();
      return {
        src: img.getAttribute("src"),
        pixels: img.naturalWidth,
        opacity: Number(getComputedStyle(note).opacity),
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
      };
    }),
  );
  expect(bills.every((bill) => bill.pixels >= 825 && /^\/images\/v5\/bill-(flat|curled)\.webp$/.test(bill.src!))).toBe(true);
  const visible = bills.filter(({ opacity, x, y }) => opacity > 0 && x > 0 && x < width && y > 0 && y < height);
  expect(visible.filter(({ x }) => x < width / 2).length).toBeGreaterThan(1);
  expect(visible.filter(({ x }) => x > width / 2).length).toBeGreaterThan(1);
  await expect(page.locator(".brand")).toBeInViewport();
  await expect(page.getByTestId("sticky-buy")).not.toBeInViewport();
  await capture("burst-70.png");

  await scroll(page, distance);
  await expectProduct(page);
  expect(await bag.evaluate((node) => node.getBoundingClientRect().x)).toBe(iconX);
  await capture("hero.png");

  await scroll(page, distance * 0.45);
  expect(await mechanism(page)).toEqual(swing);
  await expect(rain).toHaveCSS("animation-play-state", "paused");
  await scroll(page, 0);
  await expect(cue).toHaveCSS("opacity", "1");
  expect(await mechanism(page)).toEqual(closed);
  expect(await bag.evaluate((node) => node.getBoundingClientRect().x)).toBe(iconX);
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
