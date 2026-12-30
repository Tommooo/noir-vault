import { expect, test, type Page } from "@playwright/test";

/**
 * GitHub's computers have no graphics card, so Chromium there gets the still version of the shop, as a customer's would.
 * The film itself is tested there on both iPhones, and on all three screens when the tests run on a real computer.
 */
export function needsFilm() {
  test.skip(!!process.env.CI && test.info().project.name === "desktop", "No graphics card here, so there is no film to test.");
}

export async function openFilm(page: Page) {
  needsFilm();
  await page.goto("/");
  await expect(page.getByTestId("film")).toHaveAttribute("data-live", "on", { timeout: 25000 });
  await expect(page.getByTestId("film-canvas")).toBeVisible();
}
