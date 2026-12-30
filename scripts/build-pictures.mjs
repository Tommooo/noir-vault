// Turns the poster and the room renders into the files the shop serves.
// Sources live next to the site in ../artwork/stack, or wherever NV_ARTWORK points.  node scripts/build-pictures.mjs [job ...]
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = (file) => path.join(process.env.NV_ARTWORK ?? path.join(root, "../artwork"), "stack", file);
const to = (file) => path.join(root, "public", file);
const only = process.argv.slice(2);
const PAPER = "#f0ede4";
sharp.concurrency(4);
sharp.cache(false);
const open = (file) => sharp(from(file), { limitInputPixels: false }).removeAlpha();
const kb = async (file) => Math.round((await stat(to(file))).size / 1024);

async function both(image, name, { avif = 54, webp = 80, full = false } = {}) {
  const chromaSubsampling = full ? "4:4:4" : "4:2:0";
  await Promise.all([
    image.clone().avif({ quality: avif, effort: 6, chromaSubsampling }).toFile(to(`images/stack/${name}.avif`)),
    image.clone().webp({ quality: webp, effort: 5, smartSubsample: true }).toFile(to(`images/stack/${name}.webp`)),
  ]);
  console.log(name, await kb(`images/stack/${name}.avif`), "/", await kb(`images/stack/${name}.webp`), "KB");
}

const jobs = {
  async poster() {
    for (const width of [640, 800, 960, 1280, 1636, 2454]) await both(open("art-lg.png").resize({ width, kernel: "lanczos3" }), `millionaire-loading-${width}`, { avif: 60, webp: 82, full: true });
  },
  async rooms() {
    // The light strip along the ceiling only just shows, so it is trimmed off.
    const below = async (file, share) => {
      const { width, height } = await open(file).metadata();
      const top = Math.round(height * share);
      return open(file).extract({ left: 0, top, width, height: height - top });
    };
    for (const [image, name] of [[open("out/hero-wide/050.png"), "desk"], [await below("out/bed-wide/050.png", 0.02), "bed"], [open("out/corner.png"), "corner"]]) {
      for (const width of [800, 1400, 2400]) await both(image.clone().resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 68, webp: 88, full: true });
    }
    await both((await below("out/bed-tall/050.png", 0.03)).resize({ width: 1200 }), "bed-tall", { avif: 68, webp: 88, full: true });
  },
  /** Both sizes over the same sofa, wide for computers and cropped upright for phones. */
  async sofa() {
    for (const name of ["sofa-large", "sofa-small"]) {
      for (const width of [1400, 2400]) await both(open(`out/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 40, webp: 70 });
      const { width, height } = await open(`out/${name}.png`).metadata();
      const across = Math.round((1.86 / 3.4) * width);
      await both(open(`out/${name}.png`).extract({ left: Math.round((width - across) / 2), top: 0, width: across, height }).resize({ width: 1100 }), `${name}-tall`, { avif: 40, webp: 70 });
    }
  },
  /** The framed print by itself, straight on, for the wall tool and the order page. Millimetres, then scaled. */
  async fronts() {
    for (const [art, name, w, h, width] of [["art-lg.png", "front-lg", 500, 700, 900], ["art-sm.jpg", "front-sm", 210, 297, 640]]) {
      const k = width / (w + 40);
      const px = (mm) => Math.round(mm * k);
      const [W, H, f] = [width, px(h + 40), px(20)];
      const print = await open(art).resize(W - 2 * f, H - 2 * f, { fit: "fill" }).png().toBuffer();
      const frame = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="t" x2="0" y2="1"><stop stop-opacity=".34"/><stop offset="1" stop-opacity="0"/></linearGradient><linearGradient id="l"><stop stop-opacity=".2"/><stop offset="1" stop-opacity="0"/></linearGradient></defs>
        <path fill="#1b1a19" d="M0 0H${W}L${W - f} ${f}H${f}Z"/><path fill="#121110" d="M0 0L${f} ${f}V${H - f}L0 ${H}Z"/><path fill="#161514" d="M${W} 0L${W - f} ${f}V${H - f}L${W} ${H}Z"/><path fill="#0d0c0c" d="M0 ${H}L${f} ${H - f}H${W - f}L${W} ${H}Z"/>
        <rect x="${f}" y="${f}" width="${W - 2 * f}" height="${px(9)}" fill="url(#t)"/><rect x="${f}" y="${f}" width="${px(6)}" height="${H - 2 * f}" fill="url(#l)"/></svg>`;
      await sharp({ create: { width: W, height: H, channels: 3, background: "#111" } })
        .composite([{ input: print, left: f, top: f }, { input: Buffer.from(frame) }])
        .webp({ quality: 88, smartSubsample: true })
        .toFile(to(`images/stack/${name}.webp`));
      console.log(name, await kb(`images/stack/${name}.webp`), "KB");
    }
  },
  /** What shared links, Stripe and the order email show: the framed print on its wall. */
  async shared() {
    const wall = await open("out/hero-wide/050.png").toBuffer();
    await sharp(wall).extract({ left: 0, top: 165, width: 2400, height: 1260 }).resize({ width: 1200 }).jpeg({ quality: 88, mozjpeg: true }).toFile(to("images/stack/og.jpg"));
    await sharp(wall).extract({ left: 430, top: 40, width: 1540, height: 1540 }).resize({ width: 1000 }).jpeg({ quality: 88, mozjpeg: true }).toFile(to("images/stack/order.jpg"));
    console.log("shared", await kb("images/stack/og.jpg"), await kb("images/stack/order.jpg"), "KB");
  },
  /** The paper carries on past the poster's edges, so both are the poster with more room round it. */
  async wallpapers() {
    for (const [name, width, height, tall, down, small] of [["phone", 1290, 2796, 1819, 760, 600], ["computer", 3840, 2160, 2160, 0, 1400]]) {
      const art = await open("art-lg.png").resize({ height: tall }).toBuffer({ resolveWithObject: true });
      const file = `downloads/millionaire-loading-${name}.jpg`;
      const page = await sharp({ create: { width, height, channels: 3, background: PAPER } }).composite([{ input: art.data, left: Math.round((width - art.info.width) / 2), top: down }]).png().toBuffer();
      await sharp(page).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(to(file));
      await sharp(page).resize({ width: small }).webp({ quality: 84, smartSubsample: true }).toFile(to(`images/stack/wallpaper-${name}.webp`));
      console.log(file, await kb(file), "KB");
    }
  },
};

await mkdir(to("images/stack"), { recursive: true });
await mkdir(to("downloads"), { recursive: true });
await Promise.all(Object.entries(jobs).filter(([name]) => !only.length || only.includes(name)).map(([, job]) => job()));
