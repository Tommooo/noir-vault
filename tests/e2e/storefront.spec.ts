import { expect, test } from "@playwright/test";

async function expectNoSupplierLeak(page: import("@playwright/test").Page) {
  await expect(page.locator("body")).not.toContainText(/eframe/i);
  await expect(page.getByRole("button", { name: /download eframe sheet/i })).toHaveCount(0);
}

test.describe("gallery navigation", () => {
  test("home paints the hero artwork immediately", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator(".hero-stage img").first();
    await expect(hero).toBeVisible();
    await expect(page.getByText("Collection 01 · six studies").first()).toBeVisible();
    await expect(page.getByTestId("hero-from-price")).toHaveText("From £89");
    await expect(page.getByTestId("edition-price-millionaire-loading")).toHaveText("From £89");
    await expectNoSupplierLeak(page);
  });

  test("mobile swipe rail exposes all six editions", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile rail");
    await page.goto("/");
    const rail = page.getByTestId("gallery-rail");
    await expect(rail).toBeVisible();
    await expect(page.getByTestId("edition-card-millionaire-loading")).toBeVisible();
    await rail.evaluate((node) => {
      node.scrollLeft = node.scrollWidth;
    });
    await expect(page.getByTestId("edition-card-zero-excuses")).toBeVisible();
  });

  test("desktop arrows move the gallery", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop arrows");
    await page.goto("/");
    const rail = page.getByTestId("gallery-rail");
    const before = await rail.evaluate((node) => node.scrollLeft);
    await page.getByTestId("gallery-next").click();
    await expect.poll(async () => rail.evaluate((node) => node.scrollLeft)).toBeGreaterThan(before);
    await page.getByTestId("gallery-prev").click();
    await expect.poll(async () => rail.evaluate((node) => node.scrollLeft)).toBeLessThanOrEqual(before + 8);
  });

  test("edition links open dedicated routes without a hash jump", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("edition-card-silent-leverage").click();
    await expect(page).toHaveURL(/\/editions\/silent-leverage$/);
    await expect(page.getByRole("heading", { name: "Silent Leverage" })).toBeVisible();
    await page.getByTestId("edition-next").click();
    await expect(page).toHaveURL(/\/editions\/compounding-hours$/);
  });
});

test.describe("edition studio and bag", () => {
  test("touch tilt updates the frame", async ({ page }) => {
    await page.goto("/editions/millionaire-loading");
    const frame = page.getByTestId("tilt-frame");
    await expect(frame).toBeVisible();
    const box = await frame.boundingBox();
    expect(box).toBeTruthy();
    await frame.dispatchEvent("pointerdown", {
      pointerType: "touch",
      clientX: box!.x + box!.width * 0.8,
      clientY: box!.y + box!.height * 0.3,
    });
    await frame.dispatchEvent("pointermove", {
      pointerType: "touch",
      clientX: box!.x + box!.width * 0.85,
      clientY: box!.y + box!.height * 0.25,
    });
    await expect(frame).toHaveAttribute("data-tilt", "active");
  });

  test("coming soon finishes stay locked and wall studio views work", async ({ page }) => {
    await page.goto("/editions/london-desk");
    await expect(page.getByTestId("finish-matte-black")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("finish-natural-oak")).toBeDisabled();
    await expect(page.getByTestId("finish-smoked-walnut")).toBeDisabled();
    await expect(page.getByTestId("finish-natural-oak")).toContainText("Coming soon");
    await page.getByTestId("finish-natural-oak").click({ force: true });
    await expect(page.getByTestId("finish-matte-black")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("tilt-frame")).toHaveClass(/finish-matte-black/);
    await page.getByTestId("room-view-dusk").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-view", "dusk");
    await page.getByTestId("room-view-craft").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-view", "craft");
    await page.getByTestId("room-view-daylight").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-view", "daylight");
    await page.getByTestId("led-toggle").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-led", "on");
    await expectNoSupplierLeak(page);
  });

  test("bag persists across reload for purchasable finishes", async ({ page }) => {
    await page.goto("/editions/compounding-hours");
    await page.getByTestId("size-50x70").click();
    await page.getByTestId("finish-matte-black").click();
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-drawer")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByTestId("size-A2").click();
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-line-compounding-hours-50x70-matte-black")).toBeVisible();
    await expect(page.getByTestId("bag-line-compounding-hours-A2-matte-black")).toBeVisible();
    await page.reload();
    await page.getByTestId("bag-open").click();
    await expect(page.getByTestId("bag-line-compounding-hours-50x70-matte-black")).toBeVisible();
    await expect(page.getByTestId("bag-line-compounding-hours-A2-matte-black")).toBeVisible();
  });

  test("checkout payload keeps sizes separate and omits LED lighting", async ({ page }) => {
    await page.goto("/editions/zero-excuses");
    await page.getByTestId("led-toggle").click();
    await page.getByTestId("add-to-bag").click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByTestId("size-A3").click();
    await page.getByTestId("add-to-bag").click();

    const requestPromise = page.waitForRequest((request) => request.url().includes("/api/checkout") && request.method() === "POST");
    await page.getByTestId("checkout-btn").click();
    const request = await requestPromise;
    const body = request.postDataJSON() as { items: Array<Record<string, unknown>>; lighting?: unknown };
    expect(body.items).toHaveLength(2);
    expect(body.items.map((item) => item.finish)).toEqual(["matte-black", "matte-black"]);
    expect(JSON.stringify(body)).not.toMatch(/led|lighting/i);
    await expect(page.getByTestId("bag-drawer").getByRole("alert")).toBeVisible();
  });

  test("gyroscope toggle stays off desktop browsers", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop gyro");
    await page.goto("/editions/millionaire-loading");
    await expect(page.getByTestId("gyro-toggle")).toHaveCount(0);
  });
});

test.describe("trust, legal, and technical pages", () => {
  test("footer legal pages are linked and load", async ({ page }) => {
    await page.goto("/");
    for (const path of ["/delivery", "/returns", "/privacy", "/terms", "/contact"]) {
      await page.locator(".site-footer").getByRole("link", { name: new RegExp(path.slice(1), "i") }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSupplierLeak(page);
      await page.goto("/");
    }
  });

  test("mobile menu exposes collection and legal links", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile menu");
    await page.goto("/");
    await page.getByTestId("mobile-menu-btn").click();
    const menu = page.getByTestId("mobile-nav");
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("link", { name: "tmburningham-nbqnxx@mail.grokbot.com" })).toBeVisible();
  });

  test("checkout success has no fulfilment CSV download", async ({ page }) => {
    await page.goto("/checkout/success");
    await expect(page.getByRole("button", { name: /download eframe sheet/i })).toHaveCount(0);
    await expectNoSupplierLeak(page);
    const csv = await page.request.get("/api/orders/eframe-csv?session_id=cs_test_privacy");
    expect(csv.status()).toBe(404);
  });

  test("robots, sitemap, favicon, and social tags are present", async ({ page }) => {
    const robots = await page.request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toMatch(/sitemap/i);

    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("/editions/millionaire-loading");

    const favicon = await page.request.get("/favicon.ico");
    expect(favicon.ok()).toBeTruthy();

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

    await page.goto("/editions/london-desk");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /London Desk/);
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
      "/",
      "/editions/millionaire-loading",
      "/editions/silent-leverage",
      "/editions/compounding-hours",
      "/editions/london-desk",
      "/editions/asymmetric-risk",
      "/editions/zero-excuses",
      "/delivery",
      "/returns",
      "/privacy",
      "/terms",
      "/contact",
      "/checkout/success",
    ];

    for (const path of paths) {
      const response = await page.goto(path);
      expect(response?.ok(), path).toBeTruthy();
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
