import { buildVault, type Pose, type Stuff } from "./scene";

/** The whole vault as one run of numbers: x, y, z, material, density for each corner. */
export type Mesh = { data: Float32Array<ArrayBuffer>; parts: { from: number; count: number; door: boolean; pose: Pose }[] };

const CHANNEL: Record<Stuff, number> = { paper: 0, steel: 1, alloy: 2 };

export function buildMesh(): Mesh {
  const groups = buildVault();
  const total = groups.reduce((n, g) => n + g.pieces.reduce((k, p) => k + p.solid.length, 0), 0);
  const data = new Float32Array(total * 5);
  let v = 0;
  const parts = groups.map(({ pieces, door, pose }) => {
    const from = v;
    for (const { solid, stuff, dense } of pieces) for (const q of solid) { data.set(q, v * 5); data[v * 5 + 3] = CHANNEL[stuff]; data[v * 5 + 4] = dense; v++; }
    return { from, count: v - from, door, pose };
  });
  return { data, parts };
}
