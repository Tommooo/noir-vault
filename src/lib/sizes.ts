export const SIZES = [
  {
    id: "a4",
    label: "A4",
    name: "Small · A4",
    widthMm: 210,
    heightMm: 300,
    widthCm: 21,
    heightCm: 30,
    pricePence: 5900,
  },
  {
    id: "50x70",
    label: "50×70",
    name: "Large",
    widthMm: 500,
    heightMm: 700,
    widthCm: 50,
    heightCm: 70,
    pricePence: 16900,
  },
] as const;

export type SizeId = (typeof SIZES)[number]["id"];
export type FrameSize = (typeof SIZES)[number];
export type Orientation = "portrait" | "landscape";

export const DEFAULT_SIZE_ID: SizeId = "50x70";
export const FRAME_FACE_MM = 20;
/** What the frame adds to the print's width and height: 5 mm of each side's face sits over the print. */
export const FRAME_ADDS_MM = (FRAME_FACE_MM - 5) * 2;
export const MAX_QTY = 99;
export const MAX_LINES = 30;

export function normalizeSizeId(value: string) {
  const trimmed = value.trim();
  if (trimmed.toLowerCase() === "a4") return "a4";
  return trimmed;
}

export function isSizeId(value: string): value is SizeId {
  const normalized = normalizeSizeId(value);
  return SIZES.some((size) => size.id === normalized);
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
    widthMm: oriented.widthMm + FRAME_ADDS_MM,
    heightMm: oriented.heightMm + FRAME_ADDS_MM,
  };
}
