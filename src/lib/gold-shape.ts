/**
 * The melting bar, in numbers. Same shape as artwork/gold.py, which cuts the printed poster.
 * Units: the bar is 2 wide. x right, y up, z towards the viewer.
 */
export const BAR = { w: 1, h: 0.56, d: 0.21, taper: 0.075, round: 0.035 } as const;

/** x, z, neck radius, bulb radius, length, start of melt */
export const DRIPS = [
  [-0.84, 0.1, 0.022, 0.046, 0.52, 0.22],
  [-0.62, 0.13, 0.036, 0.074, 1.3, 0.06],
  [-0.43, 0, 0.02, 0.04, 0.36, 0.34],
  [-0.22, 0.12, 0.03, 0.06, 0.84, 0.16],
  [0.08, 0.13, 0.046, 0.09, 1.8, 0],
  [0.29, 0.02, 0.02, 0.042, 0.5, 0.28],
  [0.49, 0.13, 0.034, 0.068, 1.08, 0.1],
  [0.68, 0.01, 0.018, 0.038, 0.32, 0.4],
  [0.85, 0.1, 0.026, 0.054, 0.76, 0.18],
] as const;

/** Runs down the front face: x, top, bottom, half width, start of melt */
export const RUNS = [
  [-0.62, -0.1, -0.7, 0.095, 0.12],
  [0.08, -0.06, -0.72, 0.115, 0.02],
  [0.49, -0.2, -0.7, 0.085, 0.2],
  [0.85, -0.12, -0.66, 0.06, 0.26],
  [-0.22, -0.26, -0.68, 0.075, 0.3],
  [-0.84, -0.3, -0.66, 0.05, 0.3],
] as const;

export const LONGEST = 4;
/** How far the bar has melted in the finished poster. */
export const POSTER_MELT = 0.85;
/** The poster's camera: where it stands, what it looks at, and how tall the picture is at ten units away. */
export const CAMERA = { eye: [0.35, 1.5, 10], look: [0, -1.1, 0], tall: 4.1, reach: 10 } as const;
export const POOL_Y = -2.66;
export const ART_RATIO = 1.4;

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function smooth(from: number, to: number, value: number) {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far one drip has run. Slow to start, like thick metal. */
export function grow(melt: number, start: number) {
  return smooth(start, 1, melt);
}

/** Height of the falling bead in the poster. */
export function beadHeight(melt: number) {
  const [, , , , length, start] = DRIPS[LONGEST];
  return -BAR.h - length * grow(melt, start) - 0.3 * smooth(0.55, 1, melt) - 0.02;
}

/** Everything about the drips that is the same for the whole frame, ready for the shader. */
export function dripUniforms(melt: number) {
  const a = new Float32Array(DRIPS.length * 4);
  const b = new Float32Array(DRIPS.length * 4);
  DRIPS.forEach(([x, z, neck, bulb, length, start], i) => {
    const g = grow(melt, start);
    const size = bulb * Math.min(1, 0.45 + g);
    a.set([x, z, neck, size], i * 4);
    b.set([-BAR.h - length * g + size, 0.1 + 0.42 * length * g, (0.06 + bulb) * Math.min(1, 0.3 + g), g], i * 4);
  });
  return { a, b };
}

export function runUniforms(melt: number) {
  const out = new Float32Array(RUNS.length * 4);
  RUNS.forEach(([x, top, bottom, half, start], i) => {
    const g = grow(melt, start);
    out.set([x, top, top + (bottom - top) * Math.min(1, g * 1.5), half * Math.min(1, g * 2)], i * 4);
  });
  return out;
}

export const SAG_SAMPLES = 512;
export const SAG_SPAN = 1.3;

/** How far the bottom edge hangs at each x, with its slope, so the shader can join samples without a crease. */
export function sagTable(melt: number, out = new Float32Array(SAG_SAMPLES * 2)) {
  const step = (2 * SAG_SPAN) / (SAG_SAMPLES - 1);
  out.fill(0);
  for (const [cx, , , bulb, length, start] of DRIPS) {
    const amount = (0.07 + 0.13 * Math.min(1, length)) * grow(melt, start);
    if (amount === 0) continue;
    const width = 0.09 + 1.1 * bulb;
    for (let i = 0; i < SAG_SAMPLES; i += 1) {
      const u = (i * step - SAG_SPAN - cx) / width;
      const v = amount * Math.exp(-u * u);
      out[i * 2] += v;
      out[i * 2 + 1] += ((-2 * u) / width) * v * step;
    }
  }
  return out;
}

type Vec = readonly [number, number, number];
/** Studio lights: position, aim, width, height, brightness, colour, soft edge, one-sided fade. */
const LIGHTS: readonly (readonly [Vec, Vec, number, number, number, Vec, number, number])[] = [
  [[-4.6, 2.2, 4.2], [0, -0.6, 0], 3.6, 5, 18, [1, 0.95, 0.88], 0.32, 0],
  [[0.4, 4.6, 0.6], [0, 0, 0], 5, 2, 16, [1, 0.97, 0.93], 0.32, 0],
  [[4.2, 0, 2.2], [0, -0.8, 0], 1, 7, 30, [1, 0.95, 0.88], 0.32, 0],
  [[-3.4, -0.8, -1.4], [0, -1, 0], 0.8, 6, 20, [0.95, 0.97, 1], 0.32, 0],
  [[3.4, -0.4, -1.6], [0, -1, 0], 0.8, 6, 20, [1, 0.97, 0.92], 0.32, 0],
  [[0.7, -1.2, 11.5], [0, -0.2, 0], 4.8, 7, 2.35, [1, 0.94, 0.86], 0.42, 1],
  [[0, 3.3, -9], [0, -2, 0], 20, 0.7, 8, [1, 0.52, 0.16], 0.32, 0],
];
export const LIGHT_COUNT = LIGHTS.length;

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => {
  const size = Math.hypot(...a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};

/** The lights as the shader wants them. `on` is each light's dimmer, `sweep` slides the big front card sideways. */
export function lightUniforms(on: readonly number[], sweep: number) {
  const place = new Float32Array(LIGHT_COUNT * 4);
  const across = new Float32Array(LIGHT_COUNT * 4);
  const up = new Float32Array(LIGHT_COUNT * 4);
  const colour = new Float32Array(LIGHT_COUNT * 4);
  const front = new Float32Array(LIGHT_COUNT * 4);
  const span = new Float32Array(LIGHT_COUNT * 4);
  LIGHTS.forEach(([at, aim, width, height, power, tint, soft, fade], i) => {
    const spot: Vec = fade ? [at[0] + sweep, at[1], at[2]] : at;
    const facing = unit(minus(aim, at));
    const right = unit(cross([0, 1, 0], facing));
    const top = cross(facing, right);
    place.set([...spot, fade], i * 4);
    across.set([right[0] / width, right[1] / width, right[2] / width, soft], i * 4);
    up.set([top[0] / height, top[1] / height, top[2] / height, 0], i * 4);
    colour.set([tint[0] * power * on[i], tint[1] * power * on[i], tint[2] * power * on[i], on[i]], i * 4);
    front.set([...facing, 1 / width], i * 4);
    span.set([1 / height, 0, 0, 0], i * 4);
  });
  return { place, across, up, colour, front, span };
}

/** Camera axes for an eye position, always looking at the same spot. */
export function cameraBasis(eye: Vec) {
  const forward = unit(minus(CAMERA.look as Vec, eye));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  return new Float32Array([...right, ...up, ...forward]);
}
