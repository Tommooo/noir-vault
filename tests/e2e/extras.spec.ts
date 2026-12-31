import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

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
  // The live room comes after the page is up and buyable, so it has a limit of its own.
  const later = new Set<string>();
  const kb = { page: 0, later: 0 };
  session.on("Network.requestWillBeSent", (event) => /franklin\/room\/(?!still)/.test(event.request.url) && later.add(event.requestId));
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

test("the camera stops at the bullet, the front and the frame, and the print opens", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  for (const [i, name] of ["The bullet", "The front", "The frame"].entries()) {
    await stopAt(page, i + 1);
    await expect(page.getByRole("heading", { name })).toBeInViewport({ ratio: 1 });
  }
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeInViewport({ ratio: 1 });
  expect(errors).toEqual([]);
});

test("the shade is only up while there are words to read over the picture", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-state=live]")).toBeVisible({ timeout: 20000 });
  const shade = () => page.getByTestId("shade").evaluate((node) => Number(getComputedStyle(node).opacity));
  // An upright phone has the order over the picture from the start. A wide screen has it on the dark side of the wall.
  await expect.poll(shade).toBe(await page.evaluate(() => (innerHeight > innerWidth ? 1 : 0)));
  await stopAt(page, 1);
  await expect.poll(shade).toBeGreaterThan(0.95);
  // Halfway between two stops the words are gone, so the picture has the screen to itself.
  const from = await page.evaluate(() => scrollY);
  await stopAt(page, 2);
  await page.evaluate((top) => scrollTo({ top: (top + scrollY) / 2, behavior: "instant" }), from);
  await expect.poll(shade).toBeLessThan(0.3);
});

// The WebKit runs here cannot open AVIF, so they also prove the room works from the WebP copies.
test("the live room takes over exactly where the still picture was", async ({ page }) => {
  await page.goto("/");
  const live = page.locator("[data-state=live]");
  await expect(live).toBeVisible({ timeout: 20000 });
  await expect(live.locator("canvas")).toHaveCSS("opacity", "1");
  const box = (await live.locator("img[fetchpriority=high]").locator("xpath=../..").boundingBox())!;
  const clip = { x: box.x + box.width * 0.1, y: box.y + box.height * 0.1, width: box.width * 0.8, height: box.height * 0.8 };
  const drawn = await page.screenshot({ clip, scale: "css" });
  await live.locator("canvas").evaluate((node) => (node.style.visibility = "hidden"));
  const still = await page.screenshot({ clip, scale: "css" });
  const light = (shot: Buffer) => sharp(shot).resize(24, 34, { fit: "fill" }).greyscale().raw().toBuffer();
  const [a, b] = await Promise.all([light(drawn), light(still)]);
  // The room sways a little, so they are close and not the same.
  expect(a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length).toBeLessThan(12);
  expect(Math.max(...a)).toBeGreaterThan(120);
});

test("a browser that can't draw the room keeps the picture and the words", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  const picture = page.locator("[data-state=still] img[fetchpriority=high]");
  // Upright phones need the upright crop in either format: the wide one leaves half the screen black.
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => [img.naturalWidth > 0, img.currentSrc.includes(innerHeight > innerWidth ? "still-tall." : "still-wide.")])).toEqual([true, true]);
  await expect(page.getByRole("heading", { name: "Franklin" }).first()).toHaveCSS("opacity", "1");
  await stopAt(page, 3);
  await expect(page.getByRole("heading", { name: "The frame" })).toBeInViewport({ ratio: 1 });
  expect(errors).toEqual([]);
});

test("nothing keeps running once the room is out of sight", async ({ page }) => {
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

  await page.getByTestId("wall-photo").setInputFiles("public/images/franklin/cabinet-800.webp");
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await page.locator("main").getByRole("link").click();
  await expect(page).toHaveURL(/\/$/);
});

test("the product feed and downloads are there", async ({ page }) => {
  const feed = await page.request.get("/feed.xml");
  expect(await feed.text()).toContain("169.00 GBP");
  for (const file of ["/downloads/franklin-phone.jpg", "/downloads/franklin-computer.jpg", "/images/franklin/order.jpg", "/images/franklin/og.jpg"]) {
    expect((await page.request.get(file)).ok(), file).toBeTruthy();
  }
  // Without the email keys the sign-up stays off instead of losing people's addresses.
  const signUp = await page.request.post("/api/next-print", { data: { email: "sam@example.com" } });
  expect(signUp.status()).toBe(503);
});
