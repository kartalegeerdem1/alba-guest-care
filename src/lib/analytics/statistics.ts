/** Generic frequency / distribution helpers and dashboard KPIs. */
import { PRIORITIES, PRIORITY_LABELS, STATUSES, STATUS_LABELS } from "@/lib/constants";
import type { ComplaintRecord, ResolutionTargets } from "./types";
import { findOverdue } from "./overdue";
import { isResolved, resolutionRate } from "./resolution";

export type DistributionRow = { key: string; label: string; count: number; percentage: number };

/**
 * Frequency + percentage distribution, sorted by count (desc) then label.
 * `allKeys` lets callers include zero-count groups (e.g. every status).
 */
export function distribution<T>(
  items: T[],
  keyOf: (item: T) => string,
  labelOf: (key: string) => string = (k) => k,
  allKeys: string[] = [],
  sort: "count" | "none" = "count",
): DistributionRow[] {
  const counts = new Map<string, number>();
  for (const k of allKeys) counts.set(k, 0);
  for (const item of items) {
    const k = keyOf(item);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const total = items.length;
  const rows = [...counts.entries()].map(([key, count]) => ({
    key,
    label: labelOf(key),
    count,
    percentage: total > 0 ? count / total : 0,
  }));
  if (sort === "count") rows.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return rows;
}

export function categoryDistribution(complaints: ComplaintRecord[], allCategoryNames: string[] = []) {
  return distribution(complaints, (c) => c.categoryName, undefined, allCategoryNames);
}

export function statusDistribution(complaints: ComplaintRecord[]) {
  return distribution(complaints, (c) => c.status, (k) => STATUS_LABELS[k as keyof typeof STATUS_LABELS] ?? k, [...STATUSES], "none");
}

export function priorityDistribution(complaints: ComplaintRecord[]) {
  return distribution(complaints, (c) => c.priority, (k) => PRIORITY_LABELS[k as keyof typeof PRIORITY_LABELS] ?? k, [...PRIORITIES], "none");
}

export type DashboardKpis = {
  total: number;
  newCount: number;
  inProgress: number;
  pending: number;
  resolved: number;
  overdue: number;
  resolutionRate: number | null;
};

/**
 * KPI cards. `inRange` = complaints reported in the selected period.
 * Overdue is a live, point-in-time figure, so it is computed on `allOpen`
 * (every currently open complaint) rather than only the period.
 */
export function computeKpis(
  inRange: ComplaintRecord[],
  allOpen: ComplaintRecord[],
  targets: ResolutionTargets,
  now: Date = new Date(),
): DashboardKpis {
  return {
    total: inRange.length,
    newCount: inRange.filter((c) => c.status === "NEW").length,
    inProgress: inRange.filter((c) => c.status === "IN_PROGRESS").length,
    pending: inRange.filter((c) => c.status === "PENDING").length,
    resolved: inRange.filter(isResolved).length,
    overdue: findOverdue(allOpen, targets, now).length,
    resolutionRate: resolutionRate(inRange),
  };
}
