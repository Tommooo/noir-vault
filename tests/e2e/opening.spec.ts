import { expect, test, type Page } from "@playwright/test";
import { openFilm } from "./film";

const canvas = (page: Page) => page.getByTestId("film-canvas");

async function scrollFilm(page: Page, share: number) {
  await page.evaluate((part) => {
    const film = document.querySelector<HTMLElement>("[data-testid='film']")!;
    const stage = document.querySelector<HTMLElement>("[data-testid='film-stage']")!;
    window.scrollTo({ top: part * (film.offsetHeight - stage.clientHeight), behavior: "instant" });
  }, share);
  await expect(canvas(page)).toHaveAttribute("data-progress", share.toFixed(3), { timeout: 15000 });
}

/** What is really painted: the average colour of a box on the screen. */
async function colourAt(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const shot = await page.screenshot({ clip, scale: "css" });
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const surface = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
    surface.drawImage(image, 0, 0);
    const { data: px } = surface.getImageData(0, 0, image.width, image.height);
    const sum = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += px[i + c];
    return sum.map((v) => (v * 4) / px.length);
  }, shot.toString("base64"));
}

test("the lights come up on the gold", async ({ page }) => {
  await openFilm(page);
  await expect(canvas(page)).toHaveAttribute("data-lit", "true", { timeout: 15000 });
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  const { width, height } = page.viewportSize()!;
  const portrait = height > width;
  const [x, y] = portrait ? [width * 0.3, height * 0.12] : [width * 0.58, height * 0.2];
  const [red, green, blue] = await colourAt(page, { x, y, width: width * (portrait ? 0.4 : 0.24), height: height * 0.25 });
  expect(red).toBeGreaterThan(40);
  expect(red).toBeGreaterThan(green);
  expect(green).toBeGreaterThan(blue * 1.4);
});

test("Buy now is there and works before the film has loaded", async ({ page }) => {
  await page.route("**/images/liquid/emboss.webp", () => {});
  await page.goto("/");
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  const request = page.waitForRequest((r) => r.url().endsWith("/api/checkout") && r.method() === "POST");
  await page.getByTestId("buy-now").click();
  await request;
});

test("the header is white on black before the page wakes up", async ({ page }) => {
  await page.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".site-header")).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(page.locator(".site-header .brand")).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.goto("/contact");
  await expect(page.locator(".site-header .brand")).toHaveCSS("color", "rgb(21, 19, 15)");
});

test("a tap counts the moment the page opens, and does not move the page", async ({ page, hasTouch }) => {
  await openFilm(page);
  const press = async (id: string) => {
    const box = (await page.getByTestId(id).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    if (hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  };
  await press("size-a4");
  await expect(page.getByTestId("size-a4")).toHaveAttribute("aria-pressed", "true");
  const request = page.waitForRequest((r) => r.url().endsWith("/api/checkout") && r.method() === "POST");
  await press("buy-now");
  expect((await request).postDataJSON().items[0].size).toBe("a4");
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("scrolling plays the film forwards and backwards, and hands over to the page", async ({ page }) => {
  await openFilm(page);
  await scrollFilm(page, 0.4);
  await expect(page.getByTestId("sticky-buy")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("buy-now")).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-shot", "dark");
  await scrollFilm(page, 1);
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("html")).toHaveAttribute("data-shot", "wall");
  await scrollFilm(page, 0);
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("sticky-buy")).not.toBeInViewport();
  await page.locator("#craft").evaluate((section) => section.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(page.getByRole("heading", { name: "Look closer" })).toBeInViewport();
});

test("the last frame hangs the print on a bright wall, and it opens large", async ({ page }) => {
  await openFilm(page);
  await expect(canvas(page)).toHaveAttribute("data-room", "true", { timeout: 20000 });
  await scrollFilm(page, 1);
  await page.waitForTimeout(600);
  const print = (await page.getByTestId("hero-print").boundingBox())!;
  // Just inside the frame is black print. Just outside, on the sunny side, is pale wall.
  const inside = await colourAt(page, { x: print.x + print.width * 0.1, y: print.y + print.height * 0.6, width: 12, height: 12 });
  const outside = await colourAt(page, { x: print.x - 24, y: print.y + print.height * 0.3, width: 12, height: 12 });
  expect(Math.max(...inside)).toBeLessThan(60);
  expect(Math.min(...outside)).toBeGreaterThan(150);
  await page.getByRole("button", { name: "Enlarge artwork" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("choosing the small size shrinks the print on the wall", async ({ page }) => {
  await openFilm(page);
  await expect(canvas(page)).toHaveAttribute("data-room", "true", { timeout: 20000 });
  await scrollFilm(page, 1);
  const print = (await page.getByTestId("hero-print").boundingBox())!;
  const edge = { x: print.x + print.width * 0.1, y: print.y + print.height * 0.3, width: 10, height: 10 };
  await expect.poll(async () => Math.max(...(await colourAt(page, edge)))).toBeLessThan(60);
  await page.getByTestId("size-a4").click();
  await expect.poll(async () => Math.min(...(await colourAt(page, edge))), { timeout: 10000 }).toBeGreaterThan(130);
});

test("keyboard users never lose the button they are on", async ({ page }) => {
  await openFilm(page);
  await page.getByTestId("size-50x70").press("Shift");
  await page.getByTestId("buy-now").focus();
  await page.evaluate(() => scrollBy({ top: 500, behavior: "instant" }));
  await page.waitForTimeout(500);
  await expect(page.getByTestId("buy-now")).toBeFocused();
  await expect(page.getByTestId("buy-dock")).toHaveCSS("opacity", "1");
});

async function expectStill(page: Page) {
  await expect(page.getByTestId("film")).toHaveAttribute("data-live", "off");
  await expect(canvas(page)).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-shot", "still");
  await expect(page.getByTestId("sound")).toBeHidden();
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  const { width, height } = page.viewportSize()!;
  expect((await page.getByTestId("film").boundingBox())!.height).toBeLessThan(height + width * 2.6);
  const room = page.getByTestId("film").locator("img").first();
  await room.scrollIntoViewIfNeeded();
  await expect(room).toBeVisible();
  await expect.poll(() => room.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await page.locator("#craft").evaluate((section) => section.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(page.locator("html")).not.toHaveAttribute("data-shot");
}

test("with reduced motion the film becomes two still pictures", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expectStill(page);
});

test("without WebGL the page still sells the print", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expectStill(page);
});

for (const [name, width, height] of [["small iPhone", 375, 553], ["phone on its side", 844, 390], ["tablet", 820, 1180]] as const) {
  test(`Buy now is on the first and last screen: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openFilm(page);
    await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("add-to-bag")).toBeInViewport({ ratio: 1 });
    await scrollFilm(page, 1);
    await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("buy-dock")).toHaveCSS("opacity", "1");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
