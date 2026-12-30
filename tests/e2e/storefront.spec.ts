import { expect, test, type Page } from "@playwright/test";
import { cameraAt, project, REELS } from "../../src/lib/flight";

async function openGallery(page: Page, still = false) {
  await page.goto("/");
  await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
  if (!still) await expect(page.getByTestId("dive")).toHaveAttribute("data-live", "true");
}

/** Waits for the bag to slide away, as a person would. Clicking through it makes Playwright scroll the page. */
async function closeBag(page: Page) {
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByTestId("bag-drawer")).toBeHidden();
}

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow, page.url()).toBe(0);
}

async function expectNoSupplierLeak(page: Page) {
  await expect(page.locator("body")).not.toContainText(/eframe/i);
  await expect(page.locator("body")).not.toContainText(/paypal/i);
  await expect(page.getByRole("button", { name: /download eframe sheet/i })).toHaveCount(0);
}

async function expectStripeRedirect(page: Page, button: string, size: "a4" | "50x70") {
  const url = "https://checkout.stripe.com/c/pay/cs_test_noir_vault";
  await page.route(url, (route) => route.fulfill({ contentType: "text/html", body: "Stripe Checkout" }));
  await page.route("**/api/checkout", (route) =>
    route.request().method() === "POST" ? route.fulfill({ json: { url } }) : route.continue(),
  );
  const checkout = page.waitForRequest((r) => r.url().endsWith("/api/checkout") && r.method() === "POST");
  await page.getByTestId(button).click();
  expect((await checkout).postDataJSON().items).toEqual([
    { artworkId: "millionaire-loading", size, finish: "matte-black", quantity: 1 },
  ]);
  await expect(page).toHaveURL(url);
}

test.describe("storefront", () => {
  test("home paints Millionaire Loading as the only product", async ({ page }) => {
    await openGallery(page);
    await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
    for (const words of ["Small A4", "21 × 30 cm", "£59", "Large", "50 × 70 cm", "£169"]) {
      await expect(page.locator("#size-guide")).toContainText(words);
    }
    await expect(page.getByTestId("details-specs")).toContainText("Matte black wood, 20 mm wide");
    await expect(page.getByTestId("details-specs")).toContainText("It doesn’t light up");
    await expect(page.getByTestId("details-specs")).toContainText("3–5 working days");
    await expect(page.getByTestId("size-drawing")).toHaveAttribute("data-size", "50x70");
    await expect(page.getByTestId("dimension-indicator")).toContainText("50 × 70 cm");
    await expect(page.getByRole("button").and(page.getByTestId(/^size-/))).toHaveCount(2);
    const small = page.getByTestId("size-a4");
    const large = page.getByTestId("size-50x70");
    await expect(small).toHaveAttribute("aria-pressed", "false");
    await expect(large).toHaveAttribute("aria-pressed", "true");
    await expect(small).toHaveText("Small A4 £59");
    await expect(large).toHaveText("Large £169");
    await expect(page.getByTestId("buy-dock")).toContainText("framed in matte black");
    await expect(page.getByTestId("finish-matte-black")).toHaveCount(0);
    await expect(page.getByTestId("size-A3")).toHaveCount(0);
    for (const suffix of ["", "-final"]) {
      await expect(page.getByTestId(`buy-now${suffix}`)).toHaveText("Buy now");
      for (const id of ["buy-now", "add-to-bag"]) {
        const button = page.getByTestId(id + suffix);
        await expect(button).toBeVisible();
        expect((await button.boundingBox())!.height, id + suffix).toBeGreaterThanOrEqual(54);
      }
    }
    await expect(page.getByRole("link", { name: "NOIR VAULT" })).toBeVisible();
    await expectNoSupplierLeak(page);
    await expectNoOverflow(page);
  });

  test("size and finish stay in sync with price", async ({ page }) => {
    await openGallery(page);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("sticky-buy")).toContainText("Small A4, £59");
    await expect(page.getByTestId("final-size-a4")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("size-50x70").click();
    await expect(page.getByTestId("sticky-buy")).toContainText("Large, £169");
    await expect(page.getByTestId("edition-grid")).toHaveCount(0);
    await expect(page.getByTestId("edition-inspector")).toHaveCount(0);
  });

  test("size toggle updates price and Buy Now posts the selected size", async ({ page }) => {
    await openGallery(page);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("size-a4")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("sticky-buy")).toContainText("Small A4, £59");
    await expect(page.getByTestId("final-size-a4")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("size-drawing")).toHaveAttribute("data-size", "a4");
    await expect(page.getByTestId("dimension-indicator")).toContainText("21 × 30 cm");

    const buyRequest = page.waitForRequest((request) => request.url().includes("/api/checkout") && request.method() === "POST");
    await page.getByTestId("buy-now").click();
    const request = await buyRequest;
    const body = request.postDataJSON() as { items: Array<Record<string, unknown>> };
    expect(body.items).toEqual([
      { artworkId: "millionaire-loading", size: "a4", finish: "matte-black", quantity: 1 },
    ]);
    await expect(page.locator("p.alert")).toBeVisible();

    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-drawer")).toBeVisible();
    await expect(page.getByTestId("bag-line-millionaire-loading-a4-matte-black")).toBeVisible();
    await closeBag(page);

    await page.locator("#size-guide").getByRole("button", { name: /Large/ }).click();
    await expect(page.getByTestId("sticky-buy")).toContainText("Large, £169");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-line-millionaire-loading-50x70-matte-black")).toBeVisible();
    await closeBag(page);

    const checkoutRequest = page.waitForRequest(
      (item) => item.url().includes("/api/checkout") && item.method() === "POST",
    );
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.getByTestId("add-to-bag").click();
    await page.getByTestId("checkout-btn").click();
    const bagBody = (await checkoutRequest).postDataJSON() as { items: Array<Record<string, unknown>> };
    expect(bagBody.items).toHaveLength(2);
    expect(bagBody.items.map((item) => item.size).sort()).toEqual(["50x70", "a4"]);
    expect(JSON.stringify(bagBody)).not.toMatch(/led|lighting/i);
  });

  test("keyboard users can change quantities and reopen a saved bag", async ({ page }) => {
    await openGallery(page);
    await page.getByTestId("add-to-bag").press("Enter");
    const bag = page.getByRole("dialog", { name: /bag/i });
    await expect(bag).toBeVisible();
    await expect(bag.getByRole("button", { name: "Close", exact: true })).toBeFocused();
    await expectNoOverflow(page);
    await bag.getByRole("button", { name: /increase/i }).press("Space");
    await expect(bag).toContainText("£338");
    await page.keyboard.press("Escape");
    await expect(bag).toBeHidden();
    await expect(page.getByTestId("add-to-bag")).toBeFocused();
    await page.reload();
    await expect(page.getByTestId("bag-open")).toContainText("2");
    await page.getByTestId("bag-open").press("Enter");
    await expect(bag).toContainText("£338");
    await bag.getByRole("button", { name: /decrease/i }).press("Enter");
    await expect(bag).toContainText("£169");
    await bag.getByRole("button", { name: /remove/i }).press("Enter");
    await bag.getByRole("button", { name: /continue shopping/i }).press("Enter");
    await expect(bag).toBeHidden();
  });

  test("adding again at the very moment the bag closes still opens it", async ({ page }) => {
    await openGallery(page);
    await page.getByTestId("add-to-bag").click();
    await page.evaluate(() => {
      const close = HTMLDialogElement.prototype.close;
      HTMLDialogElement.prototype.close = function () {
        HTMLDialogElement.prototype.close = close;
        close.call(this);
        queueMicrotask(() => document.querySelector<HTMLElement>("[data-testid='add-to-bag']")!.click());
      };
    });
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByTestId("bag-open")).toContainText("2");
    await expect(page.getByTestId("checkout-btn")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByTestId("bag-drawer")).toBeHidden();
    await page.getByTestId("bag-open").click();
    await expect(page.getByTestId("checkout-btn")).toBeVisible();
  });

  test("a pending checkout locks both sets of purchase controls", async ({ page }) => {
    await openGallery(page);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/checkout", async (route) => {
      await pending;
      await route.fulfill({ json: { error: "Please try again" } });
    });

    await page.getByTestId("buy-now").click();
    try {
      for (const id of ["size-a4", "buy-now", "final-size-a4", "buy-now-final", "add-to-bag-final"]) {
        await expect(page.getByTestId(id)).toBeDisabled();
      }
    } finally {
      release();
    }

    await expect(page.getByTestId("buy-dock").getByRole("alert")).toHaveText("Please try again");
    await expect(page.getByTestId("buy-now-final")).toBeEnabled();
  });

  test("Buy Now redirects to Stripe Checkout for the default Large print", async ({ page }) => {
    await openGallery(page);
    await expectStripeRedirect(page, "buy-now", "50x70");
  });

  test("closing controls and bag share the selected size with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openGallery(page, true);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("final-size-a4")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("final-size-50x70").click();
    await expect(page.getByTestId("sticky-buy")).toContainText("Large, £169");
    await page.getByTestId("final-size-a4").click();
    await expect(page.getByTestId("sticky-buy")).toContainText("Small A4, £59");
    await expectNoOverflow(page);
    await page.getByTestId("add-to-bag-final").click();
    await expect(page.getByTestId("bag-line-millionaire-loading-a4-matte-black")).toBeVisible();
    await closeBag(page);
    await expectStripeRedirect(page, "buy-now-final", "a4");
  });

  test("the sticky bar follows both Buy Now buttons and checks out the selected size", async ({ page }) => {
    await openGallery(page);
    const sticky = page.getByTestId("sticky-buy");
    const floatingBuy = page.getByTestId("buy-now-sticky");
    const heroBuy = page.getByTestId("buy-now");
    const finalBuy = page.getByTestId("buy-now-final");
    await expect(heroBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();

    await page.evaluate(() => scrollTo({ top: innerHeight * 0.9, behavior: "instant" }));
    await expect(sticky).toBeInViewport({ ratio: 1 });
    await expect(floatingBuy).toBeEnabled();
    await expect(sticky).toContainText("Large, £169");
    // The two sets of buttons never compete.
    await expect(heroBuy).toBeHidden();

    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect(heroBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();

    await finalBuy.evaluate((button) => button.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(finalBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();

    await page.locator("#size-guide").evaluate((guide) => guide.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(page.getByTestId("size-drawing").locator("img")).toHaveCount(2);
    await page.locator("#size-guide").getByRole("button", { name: /Small A4/ }).click();
    await expect(sticky).toContainText("Small A4, £59");
    await page.locator("#craft").evaluate((craft) => craft.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(sticky).toHaveAttribute("data-visible", "true");
    const bar = await sticky.boundingBox();
    const title = await page.getByRole("heading", { name: "What turns up at your door" }).boundingBox();
    expect(title!.y + title!.height).toBeLessThanOrEqual(bar!.y);
    await expectStripeRedirect(page, "buy-now-sticky", "a4");
  });

  test("the sticky Buy Now bar leaves before the closing controls arrive, and never covers them", async ({ page }) => {
    test.setTimeout(120000);
    await openGallery(page);
    const sticky = page.getByTestId("sticky-buy");
    const range = await page.evaluate(() => {
      const top = document.querySelector("[data-testid='closing-cta']")!.getBoundingClientRect().top + window.scrollY;
      return { start: top - window.innerHeight - 40, end: document.documentElement.scrollHeight - window.innerHeight };
    });
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), range.start);
    await expect(sticky).toBeInViewport({ ratio: 1 });

    const covered: string[] = [];
    let sawControls = false;
    for (let y = range.start; y <= range.end; y += 24) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(260);
      const state = await page.evaluate(() => {
        const bar = document.querySelector("[data-testid='sticky-buy']")!.getBoundingClientRect();
        const ids = ["final-size-a4", "final-size-50x70", "buy-now-final", "add-to-bag-final"];
        const seen = ids.filter((id) => {
          const box = document.querySelector(`[data-testid='${id}']`)!.getBoundingClientRect();
          return box.bottom > 0 && box.top < window.innerHeight;
        });
        return { seen, barShowing: bar.top < window.innerHeight - 2 };
      });
      if (state.seen.length) sawControls = true;
      if (state.seen.length && state.barShowing) covered.push(`${state.seen.join("+")}@${Math.round(y)}`);
    }
    expect(covered).toEqual([]);
    expect(sawControls).toBe(true);

    // Jumping there in one go, like the End key does, must not leave it sitting on the footer links.
    const jump = (top: number) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
    await jump(0);
    await expect(sticky).toHaveAttribute("data-visible", "false");
    await jump(range.start);
    await expect(sticky).toHaveAttribute("data-visible", "true");
    await jump(0);
    await expect(sticky).toHaveAttribute("data-visible", "false");
    await jump(range.end);
    await page.waitForTimeout(400);
    await expect(sticky).toHaveAttribute("data-visible", "false");
  });

  test("the print itself is the enlarge button", async ({ page }) => {
    await openGallery(page);
    // Where the renderer's own camera sees the glass, laid over the first picture.
    const wall = (await page.locator("[data-testid='dive'] img[alt^='Millionaire Loading']").first().boundingBox())!;
    const cut = wall.width > wall.height ? "wide" : "tall";
    const [from, till] = ([[-1.5, -0.655, 4.2293], [1.5, -0.655, 0]] as [number, number, number][]).map((point) => project(cameraAt(cut, 0), point, REELS[cut].aspect));
    const glass = { x: wall.x + from.x * wall.width, y: wall.y + from.y * wall.height, right: wall.x + till.x * wall.width, bottom: wall.y + till.y * wall.height };
    const enlarge = (await page.getByRole("button", { name: "Enlarge artwork" }).boundingBox())!;
    const spare = [glass.x - enlarge.x, glass.y - enlarge.y, enlarge.x + enlarge.width - glass.right, enlarge.y + enlarge.height - glass.bottom];
    for (const gap of spare) {
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(enlarge.width * 0.09);
    }
    expect(glass.right - glass.x).toBeGreaterThan(120);
  });

  test("the full-screen artwork zooms and closes with Escape", async ({ page }) => {
    await openGallery(page);
    await page.getByRole("button", { name: "Enlarge artwork" }).click();
    const viewer = page.getByRole("dialog", { name: "Millionaire Loading" });
    await expect(viewer).toBeVisible();
    await expect(viewer.locator("img")).toBeVisible();
    await viewer.getByRole("button", { name: "Zoom in" }).click();
    await expect(viewer.getByRole("button", { name: "Zoom out" })).toHaveAttribute("aria-pressed", "true");
    await expectNoOverflow(page);
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  });

  test("coming back from a cancelled checkout keeps the size and says nothing was charged", async ({ page }) => {
    await page.goto("/?checkout=cancelled&size=a4");
    await expect(page.getByTestId("size-a4")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("buy-dock").getByRole("status")).toHaveText("Checkout closed. You haven’t been charged.");
    await expect(page.getByTestId("buy-now")).toBeInViewport({ ratio: 1 });
    await expect(page).toHaveURL(/\/$/);
    await page.reload();
    await expect(page.getByTestId("buy-dock").getByRole("status")).toHaveCount(0);
  });

  test("an advert can open the shop on the small print, and a bad size is ignored", async ({ page }) => {
    await page.goto("/?size=A4");
    await expect(page.getByTestId("size-a4")).toHaveAttribute("aria-pressed", "true");
    await page.goto("/?size=poster");
    await expect(page.getByTestId("dive")).toHaveAttribute("data-live", "true");
    await expect(page.getByTestId("size-50x70")).toHaveAttribute("aria-pressed", "true");
  });

  test("questions open, close, and lead to the returns page", async ({ page }) => {
    await page.goto("/");
    const questions = page.getByTestId("questions");
    await expect(questions.locator("details")).toHaveCount(9);
    await expect(questions).toContainText("Allow 3–5 working days.");
    const answer = questions.getByText("You have 14 days from delivery to cancel for any reason.");
    await expect(answer).toBeHidden();
    await questions.getByText("What if I change my mind?").click();
    await expect(answer).toBeVisible();
    await questions.getByRole("link", { name: "How returns work" }).click();
    await expect(page).toHaveURL(/\/returns$/);
    await expect(page.getByRole("main")).toContainText("You have 14 days from delivery to change your mind");
  });

  test("phones that can do it hang the chosen print on the visitor's own wall", async ({ page }) => {
    await page.addInitScript(() => {
      const supports = DOMTokenList.prototype.supports;
      DOMTokenList.prototype.supports = function (token) {
        return token === "ar" || supports.call(this, token);
      };
      // Playwright's own WebKit looks like a browser inside another app.
      Object.defineProperty(window, "webkit", { value: undefined });
      document.addEventListener("click", (event) => {
        const link = (event.target as Element).closest<HTMLAnchorElement>("a[rel=ar]");
        if (!link) return;
        event.preventDefault();
        document.documentElement.dataset.opened = link.href;
      }, true);
    });
    await page.goto("/");
    const opened = async () => new URL((await page.locator("html").getAttribute("data-opened"))!);
    const button = page.getByTestId("wall-view");
    await button.click();
    let model = await opened();
    expect(model.pathname).toBe("/wall/millionaire-loading-large.usdz");
    const banner = new URLSearchParams(model.hash.slice(1));
    expect(Object.fromEntries(banner)).toEqual({
      allowsContentScaling: "0",
      callToAction: "Buy now",
      checkoutTitle: "Millionaire Loading",
      checkoutSubtitle: "Large, 50 × 70 cm, framed",
      price: "£169",
    });
    await page.locator("#size-guide").getByRole("button", { name: /Small A4/ }).click();
    await button.click();
    model = await opened();
    expect(model.pathname).toBe("/wall/millionaire-loading-small.usdz");

    for (const [file, type] of [["large.usdz", "model/vnd.usdz+zip"], ["small.usdz", "model/vnd.usdz+zip"], ["large.glb", "model/gltf-binary"], ["small.glb", "model/gltf-binary"]]) {
      const response = await page.request.get(`/wall/millionaire-loading-${file}`);
      expect(response.ok(), file).toBeTruthy();
      expect(response.headers()["content-type"], file).toContain(type);
    }

    // Tapping "Buy now" inside the camera view starts the checkout for that size.
    await page.route("**/api/checkout", (route) => route.fulfill({ status: 503, json: { error: "Checkout is unavailable just now." } }));
    const request = page.waitForRequest((r) => r.url().endsWith("/api/checkout") && r.method() === "POST");
    await page.locator("a[rel=ar]").evaluate((link) =>
      link.dispatchEvent(new MessageEvent("message", { data: "_apple_ar_quicklook_button_tapped" })),
    );
    expect((await request).postDataJSON().items[0].size).toBe("a4");
    await expect(page.locator("#size-guide").getByRole("alert")).toHaveText("Checkout is unavailable just now.");
  });

  test("devices without a camera view are not offered one", async ({ page }) => {
    await page.addInitScript(() => {
      DOMTokenList.prototype.supports = () => false;
    });
    await openGallery(page);
    await expect(page.getByTestId("wall-view")).toHaveCount(0);
  });

  test("a paid order is confirmed, says what happens next, and empties the bag", async ({ page }) => {
    await openGallery(page);
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-drawer")).toBeVisible();
    await page.route("**/api/orders/session*", (route) =>
      route.fulfill({
        json: {
          paid: true,
          orderId: "NV-204518",
          customer: { name: "Sam Carter", line1: "14 Mill Lane", city: "Leeds", postcode: "LS1 4AB" },
          lines: [{ name: "Millionaire Loading", sizeLabel: "50×70", finishLabel: "Matte Black", quantity: 1, linePence: 16900 }],
          shippingPence: 0,
          totalPence: 16900,
        },
      }),
    );
    await page.goto("/checkout/success?session_id=cs_test_done");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Loaded. It’s yours.");
    const main = page.getByRole("main");
    for (const words of ["Thank you, Sam.", "NV-204518", "Large 50 × 70 cm, one print", "£169", "14 Mill Lane, Leeds LS1 4AB in 3–5 working days"]) {
      await expect(main).toContainText(words);
    }
    await expect(page.getByRole("button", { name: /^Bag/ })).not.toContainText("1");
    await expectNoOverflow(page);
  });

  test("an unpaid or unreadable order never claims to be confirmed", async ({ page }) => {
    await page.route("**/api/orders/session*", (route) => route.fulfill({ status: 502, json: { error: "no" } }));
    await page.goto("/checkout/success?session_id=cs_test_lost");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order not loaded.");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("If you’ve paid, it’s still safe with us.");
  });

  test("old edition and delivery routes redirect", async ({ page }) => {
    const response = await page.request.get("/editions/fog-study-toronto-dominion", { maxRedirects: 0 });
    expect([307, 308]).toContain(response.status());
    await page.goto("/editions/el-capitan");
    await expect(page).toHaveURL(/\/$/);
    await openGallery(page);
    await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
    await page.goto("/delivery");
    await expect(page).toHaveURL(/\/shipping$/);
  });
});

test.describe("trust, legal, and technical pages", () => {
  test("footer legal pages are linked and load", async ({ page }) => {
    test.setTimeout(180000);
    await page.goto("/");
    const footer = page.locator(".site-footer");
    const legal = footer.getByRole("navigation", { name: "Store information" });
    await expect(legal).toHaveText(/Privacy\s*Terms\s*Returns\s*Shipping\s*Contact/);
    for (const path of ["/privacy", "/terms", "/returns", "/shipping", "/contact"]) {
      const link = legal.getByRole("link", { name: new RegExp(path.slice(1), "i") });
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSupplierLeak(page);
      await page.goto("/");
    }
  });

  test("checkout success has no fulfilment CSV download", async ({ page }) => {
    await page.goto("/checkout/success");
    await expect(page.getByRole("button", { name: /download eframe sheet/i })).toHaveCount(0);
    await expectNoSupplierLeak(page);
    const csv = await page.request.get("/api/orders/eframe-csv?session_id=cs_test_privacy");
    expect(csv.status()).toBe(404);
  });

  test("robots, sitemap, favicon, cache, and social tags are present", async ({ page }) => {
    const robots = await page.request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toMatch(/sitemap/i);

    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain("/shipping");
    expect(sitemapText).not.toContain("/editions/");

    const favicon = await page.request.get("/favicon.ico");
    expect(favicon.ok()).toBeTruthy();

    const health = await page.request.get("/api/health");
    expect(health.ok()).toBeTruthy();
    expect(await health.json()).toEqual({ ok: true });

    const image = await page.request.get("/images/real/millionaire-loading-640.avif");
    expect(image.ok()).toBeTruthy();
    expect(image.headers()["cache-control"]).toContain("max-age=31536000");
    expect(image.headers()["cache-control"]).toContain("immutable");

    await page.goto("/");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Noir Vault/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  });

  test("security headers are set", async ({ page }) => {
    const response = await page.request.get("/");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
    expect(response.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(response.headers()["x-frame-options"]).toBe("DENY");
  });

  test("storefront pages have no broken links or console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    const paths = [
      "/", "/shipping", "/returns", "/privacy", "/terms", "/contact", "/checkout/success", "/api/health",
      "/wall", "/hanging", "/what-size-art-above-a-sofa", "/gifts", "/office", "/wallpaper", "/orders",
    ];
    const checked = new Set<string>();

    for (const path of paths) {
      const response = await page.goto(path);
      expect(response?.ok(), path).toBeTruthy();
      await expectNoOverflow(page);
      const hrefs = await page.locator("a[href]").evaluateAll((anchors) =>
        anchors.map((anchor) => (anchor as HTMLAnchorElement).getAttribute("href") ?? ""),
      );
      for (const href of hrefs) {
        if (!href.startsWith("/") || href.startsWith("//")) continue;
        const target = href.split("#")[0] || "/";
        if (checked.has(target)) continue;
        checked.add(target);
        const linked = await page.request.get(target);
        expect(linked.ok(), `${path} -> ${href}`).toBeTruthy();
      }
    }

    expect(errors).toEqual([]);
  });
});
