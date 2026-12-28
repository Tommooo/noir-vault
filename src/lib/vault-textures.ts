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
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function finishTexture(texture: Texture, color = false) {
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

export function createBrushedMetalMaps(size = 1024) {
  const color = canvas2d(size);
  const rough = canvas2d(size);
  const bump = canvas2d(size);

  color.ctx.fillStyle = "#1a1b1e";
  color.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = "#6a6a6a";
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 3; i += 1) {
    const y = Math.random() * size;
    const shade = 18 + Math.random() * 28;
    color.ctx.strokeStyle = `rgba(${shade + 8}, ${shade + 8}, ${shade + 10}, ${0.08 + Math.random() * 0.16})`;
    color.ctx.lineWidth = 0.6 + Math.random() * 1.4;
    color.ctx.beginPath();
    color.ctx.moveTo(0, y);
    color.ctx.lineTo(size, y + (Math.random() - 0.5) * 2);
    color.ctx.stroke();

    const roughShade = 70 + Math.random() * 90;
    rough.ctx.strokeStyle = `rgba(${roughShade}, ${roughShade}, ${roughShade}, 0.35)`;
    rough.ctx.lineWidth = 0.8 + Math.random();
    rough.ctx.beginPath();
    rough.ctx.moveTo(0, y);
    rough.ctx.lineTo(size, y);
    rough.ctx.stroke();

    const bumpShade = 110 + Math.random() * 50;
    bump.ctx.strokeStyle = `rgba(${bumpShade}, ${bumpShade}, ${bumpShade}, 0.4)`;
    bump.ctx.lineWidth = 0.7;
    bump.ctx.beginPath();
    bump.ctx.moveTo(0, y);
    bump.ctx.lineTo(size, y);
    bump.ctx.stroke();
  }

  const cx = size / 2;
  const cy = size / 2;
  for (let r = 40; r < size * 0.48; r += 7) {
    color.ctx.strokeStyle = "rgba(255,255,255,0.035)";
    color.ctx.lineWidth = 1;
    color.ctx.beginPath();
    color.ctx.arc(cx, cy, r, 0, Math.PI * 2);
    color.ctx.stroke();
  }

  return {
    map: finishTexture(new CanvasTexture(color.canvas), true),
    roughnessMap: finishTexture(new CanvasTexture(rough.canvas)),
    bumpMap: finishTexture(new CanvasTexture(bump.canvas)),
  };
}

export function createMonogramMaps(size = 1024) {
  const color = canvas2d(size);
  const rough = canvas2d(size);
  const bump = canvas2d(size);
  const cx = size / 2;
  const cy = size / 2;

  color.ctx.fillStyle = "#141210";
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

  ring(color.ctx, size * 0.46, size * 0.035, "#c4a46a");
  ring(color.ctx, size * 0.4, size * 0.012, "#e8d7b0");
  ring(bump.ctx, size * 0.46, size * 0.035, "#d0d0d0");
  ring(rough.ctx, size * 0.46, size * 0.035, "#2a2a2a");

  color.ctx.fillStyle = "#f0ddb0";
  color.ctx.font = `600 ${Math.round(size * 0.38)}px "Times New Roman", serif`;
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

export function createGoldGlowTexture(size = 512) {
  const { canvas, ctx } = canvas2d(size);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.5);
  gradient.addColorStop(0, "rgba(232, 196, 122, 0.95)");
  gradient.addColorStop(0.28, "rgba(196, 164, 106, 0.42)");
  gradient.addColorStop(0.62, "rgba(120, 86, 42, 0.12)");
  gradient.addColorStop(1, "rgba(11, 11, 12, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function disposeTextures(textures: Array<Texture | undefined>) {
  for (const texture of textures) texture?.dispose();
}
