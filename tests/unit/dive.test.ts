import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { between, cameraAt, CROPS, lengthOf, RATIO, route } from "@/lib/dive";

const root = path.resolve(__dirname, "../..");
const SCREENS = [
  { name: "phone", hero: { x: 0.5, y: 0.6, w: 1.56 }, aspect: 844 / 390 },
  { name: "tall phone", hero: { x: 0.5, y: 0.62, w: 1.56 }, aspect: 932 / 430 },
  { name: "tablet", hero: { x: 0.5, y: 0.6, w: 1.6 }, aspect: 1024 / 768 },
  { name: "laptop", hero: { x: -0.05, y: 0.45, w: 3 }, aspect: 900 / 1440 },
  { name: "wide monitor", hero: { x: -0.1, y: 0.45, w: 4 }, aspect: 1080 / 2560 },
];

describe.each(SCREENS)("the flight on a $name", ({ hero, aspect }) => {
  const legs = route(hero, aspect);
  const total = lengthOf(legs);
  const stops = Array.from({ length: 401 }, (_, i) => cameraAt(legs, (i / 400) * total));

  it("starts from exactly what the still page shows", () => {
    expect(cameraAt(legs, 0).view).toEqual(hero);
    expect(cameraAt(legs, 0).caption).toBe(-1);
  });

  it("never jumps between one moment and the next", () => {
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1].view, stops[i].view];
      expect(Math.abs(Math.log(b.w / a.w))).toBeLessThan(0.09);
      expect(Math.abs(b.x - a.x) / a.w).toBeLessThan(0.06);
      expect((Math.abs(b.y - a.y) * RATIO) / a.w).toBeLessThan(0.09);
    }
  });

  it("shows the four captions once each, in order", () => {
    const seen = stops.map((stop) => stop.caption).filter((caption, i, all) => caption >= 0 && caption !== all[i - 1]);
    expect(seen).toEqual([0, 1, 2, 3]);
  });

  it("ends inside the sharpest close-up", () => {
    const { view } = cameraAt(legs, total);
    const crop = CROPS[aspect > 1 ? "tall" : "wide"][1];
    const down = (view.w * aspect) / RATIO;
    expect(view.x - view.w / 2).toBeGreaterThanOrEqual(crop.x);
    expect(view.x + view.w / 2).toBeLessThanOrEqual(crop.x + crop.w);
    expect(view.y - down / 2).toBeGreaterThanOrEqual(crop.y - 0.001);
    expect(view.y + down / 2).toBeLessThanOrEqual(crop.y + crop.h + 0.001);
  });
});

it("holds still when both ends are the same, and copes with scrolling past the end", () => {
  const view = { x: 0.4, y: 0.6, w: 0.5 };
  expect(between(view, view, 0.5)).toEqual(view);
  const legs = route(SCREENS[0].hero, SCREENS[0].aspect);
  expect(cameraAt(legs, 99)).toEqual(cameraAt(legs, lengthOf(legs)));
  expect(cameraAt(legs, -1)).toEqual(cameraAt(legs, 0));
});

it("has every close-up on disk in both formats", () => {
  for (const { src } of [...CROPS.wide, ...CROPS.tall]) for (const type of ["avif", "webp"]) expect(existsSync(path.join(root, "public", `${src}.${type}`)), src).toBe(true);
});
