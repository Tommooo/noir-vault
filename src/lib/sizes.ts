export const SIZES = [
  { id: "A2", label: "A2", widthMm: 420, heightMm: 594, pricePence: 13900 },
  { id: "50x70", label: "50×70cm", widthMm: 500, heightMm: 700, pricePence: 16900 },
  { id: "A1", label: "A1", widthMm: 594, heightMm: 841, pricePence: 19900 },
  { id: "60x90", label: "60×90cm", widthMm: 600, heightMm: 900, pricePence: 21900 },
  { id: "70x100", label: "70×100cm", widthMm: 700, heightMm: 1000, pricePence: 24900 },
] as const;

export type SizeId = (typeof SIZES)[number]["id"];
export type FrameSize = (typeof SIZES)[number];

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
