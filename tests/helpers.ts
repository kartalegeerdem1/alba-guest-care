import type { ComplaintRecord } from "@/lib/analytics/types";

const HOUR = 3_600_000;
export const NOW = new Date("2026-12-14T12:00:00");
export const hoursAgo = (h: number) => new Date(NOW.getTime() - h * HOUR);
export const TARGETS = { URGENT: 2, HIGH: 8, MEDIUM: 24, LOW: 72 };

let seq = 0;
export function rec(overrides: Partial<ComplaintRecord> = {}): ComplaintRecord {
  seq++;
  return {
    id: seq,
    code: `CMP-2026-${String(seq).padStart(4, "0")}`,
    roomNumber: "101",
    reportedAt: hoursAgo(10),
    resolvedAt: null,
    status: "NEW",
    priority: "MEDIUM",
    categoryId: 1,
    categoryName: "Maintenance",
    departmentId: 1,
    departmentName: "Technical Service",
    assigneeId: null,
    description: "Something is broken",
    ...overrides,
  };
}
