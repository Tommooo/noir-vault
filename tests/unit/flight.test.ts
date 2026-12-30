import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cameraAt, captionAt, cropFor, END, poseAt, project, REELS, restAt, STOPS, type Cut } from "@/lib/flight";

const root = path.resolve(__dirname, "../..");
const CUTS: Cut[] = ["wide", "tall"];
/** The corners of the picture inside the frame, in the scene's own units. */
const PRINT = [[-1.5, -0.655, 4.2293], [1.5, -0.655, 0]] as const;
const SCREENS = { wide: [2.1, 1920 / 1080, 1440 / 900, 1024 / 768], tall: [390 / 750, 430 / 840, 768 / 1024, 375 / 620] };

describe.each(CUTS)("the %s flight", (cut) => {
  const reel = REELS[cut];
  const film = reel.at.slice(0, reel.at.length - STOPS.length);

  it("puts the camera where the renderer put it", () => {
    // Worked out by the same Python that placed the real camera.
    const known = {
      wide: [[0.17, [0, -13.45097, 2.13353, 0, 0, 2.13318, 45.7, -0.17558, 0.00897]], [5.3, [0.2442, -1.0243, 0.7374, 0.25307, -0.37682, 0.82925, 48.44963, 0, 0]]],
      tall: [[2.6, [-0.34933, -0.52254, 1.7904, -0.29006, -0.05, 2.58448, 35.408, 0, -0.26]], [5.3, [0.21139, -1.08059, 0.70541, 0.21142, -0.37682, 0.81598, 36.56928, 0, -0.21431]]],
    } as const;
    for (const [s, row] of known[cut]) poseAt(cut, s).forEach((value, i) => expect(value).toBeCloseTo(row[i], 3));
  });

  it("was filmed from the wall to the last note, without a gap", () => {
    expect(film[0]).toBe(0);
    expect(film.at(-1)).toBeCloseTo(END, 3);
    for (let i = 1; i < film.length; i++) expect(film[i]).toBeGreaterThan(film[i - 1]);
    expect(reel.far).toHaveLength(reel.at.length);
    expect(reel.at.slice(-STOPS.length)).toEqual([...STOPS]);
  });

  it.each(SCREENS[cut])("shows the whole print on the first screen when the screen is %f times as wide as it is tall", (aspect) => {
    const crop = cropFor(cut, aspect);
    for (const point of PRINT) {
      const at = project(cameraAt(cut, 0), [...point], reel.aspect);
      expect((at.x - crop.x) / crop.w).toBeGreaterThan(0.02);
      expect((at.x - crop.x) / crop.w).toBeLessThan(0.98);
      expect((at.y - crop.y) / crop.h).toBeGreaterThan(0.03);
      expect((at.y - crop.y) / crop.h).toBeLessThan(0.97);
    }
  });

  it.each(SCREENS[cut])("never shows past the edge of the film on a screen shaped %f", (aspect) => {
    for (let s = 0; s <= END; s += 0.1) {
      const { x, y, w, h } = cropFor(cut, aspect, s);
      for (const edge of [x, y]) expect(edge).toBeGreaterThanOrEqual(-1e-9);
      for (const edge of [x + w, y + h]) expect(edge).toBeLessThanOrEqual(1 + 1e-9);
      expect((w / h) * reel.aspect).toBeCloseTo(aspect, 6);
    }
  });

  it("keeps looking at the same spot when it leans with the mouse", () => {
    const [straight, leaning] = [cameraAt(cut, 2.1), cameraAt(cut, 2.1, [0.03, 0.02])];
    const spot = poseAt(cut, 2.1).slice(3, 6) as [number, number, number];
    const [a, b] = [project(straight, spot, reel.aspect), project(leaning, spot, reel.aspect)];
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(b.y).toBeCloseTo(a.y, 6);
    expect(leaning.p).not.toEqual(straight.p);
  });

  it("comes to rest on a real picture, never far from where the scroll stopped", () => {
    expect(restAt(cut, 0.2)).toBe(0.2);
    for (let s = 0.5; s <= END; s += 0.01) {
      expect(REELS[cut].at).toContain(restAt(cut, s));
      expect(Math.abs(restAt(cut, s) - s)).toBeLessThan(0.17);
    }
  });

  it("has every picture on disk", () => {
    const names = ["far", ...film.map((_, i) => String(i).padStart(3, "0")), ...STOPS.map((_, i) => `stop-${i}`)];
    expect(names.filter((name) => !existsSync(path.join(root, "public/images/real", cut, `${name}.webp`)))).toEqual([]);
  });
});

it("shows the six captions once each, in order, each while the camera is resting", () => {
  const seen = Array.from({ length: 1181 }, (_, i) => captionAt((i / 1180) * END)).filter((caption, i, all) => caption >= 0 && caption !== all[i - 1]);
  expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
  expect(captionAt(0)).toBe(-1);
  STOPS.slice(1).forEach((stop, i) => expect(captionAt(stop)).toBe(i));
});
