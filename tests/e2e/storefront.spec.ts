import { expect, test } from "@playwright/test";

async function expectNoSupplierLeak(page: import("@playwright/test").Page) {
  await expect(page.locator("body")).not.toContainText(/eframe/i);
  await expect(page.getByRole("button", { name: /download eframe sheet/i })).toHaveCount(0);
}

async function expectNoEditionNumbers(page: import("@playwright/test").Page) {
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\b0[123]\b/);
  expect(text).not.toMatch(/01\s*\/\s*02\s*\/\s*03/);
}

test.describe("single-product storefront", () => {
  test("home paints Millionaire Loading as the only product", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator(".hero-print img").first();
    await expect(hero).toBeVisible();
    await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
    await expect(page.getByTestId("live-price")).toHaveText("£169");
    await expect(page.getByTestId("hero-print")).toHaveAttribute("data-size", "50x70");
    await expect(page.getByTestId("dimension-indicator")).toContainText("50 × 70 cm");
    await expect(page.getByTestId("size-a4")).toHaveText("Small · A4 · £59");
    await expect(page.getByTestId("size-50x70")).toHaveText("Large · 50×70 · £169");
    await expect(page.getByTestId("size-A3")).toHaveCount(0);
    await expect(page.getByTestId("size-A2")).toHaveCount(0);
    await expect(page.getByTestId("size-A1")).toHaveCount(0);
    await expect(page.getByTestId("wall-band")).toHaveCount(0);
    await expect(page.getByTestId("buy-now")).toBeVisible();
    await expect(page.getByTestId("add-to-bag")).toBeVisible();
    await expect(page.locator('link[rel="preload"][as="image"]')).toHaveCount(1);
    await expect(page.getByRole("link", { name: "NOIR VAULT" })).toBeVisible();
    await expectNoSupplierLeak(page);
    await expectNoEditionNumbers(page);
  });

  test("size toggle updates price and Buy Now posts the selected size", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("size-a4").click();
    await expect(page.getByTestId("live-price")).toHaveText("£59");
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

  test("old edition routes redirect home", async ({ page }) => {
    const response = await page.request.get("/editions/fog-study-toronto-dominion", { maxRedirects: 0 });
    expect([307, 308]).toContain(response.status());
    await page.goto("/editions/el-capitan");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
  });
});

test.describe("trust, legal, and technical pages", () => {
  test("footer legal pages are linked and load", async ({ page }) => {
    await page.goto("/");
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
