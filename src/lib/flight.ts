import data from "./flight-data.json";

/** Two flights were filmed: one for wide screens, one for upright phones. Both come from artwork/real. */
export type Cut = "wide" | "tall";
type Reel = { aspect: number; over: number; cell: [number, number]; cols: number; keys: number[][]; at: number[]; far: [number, number][] };
type V3 = [number, number, number];
export type Camera = { p: V3; r: V3; u: V3; f: V3; half: number; sx: number; sy: number };

export const REELS = data as unknown as Record<Cut, Reel>;
/** Where the camera pauses, in screens of scroll. Each has one extra picture at full sharpness. */
export const STOPS = [0, 1.16, 2.12, 2.96, 3.84, 4.73, 5.73] as const;
export const END = 5.9;

/** When each caption is on screen. It arrives as the camera does and leaves as it moves on. */
const CAPTION_TIMES = [[0.92, 1.48], [1.8, 2.42], [2.68, 3.24], [3.52, 4.14], [4.48, 4.98], [5.36, Infinity]] as const;
export const captionAt = (s: number) => CAPTION_TIMES.findIndex(([from, to]) => s >= from && s < to);

/** Where to come to rest: on the nearest real picture, since the ones made up between two of them are softer. The first screen stays put. */
export const restAt = (cut: Cut, s: number) => (s < 0.45 ? s : REELS[cut].at.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a)));

/** A curve through every key that never overshoots one: the same sum as SciPy's PCHIP, which placed the real camera. */
function curve(t: number[], y: number[]) {
  const h = t.slice(1).map((v, i) => v - t[i]);
  const m = h.map((v, i) => (y[i + 1] - y[i]) / v);
  const edge = (h0: number, h1: number, m0: number, m1: number) => {
    const d = ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1);
    if (Math.sign(d) !== Math.sign(m0)) return 0;
    return Math.sign(m0) !== Math.sign(m1) && Math.abs(d) > 3 * Math.abs(m0) ? 3 * m0 : d;
  };
  const n = t.length - 1;
  const d = t.map((_, i) => {
    if (i === 0) return edge(h[0], h[1], m[0], m[1]);
    if (i === n) return edge(h[n - 1], h[n - 2], m[n - 1], m[n - 2]);
    if (m[i - 1] * m[i] <= 0) return 0;
    const [a, b] = [2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]];
    return (a + b) / (a / m[i - 1] + b / m[i]);
  });
  return (s: number) => {
    const at = Math.min(t[n], Math.max(t[0], s));
    const i = Math.max(0, Math.min(n - 1, t.findIndex((v) => v > at) - 1 + (at >= t[n] ? n + 1 : 0)));
    const k = (at - t[i]) / h[i];
    const [a, b] = [k * k * (3 - 2 * k), k * (1 - k) * h[i]];
    return y[i] * (1 - a) + y[i + 1] * a + b * ((1 - k) * d[i] - k * d[i + 1]);
  };
}

const paths = Object.fromEntries(
  Object.entries(REELS).map(([cut, { keys }]) => [
    cut,
    keys[0].slice(1).map((_, column) =>
      curve(
        keys.map(([when]) => when),
        // Distance from the poster is eased by ratio, so the push-in feels even.
        keys.map(([, ...row]) => (column === 1 ? Math.log(-row[1]) : row[column])),
      ),
    ),
  ]),
) as Record<Cut, ((s: number) => number)[]>;

export function poseAt(cut: Cut, s: number) {
  const row = paths[cut].map((at) => at(s));
  row[1] = -Math.exp(row[1]);
  return row;
}

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The camera at this point of the scroll. `lean` steps it to the side or up while it keeps looking at the same spot. */
export function cameraAt(cut: Cut, s: number, lean: readonly [number, number] = [0, 0]): Camera {
  const [px, py, pz, qx, qy, qz, across, sx, sy] = poseAt(cut, s);
  const reach = Math.hypot(px - qx, py - qy, pz - qz);
  const p: V3 = [px + lean[0] * reach, py, pz + lean[1] * reach];
  const f = unit([qx - p[0], qy - p[1], qz - p[2]]);
  const r = unit([1 - f[0] * f[0], -f[0] * f[1], -f[0] * f[2]]);
  const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { p, r, u, f, half: Math.tan((across * Math.PI) / 360), sx, sy };
}

/** Which part of the picture a screen of this shape shows, as shares of it. Matches `.frame` in Dive.module.css at the start. */
export function cropFor(cut: Cut, aspect: number, s = 0) {
  const t = Math.min(1, Math.max(0, s / 0.9));
  const ease = t * t * (3 - 2 * t);
  const centre = cut === "wide" ? 0.7 - 0.2 * ease : 0.5;
  // Tall phones have wall to spare at the start, so the print begins 15% bigger there.
  const across = Math.max(aspect, REELS[cut].aspect * (cut === "tall" ? 1.15 - 0.15 * ease : 1));
  const [w, h] = [aspect / across, REELS[cut].aspect / across];
  return { x: centre * (1 - w), y: cut === "wide" ? (1 - h) / 2 : 0, w, h };
}

/** Where a point of the scene lands in the picture, as shares of it, and how far away it is. */
export function project(camera: Camera, point: V3, aspect: number) {
  const d: V3 = [point[0] - camera.p[0], point[1] - camera.p[1], point[2] - camera.p[2]];
  const z = dot(d, camera.f);
  return { x: dot(d, camera.r) / z / camera.half / 2 - camera.sx + 0.5, y: 0.5 - (dot(d, camera.u) / z / camera.half / 2 - camera.sy) * aspect, z };
}
