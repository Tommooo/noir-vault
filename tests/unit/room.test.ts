import { describe, expect, it } from "vitest";
import { PRINT, sight, type Camera } from "@/lib/room/engine";
import { between, follow, front, stops } from "@/lib/room/ride";

const SCREENS = [[1440, 900], [2560, 1080], [390, 745], [360, 600], [820, 1106]] as const;
const seat = (w: number, h: number) => ({ x: w * 0.4, y: h * 0.38, width: Math.min(w, h) * 0.45 });

/** Where a place in the room lands on the screen, in pixels. */
function seen(camera: Camera, [x, y, z]: number[], w: number, h: number) {
  const m = sight(camera, w / h);
  const [cx, cy, , cw] = [0, 1, 2, 3].map((row) => m[row] * x + m[4 + row] * y + m[8 + row] * z + m[12 + row]);
  return { x: ((cx / cw + 1) / 2) * w, y: ((1 - cy / cw) / 2) * h, ahead: cw > 0 };
}

describe("the camera's way round the print", () => {
  it("starts with the print exactly where the page left room for it", () => {
    for (const [w, h] of SCREENS) {
      const at = seat(w, h);
      const camera = front(at, w, h);
      const [left, right] = [-1, 1].map((side) => seen(camera, [(side * PRINT.width) / 2, 0, PRINT.paper], w, h));
      expect(right.x - left.x).toBeCloseTo(at.width, 2);
      expect((left.x + right.x) / 2).toBeCloseTo(at.x, 2);
      expect(left.y).toBeCloseTo(at.y, 2);
    }
  });

  it("keeps what each stop is about on the screen", () => {
    const corner = [-PRINT.width / 2 - PRINT.face, PRINT.height / 2 + PRINT.face, PRINT.deep];
    for (const [w, h] of SCREENS) {
      const list = stops(seat(w, h), w, h);
      for (const [stop, place] of [[1, [0.0225, 0.1775, PRINT.paper]], [3, corner]] as const) {
        const at = seen(list[stop], [...place], w, h);
        expect(at.ahead).toBe(true);
        expect(at.x / w, `across at stop ${stop} on ${w}`).toBeGreaterThan(0.05);
        expect(at.x / w).toBeLessThan(0.95);
        expect(at.y / h, `down at stop ${stop} on ${w}`).toBeGreaterThan(0.08);
        expect(at.y / h).toBeLessThan(0.7);
      }
    }
  });

  it("rests exactly on each stop", () => {
    const list = stops(seat(1440, 900), 1440, 900);
    list.forEach((stop, i) => {
      const here = between(list, i);
      for (const key of Object.keys(stop) as (keyof Camera)[]) expect(here[key], `${key} at ${i}`).toBeCloseTo(stop[key], 6);
    });
    expect(between(list, 99)).toEqual(between(list, list.length - 1));
  });

  it("glides to a stop without overshooting, however slow the screen is", () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
      const [from, to] = stops(seat(1440, 900), 1440, 900);
      const now = { ...from };
      const speed = Object.fromEntries(Object.keys(now).map((key) => [key, 0])) as Camera;
      let steps = 0;
      while (follow(now, speed, to, 7.5, dt) && steps++ < 2000) expect(now.dist).toBeGreaterThanOrEqual(to.dist - 1e-6);
      expect(steps * dt).toBeLessThan(3);
      expect(now.dist).toBeCloseTo(to.dist, 2);
    }
  });
});
