// A vendor's structured weekly schedule uses Lagos time, not the buyer's timezone.
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const PATTERN = /^((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:, (?:Mon|Tue|Wed|Thu|Fri|Sat|Sun))*) · (\d{2}:\d{2})–(\d{2}:\d{2})$/;
export function validTime(time: string) { return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time); }
export function parseSchedule(text: string | null | undefined) {
  const match = text?.trim().match(PATTERN);
  if (!match || !validTime(match[2]) || !validTime(match[3]) || match[2] >= match[3]) return null;
  return { days: match[1].split(", "), opens: match[2], closes: match[3] };
}
export function lagosDateTime(now = new Date()) {
  const formatted = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const part = (key: string) => formatted.find(p => p.type === key)?.value ?? "";
  return { date: part("year") + "-" + part("month") + "-" + part("day"), time: part("hour") + ":" + part("minute") };
}
export function validOrderDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T12:00:00Z");
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date;
}
export function scheduleAllows(hours: string | null | undefined, date: string, time: string) {
  if (!validOrderDate(date) || !validTime(time)) return false;
  const schedule = parseSchedule(hours);
  if (!schedule) return true; // Older descriptive hours remain display-only until the vendor saves the schedule.
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
  return schedule.days.includes(day) && time >= schedule.opens && time < schedule.closes;
}
export function takingOrdersNow(isOpen: boolean | null | undefined, hours: string | null | undefined, now = new Date()) {
  if (isOpen === false) return false;
  const current = lagosDateTime(now);
  return scheduleAllows(hours, current.date, current.time);
}
export function orderScheduleError(date: string, time: string, hours: string | null | undefined, now = new Date()) {
  if (!validOrderDate(date) || !validTime(time)) return "Choose a valid date and time.";
  const timestamp = new Date(date + "T" + time + ":00+01:00");
  if (timestamp.valueOf() <= now.valueOf()) return "Choose a future date and time.";
  if (!scheduleAllows(hours, date, time)) return "That time is outside this kitchen’s weekly availability. Choose an available day and time.";
  return null;
}
export function windowForTime(time: string): "morning" | "afternoon" | "evening" | "" {
  if (!validTime(time)) return "";
  return time < "12:00" ? "morning" : time < "17:00" ? "afternoon" : "evening";
}
