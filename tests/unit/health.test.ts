import { expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

it("returns a fast 200 health payload for Render checks", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});
