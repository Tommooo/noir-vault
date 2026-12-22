import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = process.env.NV_PRINT_CROPS || "/cursor/stores/bot/noir-vault-v4/print-crops";
const outDir = path.join(root, "public/images/v4");
const widths = [320, 640, 960, 1400];

const plates = [
  { source: "01-toronto-dominion-fog.jpg", slug: "fog-study-toronto-dominion" },
  { source: "02-schamberg-rooftops.jpg", slug: "rooftop-geometry" },
  { source: "03-delamotte-crystal-palace-upper-gallery.jpg", slug: "crystal-palace-upper-gallery" },
  { source: "04-teynard-karnak-colonnade.jpg", slug: "karnak-colonnade" },
  { source: "05-le-gray-mediterranean-agde.jpg", slug: "mediterranean-horizon-mount-agde" },
  { source: "06-watkins-el-capitan.jpg", slug: "el-capitan" },
];

function versioned(slug, width, ext) {
  return `${slug}-v4-${width}.${ext}`;
}

async function archivalMaster(file) {
  return sharp(file)
    .rotate()
    .grayscale()
    .normalize({ lower: 1, upper: 99 })
    .linear(1.08, -10)
    .gamma(1.04)
    .modulate({ brightness: 1.01 })
    .toBuffer();
}

async function writeVariant(pipeline, dest, format) {
  const image = pipeline.clone();
  if (format === "avif") {
    await image.avif({ quality: 48, effort: 5, chromaSubsampling: "4:2:0" }).toFile(dest);
  } else {
    await image.webp({ quality: 70, effort: 5 }).toFile(dest);
  }
  const info = await stat(dest);
  return info.size;
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const report = [];

  for (const plate of plates) {
    const input = path.join(sourceDir, plate.source);
    const master = await archivalMaster(input);
    const meta = await sharp(master).metadata();
    const nativeWidth = meta.width ?? 1400;
    const nativeHeight = meta.height ?? 1400;

    for (const width of widths) {
      const target = Math.min(width, nativeWidth);
      const resized = sharp(master).resize({
        width: target,
        withoutEnlargement: true,
        kernel: sharp.kernel.lanczos3,
      });
      for (const format of ["avif", "webp"]) {
        const filename = versioned(plate.slug, width, format);
        const bytes = await writeVariant(resized, path.join(outDir, filename), format);
        report.push({ filename, bytes, width: target });
      }
    }

    const detailBuf = await sharp(master)
      .resize({ width: Math.min(960, nativeWidth), withoutEnlargement: true })
      .toBuffer();
    const detailMeta = await sharp(detailBuf).metadata();
    const detailW = detailMeta.width ?? 960;
    const detailH = detailMeta.height ?? 960;
    const crop = Math.max(64, Math.round(Math.min(detailW, detailH) * 0.42));
    const left = Math.max(0, Math.min(detailW - crop, Math.round((detailW - crop) * 0.5)));
    const top = Math.max(0, Math.min(detailH - crop, Math.round((detailH - crop) * 0.38)));
    const detailPipe = sharp(detailBuf).extract({ left, top, width: crop, height: crop });
    for (const format of ["avif", "webp"]) {
      const filename = `${plate.slug}-v4-detail.${format}`;
      const bytes = await writeVariant(detailPipe, path.join(outDir, filename), format);
      report.push({ filename, bytes, width: crop });
    }

    report.push({
      filename: `${plate.slug} master`,
      bytes: 0,
      width: nativeWidth,
      height: nativeHeight,
    });
  }

  const hero = await archivalMaster(path.join(sourceDir, plates[0].source));
  const ogPhoto = await sharp(hero)
    .resize({ width: 560, height: 630, fit: "cover", position: "centre" })
    .jpeg({ quality: 82 })
    .toBuffer();

  const og = await sharp({
    create: {
      width: 1200,
      height: 630,
      channels: 3,
      background: "#f7f6f3",
    },
  })
    .composite([
      { input: ogPhoto, left: 640, top: 0 },
      {
        input: Buffer.from(`
          <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
            <rect x="640" y="0" width="18" height="630" fill="#f7f6f3"/>
            <text x="72" y="250" font-family="Georgia, Times New Roman, serif" font-size="64" fill="#111111">Noir Vault</text>
            <text x="72" y="310" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="#5c5c5c">Framed photographic prints, made in the UK</text>
            <text x="72" y="360" font-family="Helvetica, Arial, sans-serif" font-size="18" fill="#111111">From £89</text>
          </svg>
        `),
        left: 0,
        top: 0,
      },
    ])
    .jpeg({ quality: 84 })
    .toFile(path.join(root, "public/og.jpg"));

  await sharp(path.join(root, "public/og.jpg")).toFile(path.join(root, "src/app/opengraph-image.jpg"));
  await sharp(path.join(root, "public/og.jpg")).toFile(path.join(root, "src/app/twitter-image.jpg"));

  const summary = report
    .filter((row) => row.bytes)
    .map((row) => `${row.filename}\t${(row.bytes / 1024).toFixed(1)} KB`)
    .join("\n");
  await writeFile(path.join(outDir, "BUILD.txt"), `${summary}\n`);
  console.log(summary);
  console.log(`og.jpg ${(og.size / 1024).toFixed(1)} KB`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
