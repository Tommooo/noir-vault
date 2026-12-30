import { ball, box, gear, lathe, plate, put, ring, ringGear, rod, rounded, strip, torus, tube, type P2, type P3, type Solid } from "./shapes";

/** What a part is made of decides its colour, as it does on an airport scanner. */
export type Stuff = "paper" | "steel" | "alloy";
export type Piece = { solid: Solid; stuff: Stuff; dense: number };
/**
 * How a set of parts moves as the lock opens (0 shut, 1 open), as plain numbers so a worker can send it over.
 * `turn` and `orbit` are [where it starts, how far it goes]; `tick` is turns a second for the clocks.
 */
export type Pose = { at?: P2; move?: P2; turn?: P2; orbit?: [number, number, number]; tick?: number };
export type Group = { pieces: Piece[]; door: boolean; pose: Pose };

const TAU = Math.PI * 2;
export const BOLTS = 16;
/** Teeth: sun 24, planets 21, ring 66. The sizes follow, so they really mesh. */
const M = 1 / 3;
const [SUN, PLANET, RING] = [24, 21, 66];

function dice(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

/** `found` is told each time something is put inside, so the list on the page can be checked against the picture. */
export function buildVault(found: (what: "rolls" | "stacks" | "gold") => void = () => {}): Group[] {
  const groups: Group[] = [];
  const add = (door: boolean, pieces: Piece[], pose: Pose = {}) => groups.push({ door, pieces, pose });
  const steel = (solid: Solid, dense = 1): Piece => ({ solid, stuff: "steel", dense });
  const alloy = (solid: Solid, dense = 1): Piece => ({ solid, stuff: "alloy", dense });
  const paper = (solid: Solid, dense = 1): Piece => ({ solid, stuff: "paper", dense });
  const round = (n: number, r: number, f: (x: number, y: number, a: number, i: number) => void, turn = 0) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; f(r * Math.cos(a), r * Math.sin(a), a, i); }
  };

  // What is locked away, behind the door: rolls on the top shelf, stacks in the middle, gold and pocket things below.
  const roll = dice(11);
  const jolt = (k: number) => (roll() - 0.5) * k;
  const inside: Piece[] = [];
  for (const [y, half] of [[6.45, 18.4], [-6.5, 18.4], [-16.4, 9.8]]) inside.push(steel(put(box(half * 2, 0.22, 9), 0, y, -12.5), 0.12));
  inside.push(steel(ring(19.35, 19.6, -26, -7, 160), 0.05), steel(ring(18.4, 19.6, -7.4, -7, 160), 0.35));

  const wound = (turns: number, r0: number, gap: number, start: number): P2[] => {
    const n = Math.round(turns * 22);
    const line = (off: number) => Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = (i / 22) * TAU; const r = r0 + (gap * i) / 22 + off;
      return [r * Math.cos(a + start), r * Math.sin(a + start)];
    });
    return [...line(gap * 0.3), ...line(-gap * 0.3).reverse()];
  };
  [[8.13, 11, 0], [10.86, 10, 0], [13.6, 7, 0], [16.3, 4, 0]].forEach(([y, n]) => {
    for (let i = 0; i < n; i++) {
      found("rolls");
      const turns = 7 + roll() * 1.6;
      const [x, back, deep] = [(i - (n - 1) / 2) * 3.18 + jolt(0.1), -9.4 - roll() * 2.4, 5.2];
      inside.push(paper(put(strip(wound(turns, 0.34, 0.139, roll() * TAU), back - deep, back), x, y), 0.32));
      inside.push(paper(put(ring(1.5, 1.62, back - deep * 0.6, back - deep * 0.4, 40), x, y), 2.2));
    }
  });

  const [W, H, D] = [9.6, 4.08, 1.0];
  [[4.2, 3, 0], [-0.1, 4, 0], [-4.35, 3, 0]].forEach(([y0, n]) => {
    for (let i = 0; i < n; i++) {
      const layers = 1 + Math.floor(roll() * 3);
      for (let deep = 0; deep < layers; deep++) {
        found("stacks");
        const [x, y, z, t] = [(i - (n - 1) / 2) * (W + 0.28) + jolt(0.25), y0 + jolt(0.08), -9.6 - deep * 2.6, jolt(0.02)];
        for (let k = 0; k < 7; k++) inside.push(paper(put(box(W, H, D / 7), x + jolt(0.16), y + jolt(0.1), z + (k - 3) * (D / 7), t + jolt(0.014)), 0.5));
        inside.push(paper(put(box(1.55, H + 0.14, D + 0.12), x + jolt(0.2), y, z, t), 0.55));
      }
    }
  });

  // Stacks on their sides, spines out, either end of the middle shelf.
  for (const y of [4.2, -4.35]) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    found("stacks");
    const [x, t] = [side * (15.35 + i * 1.12), jolt(0.03)];
    for (let k = 0; k < 6; k++) inside.push(paper(put(box(D / 6 - 0.03, H + jolt(0.12), W * 0.62), x + (k - 2.5) * (D / 6), y, -12.4 + jolt(0.2), t), 0.42));
    inside.push(paper(put(box(D + 0.1, H + 0.14, 1.55), x, y, -12.4, t), 0.4));
  }

  // Gold, end on.
  [4, 3, 2, 1].forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      found("gold");
      const [x, y] = [(i - (n - 1) / 2) * 3.0 + jolt(0.08), -15.45 + row * 1.72];
      const end: P2[] = [[-1.38, -0.82], [1.38, -0.82], [1.06, 0.78], [-1.06, 0.78]];
      inside.push(steel(put(box(1.3, 0.7, 0.2), x, y, -9), 2.4));
      inside.push(steel(put(strip(end, -15.6 + jolt(0.8), -9 + jolt(0.8)), x, y), 0.33));
    }
  });
  add(false, inside);

  // A passport, chip and all.
  const pass: Piece[] = [paper(rounded(5.42, 7.7, 0.35, 0.22), 1.5), paper(rounded(5.6, 7.9, 0.4, 0.05), 3)];
  const loop: P3[] = [];
  for (let k = 0; k < 5; k++) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) loop.push([sx * (2.3 - k * 0.13), sy * (3.35 - k * 0.13), 0.2]);
  pass.push(steel(tube(loop, 0.022, 4), 14), steel(put(box(0.62, 0.62, 0.08), 1.2, 2.1, 0.2), 5), steel(ring(1.0, 1.06, 0.18, 0.24, 60), 5), steel(ring(0.44, 0.5, 0.18, 0.24, 40), 5));
  add(false, pass.map((q) => ({ ...q, solid: put(q.solid, -10.9, -11.1, -9, 0.16) })));

  // A wristwatch, lying open.
  const watch: Piece[] = [
    steel(ring(1.16, 1.42, -0.35, 0.35, 64), 1.5), steel(ring(1.0, 1.18, 0.1, 0.42, 64), 1.6), steel(ring(0.01, 1.16, -0.35, -0.29, 64), 1.6),
    steel(put(rod(0.17, 0, 0.36, 14, 0.04), 1.42, 0, 0, 0, Math.PI / 2), 3), steel(put(box(0.07, 0.78, 0.05), 0.24, 0.3, 0.2, -0.7), 9), steel(put(box(0.06, 1.0, 0.05), -0.36, 0.28, 0.2, 0.92), 9),
    steel(put(ring(0.01, 0.62, -0.24, -0.16, 40), 0.1, -0.3), 4),
  ];
  for (const [x, y, r, t] of [[-0.42, 0.34, 0.4, 26], [0.4, 0.42, 0.33, 22], [-0.5, -0.4, 0.34, 22], [0.62, -0.28, 0.26, 18], [0, 0, 0.3, 20]]) watch.push(steel(put(gear(t, r, r * 0.6, -0.12, -0.02, 0.07), x, y), 6));
  round(12, 1.06, (x, y, a) => watch.push(steel(put(box(0.16, 0.05, 0.06), x, y, 0.2, a), 9)));
  for (const s of [-1, 1]) for (let k = 0; k < 11; k++) {
    const [bend, y] = [0.05 * k * k * 0.05, s * (1.62 + k * 0.42)];
    for (const [x, w] of [[-0.55, 0.42], [0, 0.6], [0.55, 0.42]]) watch.push(steel(put(box(w * (1 - k * 0.018), 0.36, 0.26), x * (1 - k * 0.018) + s * bend * 3, y, 0), 1.7));
    watch.push(steel(put(put(rod(0.045, -0.78, 0.78, 8, 0.01), 0, 0, 0, 0, Math.PI / 2), s * bend * 3, y + s * 0.21, 0), 7));
  }
  add(false, watch.map((q) => ({ ...q, solid: put(put(q.solid, 0, 0, 0, -0.42).map(([a, b, c]): P3 => [a * 1.25, b * 1.25, c]), 11, -11, -9) })));

  // The wall the door sits in.
  const wall: Piece[] = [
    alloy(ring(21.7, 25.2, -6, -1, 160), 0.1), steel(ring(21.7, 22.15, -6, 0.4, 160), 0.1), steel(ring(24.75, 25.2, -6, 0.2, 160), 0.1),
  ];
  round(48, 23.5, (x, y, _a, i) => {
    wall.push(steel(put(rod(0.42, -3.2, 0.4, 14), x, y), 0.17));
    if (i % 3 === 0) wall.push(steel(put(ring(0.42, 0.72, 0.1, 0.45, 18), x, y), 0.7));
  });
  // The square frame it all hangs in.
  const square = (x: number, y: number, k: number): P2[] => Array.from({ length: 48 }, (_, i): P2 => {
    const [q, a] = [Math.floor(i / 12), ((i % 12) / 11) * (Math.PI / 2)];
    const t = q * (Math.PI / 2) + a; const [sx, sy] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][q];
    return [sx * (x - k) + k * Math.cos(t), sy * (y - k) + k * Math.sin(t)];
  });
  wall.push(steel(plate(square(29.6, 41.6, 2.2), square(28.9, 40.9, 1.5), -7, -0.5), 0.13), steel(plate(square(27.4, 39.4, 1.2), square(27.15, 39.15, 1), -5, -1), 0.13), alloy(plate(square(29.6, 41.6, 2.2), square(27.4, 39.4, 1.2), -2, -1.4), 0.3));
  for (let i = 0; i < 44; i++) {
    const long = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    const [x, y] = k < 13 ? [long * 28.3, -37.2 + k * 6.2] : [-25 + (k - 13) * 6.25, long * 40.3];
    wall.push(steel(put(rod(0.42, -4.6, 0.2, 14), x, y), 0.2), steel(put(ring(0.42, 0.72, -0.1, 0.25, 6), x, y), 0.8));
  }
  // Rods that lock it to the floor and ceiling, up in the corners.
  for (const x of [-20.5, 20.5]) for (const y of [-36.5, 36.5]) {
    const up = (solid: Solid, along: number) => put(put(solid, 0, 0, 0, 0, 0, Math.PI / 2), x, y + along, -3.4);
    wall.push(steel(up(rod(1.15, -5.4, 5.4, 30, 0.3), 0), 0.34), steel(up(rod(0.62, -4.2, 5.6, 20, 0.1), 0), -0.28));
    for (const k of [-4.4, 0, 4.4]) wall.push(alloy(up(ring(1.15, 1.75, -0.5, 0.5, 30), k), 0.5));
    const coil: P3[] = Array.from({ length: 200 }, (_, k): P3 => [x + 0.86 * Math.cos(k * 0.42), y - 3.8 + (k / 200) * 7.6, -3.4 + 0.86 * Math.sin(k * 0.42)]);
    wall.push(steel(tube(coil, 0.09, 6), 2.2));
  }
  // The steel buried in the wall round it.
  for (let i = -9; i <= 9; i++) for (const [z, n] of [[-9, 0], [-13, 2.6]]) {
    wall.push(steel(put(put(rod(0.3, -52, 52, 10, 0.02), 0, 0, 0, 0, 0, Math.PI / 2), i * 5.2 + n, 0, z), 0.085));
  }
  for (let i = -10; i <= 10; i++) for (const [z, n] of [[-9.6, 0], [-13.6, 2.6]]) wall.push(steel(put(put(rod(0.3, -50, 50, 10, 0.02), 0, 0, 0, 0, Math.PI / 2), 0, i * 5.2 + n, z), 0.085));
  // Hinges, on the left.
  for (const y of [-11.5, 11.5]) {
    wall.push(steel(put(rod(1.55, -4.1, 4.1, 30, 0.3), -25.6, y, 0.6, 0, 0, Math.PI / 2), 0.17));
    for (const k of [-2.8, 0, 2.8]) wall.push(steel(put(ring(1.55, 2.0, -0.35, 0.35, 30), -25.6, y + k, 0.6, 0, 0, Math.PI / 2), 0.3));
  }
  add(false, wall);

  // The door itself.
  const door: Piece[] = [
    alloy(ring(0.01, 20.9, -5.2, -4.8, 160), 0.16), alloy(ring(0.01, 21.3, 2.3, 2.6, 160), 0.16),
    steel(ring(20.6, 21.3, -5.2, 2.6, 160), 0.085), steel(ring(18.9, 19.2, -4.4, 1.8, 140), 0.09),
  ];
  round(BOLTS, 17, (x, y, a) => {
    door.push(alloy(put(box(1.0, 2.5, 2.7), x, y, -1.4, a), 0.24));
    for (const s of [-1, 1]) door.push(steel(put(rod(0.2, -3, 0.4, 10, 0.05), x - Math.sin(a) * s, y + Math.cos(a) * s), 0.32));
  }, TAU / BOLTS / 2);
  // Ball race round the ring gear, and the hub's own.
  door.push(steel(ring(12.9, 13.12, -1.2, 0.2, 120), 0.3), steel(ring(12.05, 12.22, -1.2, 0.2, 120), 0.3));
  round(52, 12.56, (x, y) => door.push(steel(put(ball(0.32, 10), x, y, -0.5), 0.75)));
  door.push(steel(ring(2.35, 2.55, -4.2, -2.6, 48), 0.3), steel(ring(1.45, 1.6, -4.2, -2.6, 48), 0.3));
  round(13, 1.97, (x, y) => door.push(steel(put(ball(0.34, 12), x, y, -3.4), 0.9)));
  add(true, door);

  // The bolts: shut, they reach into the wall.
  round(BOLTS, 1, (cx, cy, a, i) => {
    const lie = (solid: Solid, along: number) => put(put(solid, 0, 0, 0, 0, Math.PI / 2), along, 0, -1.4);
    const bolt = [
      steel(lie(rod(0.86, -4.2, 4.2, 26, 0.22), 18.9), 0.3), steel(lie(rod(0.4, -2.6, 3.0, 16, 0.1), 18.5), -0.26),
      steel(lie(ring(0.86, 1.18, -0.24, 0.24, 26), 15.2), 0.5),
    ];
    if (i % 2 === 0) {
      const coil: P3[] = Array.from({ length: 121 }, (_, k): P3 => [15.6 + (k / 120) * 2.5, 1.12 * Math.cos((k / 120) * TAU * 7), 1.12 * Math.sin((k / 120) * TAU * 7) - 1.4]);
      bolt.push(steel(tube(coil, 0.1, 6), 1.5));
    }
    add(true, bolt.map((b) => ({ ...b, solid: put(b.solid, 0, 0, 0, a) })), { move: [-cx * 2.6, -cy * 2.6] });
  }, TAU / BOLTS / 2);

  // The ring that pulls them, with an arm to each.
  const pull: Piece[] = [alloy(ring(13.55, 14.35, -2.5, -2.0, 140), 0.75), steel(ring(13.55, 13.7, -2.7, -1.8, 140), 0.6), steel(ring(14.2, 14.35, -2.7, -1.8, 140), 0.6)];
  round(BOLTS, 13.95, (x, y) => pull.push(steel(put(rod(0.34, -2.9, -1.5, 14, 0.06), x, y), 0.6)), TAU / BOLTS / 2);
  add(true, pull, { turn: [0, 0.16] });

  // The gear train. One turn of the sun moves everything else by its teeth.
  const spin = TAU * 1.5;
  const [rs, rp, rr] = [(SUN * M) / 2, (PLANET * M) / 2, (RING * M) / 2];
  const carrier = (spin * SUN) / (SUN + RING);
  add(true, [steel(ringGear(RING, rr, 11.95, -1.0, 0, 0.34), 0.62)]);
  add(true, [steel(gear(SUN, rs, 2.75, -1.1, 0.1, 0.34), 0.62), steel(ring(1.05, 1.45, -4.6, 6.2, 40), 0.1), steel(rod(0.62, -4.9, 6.6, 24), 0.09)], { turn: [0, spin] });
  const arms: Piece[] = [alloy(ring(2.9, 3.7, -1.9, -1.4, 80), 0.6)];
  round(4, 1, (_x, _y, a) => arms.push(alloy(put(put(box(5.4, 1.15, 0.5), 6.2, 0, -1.65), 0, 0, 0, a), 0.6)), TAU / 8);
  add(true, arms, { turn: [0, carrier] });
  round(4, rs + rp, (_x, _y, a) => {
    const p: Piece[] = [steel(gear(PLANET, rp, 2.55, -1.1, 0.1, 0.34), 0.62), steel(ring(0.55, 1.0, -1.9, 0.6, 28), 0.4), steel(rod(0.36, -2.3, 0.9, 16, 0.08), 0.5)];
    round(5, 1.78, (x, y, b) => p.push(steel(put(box(1.62, 0.42, 0.7), x, y, -0.5, b), 0.6)));
    add(true, p, { orbit: [rs + rp, a, carrier], turn: [Math.PI / PLANET + (a * (SUN + PLANET)) / PLANET, carrier - (spin - carrier) * (SUN / PLANET)] });
  }, TAU / 8);

  // Three clock movements, the way real vaults keep time. They sit off-centre and never line up.
  [[-6.6, 6.9, 1], [0, 9.2, -1.4], [6.6, 6.9, 0.8]].forEach(([x, y, rate]) => {
    add(true, [alloy(put(ring(0.01, 1.95, 0.7, 0.85, 60), x, y), 0.5), steel(put(ring(1.8, 1.98, 0.6, 1.7, 60), x, y), 0.5)]);
    const spiral: P3[] = Array.from({ length: 150 }, (_, k): P3 => [(0.2 + (k / 150) * 0.62) * Math.cos(k * 0.26), (0.2 + (k / 150) * 0.62) * Math.sin(k * 0.26), 1.35]);
    add(true, [steel(tube(spiral, 0.035, 5), 5)], { at: [x - 0.75, y - 0.55] });
    for (const [dx, dy, r, t, k] of [[-0.75, -0.55, 0.95, 34, 1], [0.55, -0.6, 0.62, 22, -1.55], [0.35, 0.62, 0.8, 28, 1.2]])
      add(true, [steel(gear(t, r, r * 0.72, 1.0, 1.15, 0.12), 2.2), steel(ring(0.08, 0.2, 0.8, 1.5, 14), 1.2), ...[0, 1, 2, 3].map((q) => steel(put(put(box(r * 0.62, 0.09, 0.13), r * 0.44, 0, 1.07), 0, 0, 0, (q * TAU) / 4), 2.2))], { at: [x + dx, y + dy], turn: [0, TAU * rate * k * 2], tick: rate * k * 0.05 });
  });

  // The combination lock: four notched wheels on one spindle.
  [0, 1, 2, 3].forEach((k) =>
    add(true, [steel(put(gear(3 + k, 1.75, 1.0, -4 + k * 0.55, -3.7 + k * 0.55, 0.3), 0, 0), 0.7), steel(ring(1.85, 2.05, -4 + k * 0.55, -3.7 + k * 0.55, 60), 0.7)], { at: [0, -8.3], turn: [0.9 + k * 1.3, -0.9 - k * 1.3] }));
  add(true, [steel(put(rod(0.42, -4.4, 4.6, 20), 0, -8.3), 0.16), steel(put(lathe([[1.9, 2.9], [2.15, 2.9], [2.15, 3.3], [1.5, 4.5], [1.2, 4.5], [1.2, 4.2], [1.9, 3.2]], 60), 0, -8.3), 0.55),
    ...Array.from({ length: 50 }, (_, i) => steel(put(put(box(i % 5 ? 0.16 : 0.32, 0.05, 0.16), 2.5, 0, 2.9), 0, -8.3, 0, 0).map((p) => { const a = (i / 50) * TAU; const [u, v] = [p[0], p[1] + 8.3]; return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a) - 8.3, p[2]] as P3; }), 3))]);

  // The wheel you turn, in front of it all.
  const wheel: Piece[] = [steel(torus(7.4, 0.52, 110, 18), 1.25), steel(torus(7.4, 0.36, 110, 14), -1.2), steel(ring(1.45, 2.3, 5.6, 6.6, 48), 0.3), steel(ring(0.62, 1.45, 5.3, 7.1, 40), 0.2)];
  wheel[0].solid = put(wheel[0].solid, 0, 0, 6.1);
  wheel[1].solid = put(wheel[1].solid, 0, 0, 6.1);
  round(5, 1, (_x, _y, a) => {
    const lie = (solid: Solid, along: number) => put(put(put(solid, 0, 0, 0, 0, Math.PI / 2), along, 0, 6.1), 0, 0, 0, a);
    wheel.push(steel(lie(rod(0.42, -2.3, 2.3, 18), 4.6), 0.8), steel(lie(lathe([[0, -1.6], [0.36, -1.6], [0.62, -0.4], [0.5, 1.2], [0.3, 1.6], [0, 1.6]], 20), 9.5), 0.8));
  }, TAU / 4);
  add(true, wheel, { turn: [0, spin] });

  return groups;
}
