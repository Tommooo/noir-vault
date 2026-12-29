import { expect, test, type Page } from "@playwright/test";

async function skipCurtain(page: Page) {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("nv.curtain", "1");
    } catch {
      /* ignore */
    }
  });
}

async function revealHero(page: Page) {
  const opening = page.getByTestId("vault-opening");
  if (await opening.isVisible()) {
    await expect(page.getByTestId("vault-canvas")).toHaveAttribute("data-ready", "true", { timeout: 25000 });
    const distance = await opening.evaluate((el) => Math.max(0, el.clientHeight - window.innerHeight));
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), distance);
    await expect.poll(async () => page.evaluate(() => document.documentElement.dataset.vault), { timeout: 25000 }).toBe("done");
  }
  await expect(page.getByTestId("hero-print")).toBeVisible();
}

async function openGallery(page: Page) {
  await skipCurtain(page);
  await page.goto("/");
  await revealHero(page);
  await page.getByTestId("buy-now").scrollIntoViewIfNeeded();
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

test.describe("obsidian gallery storefront", () => {
  test("the closed vault paints immediately on first visit", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("curtain-preloader")).toHaveCount(0);
    await expect(page.getByTestId("vault-canvas")).toBeVisible({ timeout: 20000 });
    await expect(page.locator("[data-painted='true']")).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId("vault-cue")).toContainText(/scroll to unlock/i);
  });

  test("home paints Millionaire Loading as the only product", async ({ page }) => {
    await openGallery(page);
    await expect(page.getByTestId("hero-print").locator("img").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await expect(page.getByTestId("size-guide-copy")).toContainText("21 × 30 cm & 50 × 70 cm");
    await expect(page.getByTestId("size-guide-copy")).toContainText("20 mm matte-black frame");
    await expect(page.getByTestId("hero-print")).toHaveAttribute("data-size", "50x70");
    await expect(page.getByTestId("hero-print")).toHaveAttribute("data-finish", "matte-black");
    await expect(page.getByTestId("dimension-indicator")).toContainText("50 × 70 cm");
    await expect(page.getByRole("button").and(page.getByTestId(/^size-/))).toHaveCount(2);
    const small = page.getByTestId("size-a4");
    const large = page.getByTestId("size-50x70");
    await expect(small).toHaveAttribute("aria-pressed", "false");
    await expect(large).toHaveAttribute("aria-pressed", "true");
    for (const label of ["Small", "A4", "21 × 30 cm", "£59"]) await expect(small).toContainText(label);
    for (const label of ["Large", "50 × 70 cm", "£169"]) await expect(large).toContainText(label);
    await expect(page.getByTestId("finish-note")).toHaveText("20 mm Matte Black wood frame");
    await expect(page.getByTestId("finish-matte-black")).toHaveCount(0);
    await expect(page.getByTestId("size-A3")).toHaveCount(0);
    for (const suffix of ["", "-final"]) {
      await expect(page.getByTestId(`buy-now${suffix}`)).toHaveText("Buy Now — £169");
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
    await expect(page.getByTestId("live-price")).toHaveText("£59");
    await expect(page.getByTestId("final-size-a4")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("size-50x70").click();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await expect(page.getByTestId("finish-note")).toHaveText("20 mm Matte Black wood frame");
    await expect(page.getByTestId("hero-print")).toHaveAttribute("data-finish", "matte-black");
    await expect(page.getByTestId("edition-grid")).toHaveCount(0);
    await expect(page.getByTestId("edition-inspector")).toHaveCount(0);
  });

  test("size toggle updates price and Buy Now posts the selected size", async ({ page }) => {
    await openGallery(page);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("size-a4")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("live-price")).toHaveText("£59");
    await expect(page.getByTestId("buy-now")).toHaveText("Buy Now — £59");
    await expect(page.getByTestId("buy-now-final")).toHaveText("Buy Now — £59");
    await expect(page.getByTestId("hero-print")).toHaveAttribute("data-size", "a4");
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
    await page.getByRole("button", { name: "Close", exact: true }).click();

    await page.getByTestId("size-drawing").getByRole("button", { name: /Large Statement/ }).click();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await page.locator("#product").scrollIntoViewIfNeeded();
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-line-millionaire-loading-50x70-matte-black")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    const checkoutRequest = page.waitForRequest(
      (item) => item.url().includes("/api/checkout") && item.method() === "POST",
    );
    await page.locator("#product").scrollIntoViewIfNeeded();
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
    await openGallery(page);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("final-size-a4")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("final-size-50x70").click();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await page.getByTestId("final-size-a4").click();
    await expect(page.getByTestId("live-price")).toHaveText("£59");
    await expectNoOverflow(page);
    await page.getByTestId("add-to-bag-final").click();
    await expect(page.getByTestId("bag-line-millionaire-loading-a4-matte-black")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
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

    await heroBuy.evaluate((button) => scrollBy({ top: button.getBoundingClientRect().bottom + 8, behavior: "instant" }));
    await expect(sticky).toBeInViewport({ ratio: 1 });
    await expect(floatingBuy).toBeEnabled();
    await expect(floatingBuy).toHaveText("Buy Now — £169");
    const sizeBox = await page.getByTestId("size-a4").boundingBox();
    const stickyBox = await sticky.boundingBox();
    if (sizeBox && stickyBox) {
      expect(sizeBox.y + sizeBox.height).toBeLessThanOrEqual(stickyBox.y + 1);
    }

    await page.evaluate(() => scrollBy({ top: -16, behavior: "instant" }));
    await expect(heroBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();

    await finalBuy.evaluate((button) => button.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(finalBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();

    await page.locator("#size-guide").evaluate((guide) => guide.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(page.getByTestId("size-drawing").locator("img")).toHaveCount(2);
    await page.getByTestId("size-drawing").getByRole("button", { name: /Small A4/ }).click();
    await expect(page.getByTestId("buy-now-sticky")).toHaveText("Buy Now — £59");
    await page.locator("#craft").evaluate((craft) => craft.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(sticky).toHaveAttribute("data-visible", "true");
    const bar = await sticky.boundingBox();
    const specs = await page.getByTestId("details-specs").boundingBox();
    if (bar && specs) {
      expect(specs.y + specs.height).toBeLessThanOrEqual(bar.y + 4);
    }
    await expectStripeRedirect(page, "buy-now-sticky", "a4");
  });

  test("iPhone size pills, price and CTA stay clear of the sticky Buy Now bar", async ({ page }) => {
    test.setTimeout(120000);
    await openGallery(page);
    await page.getByTestId("closing-cta").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const range = await page.evaluate(() => {
      const close = document.querySelector<HTMLElement>("[data-testid='closing-cta']");
      const closeTop = close ? close.getBoundingClientRect().top + window.scrollY : window.scrollY;
      return {
        startY: Math.max(0, closeTop - window.innerHeight),
        maxY: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      };
    });
    const overlaps: string[] = [];
    let sawPillsAboveBar = false;
    for (let y = range.startY; y <= range.maxY; y += 16) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await expect
        .poll(async () =>
          page.evaluate(() => {
            const sticky = document.querySelector<HTMLElement>("[data-testid='sticky-buy']");
            const bar = sticky?.getBoundingClientRect();
            if (!sticky || !bar) return false;
            if (sticky.dataset.visible === "true") return bar.top < window.innerHeight - 8;
            return bar.top >= window.innerHeight - 2;
          }),
        )
        .toBe(true);
      const state = await page.evaluate(() => {
        const sticky = document.querySelector<HTMLElement>("[data-testid='sticky-buy']");
        const ids = ["size-a4", "size-50x70", "buy-now", "live-price", "final-size-a4", "final-size-50x70", "buy-now-final"];
        const bar = sticky?.getBoundingClientRect();
        const hits: string[] = [];
        if (sticky?.dataset.visible === "true" && bar && bar.top < window.innerHeight - 8) {
          for (const id of ids) {
            const el = document.querySelector(`[data-testid='${id}']`);
            if (!el) continue;
            const box = el.getBoundingClientRect();
            const inView = box.bottom > 0 && box.top < window.innerHeight;
            if (inView && box.bottom > bar.top + 1) hits.push(id);
          }
        }
        const small = document.querySelector("[data-testid='final-size-a4']")?.getBoundingClientRect();
        const large = document.querySelector("[data-testid='final-size-50x70']")?.getBoundingClientRect();
        const pillsAbove =
          sticky?.dataset.visible === "true" &&
          !!bar &&
          bar.top < window.innerHeight - 8 &&
          !!small &&
          !!large &&
          small.top > 48 &&
          large.top > 48 &&
          small.bottom <= bar.top - 4 &&
          large.bottom <= bar.top - 4;
        return { hits, pillsAbove, scrollY: window.scrollY };
      });
      for (const id of state.hits) overlaps.push(`${id}@${Math.round(state.scrollY)}`);
      if (state.pillsAbove) sawPillsAboveBar = true;
    }
    expect(overlaps).toEqual([]);
    if ((page.viewportSize()?.width ?? 0) < 900) {
      if (!sawPillsAboveBar) {
        for (let y = range.startY; y <= range.maxY; y += 8) {
          await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
          await page.waitForTimeout(320);
          sawPillsAboveBar = await page.evaluate(() => {
            const sticky = document.querySelector<HTMLElement>("[data-testid='sticky-buy']");
            const bar = sticky?.getBoundingClientRect();
            const small = document.querySelector("[data-testid='final-size-a4']")?.getBoundingClientRect();
            const large = document.querySelector("[data-testid='final-size-50x70']")?.getBoundingClientRect();
            return Boolean(
              sticky?.dataset.visible === "true" &&
                bar &&
                bar.top < window.innerHeight - 8 &&
                small &&
                large &&
                small.top > 48 &&
                large.top > 48 &&
                small.bottom <= bar.top - 4 &&
                large.bottom <= bar.top - 4,
            );
          });
          if (sawPillsAboveBar) break;
        }
      }
      expect(sawPillsAboveBar).toBe(true);
    }
  });

  test("the enlarge button stays pinned to the framed print, including Small on mobile", async ({ page }) => {
    await openGallery(page);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("hero-print")).toHaveAttribute("data-size", "a4");
    const print = await page.getByTestId("hero-print").boundingBox();
    const enlarge = await page.getByRole("button", { name: "Enlarge artwork" }).boundingBox();
    expect(print).toBeTruthy();
    expect(enlarge).toBeTruthy();
    expect(enlarge!.x).toBeGreaterThanOrEqual(print!.x - 1);
    expect(enlarge!.y).toBeGreaterThanOrEqual(print!.y - 1);
    expect(enlarge!.x + enlarge!.width).toBeLessThanOrEqual(print!.x + print!.width + 1);
    expect(enlarge!.y + enlarge!.height).toBeLessThanOrEqual(print!.y + print!.height + 1);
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

  test("old edition and delivery routes redirect", async ({ page }) => {
    await skipCurtain(page);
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
    await skipCurtain(page);
    await page.goto("/");
    await revealHero(page);
    const footer = page.locator(".site-footer");
    await expect(footer.locator("nav")).toHaveText(/Privacy\s*·\s*Terms\s*·\s*Returns\s*·\s*Shipping/);
    await expect(footer).toHaveCSS("border-top-width", "1px");
    for (const path of ["/privacy", "/terms", "/returns", "/shipping"]) {
      const link = page.locator(".site-footer").getByRole("link", { name: new RegExp(path.slice(1), "i") });
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSupplierLeak(page);
      await page.goto("/");
      await revealHero(page);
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

    const image = await page.request.get("/images/v5/millionaire-loading-v5-640.avif");
    expect(image.ok()).toBeTruthy();
    expect(image.headers()["cache-control"]).toContain("max-age=31536000");
    expect(image.headers()["cache-control"]).toContain("immutable");

    await skipCurtain(page);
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

    await skipCurtain(page);
    const paths = ["/", "/shipping", "/returns", "/privacy", "/terms", "/contact", "/checkout/success", "/api/health"];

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
        const linked = await page.request.get(target);
        expect(linked.ok(), `${path} -> ${href}`).toBeTruthy();
      }
    }

    expect(errors).toEqual([]);
  });
});
