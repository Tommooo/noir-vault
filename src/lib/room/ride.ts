import { BULLET, PRINT, type Camera } from "./engine";

/** Where the print sits on the screen: the middle of it, and how wide it is, in pixels. */
export type Seat = { x: number; y: number; width: number };

const turn = Math.PI / 180;
/** A close look: `across` metres of the thing from side to side, landing at a share of the screen. */
const close = (tx: number, ty: number, tz: number, yaw: number, pitch: number, dist: number, across: number, right: number, down: number, blur: number, w: number, h: number): Camera => ({
  tx, ty, tz, yaw: yaw * turn, pitch: pitch * turn, dist, lens: (w / h) * (dist / across), sx: right * 2 - 1, sy: 1 - down * 2, blur,
});

/** Straight on, with the print exactly where the page has left room for it. */
export function front(seat: Seat, w: number, h: number): Camera {
  const dist = 2.6;
  return { tx: 0, ty: 0, tz: PRINT.paper, yaw: 0, pitch: 0, dist, lens: ((seat.width / PRINT.width) * dist) / h, sx: (seat.x / w) * 2 - 1, sy: 1 - (seat.y / h) * 2, blur: 0 };
}

/** The four stops: the whole piece, the bullet, the clear front with the window in it, and a corner of the frame. */
export function stops(seat: Seat, w: number, h: number): Camera[] {
  const wide = w > h;
  const near = wide ? (w / h) * 0.62 : 1;
  const [right, down] = wide ? [0.66, 0.5] : [0.5, 0.35];
  return [
    front(seat, w, h),
    close(BULLET.x, BULLET.y, PRINT.paper, -30, 7, 0.75, 0.3 * near, right, down, 0.012, w, h),
    close(-0.02, 0.03, PRINT.paper, 47, 4, 1.25, 0.6 * near, right, down, 0.006, w, h),
    // A wide screen steps back further, or the corner would leave the top of it.
    close(-0.2, wide ? 0.3 : 0.28, PRINT.deep, -38, -12, wide ? 0.8 : 0.62, (wide ? 0.52 : 0.3) * near, right, wide ? 0.44 : down, 0.012, w, h),
  ];
}

const ease = (t: number, from: number, to: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** The camera at any point between two stops. It rests a little at each one, so there is time to read. */
export function between(list: Camera[], at: number): Camera {
  const i = Math.min(list.length - 2, Math.max(0, Math.floor(at)));
  const k = ease(Math.min(1, Math.max(0, at - i)), 0.06, 0.94);
  const [a, b] = [list[i], list[i + 1]];
  const mixed = { ...a };
  for (const key of Object.keys(a) as (keyof Camera)[]) mixed[key] = a[key] + (b[key] - a[key]) * k;
  // Distance and lens change by equal steps, which is how a real move in or out feels steady.
  mixed.dist = a.dist * Math.pow(b.dist / a.dist, k);
  mixed.lens = a.lens * Math.pow(b.lens / a.lens, k);
  return mixed;
}

/** Pulls each number towards where it should be, like a spring that never overshoots. True while it is still moving. */
export function follow(now: Camera, speed: Camera, to: Camera, stiff: number, dt: number) {
  let moving = false;
  const fade = Math.exp(-stiff * dt);
  for (const key of Object.keys(now) as (keyof Camera)[]) {
    const gap = now[key] - to[key];
    const push = (speed[key] + stiff * gap) * dt;
    speed[key] = (speed[key] - stiff * push) * fade;
    now[key] = to[key] + (gap + push) * fade;
    if (Math.abs(now[key] - to[key]) > 0.0002 || Math.abs(speed[key]) > 0.001) moving = true;
  }
  return moving;
}
