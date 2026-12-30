// Measures how well the ride's words stand out from the live picture behind them, from real pixels.
// The site must be running on port 3000.  node scripts/check-contrast.mjs
import { chromium } from "@playwright/test";
import sharp from "sharp";

const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const light = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
let bad = 0;

await Promise.all(
  [["computer", 1440, 900, false], ["phone", 390, 664, true], ["small phone", 360, 600, true]].map(async ([name, width, height, isMobile]) => {
    const page = await browser.newPage({ viewport: { width, height }, isMobile, hasTouch: isMobile });
    await page.goto("http://localhost:3000/");
    await page.waitForSelector("canvas[data-live=true]");
    const measure = async (label) => {
      // The words are taken away for a moment, so only what is behind them is in the picture.
      await page.addStyleTag({ content: "[data-beat] { visibility: hidden !important }" }).then((tag) => tag.evaluate((node) => (node.id = "bare")));
      const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      await page.evaluate(() => document.getElementById("bare").remove());
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll("[data-beat]:not(:first-child) :is(h2, p, li button)")]
          .map((node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            const { x, y, width: w, height: h } = range.getBoundingClientRect();
            const beat = node.closest("[data-beat]");
            return { text: node.textContent.slice(0, 24), big: node.tagName === "H2", x, y, w, h, blend: getComputedStyle(beat).mixBlendMode === "difference", faded: Number(getComputedStyle(node).opacity), shown: Number(beat.firstElementChild.style.opacity || 1) };
          })
          .filter((box) => box.shown > 0.9 && box.y > 0 && box.y + box.h < innerHeight - 78),
      );
      for (const box of boxes) {
        const seen = [];
        for (let y = Math.ceil(box.y); y < box.y + box.h; y += 2) {
          for (let x = Math.max(0, Math.ceil(box.x)); x < Math.min(width, box.x + box.w); x += 2) {
            const i = (y * info.width + x) * 3;
            const back = [data[i], data[i + 1], data[i + 2]];
            const words = back.map((v) => { const full = box.blend ? 255 - v : 0; return v + (full - v) * box.faded; });
            seen.push(ratio(light(...back), light(...words)));
          }
        }
        seen.sort((a, b) => a - b);
        const [low, middle] = [seen[Math.floor(seen.length * 0.05)], seen[seen.length >> 1]];
        const need = box.big ? 3 : 4.5;
        // Huge letters may cross the money, so long as most of each word stands clear.
        const fine = box.big ? middle >= need : low >= need;
        if (!fine) bad++;
        console.log(fine ? "ok " : "LOW", name, label, `"${box.text}"`, "lowest", low.toFixed(1), "middle", middle.toFixed(1));
      }
    };
    for (const stop of [1, 2, 3, 4]) {
      await page.evaluate((i) => { const box = document.querySelectorAll("[data-beat]")[i].getBoundingClientRect(); scrollTo({ top: scrollY + box.top + box.height / 2 - innerHeight / 2, behavior: "instant" }); }, stop);
      await page.waitForTimeout(1500);
      await measure(`stop ${stop}`);
      if (stop !== 3) continue;
      for (let i = 0; i < 6; i++) {
        await page.locator("[data-beat] li button").nth(i).click();
        await page.waitForTimeout(1900);
        await measure(`item ${i + 1}`);
      }
      await page.locator("[data-beat] li button").nth(5).click();
    }
  }),
);
await browser.close();
console.log(bad ? `${bad} too faint` : "All clear");
process.exitCode = bad ? 1 : 0;
