/** The camera over the poster: which spot sits mid-screen, and how much of the poster's width fills the screen. */
export type View = { x: number; y: number; w: number };
/** One leg of the scroll. The camera gets from `a` to `b` while this many screens go past. */
export type Leg = { screens: number; a: View; b: View; caption: number };
export type Crop = { src: string; x: number; y: number; w: number; h: number };

/** Height over width of the print in its frame, and of the artwork file the close-ups were cut from. */
export const RATIO = 1.4;
const FILE_RATIO = 8126 / 5764;

/** Close-ups rendered afresh at their own sharpness, made by artwork/ml/zoom.py. Places are shares of the poster. */
export const CROPS: Record<"wide" | "tall", readonly [Crop, Crop]> = {
  wide: [
    { src: "/images/ml/zoom-wide-1", x: 0.49307, y: 0.701922, w: 0.419992, h: 0.170267 },
    { src: "/images/ml/zoom-wide-2", x: 0.632997, y: 0.75864, w: 0.139997, h: 0.056753 },
  ],
  tall: [
    { src: "/images/ml/zoom-tall-1", x: 0.572083, y: 0.64519, w: 0.2, h: 0.295552 },
    { src: "/images/ml/zoom-tall-2", x: 0.64, y: 0.745732, w: 0.064, h: 0.094576 },
  ],
};

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Zooms about a fixed point when the two views differ in size, and slides when they don't. */
export function between(a: View, b: View, t: number): View {
  const w = a.w * (b.w / a.w) ** t;
  const k = Math.abs(Math.log(b.w / a.w)) < 0.05 ? t : (a.w - w) / (a.w - b.w);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w };
}

/** The whole trip from the print on the wall to the small print on one note. `aspect` is screen height over width. */
export function route(hero: View, aspect: number): Leg[] {
  const tall = aspect > 1;
  const last = CROPS[tall ? "tall" : "wide"][1];
  // The closest view stays inside the sharpest close-up, whatever shape the screen is.
  const w = Math.min(last.w, (last.h * FILE_RATIO) / aspect) * 0.985;
  const note = { x: last.x + last.w / 2, y: last.y + last.h / 2, w };
  const [bar, shelf, across, pile] = tall
    ? [
        { x: 0.5, y: 0.37, w: 0.8 },
        { x: 0.29, y: 0.43, w: 0.47 },
        { x: 0.75, y: 0.43, w: 0.47 },
        { x: 0.55, y: 0.7, w: 0.36 },
      ]
    : [
        { x: 0.5, y: 0.2, w: 0.86 },
        { x: 0.5, y: 0.375, w: 0.9 },
        { x: 0.52, y: 0.387, w: 0.8 },
        { x: 0.52, y: 0.72, w: 0.8 },
      ];
  const closer = (view: View, by: number) => ({ ...view, w: view.w * by });
  return [
    { screens: 0.85, a: hero, b: bar, caption: 0 },
    { screens: 0.4, a: bar, b: closer(bar, 0.96), caption: 0 },
    { screens: 0.5, a: closer(bar, 0.96), b: shelf, caption: 1 },
    { screens: tall ? 0.7 : 0.45, a: shelf, b: across, caption: 1 },
    { screens: 0.55, a: across, b: pile, caption: 2 },
    { screens: 0.35, a: pile, b: closer(pile, 0.94), caption: 2 },
    { screens: 1, a: closer(pile, 0.94), b: note, caption: 3 },
    { screens: 0.4, a: note, b: closer(note, 0.96), caption: 3 },
  ];
}

export const lengthOf = (legs: readonly Leg[]) => legs.reduce((sum, leg) => sum + leg.screens, 0);

/** Where the camera is after this many screens, and which caption belongs there (none while it is still leaving the wall). */
export function cameraAt(legs: readonly Leg[], screens: number): { view: View; caption: number } {
  let left = Math.max(0, screens);
  for (const [index, leg] of legs.entries()) {
    if (left > leg.screens && index < legs.length - 1) {
      left -= leg.screens;
      continue;
    }
    const t = Math.min(1, left / leg.screens);
    const travelling = index % 2 === 0;
    // A caption arrives as its view does, and the last one leaves as soon as the camera moves on.
    const caption = !travelling || t > 0.72 ? leg.caption : t < 0.12 ? leg.caption - 1 : -1;
    return { view: between(leg.a, leg.b, travelling ? smooth(t) : t), caption };
  }
  return { view: legs[legs.length - 1].b, caption: legs[legs.length - 1].caption };
}
