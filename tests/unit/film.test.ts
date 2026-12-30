import { describe, expect, it } from "vitest";
import { createFilm, isPortrait, LARGE, MARK, meltAt, roomPose, START_MELT, tipHeight, UNITS_PER_METRE, WALL, type Screen } from "@/lib/film";
import { ART_RATIO, CAMERA, POOL_Y, POSTER_MELT } from "@/lib/gold-shape";

const phone = (width: number, height: number, header = 60, panel = 285): Screen => ({
  width,
  height: height + 80,
  safeHeight: height,
  header,
  panelTop: height - panel,
  shortPanelTop: height - panel + 80,
});
const wide = (width: number, height: number): Screen => ({
  width,
  height,
  safeHeight: height,
  header: 76,
  panelTop: height * 0.27,
  shortPanelTop: height * 0.5,
});
const screens: [string, Screen][] = [
  ["small iPhone", phone(375, 553)],
  ["iPhone", phone(390, 664)],
  ["large iPhone", phone(430, 780)],
  ["tablet", phone(820, 1080)],
  ["phone on its side", wide(844, 390)],
  ["laptop", wide(1440, 900)],
  ["wide monitor", wide(2560, 1080)],
];
const steps = Array.from({ length: 401 }, (_, i) => i / 400);

describe("the melt", () => {
  it("starts part-melted, only ever melts further, and ends exactly where the poster is", () => {
    expect(meltAt(0)).toBe(START_MELT);
    expect(meltAt(1)).toBe(POSTER_MELT);
    for (let i = 1; i < steps.length; i++) expect(meltAt(steps[i])).toBeGreaterThanOrEqual(meltAt(steps[i - 1]));
    expect(tipHeight(POSTER_MELT)).toBeLessThan(tipHeight(START_MELT));
    expect(tipHeight(POSTER_MELT)).toBeGreaterThan(POOL_Y);
  });

  it("drops one bead into the pool, then hangs a second where the poster has it", () => {
    const film = createFilm(screens[1][1]);
    expect(film.at(MARK.dropFrom - 0.01).bead[1]).toBe(0);
    expect(film.at(MARK.hit - 0.001).bead[0]).toBeLessThan(POOL_Y);
    expect(film.at(MARK.hit - 0.02).ring[0]).toBe(0);
    expect(film.at(MARK.covered).ring[0]).toBeGreaterThan(0);
    expect(film.at(MARK.covered).bead).toEqual(film.at(1).bead);
    expect(film.at(MARK.covered).ring).toEqual(film.at(1).ring);
  });
});

describe.each(screens)("the camera on a %s", (_, screen) => {
  const film = createFilm(screen);

  it("never jumps", () => {
    for (let i = 1; i < steps.length; i++) {
      const [a, b] = [film.at(steps[i - 1]).pose, film.at(steps[i]).pose];
      const label = `at ${steps[i]}`;
      expect(Math.abs(Math.log(b.scale / a.scale)), label).toBeLessThan(0.03);
      // How far the middle of the screen moves across the picture, as a share of the screen.
      const middle = (p: typeof a) => [(screen.width / 2 - p.x) / p.scale, (p.y - screen.height / 2) / p.scale];
      const [m, n] = [middle(a), middle(b)];
      expect(Math.hypot(m[0] - n[0], m[1] - n[1]) * a.scale, label).toBeLessThan(0.05 * Math.max(screen.width, screen.height));
    }
  });

  it("opens with the whole bar on screen, clear of the header", () => {
    const { pose } = film.at(0);
    for (const key of ["scale", "x", "y"] as const) expect(pose[key]).toBeCloseTo(film.first[key], 6);
    const top = pose.y - 0.85 * pose.scale;
    expect(top).toBeGreaterThan(screen.header * 0.6);
    expect(pose.x - 1.08 * pose.scale).toBeGreaterThan(0);
    expect(pose.x + 1.08 * pose.scale).toBeLessThan(screen.width);
  });

  it("brings the room in only while the print covers every pixel", () => {
    const { scale, x, y } = film.at(MARK.covered).pose;
    const [halfWide, halfTall] = [(CAMERA.tall / 2 / ART_RATIO) * scale, (CAMERA.tall / 2) * scale];
    expect(x - halfWide).toBeLessThanOrEqual(0);
    expect(x + halfWide).toBeGreaterThanOrEqual(screen.width);
    expect(y - halfTall).toBeLessThanOrEqual(0);
    expect(y + halfTall).toBeGreaterThanOrEqual(screen.height);
    expect(film.at(MARK.covered - 0.001).room).toBe(false);
    expect(film.at(MARK.pull + 0.001).room).toBe(true);
  });

  it("ends with the framed print fully visible, inside the wall, clear of the controls", () => {
    const pose = roomPose(screen);
    expect(film.at(1).pose.scale).toBeCloseTo(pose.scale, 6);
    const perMetre = pose.scale * UNITS_PER_METRE;
    const [w, h] = [(LARGE.halfWidth + 0.02) * perMetre, (LARGE.halfHeight + 0.02) * perMetre];
    expect(pose.x - w).toBeGreaterThan(0);
    expect(pose.x + w).toBeLessThan(screen.width);
    expect(pose.y - h).toBeGreaterThan(screen.header * 0.5);
    expect(pose.y + h).toBeLessThan(isPortrait(screen) ? screen.shortPanelTop : screen.height);
    expect(pose.x / perMetre).toBeLessThanOrEqual(-WALL.wide[0]);
    expect((screen.width - pose.x) / perMetre).toBeLessThanOrEqual(WALL.wide[1]);
  });

  it("shows the buying controls at both ends and hides them in between", () => {
    expect(film.at(0).controls).toBe(1);
    expect(film.at(0.4).controls).toBe(0);
    expect(film.at(1).controls).toBe(1);
  });
});
