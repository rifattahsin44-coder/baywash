// Calendar maths for Dubai (UTC+4, no daylight saving).

const DUBAI_OFFSET = 4 * 3600000;
const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for a UTC date that represents a calendar day. */
export const isoDay = (d: Date) =>
  d.getUTCFullYear() +
  "-" +
  pad(d.getUTCMonth() + 1) +
  "-" +
  pad(d.getUTCDate());

export const parseDay = (day: string) => new Date(day + "T00:00:00Z");

/** Today's date in Dubai, shifted by whole days. */
export const dubaiDate = (offset = 0, now = Date.now()) =>
  isoDay(new Date(now + DUBAI_OFFSET + offset * 86400000));

/** Minutes after Dubai midnight for an ISO timestamp. */
export const dubaiMinutes = (at: string) => {
  const d = new Date(new Date(at).getTime() + DUBAI_OFFSET);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};

/** "HH:MM" for minutes after midnight. */
export const hhmm = (minutes: number) =>
  pad(Math.floor(minutes / 60) % 24) + ":" + pad(minutes % 60);

/** A month ("YYYY-MM") as weeks starting Monday; blanks are null. */
export function monthCells(month: string) {
  const start = parseDay(month + "-01");
  const lead = (start.getUTCDay() + 6) % 7;
  const out: (string | null)[] = Array.from({ length: lead }, () => null);
  const cursor = new Date(start);
  while (isoDay(cursor).slice(0, 7) === month) {
    out.push(isoDay(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  while (out.length % 7) out.push(null);
  return out;
}

/** Every month ("YYYY-MM") from the first day's month to the last's. */
export function monthsBetween(first: string, last: string) {
  const list: string[] = [];
  const cursor = parseDay(first.slice(0, 7) + "-01");
  while (isoDay(cursor).slice(0, 7) <= last.slice(0, 7)) {
    list.push(isoDay(cursor).slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return list;
}
