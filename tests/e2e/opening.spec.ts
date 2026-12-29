import { expect, test, type Page } from "@playwright/test";

async function scroll(page: Page, top: number) {
  await page.evaluate(async (y) => {
    window.scrollTo({ top: y, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, top);
}

async function waitForCanvas(page: Page) {
  const canvas = page.getByTestId("vault-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 25000 });
  await expect(page.locator("[data-painted='true']")).toBeVisible({ timeout: 15000 });
  await expect(canvas).toBeVisible({ timeout: 15000 });
  return canvas;
}

async function progress(page: Page) {
  return page.getByTestId("vault-canvas").evaluate((node) => Number((node as HTMLCanvasElement).dataset.progress ?? "0"));
}

async function openingDistance(page: Page) {
  return page.locator("#vault-opening").evaluate((el) => el.clientHeight - window.innerHeight);
}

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

async function settleProgress(page: Page, expected: number) {
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeGreaterThan(expected - 0.05);
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeLessThan(expected + 0.05);
}

test("the real-time WebGL vault paints immediately at native DPR", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/");
  await expect(page.getByTestId("curtain-preloader")).toHaveCount(0);
  const canvas = await waitForCanvas(page);
  await expect(page.getByTestId("vault-cue")).toContainText(/^scroll$/i);
  await expect(page.getByTestId("vault-door-left")).toHaveCount(0);
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  await expect(page.locator("img[src*='sheet-'], img[src*='frame-000'], video")).toHaveCount(0);

  const info = await canvas.evaluate((node) => {
    const el = node as HTMLCanvasElement;
    const mobile = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 900;
    const dpr = mobile
      ? Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(800000 / (window.innerWidth * window.innerHeight)))
      : Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    return {
      width: el.width,
      height: el.height,
      cssWidth: el.clientWidth,
      cssHeight: el.clientHeight,
      dpr,
      engine: el.dataset.engine ?? "",
    };
  });
  expect(info.engine).toMatch(/three\.js/i);
  expect(info.width).toBeLessThanOrEqual(Math.round(info.cssWidth * info.dpr) + 2);
  expect(info.height).toBeLessThanOrEqual(Math.round(info.cssHeight * info.dpr) + 2);
  expect(info.width).toBeGreaterThan(Math.round(info.cssWidth * Math.min(1, info.dpr)) - 2);
  expect(await progress(page)).toBeLessThan(0.02);

  const stage = await page.getByTestId("vault-curtain").evaluate((node) => getComputedStyle(node).position);
  expect(stage).toBe("fixed");
  expect(errors).toEqual([]);
});

test("scroll choreographs wheel, door, and camera, then reveals an intact framed print", async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await waitForCanvas(page);

  const distance = await openingDistance(page);
  expect(distance).toBeGreaterThan(page.viewportSize()!.height);

  await scroll(page, distance * 0.22);
  await settleProgress(page, 0.22);
  await expect(page.getByTestId("vault-curtain")).toBeVisible();
  await expect(page.getByTestId("vault-curtain")).toHaveAttribute("data-phase", "unlock");

  await scroll(page, distance * 0.5);
  await settleProgress(page, 0.5);
  await expect(page.getByTestId("vault-curtain")).toHaveAttribute("data-phase", "swing");
  await expect(page.getByTestId("vault-bills")).toHaveCount(0);

  await scroll(page, distance * 0.85);
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeGreaterThan(0.83);
  await expect.poll(async () => progress(page), { timeout: 8000 }).toBeLessThan(0.87);
  const crossfade = await page.getByTestId("vault-curtain").evaluate((node) => Number(getComputedStyle(node).opacity));
  expect(crossfade).toBeGreaterThan(0.2);
  expect(crossfade).toBeLessThan(0.8);
  await expect(page.getByTestId("vault-curtain")).toBeVisible();

  await scroll(page, distance);
  await expect.poll(async () => progress(page), { timeout: 20000 }).toBeGreaterThan(0.995);
  await expect(page.getByTestId("vault-curtain")).toHaveCSS("opacity", "0");
  await expect.poll(async () => page.evaluate(() => document.documentElement.dataset.vault), { timeout: 20000 }).toBe("done");
  await expect(page.getByTestId("vault-curtain")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Millionaire Loading" }).first()).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
  expect(await artworkCount(page)).toBe(1);

  const printBox = await page.getByTestId("hero-print").boundingBox();
  expect(printBox).toBeTruthy();
  expect(printBox!.height).toBeGreaterThan(180);
  expect(printBox!.width).toBeGreaterThan(120);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(overflow).toBe(false);

  await scroll(page, distance * 0.5);
  await settleProgress(page, 0.5);
  await expect(page.getByTestId("vault-curtain")).toBeVisible();

  await scroll(page, 0);
  await settleProgress(page, 0);
  await expect(page.getByTestId("vault-cue")).toHaveCSS("opacity", "1");

  await scroll(page, distance);
  await expect(page.getByTestId("hero-print")).toBeVisible();
  expect(await artworkCount(page)).toBe(1);
  expect(errors).toEqual([]);
});

const REVIEW_VIEWPORTS = [
  { name: "iphone", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
] as const;

async function controlHit(page: Page, testId: string) {
  return page.evaluate((id) => {
    const control = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (!control) return { visible: false, hit: "", tag: "" };
    const rect = control.getBoundingClientRect();
    const style = getComputedStyle(control);
    const product = document.querySelector<HTMLElement>("[data-testid='vault-product']");
    const productOpacity = product ? Number(getComputedStyle(product).opacity) : 1;
    const interactive = product ? getComputedStyle(product).pointerEvents !== "none" : true;
    const visible =
      productOpacity > 0.05 &&
      interactive &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      Number(style.opacity) > 0.05 &&
      rect.width > 2 &&
      rect.height > 2 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth;
    if (!visible) return { visible: false, hit: "", tag: "" };
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const node = document.elementFromPoint(x, y);
    const hitControl = Boolean(node && (node === control || control.contains(node)));
    return {
      visible: true,
      hit: hitControl ? id : node?.getAttribute("data-testid") || node?.className || node?.tagName || "none",
      tag: node?.tagName ?? "",
    };
  }, testId);
}

for (const viewport of REVIEW_VIEWPORTS) {
  test(`poster stays centred and product controls receive taps at ${viewport.width}x${viewport.height}`, async ({
    page,
  }, testInfo) => {
    const expectedProject = viewport.width < 500 ? "iphone-14" : "desktop";
    test.skip(testInfo.project.name !== expectedProject, `Runs on ${expectedProject} only.`);
    test.setTimeout(180000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await waitForCanvas(page);

    const distance = await openingDistance(page);
    const enlarge = page.getByRole("button", { name: "Enlarge artwork" });
    const controls = ["buy-now", "add-to-bag", "size-a4", "size-50x70"] as const;
    await scroll(page, distance);
    await expect.poll(async () => progress(page), { timeout: 12000 }).toBeGreaterThan(0.98);
    const settledCentre = await page.getByTestId("hero-print").evaluate((node) => {
      const rect = node.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
    await scroll(page, 0);
    await expect.poll(async () => progress(page), { timeout: 12000 }).toBeLessThan(0.03);

    for (let step = 0; step <= 20; step += 1) {
      const fraction = step / 20;
      await scroll(page, distance * fraction);
      await expect.poll(async () => Math.abs((await progress(page)) - fraction), { timeout: 12000 }).toBeLessThan(0.045);

      const poster = await page.evaluate(() => {
        const product = document.querySelector<HTMLElement>("[data-testid='vault-product']");
        const print = document.querySelector<HTMLElement>("[data-testid='hero-print']");
        if (!product || !print) return null;
        const opacity = Number(getComputedStyle(product).opacity);
        const rect = print.getBoundingClientRect();
        return {
          opacity,
          cx: rect.left + rect.width / 2,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          vw: window.innerWidth,
        };
      });
      expect(poster).toBeTruthy();
      if (poster && poster.opacity > 0.05) {
        expect(poster.left).toBeGreaterThanOrEqual(-1);
        expect(poster.right).toBeLessThanOrEqual(poster.vw + 1);
        expect(poster.width).toBeGreaterThan(40);
        const now = await progress(page);
        if (now < 0.9 || viewport.width < 900) {
          expect(Math.abs(poster.cx - poster.vw / 2)).toBeLessThanOrEqual(poster.vw * 0.08);
        } else if (now >= 0.98) {
          expect(Math.abs(poster.cx - settledCentre)).toBeLessThanOrEqual(2);
        }
      }

      const enlargeHit = await page.evaluate(() => {
        const control = document.querySelector<HTMLElement>("[aria-label='Enlarge artwork']");
        const product = document.querySelector<HTMLElement>("[data-testid='vault-product']");
        if (!control || !product) return { visible: false, hit: "" };
        const productOpacity = Number(getComputedStyle(product).opacity);
        const rect = control.getBoundingClientRect();
        const visible =
          productOpacity > 0.05 &&
          Number(getComputedStyle(control).opacity) > 0.2 &&
          getComputedStyle(product).pointerEvents !== "none" &&
          rect.width > 2 &&
          rect.height > 2 &&
          rect.bottom > 0 &&
          rect.top < window.innerHeight &&
          rect.left >= 0 &&
          rect.right <= window.innerWidth;
        if (!visible) return { visible: false, hit: "" };
        const node = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        const ok = Boolean(node && (node === control || control.contains(node)));
        return {
          visible: true,
          hit: ok ? "enlarge" : node?.getAttribute("data-testid") || node?.tagName || "none",
        };
      });
      if (enlargeHit.visible && (await progress(page)) >= 0.98) expect(enlargeHit.hit).toBe("enlarge");

      if ((await progress(page)) >= 0.98) {
        for (const id of controls) {
          const hit = await controlHit(page, id);
          if (hit.visible) expect(hit.hit, `${id} at ${fraction}`).toBe(id);
        }
      }
    }

    await scroll(page, distance);
    await expect.poll(async () => progress(page), { timeout: 20000 }).toBeGreaterThan(0.995);
    await expect(enlarge).toBeVisible();
    const enlargeBox = await enlarge.boundingBox();
    expect(enlargeBox).toBeTruthy();
    if (viewport.width < 500) {
      await page.touchscreen.tap(enlargeBox!.x + enlargeBox!.width / 2, enlargeBox!.y + enlargeBox!.height / 2);
    } else {
      await enlarge.click();
    }
    await expect(page.getByRole("dialog", { name: "Millionaire Loading" })).toBeVisible();
  });
}

test("reduced motion jumps cleanly to the revealed framed poster", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("vault-opening")).toBeHidden();
  await expect(page.getByTestId("hero-print")).toBeVisible();
  await expect(page.getByTestId("buy-now")).toBeVisible();
});
