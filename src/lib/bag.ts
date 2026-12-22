import { isArtworkSlug, isSizeAvailable } from "@/lib/artworks";
import { DEFAULT_FINISH_ID, isPurchasableFinish, resolveFinishId, type FinishId } from "@/lib/finishes";
import { isSizeId, MAX_LINES, MAX_QTY, normalizeSizeId, type SizeId } from "@/lib/sizes";

export const BAG_STORAGE_KEY = "nv.bag.v51";
export const LEGACY_BAG_STORAGE_KEY = "nv.bag.v5";
export const LEGACY_BAG_STORAGE_KEYS = ["nv.bag.v5", "nv.bag.v3"] as const;

export type BagLine = {
  artworkId: string;
  size: SizeId;
  finish: FinishId;
  quantity: number;
};

export function lineKey(line: Pick<BagLine, "artworkId" | "size" | "finish">) {
  return `${line.artworkId}:${line.size}:${line.finish}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

export function restoreBag(raw: string | null): BagLine[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed) || parsed.length > MAX_LINES) return [];

  const merged = new Map<string, BagLine>();
  for (const entry of parsed) {
    const row = asRecord(entry);
    if (!row) continue;
    const artworkId = typeof row.artworkId === "string" ? row.artworkId : "";
    const size = normalizeSizeId(typeof row.size === "string" && row.size ? row.size : "50x70");
    const quantity = Number(row.quantity);
    if (!isArtworkSlug(artworkId) || !isSizeId(size) || !isSizeAvailable(artworkId, size)) continue;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) continue;
    const finish = resolveFinishId(row.finish ?? DEFAULT_FINISH_ID);
    const line: BagLine = { artworkId, size, finish, quantity };
    const key = lineKey(line);
    const existing = merged.get(key);
    if (existing) {
      existing.quantity = Math.min(MAX_QTY, existing.quantity + quantity);
    } else {
      merged.set(key, line);
    }
  }
  return [...merged.values()].slice(0, MAX_LINES);
}

export function addBagLine(lines: BagLine[], incoming: BagLine): BagLine[] {
  if (!isPurchasableFinish(incoming.finish)) return lines;
  if (!isArtworkSlug(incoming.artworkId) || !isSizeAvailable(incoming.artworkId, incoming.size)) return lines;
  const key = lineKey(incoming);
  const existing = lines.find((line) => lineKey(line) === key);
  if (!existing) return [...lines, { ...incoming, quantity: Math.min(MAX_QTY, incoming.quantity) }];
  return lines.map((line) =>
    lineKey(line) === key
      ? { ...line, quantity: Math.min(MAX_QTY, line.quantity + incoming.quantity) }
      : line,
  );
}

export function readStoredBag(): string | null {
  try {
    const current = localStorage.getItem(BAG_STORAGE_KEY);
    if (current) return current;
    for (const key of LEGACY_BAG_STORAGE_KEYS) {
      const legacy = localStorage.getItem(key);
      if (!legacy) continue;
      const migrated = restoreBag(legacy);
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(migrated));
      return JSON.stringify(migrated);
    }
    return null;
  } catch {
    return null;
  }
}

export function writeStoredBag(lines: BagLine[]) {
  try {
    localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(lines));
  } catch {
    /* the bag stays in memory for this visit */
  }
  window.dispatchEvent(new Event("nv-bag"));
}
