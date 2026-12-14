/**
 * Overdue detection (SLA logic).
 *
 * Each priority has a configurable resolution target in hours (Settings).
 *   deadline = reportedAt + target[priority]
 * An OPEN complaint (New / In Progress / Pending) is overdue when now > deadline.
 * A resolved complaint "breached" its target when resolvedAt > deadline.
 */
import type { ComplaintRecord, ResolutionTargets } from "./types";
import { isOpen, isResolved } from "./resolution";

const MS_PER_HOUR = 3_600_000;

type SlaInput = Pick<ComplaintRecord, "priority" | "reportedAt" | "status" | "resolvedAt">;

export function deadlineFor(c: Pick<SlaInput, "priority" | "reportedAt">, targets: ResolutionTargets): Date {
  return new Date(c.reportedAt.getTime() + targets[c.priority] * MS_PER_HOUR);
}

export function isOverdue(c: SlaInput, targets: ResolutionTargets, now: Date = new Date()): boolean {
  return isOpen(c) && now.getTime() > deadlineFor(c, targets).getTime();
}

/** Hours past the deadline (positive) or remaining (negative) for an open complaint. */
export function hoursPastDeadline(c: SlaInput, targets: ResolutionTargets, now: Date = new Date()): number {
  return (now.getTime() - deadlineFor(c, targets).getTime()) / MS_PER_HOUR;
}

export type SlaState = "on_track" | "due_soon" | "overdue" | "met" | "breached";

/** Traffic-light SLA state; "due_soon" when less than 25% of the target time remains. */
export function slaState(c: SlaInput, targets: ResolutionTargets, now: Date = new Date()): SlaState {
  const deadline = deadlineFor(c, targets).getTime();
  if (isResolved(c)) {
    if (!c.resolvedAt) return "met";
    return c.resolvedAt.getTime() <= deadline ? "met" : "breached";
  }
  if (now.getTime() > deadline) return "overdue";
  const remaining = deadline - now.getTime();
  return remaining < targets[c.priority] * MS_PER_HOUR * 0.25 ? "due_soon" : "on_track";
}

export function findOverdue<T extends SlaInput>(complaints: T[], targets: ResolutionTargets, now: Date = new Date()): T[] {
  return complaints.filter((c) => isOverdue(c, targets, now));
}

/** Share of resolved complaints that met their target (0..1), or null if none resolved. */
export function slaComplianceRate(complaints: SlaInput[], targets: ResolutionTargets): number | null {
  const resolved = complaints.filter((c) => isResolved(c) && c.resolvedAt);
  if (resolved.length === 0) return null;
  const met = resolved.filter((c) => c.resolvedAt!.getTime() <= deadlineFor(c, targets).getTime()).length;
  return met / resolved.length;
}
