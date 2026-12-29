import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";

function canvas2d(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function finishTexture<T extends Texture>(texture: T, color = false) {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function yieldFrame() {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

function heightToNormal(height: Float32Array, size: number, strength: number) {
  const { canvas, ctx } = canvas2d(size);
  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let y = 0; y < size; y += 1) {
    const y0 = y * size;
    const yup = ((y + 1) % size) * size;
    const ydn = ((y - 1 + size) % size) * size;
    for (let x = 0; x < size; x += 1) {
      const xl = x === 0 ? size - 1 : x - 1;
      const xr = x === size - 1 ? 0 : x + 1;
      const dx = ((height[y0 + xr] ?? 0.5) - (height[y0 + xl] ?? 0.5)) * strength;
      const dy = ((height[yup + x] ?? 0.5) - (height[ydn + x] ?? 0.5)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y0 + x) * 4;
      data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function writeGray(size: number, values: Float32Array) {
  const { canvas, ctx } = canvas2d(size);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < values.length; i += 1) {
    const v = Math.max(0, Math.min(255, Math.round((values[i] ?? 0) * 255)));
    const o = i * 4;
    image.data[o] = v;
    image.data[o + 1] = v;
    image.data[o + 2] = v;
    image.data[o + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function writeAlbedo(size: number, values: Float32Array, tint: [number, number, number]) {
  const { canvas, ctx } = canvas2d(size);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < values.length; i += 1) {
    const shade = values[i] ?? 0.5;
    const o = i * 4;
    image.data[o] = Math.round(tint[0] * shade);
    image.data[o + 1] = Math.round(tint[1] * shade);
    image.data[o + 2] = Math.round(tint[2] * shade);
    image.data[o + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export type MetalMaps = {
  map: CanvasTexture;
  roughnessMap: CanvasTexture;
  normalMap: CanvasTexture;
  aoMap: CanvasTexture;
};

function packMaps(
  size: number,
  albedo: Float32Array,
  roughness: Float32Array,
  height: Float32Array,
  ao: Float32Array,
  tint: [number, number, number],
  normalStrength: number,
): MetalMaps {
  return {
    map: finishTexture(new CanvasTexture(writeAlbedo(size, albedo, tint)), true),
    roughnessMap: finishTexture(new CanvasTexture(writeGray(size, roughness))),
    normalMap: finishTexture(new CanvasTexture(heightToNormal(height, size, normalStrength))),
    aoMap: finishTexture(new CanvasTexture(writeGray(size, ao))),
  };
}

export function createBrushedMetalMaps(size = 1024): MetalMaps {
  const albedo = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const cx = (size - 1) * 0.5;
  const cy = (size - 1) * 0.5;
  const maxR = size * 0.5;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      const radial = radius / maxR;
      const brush = Math.sin(angle * 220);
      const grain = Math.sin(angle * 440 + radius * 0.05) * 0.22;
      const fine = (hash(Math.floor(angle * 220), Math.floor(radius * 0.7)) - 0.5) * 0.012;
      const lathe = Math.sin(radius * 0.48) * 0.028;
      const i = y * size + x;
      const streak = brush * 0.12 + grain * 0.04 + fine + lathe;
      const edge = radial > 0.9 ? (radial - 0.9) / 0.1 : 0;
      const wear = (hash(Math.floor(x * 0.07), Math.floor(y * 0.07)) - 0.5) * 0.035;
      albedo[i] = 0.9 + streak + edge * 0.03;
      roughness[i] = 0.31 + brush * 0.06 + fine * 0.5 + wear - edge * 0.07;
      height[i] = 0.5 + brush * 0.09 + grain * 0.028 + lathe + edge * 0.02;
      const dish = radial < 0.28 ? 0.58 + radial * 1.15 : 1;
      const rim = radial > 0.88 ? 0.7 + (1 - radial) * 2.1 : 1;
      const ringAo = 0.9 + Math.sin(radius * 0.62) * 0.07;
      ao[i] = Math.min(1, dish * rim * ringAo);
    }
  }

  return packMaps(size, albedo, roughness, height, ao, [214, 218, 226], 2.6);
}

export function createLatheMaps(size = 1024): MetalMaps {
  const albedo = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const cx = (size - 1) * 0.5;
  const cy = (size - 1) * 0.5;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const radius = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      const ring = Math.sin(radius * 1.55);
      const micro = Math.sin(radius * 5.4) * 0.4;
      const i = y * size + x;
      albedo[i] = 0.9 + ring * 0.055 + micro * 0.024;
      roughness[i] = 0.3 + ring * 0.04;
      height[i] = 0.5 + ring * 0.07 + micro * 0.024;
      ao[i] = 0.78 + ring * 0.16;
    }
  }

  return packMaps(size, albedo, roughness, height, ao, [210, 214, 222], 3.4);
}

export function createChamberMaps(size = 1024): MetalMaps {
  const albedo = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const brush = Math.sin(y * 0.86 + hash(x * 0.18, y * 0.04) * 2.1);
      const i = y * size + x;
      albedo[i] = 0.78 + brush * 0.04;
      roughness[i] = 0.88 + brush * 0.03;
      height[i] = 0.5 + brush * 0.02;
      ao[i] = 0.86;
    }
  }

  const blurPass = (source: Float32Array, horizontal: boolean) => {
    const next = new Float32Array(size * size);
    const radius = 4;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let sum = 0;
        for (let k = -radius; k <= radius; k += 1) {
          const sx = horizontal ? (x + k + size) % size : x;
          const sy = horizontal ? y : (y + k + size) % size;
          sum += source[sy * size + sx];
        }
        next[y * size + x] = sum / (radius * 2 + 1);
      }
    }
    return next;
  };
  const blurredAlbedo = blurPass(blurPass(albedo, true), false);
  const blurredRough = blurPass(blurPass(roughness, true), false);
  const blurredHeight = blurPass(blurPass(height, true), false);
  for (let i = 0; i < blurredRough.length; i += 1) blurredRough[i] = Math.min(1, blurredRough[i] + 0.08);

  return packMaps(size, blurredAlbedo, blurredRough, blurredHeight, ao, [214, 218, 226], 1.15);
}

export function createBoltMaps(size = 256): MetalMaps {
  const albedo = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const cx = (size - 1) * 0.5;
  const cy = (size - 1) * 0.5;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      const hex = Math.cos(Math.floor((angle + Math.PI) / (Math.PI / 3)) * (Math.PI / 3) - angle);
      const inHex = radius < 0.34 * hex;
      const chamfer = radius > 0.72 && radius < 0.9 ? 1 - Math.abs(radius - 0.81) / 0.09 : 0;
      const i = y * size + x;
      albedo[i] = inHex ? 0.62 : 0.92 + chamfer * 0.08;
      roughness[i] = inHex ? 0.48 : 0.28 - chamfer * 0.08;
      height[i] = inHex ? 0.22 : 0.58 + chamfer * 0.16;
      ao[i] = inHex ? 0.55 : 0.92;
    }
  }

  return packMaps(size, albedo, roughness, height, ao, [214, 218, 226], 3.8);
}

export function createRimMaps(size = 1024): MetalMaps {
  const albedo = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const along = y / size;
      const around = x / size;
      const brush = Math.sin(along * Math.PI * 96);
      const knurl = Math.sin((around * 64 + along * 18) * Math.PI * 2);
      const fine = (hash(Math.floor(around * 160), Math.floor(along * 120)) - 0.5) * 0.012;
      const bevel = along < 0.1 || along > 0.9 ? 0.86 : 1;
      const polish = along < 0.08 || along > 0.92 ? 0.08 : 0;
      const wear = (hash(Math.floor(around * 48), Math.floor(along * 36)) - 0.5) * 0.03;
      albedo[i] = (0.9 + brush * 0.03 + knurl * 0.012 + fine) * bevel;
      roughness[i] = 0.88 + brush * 0.03 + Math.abs(knurl) * 0.02 + wear - polish;
      height[i] = 0.5 + brush * 0.028 + knurl * 0.022 + fine;
      ao[i] = bevel * (0.9 + brush * 0.04);
    }
  }

  return packMaps(size, albedo, roughness, height, ao, [92, 96, 104], 1.55);
}

export function createSideMaps(size = 1024): MetalMaps {
  const albedo = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const along = y / size;
      const around = x / size;
      const lathe = Math.sin(along * Math.PI * 86);
      const micro = Math.sin(along * Math.PI * 214 + around * 8) * 0.35;
      const grain = (hash(Math.floor(around * 180), Math.floor(along * 140)) - 0.5) * 0.018;
      albedo[i] = 0.9 + lathe * 0.04 + micro * 0.016 + grain;
      roughness[i] = 0.46 + lathe * 0.05 + Math.abs(micro) * 0.03;
      height[i] = 0.5 + lathe * 0.055 + micro * 0.02 + grain;
      ao[i] = 0.86 + lathe * 0.08;
    }
  }

  return packMaps(size, albedo, roughness, height, ao, [78, 82, 90], 1.8);
}

export function createGoldMaps(size = 1024): MetalMaps {
  const albedo = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const brush = Math.sin(y * 0.92 + hash(x * 0.2, y * 0.05) * 2.4);
      const i = y * size + x;
      const edge = y < size * 0.08 || y > size * 0.92 ? 1 : 0;
      const wear = (hash(Math.floor(x * 0.05), Math.floor(y * 0.05)) - 0.5) * 0.028;
      albedo[i] = 0.92 + brush * 0.05 + edge * 0.025;
      roughness[i] = 0.25 + brush * 0.035 + wear - edge * 0.06;
      height[i] = 0.5 + brush * 0.028 + edge * 0.012;
      ao[i] = 0.95;
    }
  }

  return packMaps(size, albedo, roughness, height, ao, [210, 180, 117], 2.4);
}

export function createMonogramMaps(size = 1024) {
  const color = canvas2d(size);
  const rough = canvas2d(size);
  const bump = canvas2d(size);
  const cx = size / 2;
  const cy = size / 2;

  color.ctx.fillStyle = "#1c1914";
  color.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = "#3a3a3a";
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#6a6a6a";
  bump.ctx.fillRect(0, 0, size, size);

  const ring = (ctx: CanvasRenderingContext2D, radius: number, width: number, style: string) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.stroke();
  };

  ring(color.ctx, size * 0.46, size * 0.04, "#d2b475");
  ring(color.ctx, size * 0.4, size * 0.014, "#e6d3a4");
  ring(color.ctx, size * 0.34, size * 0.008, "#8d7344");
  ring(bump.ctx, size * 0.46, size * 0.04, "#d8d8d8");
  ring(rough.ctx, size * 0.46, size * 0.04, "#2a2a2a");

  color.ctx.fillStyle = "#f0ddb0";
  color.ctx.font = `600 ${Math.round(size * 0.36)}px "Times New Roman", serif`;
  color.ctx.textAlign = "center";
  color.ctx.textBaseline = "middle";
  color.ctx.fillText("NV", cx, cy + size * 0.02);

  bump.ctx.fillStyle = "#ffffff";
  bump.ctx.font = color.ctx.font;
  bump.ctx.textAlign = "center";
  bump.ctx.textBaseline = "middle";
  bump.ctx.fillText("NV", cx, cy + size * 0.02);

  rough.ctx.fillStyle = "#111111";
  rough.ctx.font = color.ctx.font;
  rough.ctx.textAlign = "center";
  rough.ctx.textBaseline = "middle";
  rough.ctx.fillText("NV", cx, cy + size * 0.02);

  return {
    map: finishTexture(new CanvasTexture(color.canvas), true),
    roughnessMap: finishTexture(new CanvasTexture(rough.canvas)),
    bumpMap: finishTexture(new CanvasTexture(bump.canvas)),
  };
}

export type MonogramMaps = ReturnType<typeof createMonogramMaps>;

export type VaultTextureBundle = {
  steelMaps: MetalMaps;
  latheMaps: MetalMaps;
  sideMaps: MetalMaps;
  rimMaps: MetalMaps;
  goldMaps: MetalMaps;
  chamberMaps: MetalMaps;
  boltMaps: MetalMaps;
  monogram: MonogramMaps;
};

let bundlePromise: Promise<VaultTextureBundle> | null = null;

export async function createVaultTextureBundle(size = 1024): Promise<VaultTextureBundle> {
  if (!bundlePromise) {
    bundlePromise = (async () => {
      await yieldFrame();
      const steelMaps = createBrushedMetalMaps(size);
      await yieldFrame();
      const latheMaps = createLatheMaps(size);
      await yieldFrame();
      const sideMaps = createSideMaps(size);
      await yieldFrame();
      const rimMaps = createRimMaps(size);
      await yieldFrame();
      const goldMaps = createGoldMaps(size);
      await yieldFrame();
      const chamberMaps = createChamberMaps(size);
      await yieldFrame();
      const boltMaps = createBoltMaps(256);
      await yieldFrame();
      const monogram = createMonogramMaps(size);
      return { steelMaps, latheMaps, sideMaps, rimMaps, goldMaps, chamberMaps, boltMaps, monogram };
    })();
  }
  return bundlePromise;
}

export function disposeVaultTextureBundle(bundle: VaultTextureBundle) {
  disposeMetalMaps(bundle.steelMaps);
  disposeMetalMaps(bundle.latheMaps);
  disposeMetalMaps(bundle.sideMaps);
  disposeMetalMaps(bundle.rimMaps);
  disposeMetalMaps(bundle.goldMaps);
  disposeMetalMaps(bundle.chamberMaps);
  disposeMetalMaps(bundle.boltMaps);
  disposeTextures([bundle.monogram.map, bundle.monogram.roughnessMap, bundle.monogram.bumpMap]);
}

export function disposeMetalMaps(maps: MetalMaps) {
  maps.map.dispose();
  maps.roughnessMap.dispose();
  maps.normalMap.dispose();
  maps.aoMap.dispose();
}

export function disposeTextures(textures: Array<Texture | undefined>) {
  for (const texture of textures) texture?.dispose();
}
