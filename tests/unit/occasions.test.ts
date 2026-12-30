import { expect, it } from "vitest";
import { arrivesBy } from "@/lib/arrival";
import { nextOccasion } from "@/lib/occasions";

const next = (date: string) => nextOccasion(new Date(`${date}T12:00:00Z`));

it("names the next present-giving day and the last safe day to order", () => {
  expect(next("2026-12-30")).toEqual({ name: "Valentine’s Day", orderBy: "Wed 3 Feb" });
  expect(next("2027-02-03")).toEqual({ name: "Valentine’s Day", orderBy: "Wed 3 Feb" });
  // Too late for Valentine's, so it moves on rather than promise something we can't do.
  expect(next("2027-02-04")).toEqual({ name: "Father’s Day", orderBy: "Wed 9 Jun" });
  expect(next("2027-06-10")).toEqual({ name: "Christmas", orderBy: "Wed 15 Dec" });
  expect(next("2027-12-16")?.name).toBe("Valentine’s Day");
});

it("leaves two working days spare before Christmas", () => {
  expect(arrivesBy(new Date("2027-12-15T12:00:00Z")).toISOString().slice(0, 10)).toBe("2027-12-22");
});
