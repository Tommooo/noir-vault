import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = path.join(ROOT, ".tmp-v12-frames");
const PNG = path.join(TMP, "source");
const IMAGE_OUT = path.join(ROOT, "public/images/v15");
const VIDEO_OUT = path.join(ROOT, "public/videos");
const SOURCE_COMMIT = "b201b480f8de084f3d4be14fdf3dace8cade0b9f";
const SOURCE_COUNT = 120;
const FRAME_W = 1080;
const FRAME_H = 1920;
const FPS = 60;

// Highlight roll-off keeps paper below clipped white, warms midtones toward vault gold,
// lifts blacks to #0B0B0C, and feathers the frame edges into the page canvas.
const GRADE =
  "curves=all='0/0.043 0.22/0.21 0.52/0.51 0.78/0.66 0.92/0.68 1/0.60':" +
  "r='0/0.043 0.50/0.52 1/0.63':g='0/0.043 0.50/0.50 1/0.58':b='0/0.047 0.50/0.45 1/0.50'," +
  "colorbalance=rs=0.04:gs=0.01:bs=-0.05:rm=0.08:gm=0.02:bm=-0.07:rh=0.02:gh=0.00:bh=-0.06," +
  "eq=saturation=0.96:gamma=1.0," +
  "vignette=angle=PI/5.6:mode=forward," +
  "lutrgb=r='if(lt(val,11),11,val)':g='if(lt(val,11),11,val)':b='if(lt(val,12),12,val)'," +
  "format=rgb24";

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
    await sharp(dest)
      .resize(FRAME_W, FRAME_H, { fit: "fill", kernel: "lanczos3" })
      .png({ compressionLevel: 3 })
      .toFile(path.join(PNG, `frame-${String(i).padStart(3, "0")}.png`));
  }
}

async function writePoster() {
  const graded = path.join(TMP, "frame-000-graded.png");
  run("ffmpeg", ["-y", "-i", path.join(VIDEO_OUT, "vault-open.mp4"), "-frames:v", "1", "-vf", "format=rgb24", graded]);

  const { data, info } = await sharp(graded).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    if (luma < 16) {
      data[i] = 11;
      data[i + 1] = 11;
      data[i + 2] = 12;
    }
    data[i + 3] = 255;
  }

  const poster = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).removeAlpha();
  await poster.clone().webp({ quality: 90, effort: 5, smartSubsample: true }).toFile(path.join(IMAGE_OUT, "frame-000.webp"));
  await poster.clone().avif({ quality: 62, effort: 5 }).toFile(path.join(IMAGE_OUT, "frame-000.avif"));
}

async function main() {
  await mkdir(IMAGE_OUT, { recursive: true });
  await mkdir(VIDEO_OUT, { recursive: true });
  await restoreSourceFrames();

  run("ffmpeg", [
    "-y",
    "-framerate",
    String(FPS),
    "-i",
    path.join(PNG, "frame-%03d.png"),
    "-vf",
    `${GRADE},format=yuv420p`,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "23",
    "-g",
    "30",
    "-keyint_min",
    "30",
    "-sc_threshold",
    "0",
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

  await writePoster();
  await rm(TMP, { recursive: true, force: true });
  console.log(`Wrote graded ${SOURCE_COUNT}-frame ${FPS}fps opening to ${VIDEO_OUT}/vault-open.mp4`);
}

await main();
