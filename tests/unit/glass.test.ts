import { describe, expect, it } from "vitest";
import { MOST_HITS } from "@/lib/glass/engine";
import { between, cover, follow, MOST_CRACKS, placeOf, stops, type Stop } from "@/lib/glass/journey";
import { WALL } from "@/lib/glass/wall";

const SCREENS = [[1440, 900], [2560, 1080], [390, 745], [360, 600], [820, 1106]] as const;
const words = { wx: 0, wy: 1, ww: 1 };
const ride = (w: number, h: number) => {
  const picture = WALL[w > h ? "wide" : "tall"];
  const { print } = cover(w, h, picture, picture.focus);
  return { print, list: stops(w, h, { x: 20, y: 10, unit: Math.min(w, h) }, words, print) };
};

describe("the ride through the glass", () => {
  it("starts and ends each leg exactly on its stop", () => {
    for (const [w, h] of SCREENS) {
      const { list } = ride(w, h);
      list.forEach((stop, i) => {
        const here = between(list, i);
        for (const key of Object.keys(stop) as (keyof Stop)[]) expect(here[key], `${key} at ${i}`).toBeCloseTo(stop[key], 6);
      });
      expect(between(list, 99)).toEqual(between(list, list.length - 1));
    }
  });

  it("lands the glass exactly on the print in the room, which is all on screen", () => {
    for (const [w, h] of SCREENS) {
      const { list, print } = ride(w, h);
      const end = placeOf(list[3], w, h);
      expect(end.x).toBeCloseTo(print.x, 6);
      expect(end.y).toBeCloseTo(print.y, 6);
      expect(end.unit).toBeCloseTo(print.unit, 6);
      expect(print.x).toBeGreaterThan(0);
      expect(print.x + print.unit).toBeLessThan(w);
      expect(print.y).toBeGreaterThan(40);
      expect(print.y + print.unit * 1.4).toBeLessThan(h);
    }
  });

  it("starts where the still picture is", () => {
    const place = placeOf(ride(1440, 900).list[0], 1440, 900);
    expect([place.x, place.y, place.unit].map((n) => Math.round(n * 100) / 100)).toEqual([20, 10, 900]);
  });

  it("glides to a stop without overshooting, however slow the screen is", () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
      const [to, from] = ride(1440, 900).list;
      const now = { ...from };
      const speed = Object.fromEntries(Object.keys(now).map((key) => [key, 0])) as Stop;
      let steps = 0;
      while (follow(now, speed, to, 10, dt) && steps++ < 2000) expect(now.tall).toBeLessThanOrEqual(to.tall + 1e-6);
      expect(steps * dt).toBeLessThan(3);
      expect(now.tall).toBeCloseTo(to.tall, 2);
    }
  });

  it("has room for the printed shot and every crack a visitor can add", () => {
    expect(MOST_CRACKS).toBe(MOST_HITS - 1);
  });
});
