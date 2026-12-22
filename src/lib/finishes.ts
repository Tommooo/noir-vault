export const FINISHES = [
  {
    id: "matte-black",
    label: "Matte Black",
    short: "Black",
    note: "Default. 20 mm UK timber, matte-black wood, ready to hang.",
    moulding: "Matte black wood gallery moulding, 20mm face",
    swatch: "#1a1917",
    edge: "#3a342c",
    confirmed: true,
  },
  {
    id: "natural-oak",
    label: "Natural Oak",
    short: "Oak",
    note: "Coming soon. Natural Oak is not available to order until UK trade framing confirms it.",
    moulding: "Natural oak wood gallery moulding, 20mm face",
    swatch: "#c4a574",
    edge: "#e2d0b0",
    confirmed: false,
  },
  {
    id: "smoked-walnut",
    label: "Smoked Walnut",
    short: "Walnut",
    note: "Coming soon. Smoked Walnut is not available to order until UK trade framing confirms it.",
    moulding: "Smoked walnut wood gallery moulding, 20mm face",
    swatch: "#4a3428",
    edge: "#6d5344",
    confirmed: false,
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
