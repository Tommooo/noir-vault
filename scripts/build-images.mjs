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

const BILL_WIDTH = 1400;
const BILL_WEBP = { quality: 94, effort: 6, alphaQuality: 100, smartSubsample: false };

async function resolveBillSource(name) {
  const candidates = [
    path.join(root, "assets", name),
    path.join("/cursor/stores/bot/noir-vault-v5", name),
  ];
  for (const candidate of candidates) {
    try {
      await stat(candidate);
      return candidate;
    } catch {
      /* try the next path */
    }
  }
  throw new Error(`Photoreal bill source ${name} was not found.`);
}

async function writeBillSprite(name) {
  const source = await resolveBillSource(`${name}.png`);
  const archived = path.join(root, "assets", `${name}.png`);
  if (path.resolve(source) !== path.resolve(archived)) {
    await copyFile(source, archived);
  }

  const resized = sharp(source)
    .ensureAlpha()
    .resize({
      width: BILL_WIDTH,
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3,
    })
    .sharpen({ sigma: 0.45, m1: 0.7, m2: 0.22, x1: 2, y2: 10, y3: 20 });

  const webpDest = path.join(outDir, `${name}.webp`);
  const pngDest = path.join(outDir, `${name}.png`);
  await resized.clone().webp(BILL_WEBP).toFile(webpDest);
  await resized.clone().png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(pngDest);
  const webpInfo = await stat(webpDest);
  const pngInfo = await stat(pngDest);
  const meta = await sharp(webpDest).metadata();
  return {
    name,
    width: meta.width,
    height: meta.height,
    webpBytes: webpInfo.size,
    pngBytes: pngInfo.size,
  };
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
  const bills = [];
  for (const name of ["bill-flat", "bill-curled"]) {
    bills.push(await writeBillSprite(name));
  }
  await writeIcons();

  const ogInfo = await stat(path.join(outDir, "og.jpg"));
  console.log(report.join("\n"));
  for (const bill of bills) {
    console.log(
      `${bill.name}.webp\t${(bill.webpBytes / 1024).toFixed(1)} KB\t${bill.width}x${bill.height}`,
    );
    console.log(`${bill.name}.png\t${(bill.pngBytes / 1024).toFixed(1)} KB`);
  }
  console.log(`og.jpg\t${(ogInfo.size / 1024).toFixed(1)} KB`);
  console.log(`master\t${nativeWidth}x${meta.height}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
