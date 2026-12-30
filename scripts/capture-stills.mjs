// Photographs the real opening scene for the still first screen, the link preview and the icons.
// Start the site first: npx next start --port 3000, then: node scripts/capture-stills.mjs
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import sharp from "sharp";

const site = process.env.SITE ?? "http://localhost:3000";
const bare = "body *{visibility:hidden!important}[data-testid=film-canvas]{visibility:visible!important}";
const browser = await chromium.launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });

async function shoot(width, height, css, mobile = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
  });
  await page.goto(site);
  await page.waitForSelector("[data-testid=film-canvas][data-lit=true]", { timeout: 20_000 });
  await page.addStyleTag({ content: css });
  await page.waitForTimeout(400);
  const picture = await page.screenshot();
  await page.close();
  return sharp(picture);
}

const [wide, tall, share] = await Promise.all([
  shoot(1440, 810, bare),
  shoot(390, 640, bare, true),
  shoot(
    1200,
    630,
    "header,[data-testid=sticky-buy],[data-testid=film] p[class*=hint],[data-testid=buy-dock]>:not(h1){display:none!important}[data-testid=buy-dock] h1{font-size:96px!important}",
  ),
]);
await browser.close();

const folder = "public/images/liquid/";
await wide.resize(2400).webp({ quality: 84 }).toFile(`${folder}first-wide.webp`);
// Black below, so the bar keeps its place on every length of phone.
await tall
  .extend({ bottom: 560, background: "#000" })
  .webp({ quality: 84 })
  .toFile(`${folder}first-tall.webp`);
const og = await share.resize(1200).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
for (const file of [`${folder}og.jpg`, "public/og.jpg", "src/app/opengraph-image.jpg", "src/app/twitter-image.jpg"]) {
  await writeFile(file, og);
}

const svg = await readFile("src/app/icon.svg");
await sharp(svg, { density: 600 }).resize(192).png().toFile("src/app/icon.png");
await sharp(svg, { density: 900 }).resize(180).flatten({ background: "#000" }).png().toFile("src/app/apple-icon.png");
// An .ico file is a small header with a PNG after it.
const small = await sharp(svg, { density: 600 }).resize(48).png().toBuffer();
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6);
head.writeUInt8(48, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(small.length, 14);
head.writeUInt32LE(22, 18);
for (const file of ["src/app/favicon.ico", "public/favicon.ico"]) await writeFile(file, Buffer.concat([head, small]));
