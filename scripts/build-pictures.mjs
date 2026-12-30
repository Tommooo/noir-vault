// Turns the poster, its close-ups and the room renders into the files the shop serves.
// Sources live next to the site in ../artwork/ml, or wherever NV_ARTWORK points.  node scripts/build-pictures.mjs [job ...]
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = (file) => path.join(process.env.NV_ARTWORK ?? path.join(root, "../artwork"), "ml", file);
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
    image.clone().avif({ quality: avif, effort: 6, chromaSubsampling }).toFile(to(`images/ml/${name}.avif`)),
    image.clone().webp({ quality: webp, effort: 5, smartSubsample: true }).toFile(to(`images/ml/${name}.webp`)),
  ]);
  console.log(name, await kb(`images/ml/${name}.avif`), "/", await kb(`images/ml/${name}.webp`), "KB");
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

/** The print hanging on the concrete wall. The render has the frame; this lays the real artwork in it. */
async function hung(extract, width) {
  const metre = 4200 / 3.4;
  const [w, h] = [Math.round(0.5 * metre), Math.round(0.7 * metre)];
  const art = await big(LARGE).resize({ width: w, height: h, fit: "fill", kernel: "lanczos3" }).png().toBuffer();
  const scene = await big("rooms/wall.png").composite([{ input: art, left: Math.round(2100 - w / 2), top: Math.round(1297 - h / 2) }]).png().toBuffer();
  return sharp(scene).extract(extract).resize({ width, kernel: "lanczos3" });
}

const jobs = {
  async poster() {
    for (const width of [640, 800, 960, 1280, 1636, 2454]) {
      await both(big(LARGE).resize({ width, kernel: "lanczos3" }), `millionaire-loading-${width}`, { avif: width > 1300 ? 50 : 56, webp: 58, full: width < 1300 });
    }
  },
  async wall() {
    const plate = await big("rooms/wall.png").composite([{ input: edges(4200, 2594, { bottom: 0.14, left: 0.1, right: 0.1 }) }]).png().toBuffer();
    for (const width of [1600, 2800]) await both(sharp(plate).resize({ width }), `wall-${width}`, { avif: 48, webp: 74 });
    // Phones: the middle 1.2 m.
    const across = Math.round((1.2 / 3.4) * 4200);
    await both(sharp(plate).extract({ left: Math.round((4200 - across) / 2), top: 0, width: across, height: 2594 }).resize({ width: 1000 }), "wall-tall", { avif: 42, webp: 70 });
  },
  async zoom() {
    for (const name of ["wide-1", "wide-2", "tall-1", "tall-2"]) await both(big(`print/zoom-${name}.png`), `zoom-${name}`, { avif: 50, webp: 80 });
    // Stills for visitors who have asked for less movement.
    const { width, height } = await big(LARGE).metadata();
    await both(big(LARGE).extract({ left: 0, top: Math.round(height * 0.02), width, height: Math.round(width * 0.62) }).resize({ width: 1400 }), "still-shelf");
  },
  async rooms() {
    for (const name of ["night", "office", "bedroom", "hallway", "corner"]) {
      for (const width of [800, 1400, 2400]) await both(big(`rooms/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 54, webp: 80 });
    }
  },
  /** Both sizes over the same sofa, wide for computers and cropped upright for phones. */
  async sofa() {
    for (const name of ["sofa-large", "sofa-small"]) {
      for (const width of [1400, 2400]) await both(big(`rooms/${name}.png`).resize({ width, kernel: "lanczos3" }), `${name}-${width}`, { avif: 52, webp: 78 });
      const { width, height } = await big(`rooms/${name}.png`).metadata();
      const across = Math.round((1.86 / 3.4) * width);
      await both(big(`rooms/${name}.png`).extract({ left: Math.round((width - across) / 2), top: 0, width: across, height }).resize({ width: 1100 }), `${name}-tall`, { avif: 52, webp: 78 });
    }
  },
  /** The frame from every angle, on black. */
  async turn() {
    let total = 0;
    await mkdir(to("images/ml/turn"), { recursive: true });
    for (let i = 0; i < 37; i++) {
      const name = String(i).padStart(2, "0");
      await sharp(from(`turn/${name}.png`)).resize({ width: 800, height: 1000 }).flatten({ background: "#000" }).webp({ quality: 78, effort: 5 }).toFile(to(`images/ml/turn/${name}.webp`));
      total += await kb(`images/ml/turn/${name}.webp`);
    }
    console.log("turn, all 37:", total, "KB");
  },
  /** The framed print by itself, cut out to its edges. */
  async fronts() {
    for (const [source, name, width] of [["turn/18.png", "front-lg", 900], ["turn-small/01.png", "front-sm", 640]]) {
      const cut = await sharp(from(source)).trim({ threshold: 40 }).png().toBuffer();
      await sharp(cut).flatten({ background: "#0b0b0b" }).resize({ width }).webp({ quality: 86 }).toFile(to(`images/ml/${name}.webp`));
      console.log(name, await kb(`images/ml/${name}.webp`), "KB");
    }
  },
  /** What Stripe and the order email show: the framed print, square. */
  async order() {
    const side = Math.round(1.02 * (4200 / 3.4));
    const image = await hung({ left: Math.round(2100 - side / 2), top: Math.round(1297 - side / 2), width: side, height: side }, 1000);
    await image.jpeg({ quality: 86, mozjpeg: true }).toFile(to("images/ml/order.jpg"));
    console.log("order", await kb("images/ml/order.jpg"), "KB");
  },
  /** The money by itself, rising out of black, for the end of the page. */
  async pile() {
    const { width, height } = await big(LARGE).metadata();
    const box = { left: Math.round(width * 0.03), top: Math.round(height * 0.52), width: Math.round(width * 0.94), height: Math.round(height * 0.42) };
    const cut = await big(LARGE).extract(box).png({ compressionLevel: 1 }).toBuffer();
    const faded = await sharp(cut, { limitInputPixels: false }).composite([{ input: edges(box.width, box.height, { top: 0.62, bottom: 0.2 }) }]).png({ compressionLevel: 1 }).toBuffer();
    for (const size of [800, 1400, 2400]) await both(sharp(faded, { limitInputPixels: false }).resize({ width: size, kernel: "lanczos3" }), `pile-${size}`, { avif: 48, webp: 76 });
  },
  /** The printed bar with nothing in it, to lay over the real one while the page "loads" it. */
  async bar() {
    const [x, y, w, h] = [0.15, 0.108, 0.7, 0.062];
    const { width: W, height: H } = await big(LARGE).metadata();
    const box = { left: Math.round(x * W), top: Math.round(y * H), width: Math.round(w * W), height: Math.round(h * H) };
    const raw = (image) => image.resize({ width: 1400, height: 176, fit: "fill" }).raw().toBuffer();
    const part = { left: Math.round(x * 2000), top: Math.round(y * 2820), width: Math.round(w * 2000), height: Math.round(h * 2820) };
    const [real, full, empty] = await Promise.all([raw(big(LARGE).extract(box)), raw(big("bar63.png").extract(part)), raw(big("bar0.png").extract(part))]);
    const out = Buffer.alloc(real.length);
    for (let i = 0; i < real.length; i++) out[i] = Math.max(0, Math.min(255, real[i] + empty[i] - full[i]));
    await both(sharp(out, { raw: { width: 1400, height: 176, channels: 3 } }).resize({ width: 900 }), "bar-empty", { avif: 60, webp: 84, full: true });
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
    await sharp(to("downloads/millionaire-loading-phone.jpg")).resize({ width: 600 }).webp({ quality: 82 }).toFile(to("images/ml/wallpaper-phone.webp"));
    await sharp(to("downloads/millionaire-loading-computer.jpg")).resize({ width: 1400 }).webp({ quality: 80 }).toFile(to("images/ml/wallpaper-computer.webp"));
    console.log("wallpapers", await kb("downloads/millionaire-loading-phone.jpg"), await kb("downloads/millionaire-loading-computer.jpg"), "KB");
  },
  /** Banknote line work for the details section: a woven border that repeats cleanly, and a rosette. */
  async ornament() {
    const ink = "#153b2c";
    const paper = "#dfe3d6";
    const [corner, run, period] = [92, 240, 60];
    const wave = (half, phase, sign) =>
      Array.from({ length: run / 4 + 1 }, (_, i) => `${i ? "L" : "M"}${i * 4} ${(sign * half * Math.sin((i * 4 * 2 * Math.PI) / period + phase)).toFixed(1)}`).join("");
    const weave = Array.from({ length: 4 }, (_, k) => [1, -1].map((s) => `<path d="${wave(25, (k * Math.PI) / 4, s)}"/>`).join("")).join("");
    const strip = `<g id="s"><path fill="${ink}" d="M0-34h${run}v68H0z"/><g fill="none" stroke="${paper}" stroke-width="1.5">${weave}</g><path fill="${ink}" d="M0-42h${run}v3H0zM0 39h${run}v3H0z"/></g>`;
    const mid = corner / 2;
    const side = corner * 2 + run;
    const petals = (n, rx, ry) => Array.from({ length: n }, (_, i) => `<ellipse rx="${rx}" ry="${ry}" transform="rotate(${(180 / n) * i})"/>`).join("");
    const boss = `<g id="c"><path fill="${ink}" d="M-42-42h84v84h-84z"/><g fill="none" stroke="${paper}" stroke-width="1.3"><path d="M-36-36h72v72h-72z"/>${petals(9, 31, 12)}</g></g>`;
    const place = (id, x, y, turn = 0) => `<use href="#${id}" transform="translate(${x} ${y}) rotate(${turn})"/>`;
    const border = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}"><defs>${strip}${boss}</defs>${place("s", corner, mid)}${place("s", corner, side - mid)}${place("s", mid, corner, 90)}${place("s", side - mid, corner, 90)}${[mid, side - mid].flatMap((x) => [mid, side - mid].map((y) => place("c", x, y))).join("")}</svg>`;
    await writeFile(to("images/ml/bill-border.svg"), border);
    const rosette = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -200 400 400" fill="none" stroke="#1f6b4c" stroke-width="1.1">${petals(30, 196, 74)}${petals(18, 118, 40)}${petals(12, 58, 22)}</svg>`;
    await writeFile(to("images/ml/rosette.svg"), rosette);
    console.log("ornament", border.length, rosette.length, "bytes");
  },
};

await mkdir(to("images/ml"), { recursive: true });
await mkdir(to("downloads"), { recursive: true });
await Promise.all(Object.entries(jobs).filter(([name]) => !only.length || only.includes(name)).map(([, job]) => job()));
