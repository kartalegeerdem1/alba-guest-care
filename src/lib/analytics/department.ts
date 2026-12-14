/** Department performance comparison. */
import type { ComplaintRecord, ResolutionTargets } from "./types";
import { average, isOpen, isResolved, resolutionHours } from "./resolution";
import { isOverdue } from "./overdue";

export type DepartmentPerformance = {
  departmentId: number | null;
  departmentName: string;
  assigned: number;
  resolved: number;
  outstanding: number;
  overdue: number;
  averageResolutionHours: number | null;
  resolutionRate: number | null;
};

/**
 * Groups complaints by assigned department. Complaints with no department are
 * reported as "Unassigned" so nothing silently disappears from the totals.
 * `departments` lets callers include departments with zero complaints.
 */
export function departmentPerformance(
  complaints: ComplaintRecord[],
  targets: ResolutionTargets,
  departments: { id: number; name: string }[] = [],
  now: Date = new Date(),
): DepartmentPerformance[] {
  const groups = new Map<string, { id: number | null; name: string; items: ComplaintRecord[] }>();
  for (const d of departments) groups.set(String(d.id), { id: d.id, name: d.name, items: [] });
  for (const c of complaints) {
    const key = c.departmentId === null ? "none" : String(c.departmentId);
    if (!groups.has(key)) groups.set(key, { id: c.departmentId, name: c.departmentName ?? "Unassigned", items: [] });
    groups.get(key)!.items.push(c);
  }
  return [...groups.values()]
    .map(({ id, name, items }) => {
      const hours = items.map(resolutionHours).filter((h): h is number => h !== null);
      const resolved = items.filter(isResolved).length;
      return {
        departmentId: id,
        departmentName: name,
        assigned: items.length,
        resolved,
        outstanding: items.filter(isOpen).length,
        overdue: items.filter((c) => isOverdue(c, targets, now)).length,
        averageResolutionHours: average(hours),
        resolutionRate: items.length ? resolved / items.length : null,
      };
    })
    .sort((a, b) => b.assigned - a.assigned || a.departmentName.localeCompare(b.departmentName));
}
