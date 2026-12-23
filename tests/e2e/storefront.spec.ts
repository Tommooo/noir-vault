import { devices, expect, test, type Locator, type Page } from "@playwright/test";

async function scrollToProduct(page: Page) {
  await page.locator("#product").evaluate((hero) => hero.scrollIntoView({ behavior: "instant" }));
  await expect(page.getByTestId("vault-curtain")).toBeHidden();
}

async function openProduct(page: Page) {
  await page.goto("/");
  await scrollToProduct(page);
}

async function expectAboveRain(target: Locator) {
  // Include the normally non-interactive rain in hit testing to check paint order.
  const inFront = await target.evaluate((node) => {
    const field = document.querySelector<HTMLElement>('[data-testid="flutter-bills"]')!;
    const { x, y, width, height } = node.getBoundingClientRect();
    const previous = field.style.pointerEvents;
    field.style.pointerEvents = "auto";
    const stack = document.elementsFromPoint(x + width / 2, y + height / 2);
    field.style.pointerEvents = previous;
    return stack.includes(node) && stack.indexOf(node) < stack.indexOf(field);
  });
  expect(inFront, target.toString()).toBe(true);
}

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow, page.url()).toBe(0);
}

async function expectBillsClearOfProduct(page: Page) {
  const sample = await page.getByTestId("flutter-bills").evaluate((field) => {
    const images = Array.from(field.querySelectorAll("img"));
    const hero = document.querySelector('[data-testid="hero-print"]')!.getBoundingClientRect();
    const lanes = Array.from(field.querySelectorAll("[data-side]"), (lane) => lane.getBoundingClientRect());
    return {
      count: images.length,
      sources: images.map((image) => image.getAttribute("src")),
      pointerEvents: getComputedStyle(field).pointerEvents,
      clearance: Math.min(hero.left - lanes[0].right, lanes[1].left - hero.right),
    };
  });
  expect(sample.count).toBe(12);
  expect(sample.sources).toEqual(expect.arrayContaining(["/images/v5/bill-flat.webp", "/images/v5/bill-curled.webp"]));
  expect(sample.clearance).toBeGreaterThan(0);
  expect(sample.pointerEvents).toBe("none");
  await expectAboveRain(page.getByTestId("hero-print"));
  await expectAboveRain(page.locator("#print-title"));
  await expect(page.getByTestId("buy-now")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
}

async function billYs(page: Page) {
  return page.getByTestId("flutter-bills").locator("span").evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().top),
  );
}

async function expectNoSupplierLeak(page: Page) {
  await expect(page.locator("body")).not.toContainText(/eframe/i);
  await expect(page.getByRole("button", { name: /download eframe sheet/i })).toHaveCount(0);
}

async function expectNoEditionNumbers(page: Page) {
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\b0[123]\b/);
  expect(text).not.toMatch(/01\s*\/\s*02\s*\/\s*03/);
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

test.describe("single-product storefront", () => {
  test("home paints Millionaire Loading as the only product", async ({ page }) => {
    await openProduct(page);
    const hero = page.getByTestId("hero-print").locator("img").first();
    await expect(hero).toBeVisible();
    await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await expect(page.getByTestId("hero-print")).toHaveAttribute("data-size", "50x70");
    await expect(page.getByTestId("dimension-indicator")).toContainText("50 × 70 cm");
    await expect(page.getByRole("button").and(page.getByTestId(/^size-/))).toHaveCount(2);
    const small = page.getByTestId("size-a4");
    const large = page.getByTestId("size-50x70");
    await expect(small).toHaveAttribute("aria-pressed", "false");
    await expect(large).toHaveAttribute("aria-pressed", "true");
    for (const label of ["Small", "A4", "21 × 30 cm", "£59"]) await expect(small).toContainText(label);
    for (const label of ["Large", "50 × 70 cm", "£169"]) await expect(large).toContainText(label);
    await expect(page.getByTestId("size-A3")).toHaveCount(0);
    await expect(page.getByTestId("size-A2")).toHaveCount(0);
    await expect(page.getByTestId("size-A1")).toHaveCount(0);
    await expect(page.getByTestId("wall-band")).toHaveCount(0);
    for (const suffix of ["", "-final"]) {
      await expect(page.getByTestId(`buy-now${suffix}`)).toHaveText("Buy Now — £169");
      for (const id of ["buy-now", "add-to-bag"]) {
        const button = page.getByTestId(id + suffix);
        await expect(button).toBeVisible();
        expect((await button.boundingBox())!.height, id + suffix).toBeGreaterThanOrEqual(54);
      }
    }
    await expect(page.locator('link[rel="preload"][as="image"][type="image/avif"]')).toHaveCount(1);
    await expect(page.locator('link[rel="preload"][as="image"][type="image/avif"]')).not.toHaveAttribute("fetchpriority", "high");
    await expect(page.locator('link[rel="preload"][as="image"][type="image/webp"][imagesrcset*="millionaire-loading-v5"]')).toHaveCount(0);
    await expect(page.locator('link[rel="preload"][href="/images/v5/bill-flat.webp"]')).toHaveCount(1);
    await expect(page.locator('link[rel="preload"][href="/images/v5/bill-curled.webp"]')).toHaveCount(1);
    await expect(page.locator('link[rel="preload"][href="/images/v5/bill-flat.webp"]')).not.toHaveAttribute("fetchpriority", "high");
    await expect(page.locator('link[rel="preload"][href="/images/v5/bill-curled.webp"]')).not.toHaveAttribute("fetchpriority", "high");
    const highPriority = await page.locator('[fetchpriority="high"]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("href") || node.getAttribute("src") || node.outerHTML),
    );
    expect(highPriority.length).toBeGreaterThan(0);
    expect(highPriority.every((value) => /\/images\/v10\/(frame|face|wheel)\.webp/.test(value))).toBe(true);
    await expect(page.locator('img[src="/images/v10/frame.webp"]')).toHaveAttribute("fetchpriority", "high");
    await expect(page.locator('img[src="/images/v10/face.webp"]')).toHaveAttribute("fetchpriority", "high");
    await expect(page.locator('img[src="/images/v10/wheel.webp"]')).toHaveAttribute("fetchpriority", "high");
    await expect(page.getByTestId("hero-print").locator("img").first()).toHaveAttribute("fetchpriority", "auto");
    await expect(page.getByTestId("hero-print").locator("img").first()).toHaveAttribute("decoding", "async");
    const billOpacity = await page.getByTestId("flutter-bills").locator("span").evaluateAll((nodes) =>
      nodes.map((node) => Number.parseFloat(getComputedStyle(node).opacity)),
    );
    expect(Math.min(...billOpacity)).toBeGreaterThanOrEqual(0.35);
    expect(Math.max(...billOpacity)).toBeLessThanOrEqual(0.65);
    expect(new Set(billOpacity).size).toBeGreaterThanOrEqual(3);
    const billWidths = await page.getByTestId("flutter-bills").locator("img").evaluateAll((images) =>
      images.map((image) => (image as HTMLImageElement).naturalWidth),
    );
    expect(Math.min(...billWidths)).toBeGreaterThanOrEqual(825);
    await expect(page.getByTestId("flutter-bills").locator("img")).toHaveCount(12);
    await expect(page.getByRole("link", { name: "NOIR VAULT" })).toBeVisible();
    await expectNoSupplierLeak(page);
    await expectNoEditionNumbers(page);
  });

  test("True Scale, craft cards and closing controls reveal on scroll even after a long pause", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openProduct(page);
    const phases = page.locator("[data-phase]");
    await expect(phases.first()).toHaveCSS("opacity", "0");
    // v7's 2.6s fallback revealed the entire page while the visitor was still looking at the hero.
    await page.waitForTimeout(3000);
    const hidden = await phases.evaluateAll((nodes) => nodes.every((node) => {
      const style = getComputedStyle(node);
      return style.opacity === "0" && new DOMMatrix(style.transform).m42 === 32;
    }));
    expect(hidden).toBe(true);
    const cards = page.getByTestId("details-specs").locator("li");
    const delays = await cards.evaluateAll((nodes) =>
      nodes.map((node) => Math.round(parseFloat(getComputedStyle(node).transitionDelay) * 1000)),
    );
    expect(delays).toEqual([0, 100, 200, 300]);

    for (const section of [page.locator("#size-guide"), page.locator("#craft"), page.getByTestId("closing-cta")]) {
      await section.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
      const items = section.locator("[data-phase]");
      await expect(items.last()).toHaveCSS("transition-duration", /0\.7s/);
      await expect(items.last()).toHaveCSS("opacity", "1");
      await expect(items.last()).toHaveCSS("transform", "none");
      await expectAboveRain(section.locator("h2"));
    }
    expect(await phases.evaluateAll((nodes) => nodes.every((node) => getComputedStyle(node).opacity === "1"))).toBe(true);
    await expectNoOverflow(page);
  });

  test("hero actions, scale drawing and all four craft cards scroll completely off screen", async ({ page }) => {
    await openProduct(page);
    // Tall screens can fit the last row and the whole footer. Allow the closing
    // section to reach the top without changing the layout of any section.
    await page.addStyleTag({ content: "body::after { content: ''; display: block; height: 100svh; }" });
    const groups = [
      [page.locator('#print-title, [data-testid="hero-print"], [data-testid="buy-now"], [data-testid="add-to-bag"]'), 4, page.locator("#size-guide")],
      [page.locator("#size-guide [data-phase]"), 2, page.locator("#craft")],
      [page.locator("#craft [data-phase]"), 5, page.getByTestId("closing-cta")],
    ] as const;
    for (const [group, count, next] of groups) {
      await expect(group).toHaveCount(count);
      await expect(group.last()).toHaveCSS("transform", "none");
      const before = await group.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top + scrollY));
      await next.evaluate((section) => section.scrollIntoView({ behavior: "instant" }));
      await expect(next.locator("[data-phase]").last()).toHaveCSS("opacity", "1");
      const after = await group.evaluateAll((nodes) => nodes.map((el) => {
        const { top, bottom } = el.getBoundingClientRect();
        return { documentTop: top + scrollY, bottom };
      }));
      for (const [index, rect] of after.entries()) {
        expect(Math.abs(rect.documentTop - before[index])).toBeLessThan(1);
        expect(rect.bottom).toBeLessThanOrEqual(0);
      }
    }

    const sticky = page.getByTestId("sticky-buy");
    const finalBuy = page.getByTestId("buy-now-final");
    await expect(sticky).not.toBeInViewport();
    await finalBuy.evaluate((button) => scrollBy({ top: button.getBoundingClientRect().bottom + 8, behavior: "instant" }));
    await expect(sticky).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => scrollBy({ top: -16, behavior: "instant" }));
    await expect(finalBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();
  });

  test("the scale labels clear the artwork and craft titles fit two lines in equal cards", async ({ page }) => {
    await openProduct(page);
    const drawing = page.getByTestId("size-drawing");
    await drawing.scrollIntoViewIfNeeded();
    await expect(drawing).toBeVisible();
    for (const label of ["21 cm", "30 cm", "50 cm", "70 cm"]) {
      await expect(drawing.getByText(label, { exact: true })).toHaveCSS("color", "rgba(212, 184, 134, 0.72)");
    }
    const clearance = await drawing.getByText("50 cm", { exact: true }).evaluate((label) =>
      label.closest("button")!.getBoundingClientRect().top - label.getBoundingClientRect().bottom,
    );
    expect(clearance).toBeGreaterThanOrEqual(8);

    const specs = page.getByTestId("details-specs");
    await specs.scrollIntoViewIfNeeded();
    await expect(specs.locator("strong")).toHaveText([
      "20mm Matte Black Wood", "310gsm Cotton Rag", "UV Gallery Glazing", "Free Tracked UK Delivery",
    ], { useInnerText: true });
    await expect(specs.locator("li").last()).toContainText("3–5 working days");
    const heights = await specs.locator("li").evaluateAll((cards) => cards.map((card) => card.clientHeight));
    expect(new Set(heights).size).toBe(1);
    const titleLines = await specs.locator("strong").evaluateAll((titles) => titles.map((title) =>
      Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)),
    ));
    expect(Math.max(...titleLines)).toBeLessThanOrEqual(2);
  });

  test("bills and purchase controls fit the revealed hero at full and reduced heights", async ({ page, isMobile }) => {
    await page.goto("/");
    async function checkHero(bottomInset = 0) {
      await scrollToProduct(page);
      await expectNoOverflow(page);
      await expectBillsClearOfProduct(page);
      for (const id of ["size-a4", "size-50x70", "buy-now", "add-to-bag"]) {
        const button = page.getByTestId(id);
        await expect(button).toBeInViewport({ ratio: 1 });
        if (isMobile) {
          const bounds = await button.evaluate((element) => {
            const { height, bottom } = element.getBoundingClientRect();
            return { height, clearance: window.innerHeight - bottom };
          });
          expect(bounds.height, id).toBeGreaterThanOrEqual(44);
          expect(bounds.clearance, id).toBeGreaterThanOrEqual(bottomInset);
        }
      }
    }
    await checkHero();
    if (isMobile) {
      await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
      // Headless WebKit reports zero device insets even with viewport-fit=cover.
      const { width, height } = page.viewportSize()!;
      const plus = width === 430;
      const safeArea = await page.addStyleTag({
        content: `:root { --safe-top: ${plus ? 59 : 47}px; --safe-bottom: 34px; }`,
      });
      await checkHero(34);
      await safeArea.evaluate((style) => style.parentNode?.removeChild(style));

      // The presets subtract browser chrome from the physical screen size.
      const phone = plus ? "iPhone 16 Plus" : "iPhone 14";
      await page.setViewportSize(devices[phone].viewport);
      await checkHero();

      await page.setViewportSize({ width: height, height: width });
      const side = plus ? 59 : 47;
      await page.addStyleTag({
        content: `:root { --safe-left: ${side}px; --safe-right: ${side}px; --safe-bottom: 21px; }`,
      });
      await checkHero(21);
      const print = await page.getByTestId("hero-print").boundingBox();
      const zoom = await page.getByRole("button", { name: "Enlarge artwork" }).boundingBox();
      expect(zoom!.x).toBeGreaterThanOrEqual(print!.x + print!.width);
    }
  });

  test("size toggle updates price and Buy Now posts the selected size", async ({ page }) => {
    await openProduct(page);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("size-a4")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("size-50x70")).toHaveAttribute("aria-pressed", "false");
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
    await page.getByTestId("size-50x70").click();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-line-millionaire-loading-50x70-matte-black")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    const checkoutRequest = page.waitForRequest(
      (item) => item.url().includes("/api/checkout") && item.method() === "POST",
    );
    await page.getByTestId("add-to-bag").click();
    await page.getByTestId("checkout-btn").click();
    const bagBody = (await checkoutRequest).postDataJSON() as { items: Array<Record<string, unknown>> };
    expect(bagBody.items).toHaveLength(2);
    expect(bagBody.items.map((item) => item.size).sort()).toEqual(["50x70", "a4"]);
    expect(JSON.stringify(bagBody)).not.toMatch(/led|lighting/i);
  });

  test("keyboard users can change quantities and reopen a saved bag", async ({ page }) => {
    await openProduct(page);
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
    await openProduct(page);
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
    await openProduct(page);
    await expectStripeRedirect(page, "buy-now", "50x70");
  });

  test("closing controls, bag and checkout share the selected size with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openProduct(page);
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("final-size-a4")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("final-size-50x70").click();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await page.getByTestId("final-size-a4").click();
    await expect(page.getByTestId("live-price")).toHaveText("£59");
    const reducedStart = await billYs(page);
    await page.waitForTimeout(800);
    const reducedLater = await billYs(page);
    // A note that has looped will be higher in the second sample.
    expect(reducedLater).toHaveLength(12);
    expect(reducedLater.every((y, i) => Math.abs(y - reducedStart[i]) > 12)).toBe(true);
    await expectNoOverflow(page);
    await page.getByTestId("add-to-bag-final").click();
    await expect(page.getByTestId("bag-line-millionaire-loading-a4-matte-black")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expectStripeRedirect(page, "buy-now-final", "a4");
  });

  test("bills keep falling without shifting the layout during scroll", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await openProduct(page);
    await page.evaluate(() => document.fonts.ready);
    const start = await billYs(page);
    await page.waitForTimeout(800);
    const later = await billYs(page);
    const dropped = later.filter((y, i) => y - start[i] > 12);
    expect(dropped.length, "bills should fall between samples").toBeGreaterThan(0);

    const idleFps = await page.evaluate(async () => {
      const samples: number[] = [];
      let last = performance.now();
      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          samples.push(now - last);
          last = now;
          if (samples.length < 70) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
      samples.shift();
      const avg = samples.reduce((sum, value) => sum + value, 0) / samples.length;
      return 1000 / avg;
    });
    expect(idleFps).toBeGreaterThan(50);

    const cls = await page.evaluate(() => {
      return new Promise<number>((resolve) => {
        let total = 0;
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
            if (!shift.hadRecentInput) total += shift.value ?? 0;
          }
        });
        try {
          observer.observe({ type: "layout-shift", buffered: true });
        } catch {
          resolve(0);
          return;
        }
        const distance = document.documentElement.scrollHeight - innerHeight;
        const started = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - started) / 900);
          scrollTo({ top: distance * t, behavior: "instant" });
          if (t < 1) requestAnimationFrame(step);
          else {
            observer.disconnect();
            resolve(total);
          }
        };
        requestAnimationFrame(step);
      });
    });
    expect(cls).toBe(0);
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test("the sticky bar follows both Buy Now buttons and checks out the selected size", async ({ page, isMobile }) => {
    await openProduct(page);
    const sticky = page.getByTestId("sticky-buy");
    const floatingBuy = page.getByTestId("buy-now-sticky");
    const heroBuy = page.getByTestId("buy-now");
    const finalBuy = page.getByTestId("buy-now-final");
    if (isMobile) await page.addStyleTag({ content: ":root { --safe-bottom: 34px; }" });
    await expect(heroBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();

    // The button has left the screen but the delivery link below it is still visible.
    await heroBuy.evaluate((button) => scrollBy({ top: button.getBoundingClientRect().bottom + 8, behavior: "instant" }));
    await expect(sticky).toBeInViewport({ ratio: 1 });
    await expect(floatingBuy).toBeEnabled();
    await expect(floatingBuy).toHaveText("Buy Now — £169");
    expect(await sticky.evaluate((node) => {
      const style = getComputedStyle(node);
      return style.getPropertyValue("backdrop-filter") || style.getPropertyValue("-webkit-backdrop-filter");
    })).toBe("blur(16px)");
    if (isMobile) {
      expect(await floatingBuy.evaluate((button) => innerHeight - button.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(34);
    }

    await page.evaluate(() => scrollBy({ top: -16, behavior: "instant" }));
    await expect(heroBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();
    await page.evaluate(() => scrollBy({ top: 16, behavior: "instant" }));
    await expect(heroBuy).not.toBeInViewport();
    await expect(sticky).toBeInViewport({ ratio: 1 });

    await page.route("**/api/checkout", (route) => route.fulfill({ json: { error: "Please try again" } }), { times: 1 });
    await floatingBuy.click();
    await expect(sticky.getByRole("alert")).toHaveText("Please try again");
    await expect(page.getByTestId("buy-dock").getByRole("alert")).toHaveCount(0);

    await finalBuy.evaluate((button) => button.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(finalBuy).toBeInViewport();
    await expect(sticky).not.toBeInViewport();
    await expect(page.getByTestId("closing-cta").locator("[data-phase]")).toHaveCSS("opacity", "1");

    // Back up until just the final button is below the fold, then bring its leading edge back.
    await finalBuy.evaluate((button) => scrollBy({ top: button.getBoundingClientRect().top - innerHeight - 8, behavior: "instant" }));
    await expect(sticky).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => scrollBy({ top: 16, behavior: "instant" }));
    await expect(sticky).not.toBeInViewport();
    await expect(floatingBuy).toBeDisabled();

    await page.locator("#size-guide").evaluate((guide) => guide.scrollIntoView({ behavior: "instant" }));
    await page.getByTestId("size-drawing").getByRole("button", { name: /Small A4/ }).click();
    await expect(floatingBuy).toHaveText("Buy Now — £59");
    await expectStripeRedirect(page, "buy-now-sticky", "a4");
  });

  test("jumping over the entire hero shows the sticky bar and returning to the opening hides it", async ({ page }) => {
    await openProduct(page);
    const sticky = page.getByTestId("sticky-buy");
    const curtain = page.getByTestId("vault-curtain");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect(curtain).toBeVisible();
    await expect(sticky).not.toBeInViewport();
    await page.locator("#size-guide").evaluate((guide) => guide.scrollIntoView({ behavior: "instant" }));
    await expect(curtain).toBeHidden();
    await expect(page.getByTestId("buy-now")).not.toBeInViewport();
    await expect(page.getByTestId("buy-now-final")).not.toBeInViewport();
    await expect(sticky).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect(curtain).toBeVisible();
    await expect(sticky).not.toBeInViewport();
    await expect(page.getByTestId("buy-now-sticky")).toBeDisabled();
  });

  test("the full-screen artwork zooms and closes with Escape", async ({ page }) => {
    await openProduct(page);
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
    const response = await page.request.get("/editions/fog-study-toronto-dominion", { maxRedirects: 0 });
    expect([307, 308]).toContain(response.status());
    await page.goto("/editions/el-capitan");
    await expect(page).toHaveURL(/\/$/);
    await scrollToProduct(page);
    await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
    await page.goto("/delivery");
    await expect(page).toHaveURL(/\/shipping$/);
  });
});

test.describe("trust, legal, and technical pages", () => {
  test("footer legal pages are linked and load", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator(".site-footer");
    await expect(footer.locator("nav")).toHaveText(/Privacy\s*·\s*Terms\s*·\s*Returns\s*·\s*Shipping/);
    await expect(footer).toHaveCSS("border-top-width", "1px");
    for (const path of ["/privacy", "/terms", "/returns", "/shipping"]) {
      await page.locator(".site-footer").getByRole("link", { name: new RegExp(path.slice(1), "i") }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSupplierLeak(page);
      await expectNoEditionNumbers(page);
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

    const image = await page.request.get("/images/v5/millionaire-loading-v5-640.avif");
    expect(image.ok()).toBeTruthy();
    expect(image.headers()["cache-control"]).toContain("max-age=31536000");
    expect(image.headers()["cache-control"]).toContain("immutable");

    const retina = await page.request.get("/images/v5/millionaire-loading-v5-2454.webp");
    expect(retina.ok()).toBeTruthy();

    for (const sprite of [
      "/images/v5/bill-flat.webp",
      "/images/v5/bill-flat.png",
      "/images/v5/bill-curled.webp",
      "/images/v5/bill-curled.png",
    ]) {
      const bill = await page.request.get(sprite);
      expect(bill.ok(), sprite).toBeTruthy();
      expect(bill.headers()["cache-control"]).toContain("immutable");
    }

    await page.goto("/");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Noir Vault/);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /.+/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /og\.jpg|opengraph-image/);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "website");
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /.+/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", /Noir Vault/);
    await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", /.+/);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", /og\.jpg|twitter-image|opengraph-image/);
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

    const paths = ["/", "/shipping", "/returns", "/privacy", "/terms", "/contact", "/checkout/success"];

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
