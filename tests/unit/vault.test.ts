import { describe, expect, it } from "vitest";
import { between, follow, ITEMS, stops, type Shot } from "@/lib/vault/journey";
import { buildMesh } from "@/lib/vault/mesh";
import { BOLTS, buildVault } from "@/lib/vault/scene";

const frame = { zoom: 0.4, right: 0.2, up: 0 };

describe("the X-rayed vault", () => {
  it("holds exactly what the page says it holds", () => {
    const inside: Record<string, number> = { rolls: 0, stacks: 0, gold: 0 };
    buildVault((what) => inside[what]++);
    const listed = Object.fromEntries(ITEMS.map((item) => [item.id, item.count]));
    expect(inside).toEqual({ rolls: listed.rolls, stacks: listed.stacks, gold: listed.gold });
    expect(BOLTS).toBe(16);
  });

  it("is made of closed solids, so no ray counts a wall twice", () => {
    const { data, parts } = buildMesh();
    expect(parts.at(-1)!.from + parts.at(-1)!.count).toBe(data.length / 5);
    expect(data.every(Number.isFinite)).toBe(true);
    // In a closed solid the faces cancel out: add up every face's area arrow and nothing is left.
    const arrow = [0, 0, 0];
    let area = 0;
    for (let i = 0; i < data.length; i += 15) {
      const at = (k: number) => [data[i + k * 5], data[i + k * 5 + 1], data[i + k * 5 + 2]];
      const [a, b, c] = [at(0), at(1), at(2)];
      const [u, v] = [b.map((n, k) => n - a[k]), c.map((n, k) => n - a[k])];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      n.forEach((x, k) => (arrow[k] += x));
      area += Math.hypot(...n);
    }
    expect(Math.hypot(...arrow) / area).toBeLessThan(1e-5);
  });

  it("starts and ends each leg of the route exactly on its stop", () => {
    for (const wide of [true, false]) {
      const list = stops(wide, frame);
      list.forEach((stop, i) => {
        const here = between(list, i);
        for (const key of Object.keys(stop) as (keyof Shot)[]) expect(here[key], `${key} at ${i}`).toBeCloseTo(stop[key], 6);
      });
      expect(between(list, 99)).toEqual(between(list, list.length - 1));
    }
  });

  it("glides to a stop without overshooting, however slow the screen is", () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
      const [from, to] = stops(true, frame);
      const now = { ...from };
      const speed = Object.fromEntries(Object.keys(now).map((key) => [key, 0])) as Shot;
      let steps = 0;
      while (follow(now, speed, to, 7, dt) && steps++ < 2000) expect(now.yaw).toBeLessThanOrEqual(to.yaw + 1e-6);
      expect(steps * dt).toBeLessThan(3);
      expect(now.yaw).toBeCloseTo(to.yaw, 2);
    }
  });
});
