// Turns the poster, its close-ups and the room renders into the files the shop serves.
// Sources live next to the site in ../artwork/real, or wherever NV_ARTWORK points.  node scripts/build-pictures.mjs [job ...]
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = (file) => path.join(process.env.NV_ARTWORK ?? path.join(root, "../artwork"), "real", file);
const to = (file) => path.join(root, "public", file);
const only = process.argv.slice(2);
sharp.concurrency(4);
sharp.cache(false);
const big = (file) => sharp(from(file), { limitInputPixels: false }).removeAlpha();
const LARGE = "print/visible-large.png";
const kb = async (file) => Math.round((await stat(to(file))).size / 1024);

async function both(image, name, { avif = 56, webp = 80, full = false } = {}) {
  const chromaSubsampling = full ? "4:4:4" : "4:2:0";
  await Promise.all([
    image.clone().avif({ quality: avif, effort: 6, chromaSubsampling }).toFile(to(`images/real/${name}.avif`)),
    image.clone().webp({ quality: webp, effort: 5, smartSubsample: true }).toFile(to(`images/real/${name}.webp`)),
  ]);
  console.log(name, await kb(`images/real/${name}.avif`), "/", await kb(`images/real/${name}.webp`), "KB");
}

/** Black that thickens towards an edge, baked in so the page never has to mask a picture. */
function edges(width, height, sides) {
  const line = { top: "0 0 0 1", bottom: "0 1 0 0", left: "0 0 1 0", right: "1 0 0 0" };
  const parts = Object.entries(sides).map(([side, share]) => {
    const [x1, y1, x2, y2] = line[side].split(" ");
    const stops = Array.from({ length: 9 }, (_, i) => `<stop offset="${(i / 8) * share}" stop-opacity="${1 - (i / 8) ** 2 * (3 - i / 4)}"/>`).join("");
    return `<linearGradient id="${side}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient><rect width="100%" height="100%" fill="url(#${side})"/>`;
  });
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${parts.join("")}</svg>`);
}

const jobs = {
  async poster() {
    for (const width of [640, 800, 960, 1280, 1636, 2454]) {
      await both(big(LARGE).resize({ width, kernel: "lanczos3" }), `millionaire-loading-${width}`, { avif: width > 1300 ? 50 : 56, webp: 58, full: width < 1300 });
    }
  },
  async rooms() {
    for (const name of ["night", "office", "bedroom", "hallway"]) {
      for (const width of [800, 1400, 2400]) await both(big(`out/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 54, webp: 80 });
    }
  },
  /** Both sizes over the same sofa, wide for computers and cropped upright for phones. */
  async sofa() {
    for (const name of ["sofa-large", "sofa-small"]) {
      for (const width of [1400, 2400]) await both(big(`out/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 52, webp: 78 });
      const { width, height } = await big(`out/${name}.png`).metadata();
      const across = Math.round((1.86 / 3.4) * width);
      await both(big(`out/${name}.png`).extract({ left: Math.round((width - across) / 2), top: 0, width: across, height }).resize({ width: 1100 }), `${name}-tall`, { avif: 52, webp: 78 });
    }
  },
  /** The frame from every angle, on black. */
  async turn() {
    let total = 0;
    await mkdir(to("images/real/turn"), { recursive: true });
    for (let i = 0; i < 37; i++) {
      const name = String(i).padStart(2, "0");
      await sharp(from(`out/turn/${name}.png`)).resize({ width: 800, height: 1000 }).flatten({ background: "#000" }).webp({ quality: 78, effort: 5 }).toFile(to(`images/real/turn/${name}.webp`));
      total += await kb(`images/real/turn/${name}.webp`);
    }
    console.log("turn, all 37:", total, "KB");
  },
  /** The framed print by itself, cut out to its edges. */
  async fronts() {
    for (const [source, name, width] of [["out/turn/18.png", "front-lg", 900], ["out/turn-small/01.png", "front-sm", 640]]) {
      const cut = await sharp(from(source)).trim({ threshold: 40 }).png().toBuffer();
      await sharp(cut).flatten({ background: "#0b0b0b" }).resize({ width }).webp({ quality: 86 }).toFile(to(`images/real/${name}.webp`));
      console.log(name, await kb(`images/real/${name}.webp`), "KB");
    }
  },
  /** What Stripe and the order email show: the framed print on its wall, square. */
  async order() {
    const { width, height } = await big("out/hero-wide.png").metadata();
    await big("out/hero-wide.png").extract({ left: Math.round(width * 0.69 - height / 2), top: 0, width: height, height }).resize({ width: 1000, kernel: "lanczos3" }).jpeg({ quality: 88, mozjpeg: true }).toFile(to("images/real/order.jpg"));
    console.log("order", await kb("images/real/order.jpg"), "KB");
  },
  /** Pictures that have their own upright version for phones: the frame's corner, and the money at the end of the page. */
  async pairs() {
    for (const name of ["corner", "pile"]) {
      for (const width of [800, 1400, 2400]) await both(big(`out/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 52, webp: 78 });
      await both(big(`out/${name}-tall.png`).resize({ width: 1100, kernel: "lanczos3" }), `${name}-tall`, { avif: 50, webp: 76 });
    }
  },
  async details() {
    for (const name of ["gold", "slide", "notes", "bar"]) {
      for (const width of [900, 1800]) await both(big(`out/detail-${name}.png`).resize({ width, kernel: "lanczos3" }), `detail-${name}-${width}`, { avif: 52, webp: 78 });
    }
  },
  async wallpapers() {
    const { width, height } = await big(LARGE).metadata();
    // Phones: the clock sits on the honeycomb above the title, so the art drops down and black fills the top.
    const across = Math.round(width * 0.96);
    const down = Math.round(height * 0.96);
    const crop = await big(LARGE).extract({ left: Math.round((width - across) / 2), top: Math.round(height * 0.02), width: across, height: down }).png({ compressionLevel: 1 }).toBuffer();
    const tall = Math.round((across * 2796) / 1290);
    const art = await sharp(crop, { limitInputPixels: false }).composite([{ input: edges(across, down, { top: 0.1 }) }]).png({ compressionLevel: 1 }).toBuffer();
    const phone = await sharp(art, { limitInputPixels: false }).extend({ top: tall - down, background: "#000" }).png().toBuffer();
    await sharp(phone, { limitInputPixels: false }).resize({ width: 1290, height: 2796 }).jpeg({ quality: 88, mozjpeg: true }).toFile(to("downloads/millionaire-loading-phone.jpg"));
    // Computers: the pile, edge to edge.
    const wide = Math.round(width * 0.95);
    const deep = Math.round((wide * 9) / 16);
    await big(LARGE).extract({ left: Math.round((width - wide) / 2), top: height - deep - Math.round(height * 0.1), width: wide, height: deep }).resize({ width: 3840, height: 2160 }).jpeg({ quality: 84, mozjpeg: true }).toFile(to("downloads/millionaire-loading-computer.jpg"));
    await sharp(to("downloads/millionaire-loading-phone.jpg")).resize({ width: 600 }).webp({ quality: 82 }).toFile(to("images/real/wallpaper-phone.webp"));
    await sharp(to("downloads/millionaire-loading-computer.jpg")).resize({ width: 1400 }).webp({ quality: 80 }).toFile(to("images/real/wallpaper-computer.webp"));
    console.log("wallpapers", await kb("downloads/millionaire-loading-phone.jpg"), await kb("downloads/millionaire-loading-computer.jpg"), "KB");
  },
};

await mkdir(to("images/real"), { recursive: true });
await mkdir(to("downloads"), { recursive: true });
await Promise.all(Object.entries(jobs).filter(([name]) => !only.length || only.includes(name)).map(([, job]) => job()));
