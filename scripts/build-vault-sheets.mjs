import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public/images/v14");
const TMP = path.join(ROOT, ".tmp-v12-frames");
const SOURCE_COMMIT = "b201b480f8de084f3d4be14fdf3dace8cade0b9f";
const DOOR_LAST = 48;
const FRAME_COUNT = 54;
const DOOR_FRAMES = 42;
const FRAME_W = 810;
const FRAME_H = 1440;
const COLS = 3;
const ROWS = 3;
const PER_SHEET = COLS * ROWS;
const SHEET_COUNT = Math.ceil(FRAME_COUNT / PER_SHEET);
const OBSIDIAN = { r: 11, g: 11, b: 12 };

function lum(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function gradeObsidian(out) {
  for (let p = 0; p < out.length; p += 3) {
    let r = out[p];
    let g = out[p + 1];
    let b = out[p + 2];
    const y = lum(r, g, b);
    if (y < 16) {
      const t = y / 16;
      r = Math.round(OBSIDIAN.r * (1 - t) + r * t);
      g = Math.round(OBSIDIAN.g * (1 - t) + g * t);
      b = Math.round(OBSIDIAN.b * (1 - t) + b * t);
    }
    if (y > 220) {
      const k = 220 / y;
      r = Math.round(r * k);
      g = Math.round(g * k);
      b = Math.round(b * k);
    }
    out[p] = r;
    out[p + 1] = g;
    out[p + 2] = b;
  }
}

async function restoreSource(index) {
  const name = `frame-${String(index).padStart(3, "0")}.webp`;
  const dest = path.join(TMP, name);
  const bytes = execFileSync("git", ["show", `${SOURCE_COMMIT}:public/images/v12/${name}`], {
    cwd: ROOT,
    maxBuffer: 8 * 1024 * 1024,
  });
  await writeFile(dest, bytes);
  return dest;
}

async function loadRaw(file) {
  return sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
}

async function encodeFrame(raw, w, h) {
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } })
    .resize(FRAME_W, FRAME_H, { fit: "fill", kernel: "lanczos3" })
    .webp({ quality: 84, effort: 5, smartSubsample: true })
    .toBuffer();
}

async function zoomRaw(raw, w, h, scale) {
  const zw = Math.round(w * scale);
  const zh = Math.round(h * scale);
  const left = Math.max(0, Math.round((zw - w) / 2));
  const top = Math.max(0, Math.round((zh - h) / 2));
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } })
    .resize(zw, zh, { kernel: "lanczos3" })
    .extract({ left, top, width: w, height: h })
    .raw()
    .toBuffer();
}

function doorSourceIndex(frame) {
  return Math.round((frame * DOOR_LAST) / (DOOR_FRAMES - 1));
}

async function buildMacroAssets() {
  const art = path.join(ROOT, "public/images/v5/millionaire-loading-v5-2454.webp");
  const artMeta = await sharp(art).metadata();
  const artW = artMeta.width ?? 2454;
  const artH = artMeta.height ?? 3318;

  await sharp(art)
    .extract({
      left: Math.round(artW * 0.18),
      top: Math.round(artH * 0.22),
      width: Math.round(artW * 0.42),
      height: Math.round(artH * 0.32),
    })
    .resize(1400, 1400, { fit: "cover", kernel: "lanczos3" })
    .webp({ quality: 86, effort: 5 })
    .toFile(path.join(OUT, "macro-ink.webp"));

  await sharp(art)
    .extract({
      left: Math.round(artW * 0.04),
      top: Math.round(artH * 0.04),
      width: Math.round(artW * 0.22),
      height: Math.round(artH * 0.16),
    })
    .resize(1400, 1400, { fit: "cover", kernel: "lanczos3" })
    .modulate({ brightness: 0.78, saturation: 0.35 })
    .webp({ quality: 86, effort: 5 })
    .toFile(path.join(OUT, "macro-paper.webp"));

  const framedW = 1400;
  const framedH = 1880;
  const rail = 72;
  const print = await sharp(art)
    .resize(framedW - rail * 2, framedH - rail * 2, { fit: "cover", kernel: "lanczos3" })
    .toBuffer();
  const svg = Buffer.from(`<svg width="${framedW}" height="${framedH}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="rail" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#2a2a2d"/>
        <stop offset="0.45" stop-color="#161618"/>
        <stop offset="1" stop-color="#0a0a0b"/>
      </linearGradient>
    </defs>
    <rect width="${framedW}" height="${framedH}" fill="url(#rail)"/>
    <polygon points="0,0 ${rail},0 ${rail},${rail} 0,${rail}" fill="#1c1c1f"/>
    <polygon points="${framedW},0 ${framedW - rail},0 ${framedW - rail},${rail} ${framedW},${rail}" fill="#121214"/>
    <polygon points="0,${framedH} ${rail},${framedH} ${rail},${framedH - rail} 0,${framedH - rail}" fill="#101012"/>
    <polygon points="${framedW},${framedH} ${framedW - rail},${framedH} ${framedW - rail},${framedH - rail} ${framedW},${framedH - rail}" fill="#0c0c0e"/>
    <line x1="0" y1="0" x2="${rail}" y2="${rail}" stroke="#3a3a3e" stroke-width="1.2"/>
    <rect x="${rail}" y="${rail}" width="${framedW - rail * 2}" height="${framedH - rail * 2}" fill="none" stroke="#050506" stroke-width="3"/>
  </svg>`);
  const framed = await sharp({
    create: {
      width: framedW,
      height: framedH,
      channels: 3,
      background: { r: 18, g: 18, b: 20 },
    },
  })
    .composite([
      { input: svg, left: 0, top: 0 },
      { input: print, left: rail, top: rail },
    ])
    .png()
    .toBuffer();

  await sharp(framed)
    .extract({ left: 0, top: 0, width: 240, height: 240 })
    .resize(1400, 1400, { kernel: "lanczos3" })
    .webp({ quality: 88, effort: 5 })
    .toFile(path.join(OUT, "macro-mitre.webp"));
}

async function main() {
  await mkdir(OUT, { recursive: true });
  await mkdir(TMP, { recursive: true });

  const needed = new Set();
  for (let i = 0; i < DOOR_FRAMES; i += 1) needed.add(doorSourceIndex(i));
  for (const index of needed) await restoreSource(index);

  const doorRaw = [];
  for (let i = 0; i <= DOOR_LAST; i += 1) {
    if (!needed.has(i)) continue;
    const loaded = await loadRaw(path.join(TMP, `frame-${String(i).padStart(3, "0")}.webp`));
    const graded = Buffer.from(loaded.data);
    gradeObsidian(graded);
    doorRaw[i] = { data: graded, width: loaded.info.width, height: loaded.info.height };
  }

  const open = doorRaw[DOOR_LAST];

  const frames = [];
  for (let i = 0; i < DOOR_FRAMES; i += 1) {
    const src = doorRaw[doorSourceIndex(i)];
    frames.push(await encodeFrame(src.data, src.width, src.height));
  }

  const pushCount = FRAME_COUNT - DOOR_FRAMES;
  for (let i = 0; i < pushCount; i += 1) {
    const t = i / (pushCount - 1);
    const zoom = 1 + t * 0.38;
    const zoomed = await zoomRaw(open.data, open.width, open.height, zoom);
    gradeObsidian(zoomed);
    frames.push(await encodeFrame(zoomed, open.width, open.height));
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
        background: OBSIDIAN,
      },
    })
      .composite(composites)
      .webp({ quality: 82, effort: 5, smartSubsample: true })
      .toFile(path.join(OUT, `sheet-${sheet}.webp`));
  }

  for (let sheet = SHEET_COUNT; sheet < 9; sheet += 1) {
    const leftover = path.join(OUT, `sheet-${sheet}.webp`);
    try {
      await sharp(leftover).metadata();
      const { unlink } = await import("node:fs/promises");
      await unlink(leftover);
    } catch {
      /* already gone */
    }
  }

  await buildMacroAssets();
  console.log(`Wrote ${FRAME_COUNT} bill-free frames across ${SHEET_COUNT} sheets to ${OUT}`);
}

await main();
