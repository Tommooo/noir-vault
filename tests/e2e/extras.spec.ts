import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";

const axe = readFileSync(createRequire(__filename).resolve("axe-core/axe.min.js"), "utf8");

const PAGES = [
  "/", "/wall", "/hanging", "/what-size-art-above-a-sofa", "/gifts", "/office", "/wallpaper", "/orders",
  "/contact", "/terms", "/returns", "/shipping", "/privacy", "/checkout/success", "/no-such-page",
];

test("every page passes the accessibility checker", async ({ page }) => {
  test.setTimeout(150000);
  // Still pictures, so nothing is half faded in when it looks.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const found: string[] = [];
  for (const path of PAGES) {
    await page.goto(path);
    await page.evaluate(axe);
    const problems = await page.evaluate(async () => {
      const checker = (window as unknown as { axe: { run: (options: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
      const { violations } = await checker.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] });
      // It can't see the drawn picture behind the words of the ride, so it calls them white on white. Their contrast is
      // measured from real pixels by scripts/check-contrast.mjs instead.
      const ride = (rule: string, target: string[]) => rule === "color-contrast" && Boolean(document.querySelector(target.join(" "))?.closest("[data-beat]:not(:first-child)"));
      return violations
        .map((v) => ({ id: v.id, nodes: v.nodes.map((node) => node.target).filter((target) => !ride(v.id, target)) }))
        .filter((v) => v.nodes.length)
        .map((v) => `${v.id}: ${v.nodes.map((target) => target.join(" ")).join(", ")}`);
    });
    found.push(...problems.map((problem) => `${path} ${problem}`));
  }
  expect(found).toEqual([]);
});

test("the first screen stays under its weight limit", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "One browser is enough to weigh it.");
  const context = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  await session.send("Network.enable");
  // The live glass and the wall come after the page is up and buyable, so they have a limit of their own.
  const later = new Set<string>();
  const kb = { page: 0, later: 0 };
  session.on("Network.requestWillBeSent", (event) => /nice\/(glass|wall)/.test(event.request.url) && later.add(event.requestId));
  session.on("Network.loadingFinished", (event) => (kb[later.has(event.requestId) ? "later" : "page"] += event.encodedDataLength / 1024));
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("[data-state=live]")).toBeVisible({ timeout: 20000 });
  expect(Math.round(kb.page)).toBeLessThan(420);
  expect(Math.round(kb.later)).toBeLessThan(1100);
  await context.close();
});

/** How far down the page each stop of the ride is. The last one is where the picture lets go. */
const stopAt = (page: Page, i: number) =>
  page.evaluate((n) => {
    const beats = document.querySelectorAll("[data-beat]");
    const box = beats[n].getBoundingClientRect();
    const top = n === beats.length - 1 ? box.bottom - innerHeight : box.top + box.height / 2 - innerHeight / 2;
    scrollTo({ top: scrollY + top, behavior: "instant" });
  }, i);

test("the glass leads down to the print on its wall, and opens it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  for (const [i, name] of ["One shot", "Stone cold", "Dead centre"].entries()) {
    await stopAt(page, i + 1);
    await expect(page.getByRole("heading", { name })).toBeInViewport({ ratio: 1 });
  }
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeInViewport({ ratio: 1 });
  expect(errors).toEqual([]);
});

test("the shade is only up while there are words to read over the glass", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-state=live]")).toBeVisible({ timeout: 20000 });
  const shade = () => page.getByTestId("shade").evaluate((node) => Number(getComputedStyle(node).opacity));
  await expect.poll(shade).toBe(0);
  await stopAt(page, 1);
  await expect.poll(shade).toBeGreaterThan(0.95);
  // Halfway between two stops the words are gone, so the picture has the screen to itself.
  const from = await page.evaluate(() => scrollY);
  await stopAt(page, 2);
  await page.evaluate((top) => scrollTo({ top: (top + scrollY) / 2, behavior: "instant" }), from);
  await expect.poll(shade).toBeLessThan(0.3);
});

// The WebKit runs here cannot open AVIF, so they also prove the glass works from the WebP copies.
test("the glass can be hit, answers back, and gets replaced", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-state=live]")).toBeVisible({ timeout: 20000 });
  // After the last hit the same button swaps the glass.
  const hit = page.getByRole("button", { name: /^(Hit the glass|New glass)$/ });
  await expect(hit).toBeVisible();
  for (const words of ["4 shots left", "3 shots left", "2 shots left", "Last shot", "Still standing.", "Reloaded."]) {
    await hit.click();
    await expect(page.getByRole("status").filter({ hasText: words })).toBeVisible();
  }
  // The glass itself takes a tap too.
  await page.mouse.click(60, 260);
  await expect(page.getByRole("status").filter({ hasText: "4 shots left" })).toBeVisible();
});

test("a browser that can't draw the glass keeps the picture and the words", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  const picture = page.locator("[data-state=still] img[fetchpriority=high]");
  // Upright phones need the upright crop in either format: the wide one leaves half the screen black.
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => [img.naturalWidth > 0, img.currentSrc.includes(innerHeight > innerWidth ? "shot-tall." : "shot.")])).toEqual([true, true]);
  await expect(page.getByRole("heading", { name: "Nice Try" }).first()).toHaveCSS("opacity", "1");
  await expect(page.getByRole("button", { name: "Hit the glass" })).toBeHidden();
  await stopAt(page, 3);
  await expect(page.getByRole("heading", { name: "Dead centre" })).toBeInViewport({ ratio: 1 });
  expect(errors).toEqual([]);
});

test("nothing keeps running once the glass is out of sight", async ({ page }) => {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    Object.assign(window, { asked: 0 });
    window.requestAnimationFrame = (run) => {
      (window as unknown as { asked: number }).asked++;
      return ask(run);
    };
  });
  await page.goto("/");
  await page.locator("#questions").scrollIntoViewIfNeeded();
  const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
  await expect
    .poll(async () => {
      const before = await asked();
      await page.waitForTimeout(700);
      return (await asked()) - before;
    }, { timeout: 25000 })
    .toBe(0);
});

test("the print can be tried on a paint colour and a photo, then bought", async ({ page }) => {
  await page.goto("/wall");
  await page.getByRole("button", { name: "Sage" }).click();
  await expect(page.getByRole("button", { name: "Sage" })).toHaveAttribute("aria-pressed", "true");

  const print = page.getByTestId("wall-print");
  const large = (await print.boundingBox())!.width;
  await page.getByRole("button", { name: /Small A4/ }).click();
  await expect.poll(async () => (await print.boundingBox())!.width).toBeLessThan(large * 0.6);

  await page.getByTestId("wall-photo").setInputFiles("public/images/nice/desk-800.webp");
  await expect(page.getByTestId("wall-stage")).toHaveAttribute("data-photo", "true");
  const before = (await print.boundingBox())!.x;
  await print.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await print.boundingBox())!.x).toBeGreaterThan(before);

  await page.getByTestId("wall-add").click();
  await expect(page.getByTestId("bag-drawer")).toContainText("Small A4");
});

test("tracking an order says what to do when it can't be found", async ({ page }) => {
  await page.route("**/api/orders/track", (route) => route.fulfill({ status: 404, json: { error: "We can’t find that order." } }));
  await page.goto("/orders");
  await page.getByLabel(/order number/i).fill("NV-204518");
  await page.getByLabel(/email/i).fill("sam@example.com");
  await page.locator("main form button").click();
  await expect(page.locator("main [role=alert]")).toContainText("can’t find that order");
});

test("a page that doesn't exist says so and leads back to the print", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nice try");
  await page.locator("main").getByRole("link").click();
  await expect(page).toHaveURL(/\/$/);
});

test("the product feed and downloads are there", async ({ page }) => {
  const feed = await page.request.get("/feed.xml");
  expect(await feed.text()).toContain("169.00 GBP");
  for (const file of ["/downloads/nice-try-phone.jpg", "/downloads/nice-try-computer.jpg", "/images/nice/order.jpg", "/images/nice/og.jpg"]) {
    expect((await page.request.get(file)).ok(), file).toBeTruthy();
  }
  // Without the email keys the sign-up stays off instead of losing people's addresses.
  const signUp = await page.request.post("/api/next-print", { data: { email: "sam@example.com" } });
  expect(signUp.status()).toBe(503);
});
