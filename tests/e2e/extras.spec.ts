import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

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
      return violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target.join(" ")).join(", ")}`);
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
  let bytes = 0;
  session.on("Network.loadingFinished", (event) => (bytes += event.encodedDataLength));
  await page.goto("/", { waitUntil: "load" });
  await page.waitForTimeout(1000);
  expect(Math.round(bytes / 1024)).toBeLessThan(420);
  await context.close();
});

test("the cash drops into the bar once, and stays there", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByTestId("stack");
  await expect(bar).toHaveAttribute("data-state", "empty");
  await bar.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(bar).toHaveAttribute("data-state", "filling");
  await expect.poll(() => bar.evaluate((node) => node.getAnimations({ subtree: true }).filter((one) => one.playState === "running").length)).toBe(0);
  await expect(bar.locator("g[style]").first()).toBeVisible();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(bar).toHaveAttribute("data-state", "filling");
});

test("asking for less movement shows the bar already filled", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const bar = page.getByTestId("stack");
  await bar.scrollIntoViewIfNeeded();
  await expect(bar).not.toHaveAttribute("data-state", /.*/);
  await expect(bar.locator("g[style]")).toHaveCount(9);
});

test("nothing keeps running while the page is still", async ({ page }) => {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    Object.assign(window, { asked: 0 });
    window.requestAnimationFrame = (run) => {
      (window as unknown as { asked: number }).asked++;
      return ask(run);
    };
  });
  await page.goto("/");
  await page.getByTestId("stack").scrollIntoViewIfNeeded();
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

  await page.getByTestId("wall-photo").setInputFiles("public/images/stack/bed-800.webp");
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This one won’t load");
  await page.locator("main").getByRole("link").click();
  await expect(page).toHaveURL(/\/$/);
});

test("the product feed and downloads are there", async ({ page }) => {
  const feed = await page.request.get("/feed.xml");
  expect(await feed.text()).toContain("169.00 GBP");
  for (const file of ["/downloads/millionaire-loading-phone.jpg", "/downloads/millionaire-loading-computer.jpg", "/images/stack/order.jpg", "/images/stack/og.jpg"]) {
    expect((await page.request.get(file)).ok(), file).toBeTruthy();
  }
  // Without the email keys the sign-up stays off instead of losing people's addresses.
  const signUp = await page.request.post("/api/next-print", { data: { email: "sam@example.com" } });
  expect(signUp.status()).toBe(503);
});
