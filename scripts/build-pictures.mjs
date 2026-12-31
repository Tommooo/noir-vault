// Turns the poster and the room renders into the files the shop serves.
// Sources live next to the site in ../artwork/nice, or wherever NV_ARTWORK points.  node scripts/build-pictures.mjs [job ...]
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = (file) => path.join(process.env.NV_ARTWORK ?? path.join(root, "../artwork"), "nice", file);
const to = (file) => path.join(root, "public", file);
const only = process.argv.slice(2);
sharp.concurrency(4);
sharp.cache(false);
const open = (file) => sharp(from(file), { limitInputPixels: false }).removeAlpha();
const kb = async (file) => Math.round((await stat(to(file))).size / 1024);

async function both(image, name, { avif = 54, webp = 80, full = false } = {}) {
  const chromaSubsampling = full ? "4:4:4" : "4:2:0";
  await Promise.all([
    image.clone().avif({ quality: avif, effort: 6, chromaSubsampling }).toFile(to(`images/print/${name}.avif`)),
    image.clone().webp({ quality: webp, effort: 5, smartSubsample: true }).toFile(to(`images/print/${name}.webp`)),
  ]);
  console.log(name, await kb(`images/print/${name}.avif`), "/", await kb(`images/print/${name}.webp`), "KB");
}

const jobs = {
  async poster() {
    for (const width of [640, 800, 960, 1280, 1636, 2500]) await both(open("art-lg.jpg").resize({ width, kernel: "lanczos3" }), `nice-try-${width}`, { avif: 44, webp: 60 });
  },
  async rooms() {
    // The renders after ../artwork/nice/grade_rooms.py has pulled them into black and bone.
    for (const name of ["desk-noir", "corner-noir"]) {
      for (const width of [800, 1400, 2400]) await both(open(`out/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 62, webp: 84, full: true });
    }
    await both(open("out/desk-noir.png").extract({ left: 1010, top: 0, width: 1280, height: 1600 }).resize({ width: 1200 }), "desk-noir-tall", { avif: 62, webp: 84, full: true });
  },
  /** The wall the live glass shrinks into. src/lib/glass/wall.ts says where the print hangs in each. */
  async wall() {
    for (const width of [1440, 2880]) await both(open("out/wall-wide-noir.png").resize({ width, kernel: "lanczos3" }), `wall-${width}`, { avif: 56, webp: 80, full: true });
    await both(open("out/wall-tall-noir.png"), "wall-tall", { avif: 50, webp: 78, full: true });
  },
  /** What the live glass is drawn from: the engraving, the lettering, and the broken pane under four lights. */
  async glass() {
    const names = ["light0", "light1", "light2", "light3", "through"];
    const grey = (name, quality) => Promise.all([
      open(`site/${name}.png`).toColourspace("b-w").avif({ quality, effort: 6 }).toFile(to(`images/print/glass/${name}.avif`)),
      // For phones that cannot open AVIF.
      open(`site/${name}.png`).toColourspace("b-w").webp({ quality: quality + 14, effort: 6 }).toFile(to(`images/print/glass/${name}.webp`)),
    ]);
    await Promise.all([grey("sheet", 46), grey("sheet-tall", 46), grey("words", 60), ...names.map((name) => grey(`wide-${name}`, 50)), ...[...names, "metal"].map((name) => grey(`near-${name}`, 50))]);
    await open("site/tilt.png").webp({ lossless: true, effort: 6 }).toFile(to("images/print/glass/tilt.webp"));
  },
  /** Both sizes over the same sofa, wide for computers and cropped upright for phones. */
  async sofa() {
    for (const name of ["sofa-large-noir", "sofa-small-noir"]) {
      for (const width of [1400, 2400]) await both(open(`out/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 60, webp: 82, full: true });
      const { width, height } = await open(`out/${name}.png`).metadata();
      const across = Math.round((1.586 / 2.9) * width);
      await both(open(`out/${name}.png`).extract({ left: Math.round((width - across) / 2), top: 0, width: across, height }).resize({ width: 1100 }), `${name}-tall`, { avif: 60, webp: 82, full: true });
    }
  },
  /** The framed print by itself, straight on, for the wall tool and the order page. Millimetres, then scaled. */
  async fronts() {
    for (const [art, name, w, h, width] of [["art-lg.jpg", "front-lg", 500, 700, 900], ["art-sm.jpg", "front-sm", 210, 297, 640]]) {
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
        .toFile(to(`images/print/${name}.webp`));
      console.log(name, await kb(`images/print/${name}.webp`), "KB");
    }
  },
  /** Stills of the live glass, before and after the shot. They show first, and stay where it cannot be drawn. */
  async stills() {
    for (const [file, name] of [["s-0", "whole"], ["s-1", "shot"]]) {
      await both(open(`out/live/${file}.png`).resize({ width: 1900, kernel: "lanczos3" }), name, { avif: 38, webp: 58 });
      // Phones only ever see from .35 left of the poster to .40 right of it.
      await both(open(`out/live/${file}.png`).extract({ left: 672, top: 0, width: 1680, height: 1440 }).resize({ width: 1180, kernel: "lanczos3" }), `${name}-tall`, { avif: 35, webp: 55 });
    }
  },
  /** What shared links, Stripe and the order email show: the framed print on its wall. */
  async shared() {
    const wall = await open("out/wall-wide-noir.png").toBuffer();
    await sharp(wall).extract({ left: 872, top: 90, width: 2000, height: 1050 }).resize({ width: 1200, height: 630, fit: "fill" }).jpeg({ quality: 88, mozjpeg: true }).toFile(to("images/print/og.jpg"));
    await sharp(wall).extract({ left: 1332, top: 82, width: 1080, height: 1080 }).resize({ width: 1000 }).jpeg({ quality: 88, mozjpeg: true }).toFile(to("images/print/order.jpg"));
    console.log("shared", await kb("images/print/og.jpg"), await kb("images/print/order.jpg"), "KB");
  },
  /** Drawn at the screen's own shape, so the engraving carries on past the poster's edges. */
  async wallpapers() {
    for (const [name, small, file] of [["phone", 600, "s-3"], ["computer", 1400, "s-2"]]) {
      const out = `downloads/nice-try-${name}.jpg`;
      // The phone's clock sits at the top, so the picture comes up out of black there.
      const fade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1290" height="2796"><linearGradient id="g" x2="0" y2="1"><stop/><stop offset=".245"/><stop offset=".275" stop-opacity=".6"/><stop offset=".31" stop-opacity=".22"/><stop offset=".36" stop-opacity="0"/></linearGradient><rect width="1290" height="2796" fill="url(#g)"/></svg>`);
      const page = await open(`out/live/${file}.png`).composite(name === "phone" ? [{ input: fade }] : []).png().toBuffer();
      await sharp(page).jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(to(out));
      await sharp(page).resize({ width: small }).webp({ quality: 80, smartSubsample: true }).toFile(to(`images/print/wallpaper-${name}.webp`));
      console.log(out, await kb(out), "KB");
    }
  },
};

await mkdir(to("images/print/glass"), { recursive: true });
await mkdir(to("downloads"), { recursive: true });
await Promise.all(Object.entries(jobs).filter(([name]) => !only.length || only.includes(name)).map(([, job]) => job()));
