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
    await expect(page.getByRole("heading", { name: "Noir Vault" })).toBeVisible();
    await expect(page.getByTestId("hero-from-price")).toHaveText("From £89");
    await expect(page.getByTestId("edition-price-fog-study-toronto-dominion")).toHaveText("From £89");
    await expect(page.locator('link[rel="preload"][as="image"]')).toHaveCount(1);
    await expectNoSupplierLeak(page);
  });

  test("gallery grid exposes all six archival editions", async ({ page }) => {
    await page.goto("/");
    const grid = page.getByTestId("gallery-grid");
    await expect(grid).toBeVisible();
    await expect(page.getByTestId("edition-card-fog-study-toronto-dominion")).toBeVisible();
    await expect(page.getByTestId("edition-card-rooftop-geometry")).toBeVisible();
    await expect(page.getByTestId("edition-card-crystal-palace-upper-gallery")).toBeVisible();
    await expect(page.getByTestId("edition-card-karnak-colonnade")).toBeVisible();
    await expect(page.getByTestId("edition-card-mediterranean-horizon-mount-agde")).toBeVisible();
    await expect(page.getByTestId("edition-card-el-capitan")).toBeVisible();
    await expect(page.locator(".edition-card.orient-landscape")).toHaveCount(1);
  });

  test("edition links open dedicated routes without a hash jump", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("edition-card-rooftop-geometry").click();
    await expect(page).toHaveURL(/\/editions\/rooftop-geometry$/);
    await expect(page.getByRole("heading", { name: "Rooftop Geometry" })).toBeVisible();
    await page.getByTestId("edition-next").click();
    await expect(page).toHaveURL(/\/editions\/crystal-palace-upper-gallery$/);
  });
});

test.describe("edition studio and bag", () => {
  test("size switch morphs the wall print and landscape edition stays landscape", async ({ page }) => {
    await page.goto("/editions/fog-study-toronto-dominion");
    const print = page.getByTestId("wall-print");
    await expect(print).toHaveAttribute("data-size", "A3");
    const before = Number(await print.getAttribute("data-scale"));
    await page.getByTestId("size-A0").click();
    await expect(print).toHaveAttribute("data-size", "A0");
    await expect(page.getByTestId("scale-caption")).toContainText("A0");
    const after = Number(await print.getAttribute("data-scale"));
    expect(after).toBeGreaterThan(before);

    await page.goto("/editions/mediterranean-horizon-mount-agde");
    await expect(page.getByTestId("wall-stage")).toHaveAttribute("data-orientation", "landscape");
    await expect(page.locator(".framed.orient-landscape")).toBeVisible();
    await expect(page.getByTestId("size-A0")).toHaveCount(0);
  });

  test("coming soon finishes stay locked and unavailable sizes stay hidden", async ({ page }) => {
    await page.goto("/editions/rooftop-geometry");
    await expect(page.getByTestId("finish-matte-black")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("finish-natural-oak")).toBeDisabled();
    await expect(page.getByTestId("finish-smoked-walnut")).toBeDisabled();
    await expect(page.getByTestId("finish-natural-oak")).toContainText("Coming soon");
    await page.getByTestId("finish-natural-oak").click({ force: true });
    await expect(page.getByTestId("finish-matte-black")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("size-A3")).toBeVisible();
    await expect(page.getByTestId("size-A2")).toBeVisible();
    await expect(page.getByTestId("size-50x70")).toHaveCount(0);
    await expect(page.getByTestId("tilt-frame")).toHaveCount(0);
    await expect(page.getByTestId("led-toggle")).toHaveCount(0);
    await expectNoSupplierLeak(page);
  });

  test("bag persists across reload for purchasable finishes", async ({ page }) => {
    await page.goto("/editions/crystal-palace-upper-gallery");
    await page.getByTestId("size-50x70").click();
    await page.getByTestId("finish-matte-black").click();
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-drawer")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByTestId("size-A2").click();
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-line-crystal-palace-upper-gallery-50x70-matte-black")).toBeVisible();
    await expect(page.getByTestId("bag-line-crystal-palace-upper-gallery-A2-matte-black")).toBeVisible();
    await page.reload();
    await page.getByTestId("bag-open").click();
    await expect(page.getByTestId("bag-line-crystal-palace-upper-gallery-50x70-matte-black")).toBeVisible();
    await expect(page.getByTestId("bag-line-crystal-palace-upper-gallery-A2-matte-black")).toBeVisible();
  });

  test("checkout payload keeps sizes separate and omits LED lighting", async ({ page }) => {
    await page.goto("/editions/el-capitan");
    await page.getByTestId("add-to-bag").click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByTestId("size-A2").click();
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

  test("robots, sitemap, favicon, cache, and social tags are present", async ({ page }) => {
    const robots = await page.request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toMatch(/sitemap/i);

    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("/editions/fog-study-toronto-dominion");

    const favicon = await page.request.get("/favicon.ico");
    expect(favicon.ok()).toBeTruthy();

    const image = await page.request.get("/images/v4/fog-study-toronto-dominion-v4-640.avif");
    expect(image.ok()).toBeTruthy();
    expect(image.headers()["cache-control"]).toContain("max-age=31536000");
    expect(image.headers()["cache-control"]).toContain("immutable");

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

    await page.goto("/editions/crystal-palace-upper-gallery");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Crystal Palace/);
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
      "/editions/fog-study-toronto-dominion",
      "/editions/rooftop-geometry",
      "/editions/crystal-palace-upper-gallery",
      "/editions/karnak-colonnade",
      "/editions/mediterranean-horizon-mount-agde",
      "/editions/el-capitan",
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
