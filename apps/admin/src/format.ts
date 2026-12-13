// Money in fils (AED x 100, VAT included) and dates in Dubai time.
const aed = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  maximumFractionDigits: 2,
});
export const money = (fils: number | null | undefined) =>
  aed.format((fils ?? 0) / 100).replace(".00", "");

const DUBAI = 4 * 3600000;
const pad = (n: number) => String(n).padStart(2, "0");
/** "YYYY-MM-DD" in Dubai, shifted by whole days. */
export const dubaiDay = (offset = 0) => {
  const d = new Date(Date.now() + DUBAI + offset * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
export const addDays = (day: string, n: number) => {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
export const clock = (at: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(at));
export const dateLabel = (at: string, withYear = false) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(at));
export const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(day + "T00:00:00Z"));
export const stamp = (at: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(at));
export const reference = (id: string) =>
  "BW-" + id.replace(/-/g, "").slice(0, 8).toUpperCase();

export const statuses = [
  "confirmed",
  "assigned",
  "on_the_way",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
] as const;
export type Status = (typeof statuses)[number];
export const statusName: Record<string, string> = {
  confirmed: "Confirmed",
  assigned: "Team assigned",
  on_the_way: "On the way",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};
export const sizeName: Record<string, string> = {
  sedan: "Sedan",
  suv: "SUV",
  large_suv: "Large SUV",
  bike: "Motorbike",
};
export const sizes = ["sedan", "suv", "large_suv", "bike"] as const;

/** Downloads rows as a CSV file (opens in Excel). */
export function downloadCsv(name: string, data: Record<string, unknown>[]) {
  if (!data.length) return;
  const cols = Object.keys(data[0]!);
  const cell = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [
    cols.join(","),
    ...data.map((r) => cols.map((c) => cell(r[c])).join(",")),
  ].join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
