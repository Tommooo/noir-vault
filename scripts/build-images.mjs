import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceCandidates = [
  process.env.NV_PRINT_SOURCE,
  path.join(root, "assets/millionaire-loading-exact.jpg"),
  "/cursor/stores/bot/noir-vault-v5/millionaire-loading-exact.jpg",
].filter(Boolean);
const outDir = path.join(root, "public/images/v5");
const widths = [640, 1280, 1636, 2454];

// The exact artwork already has a black outer lip. Crop it so the LED
// perimeter sits flush against the CSS 20 mm frame with no double border.
const CROP = { left: 23, top: 24, width: 818, height: 1106 };

async function resolveSource() {
  for (const candidate of sourceCandidates) {
    try {
      await stat(candidate);
      return candidate;
    } catch {
      /* try the next path */
    }
  }
  throw new Error("Millionaire Loading source artwork was not found.");
}

async function writeVariant(pipeline, dest, format) {
  const image = pipeline.clone();
  if (format === "avif") {
    await image.avif({ quality: 68, effort: 5, chromaSubsampling: "4:4:4" }).toFile(dest);
  } else {
    await image.webp({ quality: 93, effort: 5, smartSubsample: false }).toFile(dest);
  }
  const info = await stat(dest);
  return info.size;
}

function billSvg(width, height) {
  return `
<svg width="${width}" height="${height}" viewBox="0 0 1200 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f4efe0"/>
      <stop offset="48%" stop-color="#e7f0dc"/>
      <stop offset="100%" stop-color="#d7e4c8"/>
    </linearGradient>
    <linearGradient id="fold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#1d3a24" stop-opacity="0.10"/>
      <stop offset="18%" stop-color="#ffffff" stop-opacity="0.10"/>
      <stop offset="46%" stop-color="#1a3320" stop-opacity="0.08"/>
      <stop offset="72%" stop-color="#ffffff" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="#14281a" stop-opacity="0.12"/>
    </linearGradient>
    <radialGradient id="vignette" cx="50%" cy="50%" r="34%">
      <stop offset="0%" stop-color="#dfead0"/>
      <stop offset="70%" stop-color="#c5d6b4"/>
      <stop offset="100%" stop-color="#8eaa7c"/>
    </radialGradient>
    <pattern id="engrave" width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M0 10 L10 0" stroke="#2f5a38" stroke-opacity="0.18" stroke-width="0.7"/>
    </pattern>
    <pattern id="micro" width="18" height="8" patternUnits="userSpaceOnUse">
      <path d="M0 4 H18" stroke="#1f4a2c" stroke-opacity="0.16" stroke-width="0.6"/>
    </pattern>
  </defs>
  <rect x="8" y="8" width="1184" height="496" rx="10" fill="url(#paper)"/>
  <rect x="8" y="8" width="1184" height="496" rx="10" fill="url(#engrave)"/>
  <rect x="8" y="8" width="1184" height="496" rx="10" fill="url(#fold)"/>
  <rect x="22" y="22" width="1156" height="468" rx="6" fill="none" stroke="#1d4a2c" stroke-width="7"/>
  <rect x="34" y="34" width="1132" height="444" rx="4" fill="none" stroke="#2f6a40" stroke-width="2"/>
  <rect x="42" y="42" width="1116" height="428" fill="url(#micro)"/>
  <g fill="#163d24" font-family="Times New Roman, Georgia, serif" font-weight="700">
    <text x="78" y="118" font-size="86">100</text>
    <text x="980" y="118" font-size="86">100</text>
    <text x="78" y="456" font-size="86">100</text>
    <text x="980" y="456" font-size="86">100</text>
  </g>
  <g fill="#1b4a2a" font-family="Times New Roman, Georgia, serif" letter-spacing="4">
    <text x="600" y="78" text-anchor="middle" font-size="28">THE UNITED STATES OF AMERICA</text>
    <text x="600" y="458" text-anchor="middle" font-size="26">ONE HUNDRED DOLLARS</text>
  </g>
  <ellipse cx="600" cy="256" rx="118" ry="148" fill="url(#vignette)" stroke="#1d4a2c" stroke-width="5"/>
  <ellipse cx="600" cy="256" rx="104" ry="134" fill="none" stroke="#2f6a40" stroke-width="1.6"/>
  <g fill="none" stroke="#1a3f26" stroke-width="1.3" opacity="0.85">
    <ellipse cx="600" cy="248" rx="46" ry="58"/>
    <path d="M572 214 C578 188, 622 188, 628 214"/>
    <path d="M560 268 C574 318, 626 318, 640 268"/>
    <path d="M548 250 C556 236, 568 232, 578 240"/>
    <path d="M622 240 C632 232, 644 236, 652 250"/>
    <path d="M586 292 C596 304, 604 304, 614 292"/>
  </g>
  <g fill="#1a3f26" opacity="0.55">
    <circle cx="586" cy="246" r="3.2"/>
    <circle cx="614" cy="246" r="3.2"/>
  </g>
  <g fill="#1d4a2c" font-family="Times New Roman, Georgia, serif" font-size="15" letter-spacing="1.4">
    <text x="168" y="168">FEDERAL RESERVE NOTE</text>
    <text x="792" y="168">WASHINGTON, D.C.</text>
    <text x="168" y="360">HB 39550831 A</text>
    <text x="860" y="360">SERIES 2009 A</text>
  </g>
  <rect x="168" y="188" width="92" height="92" fill="none" stroke="#1d4a2c" stroke-width="2"/>
  <circle cx="214" cy="234" r="28" fill="none" stroke="#1d4a2c" stroke-width="2"/>
  <rect x="940" y="188" width="92" height="92" fill="none" stroke="#1d4a2c" stroke-width="2"/>
  <circle cx="986" cy="234" r="28" fill="none" stroke="#1d4a2c" stroke-width="2"/>
  <path d="M70 70 H150 M70 70 V150" stroke="#c9b27a" stroke-width="3"/>
  <path d="M1130 70 H1050 M1130 70 V150" stroke="#c9b27a" stroke-width="3"/>
  <path d="M70 442 H150 M70 442 V362" stroke="#c9b27a" stroke-width="3"/>
  <path d="M1130 442 H1050 M1130 442 V362" stroke="#c9b27a" stroke-width="3"/>
</svg>`;
}

async function writeBillSprite() {
  const width = 1200;
  const height = 512;
  const dest = path.join(outDir, "bill-100.webp");
  await sharp(Buffer.from(billSvg(width, height)))
    .resize(width, height, { kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 95, effort: 6, alphaQuality: 100 })
    .toFile(dest);
  const info = await stat(dest);
  return info.size;
}

async function framedOg(master) {
  const print = await sharp(master)
    .resize({ height: 498, kernel: sharp.kernel.lanczos3 })
    .toBuffer();
  const printMeta = await sharp(print).metadata();
  const printW = printMeta.width ?? 368;
  const printH = printMeta.height ?? 498;
  const face = 16;
  const frameW = printW + face * 2;
  const frameH = printH + face * 2;

  const framed = await sharp({
    create: {
      width: frameW,
      height: frameH,
      channels: 3,
      background: "#101012",
    },
  })
    .composite([{ input: print, left: face, top: face }])
    .jpeg({ quality: 90 })
    .toBuffer();

  const left = 1200 - frameW - 80;
  const top = Math.round((630 - frameH) / 2);

  return sharp({
    create: {
      width: 1200,
      height: 630,
      channels: 3,
      background: "#050507",
    },
  })
    .composite([
      {
        input: Buffer.from(`
          <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="spot" cx="74%" cy="44%" r="46%">
                <stop offset="0%" stop-color="#c8a96e" stop-opacity="0.18"/>
                <stop offset="58%" stop-color="#c8a96e" stop-opacity="0.04"/>
                <stop offset="100%" stop-color="#050507" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect width="1200" height="630" fill="#050507"/>
            <rect width="1200" height="630" fill="url(#spot)"/>
            <text x="72" y="248" font-family="Georgia, Times New Roman, serif" font-size="26" letter-spacing="7" fill="#a1a1aa">NOIR VAULT</text>
            <text x="72" y="318" font-family="Georgia, Times New Roman, serif" font-size="50" fill="#f5f5f4">Millionaire Loading</text>
            <text x="72" y="368" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="#a1a1aa">50 × 70 cm · 20mm matte black wood</text>
            <text x="72" y="418" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="#c8a96e">£169</text>
          </svg>
        `),
        left: 0,
        top: 0,
      },
      { input: framed, left, top },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}

async function writeIcons() {
  const icon = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
      <rect width="32" height="32" fill="#050507"/>
      <rect x="4" y="3.2" width="24" height="25.6" fill="none" stroke="#c8a96e" stroke-width="1.1"/>
      <text x="16" y="20.6" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="10" fill="#f5f5f4">NV</text>
    </svg>
  `);
  await sharp(icon).png().toFile(path.join(root, "src/app/icon.png"));
  await sharp(icon).resize(180, 180).png().toFile(path.join(root, "src/app/apple-icon.png"));
  const fav32 = await sharp(icon).resize(32, 32).png().toBuffer();
  await sharp(fav32).toFile(path.join(root, "src/app/favicon.ico"));
  await sharp(fav32).toFile(path.join(root, "public/favicon.ico"));
}

async function main() {
  await mkdir(outDir, { recursive: true });
  await mkdir(path.join(root, "assets"), { recursive: true });
  const source = await resolveSource();
  const archived = path.join(root, "assets/millionaire-loading-exact.jpg");
  if (path.resolve(source) !== path.resolve(archived)) {
    await copyFile(source, archived);
  }

  const master = await sharp(source).rotate().extract(CROP).toBuffer();
  const native = await sharp(master)
    .resize({
      width: 2454,
      kernel: sharp.kernel.lanczos3,
    })
    .sharpen({ sigma: 0.7, m1: 0.85, m2: 0.28, x1: 2, y2: 12, y3: 24 })
    .toBuffer();
  const meta = await sharp(native).metadata();
  const nativeWidth = meta.width ?? 2454;
  const report = [];

  for (const width of widths) {
    const target = Math.min(width, nativeWidth);
    const resized = sharp(native).resize({
      width: target,
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3,
    });
    for (const format of ["avif", "webp"]) {
      const filename = `millionaire-loading-v5-${width}.${format}`;
      const bytes = await writeVariant(resized, path.join(outDir, filename), format);
      report.push(`${filename}\t${(bytes / 1024).toFixed(1)} KB\t${target}px`);
    }
  }

  const og = await framedOg(master);
  await sharp(og).toFile(path.join(outDir, "og.jpg"));
  await sharp(og).toFile(path.join(root, "public/og.jpg"));
  await sharp(og).toFile(path.join(root, "src/app/opengraph-image.jpg"));
  await sharp(og).toFile(path.join(root, "src/app/twitter-image.jpg"));
  const billBytes = await writeBillSprite();
  await writeIcons();

  const ogInfo = await stat(path.join(outDir, "og.jpg"));
  console.log(report.join("\n"));
  console.log(`bill-100.webp\t${(billBytes / 1024).toFixed(1)} KB`);
  console.log(`og.jpg\t${(ogInfo.size / 1024).toFixed(1)} KB`);
  console.log(`master\t${nativeWidth}x${meta.height}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
