import { expect, it } from "vitest";
import { arrivalLabel, arrivesBy } from "@/lib/arrival";

const by = (when: string, days?: number) => arrivesBy(new Date(when), days).toISOString().slice(0, 10);

it("counts seven working days, over weekends and bank holidays", () => {
  // Monday to the Wednesday of the week after.
  expect(by("2027-02-01T10:00:00Z")).toBe("2027-02-10");
  // New Year's Day does not count.
  expect(by("2026-12-30T10:00:00Z")).toBe("2027-01-11");
  // Good Friday and Easter Monday do not count.
  expect(by("2027-03-25T10:00:00Z")).toBe("2027-04-07");
});

it("starts a weekend or holiday order on the next working day", () => {
  expect(by("2027-02-06T10:00:00Z")).toBe(by("2027-02-08T10:00:00Z"));
  expect(by("2027-01-01T10:00:00Z")).toBe(by("2027-01-04T10:00:00Z"));
});

it("goes by the date in London, whatever the clock elsewhere says", () => {
  // 11.30 pm UTC on Sunday 27 June is already Monday in London.
  expect(by("2027-06-27T23:30:00Z", 1)).toBe("2027-06-29");
  expect(arrivalLabel(new Date("2026-12-30T10:00:00Z"))).toBe("Mon 11 Jan");
});
