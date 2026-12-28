import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = path.join(ROOT, ".tmp-v12-frames");
const PNG = path.join(TMP, "graded");
const IMAGE_OUT = path.join(ROOT, "public/images/v15");
const VIDEO_OUT = path.join(ROOT, "public/videos");
const SOURCE_COMMIT = "b201b480f8de084f3d4be14fdf3dace8cade0b9f";
const SOURCE_COUNT = 120;
const FRAME_W = 1080;
const FRAME_H = 1920;
const FPS = 60;

function run(command, args) {
  execFileSync(command, args, { cwd: ROOT, stdio: "inherit" });
}

async function restoreSourceFrames() {
  await mkdir(TMP, { recursive: true });
  await mkdir(PNG, { recursive: true });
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

async function gradeFrame(index) {
  const src = path.join(TMP, `frame-${String(index).padStart(3, "0")}.webp`);
  const dest = path.join(PNG, `frame-${String(index).padStart(3, "0")}.png`);
  const image = sharp(src).resize(FRAME_W, FRAME_H, { fit: "fill", kernel: "lanczos3" });
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma < 10) {
      data[i] = 11;
      data[i + 1] = 11;
      data[i + 2] = 12;
    } else {
      data[i] = Math.max(0, Math.min(255, Math.round((r - 11) * 1.06 + 11)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round((g - 11) * 1.06 + 11)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round((b - 12) * 1.06 + 12)));
    }
  }

  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .removeAlpha()
    .png({ compressionLevel: 3 })
    .toFile(dest);
}

async function writePoster() {
  const src = path.join(PNG, "frame-000.png");
  await sharp(src).webp({ quality: 90, effort: 5, smartSubsample: true }).toFile(path.join(IMAGE_OUT, "frame-000.webp"));
  await sharp(src).avif({ quality: 62, effort: 5 }).toFile(path.join(IMAGE_OUT, "frame-000.avif"));
}

async function main() {
  await mkdir(IMAGE_OUT, { recursive: true });
  await mkdir(VIDEO_OUT, { recursive: true });
  await restoreSourceFrames();

  for (let i = 0; i < SOURCE_COUNT; i += 1) {
    await gradeFrame(i);
  }

  await writePoster();

  run("ffmpeg", [
    "-y",
    "-framerate",
    String(FPS),
    "-i",
    path.join(PNG, "frame-%03d.png"),
    "-vf",
    "format=yuv420p",
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "16",
    "-profile:v",
    "high",
    "-level",
    "4.2",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(FPS),
    "-movflags",
    "+faststart",
    "-an",
    path.join(VIDEO_OUT, "vault-open.mp4"),
  ]);

  await rm(TMP, { recursive: true, force: true });
  console.log(`Wrote ${SOURCE_COUNT} frames at ${FPS}fps to ${VIDEO_OUT}/vault-open.mp4`);
}

await main();
