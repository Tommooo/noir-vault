import { expect, test, type Page } from "@playwright/test";

async function artworkCount(page: Page) {
  return page.locator("[data-testid='hero-print'] img[src*='millionaire-loading'], [data-testid='hero-print'] img[srcset*='millionaire-loading']").evaluateAll((images) =>
    images.filter((image) => {
      const node = image as HTMLImageElement;
      if (node.closest("dialog")) return false;
      const style = getComputedStyle(node);
      return style.visibility !== "hidden" && style.display !== "none" && node.getClientRects().length > 0;
    }).length,
  );
}

async function swipeDown(page: Page) {
  await page.getByTestId("vault-opening").evaluate((node) => {
    const el = node as HTMLElement;
    const fire = (type: string, y: number) => {
      el.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: 120,
          clientY: y,
          pointerId: 1,
          pointerType: "touch",
        }),
      );
    };
    fire("pointerdown", 520);
    fire("pointermove", 470);
    fire("pointerup", 470);
  });
}

test("frame 0 of the closed vault paints immediately", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.vault === "locked");
  await expect(page.getByTestId("curtain-preloader")).toHaveCount(0);
  await expect(page.getByTestId("vault-poster")).toBeVisible();
  await expect(page.getByTestId("vault-video")).toBeVisible();
  await expect(page.getByTestId("vault-cue")).toContainText(/scroll or tap to open/i);
  await expect(page.getByTestId("vault-bills")).toHaveCount(0);
  await expect(page.locator("img[src*='bill-flat'], img[src*='bill-curled']")).toHaveCount(0);
  await expect(page.getByTestId("vault-door-left")).toHaveCount(0);
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  const opening = await page.getByTestId("vault-opening").boundingBox();
  expect(opening).toBeTruthy();
  expect(opening!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 2);
});

test("one tap plays the vault opening and reveals an intact framed print", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.vault === "locked");
  await page.evaluate(() => document.fonts.ready);

  await page.getByTestId("vault-cue").click();
  await expect(page.getByTestId("vault-opening")).toHaveAttribute("data-phase", /playing|revealing/);
  await expect(page.getByTestId("hero-print")).toBeVisible({ timeout: 4000 });
  await expect(page.getByTestId("vault-opening")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
  expect(await artworkCount(page)).toBe(1);

  const printBox = await page.getByTestId("hero-print").boundingBox();
  expect(printBox).toBeTruthy();
  expect(printBox!.height).toBeGreaterThan(180);
  expect(printBox!.width).toBeGreaterThan(120);

  await page.evaluate(() => window.scrollTo({ top: 720, behavior: "instant" }));
  await expect(page.getByTestId("size-guide-copy")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});

test("a second tap during playback skips cleanly to the framed hero", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.vault === "locked");
  await page.getByTestId("vault-cue").click();
  await expect(page.getByTestId("vault-opening")).toHaveAttribute("data-phase", "playing");
  await page.waitForTimeout(650);
  await page.getByTestId("vault-opening").evaluate((node) => {
    const el = node as HTMLElement;
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: 80, clientY: 240, pointerId: 2, pointerType: "touch" }));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 80, clientY: 240 }));
  });
  await expect(page.getByTestId("vault-opening")).toBeHidden({ timeout: 1500 });
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dataset.vault)).toBe("done");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a single wheel flick starts playback and does not auto-skip", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "desktop wheel only");
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.vault === "locked");
  await page.mouse.wheel(0, 120);
  await expect(page.getByTestId("vault-opening")).toHaveAttribute("data-phase", "playing");
  for (let i = 0; i < 8; i += 1) {
    await page.mouse.wheel(0, 80);
    await page.waitForTimeout(40);
  }
  await expect(page.getByTestId("vault-opening")).toHaveAttribute("data-phase", /playing|revealing/);
  await expect(page.getByTestId("vault-opening")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a downward swipe starts the opening", async ({ page, browserName }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.vault === "locked");
  if (browserName === "webkit") {
    await swipeDown(page);
  } else {
    await page.mouse.wheel(0, 80);
  }
  await expect(page.getByTestId("vault-opening")).toHaveAttribute("data-phase", /playing|revealing/);
  await expect(page.getByTestId("vault-opening")).toBeHidden({ timeout: 4000 });
  await expect(page.getByTestId("hero-print")).toBeVisible();
});

test("reduced motion jumps cleanly to the revealed framed poster", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.vault === "done");
  await expect(page.getByTestId("vault-opening")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
});
