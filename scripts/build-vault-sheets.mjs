import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public/images/v14");
const TMP = path.join(ROOT, ".tmp-v12-frames");
const SOURCE_COMMIT = "b201b480f8de084f3d4be14fdf3dace8cade0b9f";
const SOURCE_COUNT = 120;
const FRAME_COUNT = 81;
const FRAME_W = 810;
const FRAME_H = 1440;
const COLS = 3;
const ROWS = 3;
const PER_SHEET = COLS * ROWS;
const SHEET_COUNT = Math.ceil(FRAME_COUNT / PER_SHEET);

function sourceIndex(frame) {
  return Math.round((frame * (SOURCE_COUNT - 1)) / (FRAME_COUNT - 1));
}

async function restoreSourceFrames() {
  await mkdir(TMP, { recursive: true });
  for (let i = 0; i < SOURCE_COUNT; i += 1) {
    const name = `frame-${String(i).padStart(3, "0")}.webp`;
    const dest = path.join(TMP, name);
    const bytes = execFileSync("git", ["show", `${SOURCE_COMMIT}:public/images/v12/${name}`], {
      cwd: ROOT,
      maxBuffer: 8 * 1024 * 1024,
    });
    await writeFile(dest, bytes);
  }
}

async function frameBuffer(frame) {
  const src = path.join(TMP, `frame-${String(sourceIndex(frame)).padStart(3, "0")}.webp`);
  return sharp(src)
    .resize(FRAME_W, FRAME_H, { fit: "fill", kernel: "lanczos3" })
    .webp({ quality: 84, effort: 5, smartSubsample: true })
    .toBuffer();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  await restoreSourceFrames();

  const frames = [];
  for (let i = 0; i < FRAME_COUNT; i += 1) {
    frames.push(await frameBuffer(i));
  }

  await sharp(frames[0]).webp({ quality: 86, effort: 5 }).toFile(path.join(OUT, "frame-000.webp"));

  for (let sheet = 0; sheet < SHEET_COUNT; sheet += 1) {
    const composites = [];
    for (let cell = 0; cell < PER_SHEET; cell += 1) {
      const index = sheet * PER_SHEET + cell;
      if (index >= FRAME_COUNT) break;
      composites.push({
        input: frames[index],
        left: (cell % COLS) * FRAME_W,
        top: Math.floor(cell / COLS) * FRAME_H,
      });
    }
    await sharp({
      create: {
        width: FRAME_W * COLS,
        height: FRAME_H * ROWS,
        channels: 3,
        background: { r: 0, g: 0, b: 0 },
      },
    })
      .composite(composites)
      .webp({ quality: 82, effort: 5, smartSubsample: true })
      .toFile(path.join(OUT, `sheet-${sheet}.webp`));
  }

  console.log(`Wrote ${FRAME_COUNT} frames across ${SHEET_COUNT} sheets to ${OUT}`);
}

await main();
