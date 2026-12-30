// Turns the artwork and photo renders into the files the site serves.
// Sources live next to the site in ../artwork, or wherever NV_ARTWORK points.
import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = process.env.NV_ARTWORK ?? path.join(root, "../artwork");
const to = path.join(root, "public/images/liquid");
sharp.concurrency(4);

/** The page's own background, so the plaster melts into it. */
const PAPER = "#f0efec";

/** Fades the edges of a photo into a flat colour. Doing it here costs a phone nothing; a CSS mask costs it frames. */
async function faded(image, { colour, ...edges }) {
  const { data, info } = await image.png().toBuffer({ resolveWithObject: true });
  const line = { top: "0 0 0 1", bottom: "0 1 0 0", left: "0 0 1 0", right: "1 0 0 0" };
  const parts = Object.entries(edges).map(([edge, share]) => {
    const [x1, y1, x2, y2] = line[edge].split(" ");
    const stops = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      return `<stop offset="${t * share}" stop-color="${colour}" stop-opacity="${1 - t * t * (3 - 2 * t)}"/>`;
    }).join("");
    return `<linearGradient id="${edge}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient><rect width="100%" height="100%" fill="url(#${edge})"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}">${parts.join("")}</svg>`;
  return sharp(data).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
}

async function write(source, name, widths, { avif = 60, webp = 84, crop, fade } = {}) {
  const { width: full } = await sharp(source).metadata();
  for (const width of widths) {
    let image = sharp(source).removeAlpha();
    if (crop) image = image.extract(crop);
    image = image.resize({ width: Math.min(width, crop?.width ?? full), kernel: "lanczos3" });
    if (fade) image = sharp(await faded(image, fade)).removeAlpha();
    await image.clone().avif({ quality: avif, effort: 5, chromaSubsampling: "4:4:4" }).toFile(path.join(to, `${name}-${width}.avif`));
    await image.clone().webp({ quality: webp, effort: 5, smartSubsample: true }).toFile(path.join(to, `${name}-${width}.webp`));
    const sizes = await Promise.all(["avif", "webp"].map(async (f) => Math.round((await stat(path.join(to, `${name}-${width}.${f}`))).size / 1024)));
    console.log(`${name}-${width}\t${sizes.join(" / ")} KB`);
  }
}

await mkdir(to, { recursive: true });
await Promise.all([
  write(path.join(from, "web/art-50x70.png"), "liquid-assets", [640, 960, 1280, 1636, 2454], { avif: 66, webp: 90 }),
  ...["room", "night"].map((name) => write(path.join(from, `layers/${name}.png`), name, [800, 1400, 2400])),
  ...["framed-lg", "framed-sm"].map((name) => write(path.join(from, `layers/${name}.png`), name, [400, 800, 1400], { avif: 66, webp: 88 })),
  write(path.join(from, "layers/stamp.png"), "stamp", [800, 1400, 2400], { fade: { colour: PAPER, top: 0.08, left: 0.16 } }),
  write(path.join(from, "layers/corner.png"), "corner", [800, 1400, 2400], { fade: { colour: PAPER, bottom: 0.1, right: 0.16 } }),
  write(path.join(from, "web/art-50x70.png"), "pour", [800, 1400, 2400], {
    avif: 64,
    webp: 88,
    fade: { colour: "#000", top: 0.04, left: 0.08, right: 0.08, bottom: 0.08 },
  }),
  sharp(path.join(from, "layers/room-tall.png")).avif({ quality: 60, effort: 5 }).toFile(path.join(to, "room-tall.avif")),
  sharp(path.join(from, "layers/room-tall.png")).webp({ quality: 84 }).toFile(path.join(to, "room-tall.webp")),
  ...["wall-wide", "wall-tall", "sofa", "frame-lg", "frame-sm"].map((name) =>
    copyFile(path.join(from, `web/room/${name}.webp`), path.join(to, `${name}.webp`)),
  ),
  // What Stripe shows beside the order: the framed print, square.
  sharp(path.join(from, "layers/framed-lg.png"))
    .removeAlpha()
    .resize({ width: 1000, height: 1000, fit: "contain", background: PAPER })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(to, "order.jpg")),
  copyFile(path.join(from, "web/stamp.webp"), path.join(to, "emboss.webp")),
]);
