import { arrivesBy, dayLabel } from "@/lib/arrival";
import { DELIVERY_DAYS } from "@/lib/site";

const DAY = 86_400_000;
/** Working days kept spare, so one slow parcel doesn't miss the day. */
export const SPARE_DAYS = 2;

/** Father's Day in the UK is the third Sunday in June. */
function fathersDay(year: number) {
  const first = new Date(Date.UTC(year, 5, 1)).getUTCDay();
  return Date.UTC(year, 5, 1 + ((7 - first) % 7) + 14);
}

const inYear = (year: number) => [
  { name: "Valentine’s Day", at: Date.UTC(year, 1, 14) },
  { name: "Father’s Day", at: fathersDay(year) },
  { name: "Christmas", at: Date.UTC(year, 11, 25) },
];

/** The last day to order and still have it the day before, with days to spare. */
function lastOrder(at: number) {
  let day = at - DAY;
  while (arrivesBy(new Date(day), DELIVERY_DAYS.max + SPARE_DAYS).getTime() >= at) day -= DAY;
  return day;
}

/** The next present-giving day someone can still make, like { name: "Christmas", orderBy: "Mon 13 Dec" }. */
export function nextOccasion(now: Date) {
  const today = arrivesBy(now, 0).getTime();
  for (const year of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
    for (const { name, at } of inYear(year)) {
      const by = lastOrder(at);
      if (today <= by) return { name, orderBy: dayLabel(new Date(by)) };
    }
  }
  return null;
}
