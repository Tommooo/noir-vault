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

export const DEFAULT_SIZE_ID: SizeId = "50x70";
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

export function overallMm(size: FrameSize) {
  return {
    widthMm: size.widthMm + FRAME_FACE_MM * 2,
    heightMm: size.heightMm + FRAME_FACE_MM * 2,
  };
}
