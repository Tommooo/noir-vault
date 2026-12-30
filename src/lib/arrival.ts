import { DELIVERY_DAYS } from "@/lib/site";

/** England and Wales bank holidays on weekdays, from gov.uk/bank-holidays.json. Add 2029 before it starts. */
const HOLIDAYS = new Set([
  "2026-12-25", "2026-12-28",
  "2027-01-01", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-27", "2027-12-28",
  "2028-01-03", "2028-04-14", "2028-04-17", "2028-05-01", "2028-05-29", "2028-08-28", "2028-12-25", "2028-12-26",
]);

const LONDON = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" });
const LABEL = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

const isWorkingDay = (day: Date) =>
  day.getUTCDay() !== 0 && day.getUTCDay() !== 6 && !HOLIDAYS.has(day.toISOString().slice(0, 10));

/** The last day an order placed now should arrive. A weekend or holiday order starts on the next working day. */
export function arrivesBy(ordered: Date, workingDays: number = DELIVERY_DAYS.max) {
  const day = new Date(`${LONDON.format(ordered)}T00:00:00Z`);
  const next = () => day.setUTCDate(day.getUTCDate() + 1);
  while (!isWorkingDay(day)) next();
  for (let left = workingDays; left > 0; ) {
    next();
    if (isWorkingDay(day)) left -= 1;
  }
  return day;
}

/** Like "Thu 7 Jan". */
export const dayLabel = (day: Date) => LABEL.format(day).replace(",", "");

export const arrivalLabel = (ordered: Date) => dayLabel(arrivesBy(ordered));
