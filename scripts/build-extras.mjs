// The pictures behind the guides, the wall page, the turning frame and the free wallpapers.
// Kept apart from build-images.mjs so changing one never means waiting for the other.
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = (file) => path.join(process.env.NV_ARTWORK ?? path.join(root, "../artwork"), file);
const to = (file) => path.join(root, "public", file);
const only = process.argv[2];
sharp.concurrency(4);
sharp.cache(false);
const PAPER = "#f0efec";
const MASTER = from("print/liquid-assets-master.png");
const saved = async (file) => console.log(file, Math.round((await stat(to(file))).size / 1024), "KB");

const jobs = {
  async rooms() {
    for (const name of ["bedroom", "hallway", "office"]) {
      for (const width of [800, 1400, 2400]) {
        const image = sharp(from(`layers/${name}.png`)).removeAlpha().resize({ width, kernel: "lanczos3" });
        await image.clone().avif({ quality: 60, effort: 5 }).toFile(to(`images/liquid/${name}-${width}.avif`));
        await image.clone().webp({ quality: 82, effort: 5 }).toFile(to(`images/liquid/${name}-${width}.webp`));
      }
      await saved(`images/liquid/${name}-1400.avif`);
    }
  },
  /** The frame from every angle, on the page's own colour. */
  async turn() {
    let total = 0;
    for (let i = 0; i < 37; i++) {
      const file = `images/turn/${String(i).padStart(2, "0")}.webp`;
      await sharp(from(`work/turn/${String(i).padStart(2, "0")}.png`))
        .resize({ width: 800, height: 1000 })
        .flatten({ background: PAPER })
        .webp({ quality: 80, effort: 5 })
        .toFile(to(file));
      total += (await stat(to(file))).size;
    }
    console.log("turn, all 37:", Math.round(total / 1024), "KB");
  },
  /** The framed print by itself, cut out to its edges. */
  async fronts() {
    for (const [source, name, width] of [["work/turn/18.png", "front-lg", 900], ["work/front-small/01.png", "front-sm", 640]]) {
      const cut = await sharp(from(source)).trim({ threshold: 40 }).png().toBuffer();
      await sharp(cut).flatten({ background: "#0b0b0b" }).resize({ width }).webp({ quality: 88 }).toFile(to(`images/liquid/${name}.webp`));
      await saved(`images/liquid/${name}.webp`);
    }
  },
  /** Plain plaster in window light, with no colour of its own, so paint can go under it. 2.3 m square around the print. */
  async plaster() {
    const source = from("layers/wide.png");
    const { width } = await sharp(source).metadata();
    const metre = width / 5.2;
    const side = Math.round(2.3 * metre);
    // The print hangs 1.4 m up, 31.5% of the way down this square.
    const top = Math.round((2.7 - 1.4 - 0.315 * 2.3) * metre);
    await sharp(source)
      .removeAlpha()
      .extract({ left: Math.round((2.5 - 1.15) * metre), top, width: side, height: side })
      .grayscale()
      .linear(1.12, 0)
      .resize({ width: 1400 })
      .webp({ quality: 82 })
      .toFile(to("images/liquid/plain-wall.webp"));
    await saved("images/liquid/plain-wall.webp");
  },
  /** The bar on the page that doesn't exist. */
  async lost() {
    const image = sharp(from("previews/lost.png")).removeAlpha();
    const { width, height } = await image.metadata();
    const cut = image.extract({ left: 0, top: Math.round(height * 0.05), width, height: Math.round(height * 0.86) });
    await cut.clone().resize({ width: 1200 }).avif({ quality: 60, effort: 5, chromaSubsampling: "4:4:4" }).toFile(to("images/liquid/lost.avif"));
    await cut.clone().resize({ width: 1200 }).webp({ quality: 84 }).toFile(to("images/liquid/lost.webp"));
    await saved("images/liquid/lost.avif");
  },
  async wallpapers() {
    const { width, height } = await sharp(MASTER).metadata();
    // Phones: the gold sits under the clock, and the pool runs off the bottom as it does in the print.
    const across = Math.round(width * 0.84);
    const crop = await sharp(MASTER).removeAlpha().extract({ left: Math.round((width - across) / 2), top: 0, width: across, height }).toBuffer();
    const tall = Math.round((across * 2796) / 1290);
    const phone = await sharp(crop).extend({ top: tall - height, background: "#000" }).png().toBuffer();
    await sharp(phone).resize({ width: 1290, height: 2796 }).jpeg({ quality: 92, mozjpeg: true }).toFile(to("downloads/liquid-assets-phone.jpg"));
    await saved("downloads/liquid-assets-phone.jpg");
    const deep = Math.round((width * 9) / 16);
    await sharp(MASTER).removeAlpha().extract({ left: 0, top: Math.round(height * 0.045), width, height: deep }).resize({ width: 3840, height: 2160 }).jpeg({ quality: 90, mozjpeg: true }).toFile(to("downloads/liquid-assets-computer.jpg"));
    await saved("downloads/liquid-assets-computer.jpg");
    await sharp(to("downloads/liquid-assets-phone.jpg")).resize({ width: 600 }).webp({ quality: 84 }).toFile(to("images/liquid/wallpaper-phone.webp"));
    await sharp(to("downloads/liquid-assets-computer.jpg")).resize({ width: 1400 }).webp({ quality: 84 }).toFile(to("images/liquid/wallpaper-computer.webp"));
  },
};

await mkdir(to("images/turn"), { recursive: true });
await mkdir(to("downloads"), { recursive: true });
await Promise.all(Object.entries(jobs).filter(([name]) => !only || only === name).map(([, job]) => job()));
