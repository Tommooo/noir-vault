import { WORDS, type View } from "./engine";

/** Where the poster's top left corner sits on the screen, and how many pixels wide the poster is. */
export type Place = { x: number; y: number; unit: number };
/** One stop on the way down the page. `frame` is 1 once the glass has shrunk into its frame on the wall. */
export type Stop = View & { frame: number };

const POSTER_WORDS = { wx: WORDS.x, wy: WORDS.y, ww: WORDS.width };

export function lookFrom(place: Place, w: number, h: number) {
  return { x: (w / 2 - place.x) / place.unit, y: (h / 2 - place.y) / place.unit, tall: h / place.unit };
}
export function placeOf(view: Pick<View, "x" | "y" | "tall">, w: number, h: number): Place {
  const unit = h / view.tall;
  return { unit, x: w / 2 - view.x * unit, y: h / 2 - view.y * unit };
}
/** Puts one point of the poster at a share of the screen, with `across` poster widths showing from side to side. */
const aim = (px: number, py: number, across: number, right: number, down: number, w: number, h: number) =>
  lookFrom({ unit: w / across, x: w * right - (px * w) / across, y: h * down - (py * w) / across }, w, h);

/** The four stops: the whole glass, the bullet, the eye, and the print on its wall. */
export function stops(w: number, h: number, hero: Place, words: { wx: number; wy: number; ww: number }, print: Place): Stop[] {
  const wide = w > h;
  const near = wide ? h / w : 1;
  return [
    { ...lookFrom(hero, w, h), ...words, lx: 0.4, ly: 0.42, light: 1, frame: 0 },
    { ...aim(0.532, 0.352, wide ? 0.34 / near : 0.44, wide ? 0.68 : 0.5, wide ? 0.5 : 0.36, w, h), ...POSTER_WORDS, lx: 0.3, ly: 0.14, light: 1, frame: 0 },
    { ...aim(0.758, 0.648, wide ? 0.24 / near : 0.34, wide ? 0.7 : 0.5, wide ? 0.48 : 0.34, w, h), ...POSTER_WORDS, lx: 0.6, ly: 0.48, light: 0.95, frame: 0 },
    { ...lookFrom(print, w, h), ...POSTER_WORDS, lx: 0.5, ly: 0.34, light: 1.3, frame: 1 },
  ];
}

/** Where a picture that fills the screen puts one part of itself. All shares of the picture, `print` is left, top, width. */
export function cover(w: number, h: number, picture: { width: number; height: number; print: readonly [number, number, number] }, focus: readonly [number, number]) {
  const scale = Math.max(w / picture.width, h / picture.height);
  const [pw, ph] = [picture.width * scale, picture.height * scale];
  const [left, top] = [(w - pw) * focus[0], (h - ph) * focus[1]];
  return { left, top, width: pw, height: ph, print: { x: left + picture.print[0] * pw, y: top + picture.print[1] * ph, unit: picture.print[2] * pw } };
}

const ease = (t: number, from = 0, to = 1) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** The view at any point between two stops. It holds still near each one, so there is time to read. */
export function between(list: Stop[], at: number): Stop {
  const i = Math.min(list.length - 2, Math.max(0, Math.floor(at)));
  const t = Math.min(1, Math.max(0, at - i));
  const [a, b] = [list[i], list[i + 1]];
  const k = b.frame > a.frame ? ease(t, 0.08, 0.8) : ease(t, 0.14, 0.86);
  const mixed = { ...a };
  for (const key of Object.keys(a) as (keyof Stop)[]) mixed[key] = a[key] + (b[key] - a[key]) * k;
  // Zooming by equal steps, and sliding in step with the zoom, is what a real camera pulling back looks like.
  mixed.tall = a.tall * Math.pow(b.tall / a.tall, k);
  const slide = Math.abs(b.tall - a.tall) > 0.001 ? (mixed.tall - a.tall) / (b.tall - a.tall) : k;
  mixed.x = a.x + (b.x - a.x) * slide;
  mixed.y = a.y + (b.y - a.y) * slide;
  return mixed;
}

/** Pulls each number of the view towards where it should be, like a spring that never overshoots. */
export function follow(now: Stop, speed: Stop, to: Stop, stiff: number, dt: number) {
  let moving = false;
  const fade = Math.exp(-stiff * dt);
  for (const key of Object.keys(now) as (keyof Stop)[]) {
    const gap = now[key] - to[key];
    const push = (speed[key] + stiff * gap) * dt;
    speed[key] = (speed[key] - stiff * push) * fade;
    now[key] = to[key] + (gap + push) * fade;
    if (Math.abs(now[key] - to[key]) > 0.0002 || Math.abs(speed[key]) > 0.001) moving = true;
  }
  return moving;
}

/** What he has to say about each hit you land. After the last one the glass is replaced. */
export const REPLIES = ["Nice try.", "Two. Still smirking.", "Three. He’s seen worse.", "Four. Bless you.", "Five. That’s all this glass can take."] as const;
export const NEW_GLASS = "New glass. Go again.";
