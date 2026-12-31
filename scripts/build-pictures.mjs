// Turns the print and the photographs of it into the files the shop serves.
// Sources live next to the site in ../artwork/franklin, or wherever NV_ARTWORK points.  node scripts/build-pictures.mjs [job ...]
import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = (file) => path.join(process.env.NV_ARTWORK ?? path.join(root, "../artwork"), "franklin", file);
const to = (file) => path.join(root, "public", file);
const pic = (file) => to(`images/franklin/${file}`);
const only = process.argv.slice(2);
sharp.concurrency(4);
sharp.cache(false);
const open = (file) => sharp(from(file), { limitInputPixels: false }).removeAlpha();
const kb = async (file) => Math.round((await stat(file)).size / 1024);

/** AVIF for nearly everyone, WebP for the rest. */
async function both(image, name, { avif = 54, webp = 80 } = {}) {
  await Promise.all([
    image.clone().avif({ quality: avif, effort: 6 }).toFile(pic(`${name}.avif`)),
    image.clone().webp({ quality: webp, effort: 5, smartSubsample: true }).toFile(pic(`${name}.webp`)),
  ]);
  console.log(name, await kb(pic(`${name}.avif`)), "/", await kb(pic(`${name}.webp`)), "KB");
}

const jobs = {
  async poster() {
    for (const width of [640, 800, 960, 1280, 1636, 2500]) await both(open("out/print-lg.png").resize({ width, kernel: "lanczos3" }), `franklin-${width}`, { avif: 44, webp: 60 });
  },
  /** What the live room is drawn from. One grey channel each. */
  async room() {
    for (const [name, quality] of [["wall-wide", 74], ["wall-tall", 74], ["print", 46], ["near", 50], ["light", 60], ["room", 60]]) {
      await both(open(`site/${name}.png`).toColourspace("b-w"), `room/${name}`, { avif: quality, webp: quality + 12 });
    }
  },
  /** The live room's first view, from ../artwork/franklin/still.cjs. */
  async stills() {
    await both(open("out/still-tall.png"), "room/still-tall", { avif: 44, webp: 66 });
    await both(open("out/still-wide.png"), "room/still-wide", { avif: 44, webp: 66 });
  },
  async photos() {
    for (const name of ["cabinet", "corner", "sofa-large", "sofa-small"]) {
      for (const width of name.startsWith("sofa") ? [1400, 2400] : [800, 1400, 2400]) await both(open(`out/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 58, webp: 82 });
    }
    await both(open("out/cabinet-tall.png"), "cabinet-tall", { avif: 58, webp: 82 });
    // The middle of the sofa pictures, upright, for phones.
    for (const name of ["sofa-large", "sofa-small"]) await both(open(`out/${name}.png`).extract({ left: 544, top: 0, width: 1312, height: 1659 }).resize({ width: 1100 }), `${name}-tall`, { avif: 58, webp: 82 });
  },
  /** The framed print by itself, straight on, for the wall tool and the order page. Millimetres, then scaled. */
  async fronts() {
    for (const [crop, name, w, h, width] of [[0, "front-lg", 500, 700, 900], [30, "front-sm", 210, 297, 640]]) {
      const k = width / (w + 40);
      const px = (mm) => Math.round(mm * k);
      const [W, H, f] = [width, px(h + 40), px(20)];
      const print = await open("out/print-lg.png").extract({ left: crop, top: 0, width: 5906 - 2 * crop, height: 8268 }).resize(W - 2 * f, H - 2 * f, { fit: "fill" }).png().toBuffer();
      const frame = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="t" x2="0" y2="1"><stop stop-opacity=".34"/><stop offset="1" stop-opacity="0"/></linearGradient><linearGradient id="l"><stop stop-opacity=".2"/><stop offset="1" stop-opacity="0"/></linearGradient></defs>
        <path fill="#1b1a19" d="M0 0H${W}L${W - f} ${f}H${f}Z"/><path fill="#121110" d="M0 0L${f} ${f}V${H - f}L0 ${H}Z"/><path fill="#161514" d="M${W} 0L${W - f} ${f}V${H - f}L${W} ${H}Z"/><path fill="#0d0c0c" d="M0 ${H}L${f} ${H - f}H${W - f}L${W} ${H}Z"/>
        <rect x="${f}" y="${f}" width="${W - 2 * f}" height="${px(9)}" fill="url(#t)"/><rect x="${f}" y="${f}" width="${px(6)}" height="${H - 2 * f}" fill="url(#l)"/></svg>`;
      await sharp({ create: { width: W, height: H, channels: 3, background: "#111" } })
        .composite([{ input: print, left: f, top: f }, { input: Buffer.from(frame) }])
        .webp({ quality: 88, smartSubsample: true })
        .toFile(pic(`${name}.webp`));
      console.log(name, await kb(pic(`${name}.webp`)), "KB");
    }
  },
  /** What shared links, Stripe and the order email show: the framed print on its wall. */
  async shared() {
    await open("out/og.png").resize({ width: 1200 }).jpeg({ quality: 88, mozjpeg: true }).toFile(pic("og.jpg"));
    await open("out/order.png").resize({ width: 1000 }).jpeg({ quality: 88, mozjpeg: true }).toFile(pic("order.jpg"));
    for (const copy of ["public/og.jpg", "src/app/opengraph-image.jpg", "src/app/twitter-image.jpg"]) await copyFile(pic("og.jpg"), path.join(root, copy));
    console.log("shared", await kb(pic("og.jpg")), await kb(pic("order.jpg")), "KB");
  },
  /** The computer gets the print on its wall. The phone gets the print alone, low enough to leave the clock on plain black. */
  async wallpapers() {
    const [W, H] = [1290, 2796];
    const fade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><linearGradient id="g" x2="0" y2="1"><stop offset=".25"/><stop offset=".4" stop-opacity="0"/></linearGradient><rect width="${W}" height="${H}" fill="url(#g)"/></svg>`);
    const art = await open("out/print-lg.png").resize({ width: 1500 }).extract({ left: 80, top: 0, width: W, height: 2100 }).png().toBuffer();
    const phone = await sharp({ create: { width: W, height: H, channels: 3, background: "#050505" } }).composite([{ input: art, left: 0, top: H - 2100 }, { input: fade }]).png().toBuffer();
    for (const [name, small, page] of [["phone", 600, phone], ["computer", 1400, await open("out/computer.png").png().toBuffer()]]) {
      const out = to(`downloads/franklin-${name}.jpg`);
      await sharp(page).jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(out);
      await sharp(page).resize({ width: small }).webp({ quality: 80, smartSubsample: true }).toFile(pic(`wallpaper-${name}.webp`));
      console.log(out, await kb(out), "KB");
    }
  },
};

await mkdir(pic("room"), { recursive: true });
await mkdir(to("downloads"), { recursive: true });
await Promise.all(Object.entries(jobs).filter(([name]) => !only.length || only.includes(name)).map(([, job]) => job()));
