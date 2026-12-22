export const FINISHES = [
  {
    id: "matte-black",
    label: "Matte Black",
    short: "Black",
    note: "20 mm matte-black wood frame.",
    moulding: "Matte black wood gallery moulding, 20mm face",
    swatch: "#121214",
    edge: "#0a0a0b",
    confirmed: true,
  },
] as const;

export type FinishId = (typeof FINISHES)[number]["id"];
export type FrameFinish = (typeof FINISHES)[number];

export const DEFAULT_FINISH_ID: FinishId = "matte-black";

export function isFinishId(value: string): value is FinishId {
  return FINISHES.some((finish) => finish.id === value);
}

export function getFinish(id: FinishId): FrameFinish {
  const finish = FINISHES.find((item) => item.id === id);
  if (!finish) throw new Error(`Unknown finish ${id}`);
  return finish;
}

export function isPurchasableFinish(value: unknown): value is FinishId {
  return typeof value === "string" && isFinishId(value) && getFinish(value).confirmed;
}

export function resolveFinishId(value: unknown): FinishId {
  return isPurchasableFinish(value) ? value : DEFAULT_FINISH_ID;
}
