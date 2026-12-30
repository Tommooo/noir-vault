import { REST, type View } from "./xray";

/** One camera position, plus how far the picture has shrunk into its frame. */
export type Shot = View & { frame: number };
const shot = (v: Partial<Shot>): Shot => ({ ...REST, frame: 0, ...v });

export const ITEMS = [
  { id: "rolls", count: 32, name: "rolls of cash" },
  { id: "stacks", count: 36, name: "banded stacks" },
  { id: "gold", count: 10, name: "gold bars" },
  { id: "passport", count: 1, name: "passport" },
  { id: "watch", count: 1, name: "watch, still going" },
  { id: "clocks", count: 3, name: "time locks" },
] as const;
export type ItemId = (typeof ITEMS)[number]["id"];

/** Where the camera goes for each thing on the list. */
const LOOK: Record<ItemId, Partial<Shot>> = {
  rolls: { x: -2, y: 11.4, z: -11, far: 30, yaw: -0.24, pitch: 0.1 },
  stacks: { x: 1, y: 0, z: -11, far: 40, yaw: 0.34, pitch: 0.14 },
  gold: { x: 0, y: -13, z: -12, far: 24, yaw: 0.3, pitch: 0.12 },
  passport: { x: -10.9, y: -11.1, z: -9, far: 27, yaw: 0.22, pitch: 0.05 },
  watch: { x: 11, y: -11, z: -9, far: 22, yaw: -0.22, pitch: 0.12 },
  clocks: { x: 0, y: 8, z: 1, far: 34, yaw: 0.2, pitch: -0.08 },
};

/** The five stops on the way down the page, for a wide screen and a tall one. */
export function stops(wide: boolean, frame: { zoom: number; right: number; up: number }): Shot[] {
  const beside = wide ? { right: 0.3 } : { up: 0.36 };
  return [
    shot(wide ? { zoom: 1.02, right: 0.12 } : { zoom: 0.9, up: 0.43 }),
    shot({ yaw: 1.18, pitch: 0.13, z: -7, far: 82, open: 0.45, zoom: wide ? 1.08 : 0.92, ...beside }),
    shot({ yaw: -0.7, pitch: 0.18, z: -9, far: wide ? 70 : 84, open: 1, swing: -1.3, ...beside }),
    shot({ paper: 1, ...(wide ? { zoom: 0.9, right: 0.34 } : { zoom: 0.8, up: 0.5 }) }),
    shot({ ...frame, frame: 1 }),
  ];
}

export function lookAt(item: ItemId, wide: boolean): Shot {
  return shot({ paper: 1, ...(wide ? { right: 0.34 } : { up: 0.5 }), ...LOOK[item] });
}

const ease = (t: number, from = 0, to = 1) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** The shot at any point between two stops. It holds still near each one, so there is time to read. */
export function between(list: Shot[], at: number): Shot {
  const i = Math.min(list.length - 2, Math.max(0, Math.floor(at)));
  const t = Math.min(1, Math.max(0, at - i));
  const [a, b] = [list[i], list[i + 1]];
  const mixed = { ...a };
  // Into the frame: the picture shrinks while it is still white on white, then turns back to black inside the wood.
  const into = b.frame > a.frame;
  for (const key of Object.keys(a) as (keyof Shot)[]) {
    const k = into && key === "paper" ? ease(t, 0.55, 0.85) : into ? ease(t, 0.12, 0.62) : key === "paper" ? ease(t, 0.42, 0.72) : ease(t, 0.14, 0.86);
    mixed[key] = key === "far" ? a.far * Math.pow(b.far / a.far, k) : a[key] + (b[key] - a[key]) * k;
  }
  return mixed;
}

/** Pulls each number of the shot towards where it should be, like a spring that never overshoots. */
export function follow(now: Shot, speed: Shot, to: Shot, stiff: number, dt: number) {
  let moving = false;
  const fade = Math.exp(-stiff * dt);
  for (const key of Object.keys(now) as (keyof Shot)[]) {
    const gap = now[key] - to[key];
    const push = (speed[key] + stiff * gap) * dt;
    speed[key] = (speed[key] - stiff * push) * fade;
    now[key] = to[key] + (gap + push) * fade;
    const small = key === "far" ? 0.02 : 0.0004;
    if (Math.abs(now[key] - to[key]) > small || Math.abs(speed[key]) > small * 4) moving = true;
  }
  return moving;
}
