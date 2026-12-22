import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TARGET_WIDTH = 1400;

function idx(x, y, w, c) {
  return (y * w + x) * c;
}

function sampleKey(data, w, h, c) {
  const pts = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w / 2), 2],
    [Math.floor(w / 2), h - 3],
    [2, Math.floor(h / 2)],
    [w - 3, Math.floor(h / 2)],
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const [x, y] of pts) {
    const i = idx(x, y, w, c);
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  return { r: r / pts.length, g: g / pts.length, b: b / pts.length };
}

function isBlueRibbon(r, g, b) {
  return b > r + 18 && b > g + 8 && r < 170;
}

function magentaAmount(r, g, b) {
  if (isBlueRibbon(r, g, b)) return 0;
  if (r < 120 || b < 90 || g > 85) return 0;
  return Math.max(0, Math.min(r, b) - g);
}

function keyAlpha(r, g, b, key) {
  if (isBlueRibbon(r, g, b)) return 255;
  const mag = magentaAmount(r, g, b);
  const dr = r - key.r;
  const dg = g - key.g;
  const db = b - key.b;
  const dist = Math.sqrt(dr * dr + dg * dg + db * db);
  if (mag < 28 && g > 24) return 255;
  if (dist < 50 && mag > 90) return 0;
  if (mag > 120 && g < 40 && r > 160) return 0;
  const distT = Math.min(1, Math.max(0, (dist - 32) / 62));
  const magT = Math.min(1, Math.max(0, (mag - 22) / 88));
  return Math.round(255 * distT * (1 - magT * 0.94));
}

function restoreInterior(pixels, original, w, h, c) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (seen[p]) return;
    if (pixels[p * 4 + 3] > 18) return;
    seen[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < w; x += 1) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    push(0, y);
    push(w - 1, y);
  }
  while (stack.length) {
    const p = stack.pop();
    const x = p % w;
    const y = (p / w) | 0;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (seen[p]) continue;
      const i = p * 4;
      if (pixels[i + 3] > 18) continue;
      const o = idx(x, y, w, c);
      pixels[i] = original[o];
      pixels[i + 1] = original[o + 1];
      pixels[i + 2] = original[o + 2];
      pixels[i + 3] = 255;
    }
  }
}

function erodeOuterAlpha(pixels, w, h, radius) {
  const src = Buffer.from(pixels);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = idx(x, y, w, 4);
      if (src[i + 3] === 255) {
        let nearEdge = false;
        for (let oy = -radius; oy <= radius && !nearEdge; oy += 1) {
          for (let ox = -radius; ox <= radius; ox += 1) {
            const nx = x + ox;
            const ny = y + oy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h || src[idx(nx, ny, w, 4) + 3] < 250) {
              nearEdge = true;
              break;
            }
          }
        }
        if (!nearEdge) continue;
      }
      let minA = 255;
      for (let oy = -radius; oy <= radius; oy += 1) {
        for (let ox = -radius; ox <= radius; ox += 1) {
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
            minA = 0;
            continue;
          }
          minA = Math.min(minA, src[idx(nx, ny, w, 4) + 3]);
        }
      }
      pixels[i + 3] = minA;
    }
  }
}

function bleedInteriorColor(pixels, w, h) {
  const src = Buffer.from(pixels);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = idx(x, y, w, 4);
      if (src[i + 3] === 0) {
        pixels[i] = 0;
        pixels[i + 1] = 0;
        pixels[i + 2] = 0;
        continue;
      }
      const mag = magentaAmount(src[i], src[i + 1], src[i + 2]);
      if (src[i + 3] >= 250 && mag < 14) continue;
      let rr = 0;
      let gg = 0;
      let bb = 0;
      let n = 0;
      for (let radius = 1; radius <= 7 && n < 5; radius += 1) {
        for (let oy = -radius; oy <= radius; oy += 1) {
          for (let ox = -radius; ox <= radius; ox += 1) {
            if (Math.max(Math.abs(ox), Math.abs(oy)) !== radius) continue;
            const nx = x + ox;
            const ny = y + oy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = idx(nx, ny, w, 4);
            if (src[j + 3] < 250) continue;
            if (magentaAmount(src[j], src[j + 1], src[j + 2]) > 16) continue;
            rr += src[j];
            gg += src[j + 1];
            bb += src[j + 2];
            n += 1;
          }
        }
      }
      if (!n) continue;
      pixels[i] = Math.round(rr / n);
      pixels[i + 1] = Math.round(gg / n);
      pixels[i + 2] = Math.round(bb / n);
    }
  }
}

function despillPink(pixels, w, h) {
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = idx(x, y, w, 4);
      const a = pixels[i + 3];
      if (a === 0) continue;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      if (isBlueRibbon(r, g, b)) continue;
      const pink = Math.max(0, Math.min(r, b) - g);
      if (pink < 8 && a === 255) continue;
      let nearClear = a < 255;
      if (!nearClear) {
        for (let oy = -2; oy <= 2 && !nearClear; oy += 1) {
          for (let ox = -2; ox <= 2; ox += 1) {
            const nx = x + ox;
            const ny = y + oy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h || pixels[idx(nx, ny, w, 4) + 3] < 250) {
              nearClear = true;
              break;
            }
          }
        }
      }
      if (!nearClear && pink < 12) continue;
      const pull = Math.min(1, (pink + (a < 255 ? 10 : 0)) / 36);
      pixels[i] = Math.round(r - (r - g) * pull);
      pixels[i + 2] = Math.round(b - (b - g) * pull);
    }
  }
}

function blurAlpha(pixels, w, h) {
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) alpha[i] = pixels[i * 4 + 3];
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      let sum = 0;
      let weight = 0;
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const wgt = ox === 0 && oy === 0 ? 4 : 1;
          sum += alpha[(y + oy) * w + (x + ox)] * wgt;
          weight += wgt;
        }
      }
      pixels[(y * w + x) * 4 + 3] = Math.round(sum / weight);
    }
  }
}

async function keyFile(source, dest) {
  const { data, info } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const key = sampleKey(data, w, h, c);
  const keyed = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = idx(x, y, w, c);
      const o = idx(x, y, w, 4);
      keyed[o] = data[i];
      keyed[o + 1] = data[i + 1];
      keyed[o + 2] = data[i + 2];
      keyed[o + 3] = keyAlpha(data[i], data[i + 1], data[i + 2], key);
    }
  }
  restoreInterior(keyed, data, w, h, c);
  erodeOuterAlpha(keyed, w, h, 1);
  bleedInteriorColor(keyed, w, h);
  despillPink(keyed, w, h);
  blurAlpha(keyed, w, h);
  const trimmed = await sharp(keyed, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 6 })
    .extend({
      top: 12,
      bottom: 12,
      left: 12,
      right: 12,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
  const meta = await sharp(trimmed).metadata();
  await sharp(trimmed)
    .resize({
      width: TARGET_WIDTH,
      kernel: sharp.kernel.lanczos3,
    })
    .sharpen({ sigma: 0.5, m1: 0.75, m2: 0.22, x1: 2, y2: 10, y3: 20 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
    .then(async ({ data, info }) => {
      const pixels = Buffer.from(data);
      bleedInteriorColor(pixels, info.width, info.height);
      despillPink(pixels, info.width, info.height);
      await sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toFile(dest);
    });
  const out = await sharp(dest).metadata();
  return { key, src: `${w}x${h}`, trimmed: `${meta.width}x${meta.height}`, out: `${out.width}x${out.height}` };
}

async function main() {
  const sources = {
    "bill-flat": process.argv[2] || path.join(root, "assets", "bill-flat-source.jpg"),
    "bill-curled": process.argv[3] || path.join(root, "assets", "bill-curled-source.jpg"),
  };
  await mkdir(path.join(root, "assets"), { recursive: true });
  await mkdir("/tmp/bill-qa", { recursive: true });
  for (const [name, source] of Object.entries(sources)) {
    const dest = path.join(root, "assets", `${name}.png`);
    const report = await keyFile(source, dest);
    console.log(name, report);
    for (const bg of [
      { r: 7, g: 7, b: 9 },
      { r: 255, g: 255, b: 255 },
      { r: 0, g: 255, b: 0 },
    ]) {
      const meta = await sharp(dest).metadata();
      await sharp({
        create: {
          width: (meta.width ?? 1400) + 48,
          height: (meta.height ?? 600) + 48,
          channels: 3,
          background: bg,
        },
      })
        .composite([{ input: dest, left: 24, top: 24 }])
        .png()
        .toFile(`/tmp/bill-qa/new-${name}-${bg.r}.png`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
