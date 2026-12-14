/**
 * Time-based analysis: count complaints per day, ISO week or month inside a
 * date range. Empty buckets are filled with zero so charts show true gaps.
 * Bucketing uses the server's local time zone (Europe/Istanbul for the hotel).
 */
import { addDays, addMonths, addWeeks, format, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { tr } from "date-fns/locale";
import type { ComplaintRecord } from "./types";
import { isResolved } from "./resolution";

export type Granularity = "day" | "week" | "month";
export type TimeBucket = { key: string; label: string; start: Date; count: number; resolved: number };

function bucketStart(d: Date, g: Granularity): Date {
  if (g === "day") return startOfDay(d);
  if (g === "week") return startOfWeek(d, { weekStartsOn: 1 });
  return startOfMonth(d);
}

function next(d: Date, g: Granularity): Date {
  if (g === "day") return addDays(d, 1);
  if (g === "week") return addWeeks(d, 1);
  return addMonths(d, 1);
}

function labelFor(d: Date, g: Granularity): string {
  if (g === "day") return format(d, "d MMM", { locale: tr });
  if (g === "week") return `${format(d, "d MMM", { locale: tr })} haftası`;
  return format(d, "MMM yyyy", { locale: tr });
}

/** Pick a sensible granularity for a range length (keeps charts readable). */
export function autoGranularity(from: Date, to: Date): Granularity {
  const days = (to.getTime() - from.getTime()) / 86_400_000;
  if (days <= 45) return "day";
  if (days <= 180) return "week";
  return "month";
}

export function bucketByPeriod(
  complaints: Pick<ComplaintRecord, "reportedAt" | "status">[],
  granularity: Granularity,
  from: Date,
  to: Date,
): TimeBucket[] {
  const buckets: TimeBucket[] = [];
  const index = new Map<number, TimeBucket>();
  // Guard against an inverted range and against runaway loops.
  for (let cursor = bucketStart(from, granularity), i = 0; cursor <= to && i < 1000; cursor = next(cursor, granularity), i++) {
    const b: TimeBucket = { key: cursor.toISOString(), label: labelFor(cursor, granularity), start: cursor, count: 0, resolved: 0 };
    buckets.push(b);
    index.set(cursor.getTime(), b);
  }
  for (const c of complaints) {
    if (c.reportedAt < from || c.reportedAt > to) continue;
    const b = index.get(bucketStart(c.reportedAt, granularity).getTime());
    if (!b) continue;
    b.count += 1;
    if (isResolved(c)) b.resolved += 1;
  }
  return buckets;
}

/** Complaints per weekday (Mon..Sun) — useful to spot staffing patterns. */
export function weekdayDistribution(complaints: Pick<ComplaintRecord, "reportedAt">[]) {
  const names = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  const counts = new Array(7).fill(0);
  for (const c of complaints) counts[(c.reportedAt.getDay() + 6) % 7] += 1;
  return names.map((label, i) => ({ label, count: counts[i] }));
}

/** Average complaints per bucket and the busiest bucket. */
export function volumeSummary(buckets: TimeBucket[]) {
  if (buckets.length === 0) return { average: 0, peak: null as TimeBucket | null };
  const total = buckets.reduce((s, b) => s + b.count, 0);
  const peak = buckets.reduce((best, b) => (b.count > best.count ? b : best), buckets[0]);
  return { average: total / buckets.length, peak: peak.count > 0 ? peak : null };
}
