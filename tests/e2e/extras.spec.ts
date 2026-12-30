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

/** Scrolls to a share of the way through the flight and waits for the picture to catch up. */
async function flyTo(page: Page, share: number) {
  await page.evaluate((at) => {
    const track = document.querySelector<HTMLElement>("[data-testid='dive']")!;
    window.scrollTo({ top: (track.offsetHeight - window.innerHeight) * at, behavior: "instant" });
  }, share);
}

test("scrolling flies through the poster, one caption at a time, and back out", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("dive")).toHaveAttribute("data-live", "true");
  const canvas = page.locator("[data-testid='dive'] canvas");
  await expect(canvas).toBeHidden();
  const showing = page.getByTestId("dive-captions").locator("li[data-on='true'] h2");
  for (const [share, words] of [[0.2, "Stuck at 63%"], [0.36, "Three straps of ten"], [0.5, "A key and a bar"], [0.65, "And the gun"], [0.8, "271 loose notes"], [1, "Read the small print"]] as const) {
    await flyTo(page, share);
    await expect(showing).toHaveText(words);
    await expect(canvas).toBeVisible();
  }
  await expect(page.getByTestId("buy-now")).toBeHidden();
  await flyTo(page, 0);
  await expect(canvas).toBeHidden();
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
});

test("scrolling the instant the page wakes up never freezes the flight", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Scrolls in the same moment the flight is ready, before the browser has reported any sizes.
  await page.addInitScript(() => {
    new MutationObserver((_, watcher) => {
      if (!document.querySelector("[data-testid='dive'][data-live]")) return;
      watcher.disconnect();
      window.scrollTo({ top: window.innerHeight * 0.4, behavior: "instant" });
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  for (let visit = 0; visit < 4; visit++) {
    await page.goto("/");
    await expect(page.getByTestId("dive")).toHaveAttribute("data-live", "true");
    await flyTo(page, 0.36);
    await expect(page.getByTestId("dive-captions").locator("li[data-on='true'] h2")).toHaveText("Three straps of ten");
  }
  expect(errors).toEqual([]);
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
  await expect(page.getByTestId("dive")).toHaveAttribute("data-live", "true");
  await flyTo(page, 0.5);
  const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
  await expect
    .poll(async () => {
      const before = await asked();
      await page.waitForTimeout(700);
      return (await asked()) - before;
    }, { timeout: 25000 })
    .toBe(0);
});

test("the lamp comes on once a visit, and never in the way of buying", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  await expect(html).toHaveAttribute("data-lamp", "on");
  await page.reload();
  await expect(page.getByTestId("dive")).toHaveAttribute("data-live", "true");
  await expect(html).not.toHaveAttribute("data-lamp", /.*/);
});

test("asking for less movement gives the same story as still pictures", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveAttribute("data-lamp", /.*/);
  await expect(page.getByTestId("dive-captions").getByRole("listitem")).toHaveCount(6);
  for (const words of ["Stuck at 63%", "Read the small print"]) {
    const title = page.getByRole("heading", { name: words });
    await title.scrollIntoViewIfNeeded();
    await expect(title).toBeInViewport();
  }
  await expect(page.locator("[data-testid='dive'] canvas")).toBeHidden();
});

test("the frame turns with the slider, and Escape puts it away", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByTestId("turn-open").focus();
  await page.keyboard.press("Enter");
  const slider = page.getByTestId("turn-view").getByRole("slider");
  await expect(slider).toBeEnabled({ timeout: 15000 });
  await expect(slider).toHaveAttribute("aria-valuetext", "Front");
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", /degrees right/);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("turn-view")).toBeHidden();
  await expect(page.getByTestId("turn-open")).toBeFocused();
});

test("the print can be tried on a paint colour and a photo, then bought", async ({ page }) => {
  await page.goto("/wall");
  await page.getByRole("button", { name: "Sage" }).click();
  await expect(page.getByRole("button", { name: "Sage" })).toHaveAttribute("aria-pressed", "true");

  const print = page.getByTestId("wall-print");
  const large = (await print.boundingBox())!.width;
  await page.getByRole("button", { name: /Small A4/ }).click();
  await expect.poll(async () => (await print.boundingBox())!.width).toBeLessThan(large * 0.6);

  await page.getByTestId("wall-photo").setInputFiles("public/images/real/hallway-800.webp");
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
  for (const file of ["/downloads/millionaire-loading-phone.jpg", "/downloads/millionaire-loading-computer.jpg", "/images/real/order.jpg", "/images/real/og.jpg"]) {
    expect((await page.request.get(file)).ok(), file).toBeTruthy();
  }
  // Without the email keys the sign-up stays off instead of losing people's addresses.
  const signUp = await page.request.post("/api/next-print", { data: { email: "sam@example.com" } });
  expect(signUp.status()).toBe(503);
});
