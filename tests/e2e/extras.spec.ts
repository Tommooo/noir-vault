import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { needsFilm, openFilm } from "./film";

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
  needsFilm();
  const context = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  await session.send("Network.enable");
  let bytes = 0;
  session.on("Network.loadingFinished", (event) => (bytes += event.encodedDataLength));
  await page.goto("/");
  await expect(page.getByTestId("film")).toHaveAttribute("data-live", "on", { timeout: 25000 });
  await page.waitForTimeout(1000);
  expect(Math.round(bytes / 1024)).toBeLessThan(450);
  await context.close();
});

test("the film rests when nobody is touching it", async ({ page }) => {
  await openFilm(page);
  // The room pictures each need one more frame as they land, and a slow computer can take a while over them.
  await expect(page.getByTestId("film-canvas")).toHaveAttribute("data-room", "true", { timeout: 25000 });
  const drawnInASecond = () =>
    page.evaluate(async () => {
      let changes = 0;
      const seen = new MutationObserver((list) => (changes += list.length));
      seen.observe(document.querySelector("canvas")!, { attributes: true });
      await new Promise((resolve) => setTimeout(resolve, 1000));
      seen.disconnect();
      return changes;
    });
  await expect.poll(drawnInASecond, { timeout: 25000 }).toBe(0);
  // Resting means staying still, not a gap between two slow frames.
  expect(await drawnInASecond()).toBe(0);
  await expect(page.getByTestId("film-canvas")).toHaveAttribute("data-still", "true");
});

test("dragging turns the bar, and it swings back", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Uses a mouse.");
  await openFilm(page);
  const spin = async () => Math.abs(Number(await page.getByTestId("film-canvas").getAttribute("data-spin")));
  await page.mouse.move(1000, 300);
  await page.mouse.down();
  await page.mouse.move(700, 300, { steps: 6 });
  await expect.poll(spin).toBeGreaterThan(1);
  await page.mouse.up();
  await expect.poll(spin, { timeout: 15000 }).toBe(0);
});

test("the film can be skipped, and is shorter next time", async ({ page }) => {
  await openFilm(page);
  const height = () => page.getByTestId("film").evaluate((film) => (film as HTMLElement).offsetHeight);
  const first = await height();
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight, behavior: "instant" }));
  await page.getByTestId("skip-film").click();
  await expect(page.locator("#craft")).toBeInViewport();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("nv-seen")), { timeout: 15000 }).toBe("1");
  await page.reload();
  expect(await height()).toBeLessThan(first);
});

test("sound is off until someone asks for it", async ({ page }) => {
  await openFilm(page);
  const button = page.getByTestId("sound");
  await expect(button).toHaveText("Play sound");
  await button.click();
  await expect(button).toHaveText("Mute");
  await button.click();
  await expect(button).toHaveText("Play sound");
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

  await page.getByTestId("wall-photo").setInputFiles("public/images/liquid/hallway-800.webp");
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page melted");
  await page.locator("main").getByRole("link").click();
  await expect(page).toHaveURL(/\/$/);
});

test("the product feed and downloads are there", async ({ page }) => {
  const feed = await page.request.get("/feed.xml");
  expect(await feed.text()).toContain("169.00 GBP");
  for (const file of ["/downloads/liquid-assets-phone.jpg", "/downloads/liquid-assets-computer.jpg", "/liquid-assets.mp4"]) {
    expect((await page.request.get(file)).ok(), file).toBeTruthy();
  }
  // Without the email keys the sign-up stays off instead of losing people's addresses.
  const signUp = await page.request.post("/api/next-print", { data: { email: "sam@example.com" } });
  expect(signUp.status()).toBe(503);
});
