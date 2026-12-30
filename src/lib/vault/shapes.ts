/** Closed solids as loose triangles. Closed matters: the X-ray adds up how much material a ray crosses. */
export type P2 = [number, number];
export type P3 = [number, number, number];
export type Solid = P3[];

const TAU = Math.PI * 2;

/** Turns every face outward, whichever way round it was built. */
function outward(s: Solid): Solid {
  let v = 0;
  for (let i = 0; i < s.length; i += 3) {
    const [a, b, c] = [s[i], s[i + 1], s[i + 2]];
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  if (v < 0) for (let i = 0; i < s.length; i += 3) [s[i + 1], s[i + 2]] = [s[i + 2], s[i + 1]];
  return s;
}

const quad = (s: Solid, a: P3, b: P3, c: P3, d: P3) => s.push(a, b, c, a, c, d);

export const circle = (r: number, n: number, turn = 0): P2[] =>
  Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * TAU + turn), r * Math.sin((i / n) * TAU + turn)]);

/** A flat plate between two outlines with the same number of points. */
export function plate(outer: P2[], inner: P2[], z0: number, z1: number): Solid {
  const s: Solid = [];
  outer.forEach((o, i) => {
    const j = (i + 1) % outer.length;
    const [p, a, b] = [outer[j], inner[i], inner[j]];
    quad(s, [...o, z1], [...p, z1], [...b, z1], [...a, z1]);
    quad(s, [...a, z0], [...b, z0], [...p, z0], [...o, z0]);
    quad(s, [...o, z0], [...p, z0], [...p, z1], [...o, z1]);
    quad(s, [...b, z0], [...a, z0], [...a, z1], [...b, z1]);
  });
  return outward(s);
}

export const ring = (r0: number, r1: number, z0: number, z1: number, n = 96) =>
  plate(circle(r1, n), circle(r0, n), z0, z1);

/** A cog: four points a tooth, cut to a round hole. */
export function gear(teeth: number, r: number, hole: number, z0: number, z1: number, depth = 0.32): Solid {
  const out: P2[] = [];
  const at = (a: number, d: number): P2 => [d * Math.cos(a), d * Math.sin(a)];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const w = TAU / teeth;
    out.push(at(a - w * 0.29, r - depth * 0.55), at(a - w * 0.14, r + depth * 0.45), at(a + w * 0.14, r + depth * 0.45), at(a + w * 0.29, r - depth * 0.55));
  }
  return plate(out, circle(hole, out.length, -(TAU / teeth) * 0.29), z0, z1);
}

/** The same, with the teeth on the inside. */
export function ringGear(teeth: number, r: number, rim: number, z0: number, z1: number, depth = 0.32): Solid {
  const inn: P2[] = [];
  const at = (a: number, d: number): P2 => [d * Math.cos(a), d * Math.sin(a)];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const w = TAU / teeth;
    inn.push(at(a - w * 0.29, r + depth * 0.55), at(a - w * 0.14, r - depth * 0.45), at(a + w * 0.14, r - depth * 0.45), at(a + w * 0.29, r + depth * 0.55));
  }
  return plate(circle(rim, inn.length, -(TAU / teeth) * 0.29), inn, z0, z1);
}

/** Spins an outline of [radius, height] round the z axis. */
export function lathe(line: P2[], n = 40): Solid {
  const s: Solid = [];
  const at = ([r, z]: P2, i: number): P3 => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU), z];
  for (let i = 0; i < n; i++)
    line.forEach((p, k) => {
      const q = line[(k + 1) % line.length];
      quad(s, at(p, i), at(p, i + 1), at(q, i + 1), at(q, i));
    });
  return outward(s);
}

export const ball = (r: number, n = 14): Solid =>
  lathe(Array.from({ length: 9 }, (_, i): P2 => [Math.max(0, r * Math.sin((i / 8) * Math.PI)), -r * Math.cos((i / 8) * Math.PI)]), n);

export const torus = (R: number, r: number, n = 72, m = 14): Solid =>
  lathe(circle(r, m).map(([x, z]): P2 => [R + x, z]), n);

/** A rod along z with softened ends. */
export const rod = (r: number, z0: number, z1: number, n = 24, soft = 0.12): Solid =>
  lathe([[0, z0], [r - soft, z0], [r, z0 + soft], [r, z1 - soft], [r - soft, z1], [0, z1]], n);

/** A round bar along any path. */
export function tube(path: P3[], r: number, sides = 8): Solid {
  const s: Solid = [];
  const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u: P3 = [0.31, 0.17, 0.93];
  const rows = path.map((p, i) => {
    const t = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
    const v = unit(cross(t, u));
    u = unit(cross(v, t));
    return Array.from({ length: sides }, (_, k): P3 => {
      const [c, d] = [r * Math.cos((k / sides) * TAU), r * Math.sin((k / sides) * TAU)];
      return [p[0] + c * u[0] + d * v[0], p[1] + c * u[1] + d * v[1], p[2] + c * u[2] + d * v[2]];
    });
  });
  for (let i = 0; i + 1 < rows.length; i++)
    for (let k = 0; k < sides; k++) quad(s, rows[i][k], rows[i][(k + 1) % sides], rows[i + 1][(k + 1) % sides], rows[i + 1][k]);
  for (const [row, p] of [[[...rows[0]].reverse(), path[0]], [rows[rows.length - 1], path[path.length - 1]]] as [P3[], P3][])
    for (let k = 0; k < sides; k++) s.push(p, row[k], row[(k + 1) % sides]);
  return outward(s);
}

/** A box; `top` narrows the +z face, which is how gold bars are cast. */
export function box(w: number, h: number, d: number, top = 1): Solid {
  const c = (k: number, z: number): P3[] => [[-w / 2 * k, -h / 2 * k, z], [w / 2 * k, -h / 2 * k, z], [w / 2 * k, h / 2 * k, z], [-w / 2 * k, h / 2 * k, z]];
  const s: Solid = [];
  const [a, b] = [c(1, -d / 2), c(top, d / 2)];
  quad(s, a[3], a[2], a[1], a[0]);
  quad(s, b[0], b[1], b[2], b[3]);
  for (let i = 0; i < 4; i++) quad(s, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
  return outward(s);
}

/** Moves a solid: turn about z, then y, then x, then shift. */
export function put(s: Solid, x = 0, y = 0, z = 0, rz = 0, ry = 0, rx = 0): Solid {
  const [cz, sz, cy, sy, cx, sx] = [Math.cos(rz), Math.sin(rz), Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx)];
  return s.map(([a, b, c]): P3 => {
    const [a1, b1] = [a * cz - b * sz, a * sz + b * cz];
    const [a2, c2] = [a1 * cy + c * sy, -a1 * sy + c * cy];
    const [b3, c3] = [b1 * cx - c2 * sx, b1 * sx + c2 * cx];
    return [a2 + x, b3 + y, c3 + z];
  });
}

/** Pushes any flat outline back into a solid. Outlines made of two matching halves (a ribbon) or four corners fill themselves. */
export function strip(line: P2[], z0: number, z1: number): Solid {
  const s: Solid = [];
  const n = line.length;
  for (let i = 0; i < n / 2 - 1; i++) {
    const [a, b, c, d] = [line[i], line[i + 1], line[n - 2 - i], line[n - 1 - i]];
    quad(s, [...a, z1], [...b, z1], [...c, z1], [...d, z1]);
    quad(s, [...d, z0], [...c, z0], [...b, z0], [...a, z0]);
  }
  line.forEach((p, i) => { const q = line[(i + 1) % n]; quad(s, [...p, z0], [...q, z0], [...q, z1], [...p, z1]); });
  return outward(s);
}

/** A card with round corners, lying flat. */
export function rounded(w: number, h: number, r: number, d: number): Solid {
  const side = (sx: number): P2[] => Array.from({ length: 14 }, (_, i): P2 => {
    const top = i < 7; const a = ((top ? i : i - 7) / 6) * (Math.PI / 2);
    return top ? [sx * (w / 2 - r + r * Math.sin(a)), h / 2 - r + r * Math.cos(a)] : [sx * (w / 2 - r + r * Math.cos(a)), -h / 2 + r - r * Math.sin(a)];
  });
  return strip([...side(1), ...side(-1).reverse()], -d / 2, d / 2);
}
