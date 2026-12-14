/**
 * Resolution-performance calculations.
 * Resolution time = resolvedAt − reportedAt (the moment the guest raised the issue).
 * A complaint counts as resolved when its status is RESOLVED or CLOSED.
 */
import { DONE_STATUSES, OPEN_STATUSES } from "@/lib/constants";
import type { ComplaintRecord } from "./types";

const MS_PER_HOUR = 3_600_000;

export function isResolved(c: Pick<ComplaintRecord, "status">): boolean {
  return DONE_STATUSES.includes(c.status);
}

export function isOpen(c: Pick<ComplaintRecord, "status">): boolean {
  return OPEN_STATUSES.includes(c.status);
}

/** Hours between report and resolution, or null if not resolved / data inconsistent. */
export function resolutionHours(c: Pick<ComplaintRecord, "status" | "reportedAt" | "resolvedAt">): number | null {
  if (!isResolved(c) || !c.resolvedAt) return null;
  const diff = c.resolvedAt.getTime() - c.reportedAt.getTime();
  return diff >= 0 ? diff / MS_PER_HOUR : null;
}

/** Share of complaints resolved (0..1). Returns null for an empty set, avoiding a fake 0%. */
export function resolutionRate(complaints: Pick<ComplaintRecord, "status">[]): number | null {
  if (complaints.length === 0) return null;
  return complaints.filter(isResolved).length / complaints.length;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export type ResolutionStats = {
  total: number;
  resolvedCount: number;
  unresolvedCount: number;
  resolutionRate: number | null;
  averageHours: number | null;
  medianHours: number | null;
  fastest: { hours: number; code: string } | null;
  slowest: { hours: number; code: string } | null;
};

export function computeResolutionStats(complaints: ComplaintRecord[]): ResolutionStats {
  const timed: { hours: number; code: string }[] = [];
  for (const c of complaints) {
    const hours = resolutionHours(c);
    if (hours !== null) timed.push({ hours, code: c.code });
  }
  timed.sort((a, b) => a.hours - b.hours);
  const hours = timed.map((t) => t.hours);
  const resolvedCount = complaints.filter(isResolved).length;
  return {
    total: complaints.length,
    resolvedCount,
    unresolvedCount: complaints.length - resolvedCount,
    resolutionRate: resolutionRate(complaints),
    averageHours: average(hours),
    medianHours: median(hours),
    fastest: timed[0] ?? null,
    slowest: timed[timed.length - 1] ?? null,
  };
}
