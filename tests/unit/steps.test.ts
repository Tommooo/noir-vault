import { expect, it } from "vitest";
import { stepLine } from "@/lib/steps";

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1";

it("keeps only the step, the size, the advert and the kind of device", () => {
  expect(stepLine({ step: "buy", size: "a4", from: "tiktok-1", email: "sam@example.com" }, PHONE)).toEqual({
    nv: "step", step: "buy", size: "a4", from: "tiktok-1", device: "phone",
  });
  expect(stepLine({ speed: "LCP", value: 1234.5 }, PHONE)).toEqual({ nv: "speed", speed: "LCP", value: 1235, device: "phone" });
});

it("drops anything it does not know, and robots", () => {
  expect(stepLine({ step: "hack" }, PHONE)).toBeNull();
  expect(stepLine({ step: "view", size: "huge", from: "<script>" }, PHONE)).toEqual({ nv: "step", step: "view", device: "phone" });
  expect(stepLine({ speed: "LCP", value: "fast" }, PHONE)).toBeNull();
  expect(stepLine({ step: "view" }, "Googlebot/2.1")).toBeNull();
  expect(stepLine({ step: "view" }, "")).toBeNull();
  expect(stepLine("view", PHONE)).toBeNull();
});
