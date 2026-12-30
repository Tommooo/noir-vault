// The picture that shows when someone shares the link: the shop's real first screen, without its buttons.
// Needs the shop running.  node scripts/build-preview.mjs [http://localhost:3000]
import { copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
await page.goto(process.argv[2] ?? "http://localhost:3000", { waitUntil: "load" });
await page.addStyleTag({
  content: `
    [data-testid="buy-dock"] > :not(h1):not(h1 + p), .site-header nav, .site-header button, [data-testid="sticky-buy"] { display: none !important }
    [data-testid="buy-dock"] h1 { font-size: 88px !important }
    [data-testid="buy-dock"] h1 + p { font-size: 27px !important }`,
});
await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].filter((image) => image.loading !== "lazy").map((image) => image.decode())]));
const shot = await page.screenshot();
await browser.close();
const og = path.join(root, "public/images/stack/og.jpg");
await sharp(shot).resize({ width: 1200 }).jpeg({ quality: 84, mozjpeg: true }).toFile(og);
for (const name of ["opengraph-image", "twitter-image"]) await copyFile(og, path.join(root, `src/app/${name}.jpg`));
