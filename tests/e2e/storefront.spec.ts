import { expect, test } from "@playwright/test";

test.describe("gallery navigation", () => {
  test("home paints the hero artwork immediately", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator(".hero-stage img").first();
    await expect(hero).toBeVisible();
    await expect(page.getByText("Collection 01 · six studies").first()).toBeVisible();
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

  test("finish switching and wall studio views work", async ({ page }) => {
    await page.goto("/editions/london-desk");
    await page.getByTestId("finish-natural-oak").click();
    await expect(page.getByTestId("finish-natural-oak")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("tilt-frame")).toHaveClass(/finish-natural-oak/);
    await page.getByTestId("room-view-dusk").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-view", "dusk");
    await page.getByTestId("room-view-craft").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-view", "craft");
    await page.getByTestId("room-view-daylight").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-view", "daylight");
    await page.getByTestId("led-toggle").click();
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-led", "on");
  });

  test("bag persists across reload and keeps finishes separate", async ({ page }) => {
    await page.goto("/editions/compounding-hours");
    await page.getByTestId("size-50x70").click();
    await page.getByTestId("finish-matte-black").click();
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-drawer")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByTestId("finish-smoked-walnut").click();
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-line-compounding-hours-50x70-matte-black")).toBeVisible();
    await expect(page.getByTestId("bag-line-compounding-hours-50x70-smoked-walnut")).toBeVisible();
    await page.reload();
    await page.getByTestId("bag-open").click();
    await expect(page.getByTestId("bag-line-compounding-hours-50x70-matte-black")).toBeVisible();
    await expect(page.getByTestId("bag-line-compounding-hours-50x70-smoked-walnut")).toBeVisible();
  });

  test("checkout payload separates finishes and omits LED lighting", async ({ page }) => {
    await page.goto("/editions/zero-excuses");
    await page.getByTestId("led-toggle").click();
    await page.getByTestId("add-to-bag").click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByTestId("finish-natural-oak").click();
    await page.getByTestId("add-to-bag").click();

    const requestPromise = page.waitForRequest((request) => request.url().includes("/api/checkout") && request.method() === "POST");
    await page.getByTestId("checkout-btn").click();
    const request = await requestPromise;
    const body = request.postDataJSON() as { items: Array<Record<string, unknown>>; lighting?: unknown };
    expect(body.items).toHaveLength(2);
    expect(body.items.map((item) => item.finish).sort()).toEqual(["matte-black", "natural-oak"]);
    expect(JSON.stringify(body)).not.toMatch(/led|lighting/i);
    await expect(page.getByTestId("bag-drawer").getByRole("alert")).toBeVisible();
  });
});
