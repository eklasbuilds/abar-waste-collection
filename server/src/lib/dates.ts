import { TIMEZONE } from "./constants.js";

const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE });
const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" });

/** Calendar date in Dhaka as YYYY-MM-DD. Pickup dates are stored this way so they never shift by timezone. */
export const dhakaDate = (d = new Date()) => dateFormat.format(d);

export const addDays = (days: number) => dhakaDate(new Date(Date.now() + days * 86_400_000));

/** "2027-01-04" becomes "Mon, 4 Jan 2027". */
export const readableDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** Returns an error message, or null when the date and slot are still bookable. */
export function checkPickupSlot(date: string, slot: string): string | null {
  const today = dhakaDate();
  if (date < today) return "Pickup date cannot be in the past.";
  if (date > addDays(90)) return "Pickup date must be within the next 90 days.";
  if (date === today && slot.slice(6) <= timeFormat.format(new Date())) return "That time slot has already passed today.";
  return null;
}

/** The last `count` months, oldest first, as YYYY-MM. */
export function lastMonths(count: number): string[] {
  const [y, m] = dhakaDate().split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}
