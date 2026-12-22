export const SIZES = [
  { id: "A3", label: "A3", widthMm: 297, heightMm: 420, widthCm: 29.7, heightCm: 42, pricePence: 8900 },
  { id: "A2", label: "A2", widthMm: 420, heightMm: 594, widthCm: 42, heightCm: 59.4, pricePence: 13900 },
  { id: "50x70", label: "50×70 cm", widthMm: 500, heightMm: 700, widthCm: 50, heightCm: 70, pricePence: 16900 },
  { id: "A1", label: "A1", widthMm: 594, heightMm: 841, widthCm: 59.4, heightCm: 84.1, pricePence: 18900 },
  { id: "70x100", label: "70×100 cm", widthMm: 700, heightMm: 1000, widthCm: 70, heightCm: 100, pricePence: 24900 },
  { id: "A0", label: "A0", widthMm: 841, heightMm: 1189, widthCm: 84.1, heightCm: 118.9, pricePence: 34900 },
] as const;

export type SizeId = (typeof SIZES)[number]["id"];
export type FrameSize = (typeof SIZES)[number];
export type Orientation = "portrait" | "landscape";

export const DEFAULT_SIZE_ID: SizeId = "A3";
export const FRAME_FACE_MM = 20;
export const MAX_QTY = 99;
export const MAX_LINES = 30;

export function isSizeId(value: string): value is SizeId {
  return SIZES.some((size) => size.id === value);
}

export function getSize(id: SizeId): FrameSize {
  const size = SIZES.find((item) => item.id === id);
  if (!size) throw new Error(`Unknown size ${id}`);
  return size;
}

export function orientedSize(size: FrameSize, orientation: Orientation) {
  if (orientation === "landscape") {
    return {
      widthMm: size.heightMm,
      heightMm: size.widthMm,
      widthCm: size.heightCm,
      heightCm: size.widthCm,
    };
  }
  return {
    widthMm: size.widthMm,
    heightMm: size.heightMm,
    widthCm: size.widthCm,
    heightCm: size.heightCm,
  };
}

export function formatDimensions(size: FrameSize, orientation: Orientation) {
  const oriented = orientedSize(size, orientation);
  return `${oriented.widthCm} × ${oriented.heightCm} cm`;
}

export function longEdgeMm(size: FrameSize) {
  return Math.max(size.widthMm, size.heightMm);
}

export function scaleAgainst(sizeId: SizeId, largestId: SizeId) {
  return longEdgeMm(getSize(sizeId)) / longEdgeMm(getSize(largestId));
}

export function overallMm(size: FrameSize, orientation: Orientation = "portrait") {
  const oriented = orientedSize(size, orientation);
  return {
    widthMm: oriented.widthMm + FRAME_FACE_MM * 2,
    heightMm: oriented.heightMm + FRAME_FACE_MM * 2,
  };
}
