import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source =
  process.env.NV_PRINT_SOURCE || "/cursor/stores/bot/noir-vault-v5/millionaire-loading-exact.jpg";
const outDir = path.join(root, "public/images/v5");
const widths = [320, 640, 960, 1400];

// The exact artwork already has a black outer lip. Crop it so the LED
// perimeter sits flush against the CSS 20 mm frame with no double border.
const CROP = { left: 23, top: 24, width: 818, height: 1106 };

async function writeVariant(pipeline, dest, format) {
  const image = pipeline.clone();
  if (format === "avif") {
    await image.avif({ quality: 54, effort: 5, chromaSubsampling: "4:2:0" }).toFile(dest);
  } else {
    await image.webp({ quality: 76, effort: 5 }).toFile(dest);
  }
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

  const shadow = await sharp({
    create: {
      width: frameW + 56,
      height: frameH + 56,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: await sharp({
          create: {
            width: frameW,
            height: frameH,
            channels: 4,
            background: { r: 0, g: 0, b: 0, alpha: 0.62 },
          },
        })
          .blur(20)
          .png()
          .toBuffer(),
        left: 20,
        top: 26,
      },
    ])
    .png()
    .toBuffer();

  const left = 1200 - frameW - 80;
  const top = Math.round((630 - frameH) / 2);

  return sharp({
    create: {
      width: 1200,
      height: 630,
      channels: 3,
      background: "#09090b",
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
                <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect width="1200" height="630" fill="#09090b"/>
            <rect width="1200" height="630" fill="url(#spot)"/>
            <text x="72" y="248" font-family="Georgia, Times New Roman, serif" font-size="26" letter-spacing="7" fill="#a1a1aa">NOIR VAULT</text>
            <text x="72" y="318" font-family="Georgia, Times New Roman, serif" font-size="50" fill="#f5f5f4">Millionaire Loading</text>
            <text x="72" y="368" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="#a1a1aa">Framed archival print · 20mm matte black wood</text>
            <text x="72" y="418" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="#c8a96e">From £89</text>
          </svg>
        `),
        left: 0,
        top: 0,
      },
      { input: shadow, left: left - 20, top: top - 18 },
      { input: framed, left, top },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

async function writeBillSprites(masterPath) {
  async function sprite(extract, dest, radius = 10) {
    const buf = await sharp(masterPath)
      .extract(extract)
      .resize({ width: 420, kernel: sharp.kernel.lanczos3 })
      .ensureAlpha()
      .png()
      .toBuffer();
    const meta = await sharp(buf).metadata();
    const w = meta.width ?? 420;
    const h = meta.height ?? 240;
    const mask = Buffer.from(
      `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
    );
    await sharp(buf).composite([{ input: mask, blend: "dest-in" }]).webp({ quality: 82, alphaQuality: 90 }).toFile(dest);
  }

  await sprite({ left: 64, top: 300, width: 138, height: 74 }, path.join(outDir, "bill-100-stack.webp"), 8);
  await sprite({ left: 64, top: 300, width: 72, height: 74 }, path.join(outDir, "bill-100-face.webp"), 8);
  await sprite({ left: 300, top: 792, width: 148, height: 86 }, path.join(outDir, "bill-100-pile.webp"), 10);
}

async function writeIcons() {
  const icon = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
      <rect width="32" height="32" fill="#09090b"/>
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
  const master = await sharp(source).rotate().extract(CROP).toBuffer();
  const masterPath = path.join(outDir, ".master.jpg");
  await sharp(master).jpeg({ quality: 92 }).toFile(masterPath);
  const meta = await sharp(master).metadata();
  const nativeWidth = meta.width ?? CROP.width;
  const report = [];

  for (const width of widths) {
    const target = Math.min(width, nativeWidth);
    const resized = sharp(master).resize({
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
  await writeBillSprites(masterPath);
  await writeIcons();
  const { unlink } = await import("node:fs/promises");
  await unlink(masterPath).catch(() => {});

  const ogInfo = await stat(path.join(outDir, "og.jpg"));
  console.log(report.join("\n"));
  console.log(`og.jpg\t${(ogInfo.size / 1024).toFixed(1)} KB`);
  console.log(`crop\t${meta.width}x${meta.height}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
