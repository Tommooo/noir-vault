import {
  ART_RATIO,
  BAR,
  beadHeight,
  CAMERA,
  cameraBasis,
  clamp01,
  DRIPS,
  grow,
  LONGEST,
  mix,
  POOL_Y,
  POSTER_MELT,
  smooth,
} from "@/lib/gold-shape";

/**
 * The opening film, in numbers. One camera, one move: the bar melts, a drop falls, and pulling back
 * shows the whole thing was the print on the wall. `progress` runs from 0 to 1 with the scroll.
 *
 * "Picture units" are the gold scene's own. The finished poster is CAMERA.tall of them high.
 */

export const START_MELT = 0.47;
/** Scroll marks. */
export const MARK = {
  /** The buying controls bow out, then come back on the wall. */
  awayFrom: 0.02,
  awayTo: 0.065,
  dropFrom: 0.355,
  hit: 0.455,
  bead: 0.5,
  /** From here to `pull` the print covers the whole screen, so the room can appear behind it unseen. */
  covered: 0.58,
  pull: 0.6,
  room: 0.92,
  backFrom: 0.9,
  backTo: 0.95,
} as const;

/** Real sizes, in metres. The Large print is 70 cm high. */
export const LARGE = { halfWidth: 0.25, halfHeight: 0.35 } as const;
export const UNITS_PER_METRE = CAMERA.tall / (LARGE.halfHeight * 2);
const HALF_TALL = CAMERA.tall / 2;
const HALF_WIDE = HALF_TALL / ART_RATIO;
export const HEIGHT_ON_WALL = 1.4;
/** What the room pictures cover, in metres: left, right, bottom, top. */
export const WALL = { wide: [-2.5, 2.7, -0.6, 2.7], tall: [-0.72, 0.72, -0.6, 2.7] } as const;

export type Screen = {
  width: number;
  /** The whole stage, and the part of it that browser bars never cover. */
  height: number;
  safeHeight: number;
  header: number;
  /** Top edge of the buying controls on the first screen. */
  panelTop: number;
  /** The same in the last frame, where phones drop the title to give the print more room. */
  shortPanelTop: number;
};

/** Pixels per picture unit, and where the middle of the picture is, in pixels from the top left. */
export type Pose = { scale: number; x: number; y: number };

type Point = readonly [number, number];
type Eye = readonly [number, number, number];

/** Where a spot in the gold scene lands on the picture. */
export function project(spot: Eye, eye: Eye = CAMERA.eye): Point {
  const b = cameraBasis(eye);
  const v = [spot[0] - eye[0], spot[1] - eye[1], spot[2] - eye[2]];
  const dot = (i: number) => b[i] * v[0] + b[i + 1] * v[1] + b[i + 2] * v[2];
  const reach = CAMERA.reach / dot(6);
  return [dot(0) * reach, dot(3) * reach];
}

/** A smooth curve through every key, that never swings past one. */
export function curve(at: readonly number[], keys: readonly number[], t: number) {
  const last = at.length - 1;
  if (t <= at[0]) return keys[0];
  if (t >= at[last]) return keys[last];
  const slope = (i: number) => (keys[i + 1] - keys[i]) / (at[i + 1] - at[i]);
  const tangent = (i: number) => {
    if (i === 0 || i === last) return 0;
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  let i = 0;
  while (t > at[i + 1]) i += 1;
  const span = at[i + 1] - at[i];
  const u = (t - at[i]) / span;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * keys[i] +
    (u3 - 2 * u2 + u) * span * tangent(i) +
    (3 * u2 - 2 * u3) * keys[i + 1] +
    (u3 - u2) * span * tangent(i + 1)
  );
}

export function meltAt(progress: number) {
  return curve([0, 0.12, 0.34, MARK.bead], [START_MELT, 0.58, 0.82, POSTER_MELT], progress);
}

/** The lowest point of the longest drip. */
export function tipHeight(melt: number) {
  const [, , , , length, start] = DRIPS[LONGEST];
  return -BAR.h - length * grow(melt, start);
}

export const isPortrait = (screen: Screen) => screen.width < 900 && screen.height > screen.width;

/** The last frame: the print on the wall, with the buying controls beside it or below it. */
export function roomPose(screen: Screen): Pose {
  const { width, height, safeHeight, header } = screen;
  let perMetre: number;
  let x: number;
  let y: number;
  if (isPortrait(screen)) {
    perMetre = width / (0.9 * Math.max(1, width / safeHeight / 0.56));
    x = width / 2;
    // Hang it in the space above the controls.
    const print = 0.74 * perMetre;
    const room = screen.shortPanelTop - header;
    if (print > room - 36) perMetre *= Math.max(0.5, (room - 36) / print);
    y = header + room * 0.47;
  } else {
    perMetre = height / 1.62;
    x = width * 0.64;
    y = height * 0.445;
    // Very wide screens must not see past the ends of the wall.
    perMetre = Math.max(perMetre, x / (-WALL.wide[0] - 0.02), (width - x) / (WALL.wide[1] - 0.02));
  }
  return { scale: perMetre / UNITS_PER_METRE, x, y };
}

/** The print just covers the screen, with the pool in view. */
export function coverPose(screen: Screen): Pose {
  const { width, height } = screen;
  const scale = Math.max(width / (HALF_WIDE * 2 * 0.9), height / (CAMERA.tall * 0.94));
  const tall = height / scale;
  const bottom = -HALF_TALL * 0.985;
  // Centred on the pool where there is room, and always inside the print.
  const middle = Math.max(bottom + tall / 2, Math.min(HALF_TALL * 0.985 - tall / 2, -1.5 + tall * 0.1));
  return { scale, x: width / 2, y: height / 2 + middle * scale };
}

export function firstPose(screen: Screen): Pose {
  const { width, height, header, panelTop } = screen;
  const [, top] = project([0, BAR.h + 0.03, 0], FIRST_EYE);
  const [, bottom] = project([0, tipHeight(START_MELT) - 0.05, 0], FIRST_EYE);
  const middle = (top + bottom) / 2;
  if (isPortrait(screen)) {
    const room = panelTop - header;
    const scale = Math.min((width * 0.86) / 2.16, (room - 24) / (top - bottom));
    return { scale, x: width / 2, y: header + room * 0.5 + middle * scale };
  }
  const scale = Math.min((width * 0.47) / 2.16, (height * 0.66) / (top - bottom));
  return { scale, x: width * 0.7, y: height * 0.5 + middle * scale };
}

export type FilmFrame = {
  pose: Pose;
  melt: number;
  bead: readonly [number, number];
  ring: readonly [number, number, number];
  eye: Eye;
  /** Is the room behind the print? How far out has the camera pulled? */
  room: boolean;
  pulled: number;
  /** How much of the finished poster shows over the live metal. */
  poster: number;
  /** How visible the buying controls are, and whether they are on the wall by now. */
  controls: number;
  onWall: boolean;
};

const BEAD = 0.062;
const FIRST_EYE: Eye = [2.3, 1.15, 9.7];

/** Works out the camera's path once per screen size, then reads any moment of it. */
export function createFilm(screen: Screen) {
  const first = firstPose(screen);
  const cover = coverPose(screen);
  const last = roomPose(screen);
  const { width, height } = screen;
  const portrait = isPortrait(screen);
  const close = portrait ? width / 1.45 : height / 1.5;

  // Each key looks at one spot in the picture and puts it at one place on the screen.
  const keys: { at: number; look: Point; place: Point; scale: number }[] = [];
  const key = (at: number, look: Point, place: Point, scale: number) => keys.push({ at, look, place, scale });
  const lookFrom = ({ scale, x, y }: Pose, place: Point): Point => [(place[0] - x) / scale, (y - place[1]) / scale];
  const middle: Point = [width / 2, height / 2];
  const barPlace: Point = [first.x, first.y - project([0, 0, 0], FIRST_EYE)[1] * first.scale];
  const tip = (at: number) => project([DRIPS[LONGEST][0], tipHeight(meltAt(at)), DRIPS[LONGEST][1]], eyeAt(at));

  key(0, lookFrom(first, barPlace), barPlace, first.scale);
  key(0.13, project([0.04, -0.34, 0.2], eyeAt(0.13)), [width / 2, height * 0.42], portrait ? (width * 1.04) / 2.16 : Math.max(first.scale * 1.15, close * 0.72));
  key(0.23, tip(0.23), [width / 2, height * 0.56], close * 0.92);
  key(0.33, tip(0.33), [width / 2, height * 0.54], close * 1.08);
  key(MARK.hit, project([DRIPS[LONGEST][0], POOL_Y + 0.12, DRIPS[LONGEST][1]], eyeAt(MARK.hit)), [width / 2, height * 0.55], close * 1.02);
  key(MARK.covered, lookFrom(cover, middle), middle, cover.scale);

  const at = keys.map((k) => k.at);
  const track = (read: (k: (typeof keys)[number]) => number) => {
    const values = keys.map(read);
    return (progress: number) => curve(at, values, progress);
  };
  const lookX = track((k) => k.look[0]);
  const lookY = track((k) => k.look[1]);
  const placeX = track((k) => k.place[0]);
  const placeY = track((k) => k.place[1]);
  const zoom = track((k) => Math.log(k.scale));

  function poseAt(progress: number): Pose {
    if (progress <= MARK.covered) {
      const scale = Math.exp(zoom(progress));
      return { scale, x: placeX(progress) - lookX(progress) * scale, y: placeY(progress) + lookY(progress) * scale };
    }
    const t = smooth(MARK.pull, MARK.room, progress);
    const scale = Math.exp(mix(Math.log(cover.scale), Math.log(last.scale), t));
    // A dead-straight pull back: one spot on the screen never moves.
    const share = (cover.scale - scale) / (cover.scale - last.scale || 1);
    return { scale, x: mix(cover.x, last.x, share), y: mix(cover.y, last.y, share) };
  }

  return {
    first,
    cover,
    last,
    at(progress: number): FilmFrame {
      const melt = meltAt(progress);
      const pose = poseAt(progress);
      const pulled = clamp01(
        Math.log(cover.scale / pose.scale) / (Math.log(cover.scale / last.scale) || 1),
      );
      return {
        pose,
        melt,
        bead: beadAt(progress, melt),
        ring: ringAt(progress),
        eye: eyeAt(progress),
        room: progress >= (MARK.covered + MARK.pull) / 2,
        pulled,
        poster: smooth(MARK.pull, MARK.pull + 0.07, progress),
        controls: Math.max(1 - smooth(MARK.awayFrom, MARK.awayTo, progress), smooth(MARK.backFrom, MARK.backTo, progress)),
        onWall: progress > 0.5,
      };
    },
  };
}

export type Film = ReturnType<typeof createFilm>;

/** The camera starts a little to the side and comes round to where the poster was shot from. */
function eyeAt(progress: number): Eye {
  const t = smooth(0, MARK.hit, progress);
  return [mix(FIRST_EYE[0], CAMERA.eye[0], t), mix(FIRST_EYE[1], CAMERA.eye[1], t), mix(FIRST_EYE[2], CAMERA.eye[2], t)];
}

/** One drop falls and lands. A second leaves the tip and stops where the poster froze it. */
function beadAt(progress: number, melt: number): readonly [number, number] {
  const from = tipHeight(melt) + 0.09;
  if (progress < MARK.dropFrom) return [0, 0];
  if (progress < MARK.hit) {
    const t = (progress - MARK.dropFrom) / (MARK.hit - MARK.dropFrom);
    return [mix(from, POOL_Y - BEAD, t * t), BEAD * smooth(0, 0.2, t)];
  }
  if (progress < MARK.bead) return [0, 0];
  const t = clamp01((progress - MARK.bead) / (MARK.covered - MARK.bead));
  return [mix(from, beadHeight(POSTER_MELT), t * (2 - t)), BEAD * smooth(0, 0.3, t)];
}

/** Rings run outwards from the landing, and end exactly where the poster has them. */
function ringAt(progress: number): readonly [number, number, number] {
  const t = clamp01((progress - (MARK.hit - 0.006)) / (MARK.covered - MARK.hit + 0.006));
  if (t === 0) return [0, 0, 0.1];
  const eased = 1 - (1 - t) * (1 - t);
  return [0.009 * smooth(0, 0.12, t), -18.85 * (1 - eased), mix(0.14, 0.85, eased)];
}
