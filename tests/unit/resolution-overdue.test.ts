import { describe, expect, it } from "vitest";
import { average, computeResolutionStats, median, resolutionHours, resolutionRate } from "@/lib/analytics/resolution";
import { deadlineFor, findOverdue, isOverdue, slaComplianceRate, slaState } from "@/lib/analytics/overdue";
import { NOW, TARGETS, hoursAgo, rec } from "../helpers";

describe("resolution calculations", () => {
  it("computes resolution hours only for resolved/closed complaints", () => {
    expect(resolutionHours(rec({ status: "RESOLVED", reportedAt: hoursAgo(10), resolvedAt: hoursAgo(4) }))).toBeCloseTo(6);
    expect(resolutionHours(rec({ status: "CLOSED", reportedAt: hoursAgo(30), resolvedAt: hoursAgo(28) }))).toBeCloseTo(2);
    expect(resolutionHours(rec({ status: "IN_PROGRESS", resolvedAt: hoursAgo(1) }))).toBeNull();
    // inconsistent data (resolved before reported) is ignored rather than producing a negative time
    expect(resolutionHours(rec({ status: "RESOLVED", reportedAt: hoursAgo(1), resolvedAt: hoursAgo(5) }))).toBeNull();
  });

  it("returns null resolution rate for an empty set instead of a fake 0%", () => {
    expect(resolutionRate([])).toBeNull();
    expect(resolutionRate([rec({ status: "RESOLVED" }), rec({ status: "NEW" }), rec({ status: "CLOSED" }), rec({ status: "PENDING" })])).toBe(0.5);
  });

  it("average and median", () => {
    expect(average([])).toBeNull();
    expect(average([2, 4, 9])).toBe(5);
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 10])).toBe(2.5);
  });

  it("aggregates fastest, slowest, average and unresolved", () => {
    const stats = computeResolutionStats([
      rec({ code: "A", status: "RESOLVED", reportedAt: hoursAgo(10), resolvedAt: hoursAgo(8) }), // 2h
      rec({ code: "B", status: "CLOSED", reportedAt: hoursAgo(30), resolvedAt: hoursAgo(20) }), // 10h
      rec({ code: "C", status: "RESOLVED", reportedAt: hoursAgo(7), resolvedAt: hoursAgo(1) }), // 6h
      rec({ code: "D", status: "NEW" }),
    ]);
    expect(stats.total).toBe(4);
    expect(stats.resolvedCount).toBe(3);
    expect(stats.unresolvedCount).toBe(1);
    expect(stats.averageHours).toBeCloseTo(6);
    expect(stats.medianHours).toBeCloseTo(6);
    expect(stats.fastest).toEqual({ hours: expect.closeTo(2), code: "A" });
    expect(stats.slowest).toEqual({ hours: expect.closeTo(10), code: "B" });
    expect(stats.resolutionRate).toBe(0.75);
  });
});

describe("overdue detection", () => {
  it("deadline = reportedAt + target for priority", () => {
    const c = rec({ priority: "HIGH", reportedAt: hoursAgo(10) });
    expect(deadlineFor(c, TARGETS).getTime()).toBe(hoursAgo(2).getTime());
  });

  it("flags only open complaints past their deadline", () => {
    expect(isOverdue(rec({ priority: "URGENT", reportedAt: hoursAgo(3) }), TARGETS, NOW)).toBe(true);
    expect(isOverdue(rec({ priority: "URGENT", reportedAt: hoursAgo(1) }), TARGETS, NOW)).toBe(false);
    expect(isOverdue(rec({ priority: "LOW", reportedAt: hoursAgo(48) }), TARGETS, NOW)).toBe(false);
    expect(isOverdue(rec({ priority: "URGENT", status: "PENDING", reportedAt: hoursAgo(3) }), TARGETS, NOW)).toBe(true);
    // resolved complaints are never overdue
    expect(isOverdue(rec({ priority: "URGENT", status: "RESOLVED", reportedAt: hoursAgo(30), resolvedAt: hoursAgo(1) }), TARGETS, NOW)).toBe(false);
  });

  it("respects configurable targets", () => {
    const c = rec({ priority: "MEDIUM", reportedAt: hoursAgo(10) });
    expect(isOverdue(c, TARGETS, NOW)).toBe(false);
    expect(isOverdue(c, { ...TARGETS, MEDIUM: 6 }, NOW)).toBe(true);
  });

  it("classifies SLA state", () => {
    expect(slaState(rec({ priority: "HIGH", reportedAt: hoursAgo(1) }), TARGETS, NOW)).toBe("on_track");
    expect(slaState(rec({ priority: "HIGH", reportedAt: hoursAgo(7) }), TARGETS, NOW)).toBe("due_soon");
    expect(slaState(rec({ priority: "HIGH", reportedAt: hoursAgo(9) }), TARGETS, NOW)).toBe("overdue");
    expect(slaState(rec({ priority: "HIGH", status: "RESOLVED", reportedAt: hoursAgo(9), resolvedAt: hoursAgo(5) }), TARGETS, NOW)).toBe("met");
    expect(slaState(rec({ priority: "URGENT", status: "RESOLVED", reportedAt: hoursAgo(9), resolvedAt: hoursAgo(5) }), TARGETS, NOW)).toBe("breached");
  });

  it("findOverdue and SLA compliance rate", () => {
    const list = [rec({ priority: "URGENT", reportedAt: hoursAgo(5) }), rec({ priority: "LOW", reportedAt: hoursAgo(5) })];
    expect(findOverdue(list, TARGETS, NOW)).toHaveLength(1);
    expect(slaComplianceRate([], TARGETS)).toBeNull();
    expect(
      slaComplianceRate(
        [
          rec({ priority: "URGENT", status: "RESOLVED", reportedAt: hoursAgo(5), resolvedAt: hoursAgo(4) }),
          rec({ priority: "URGENT", status: "RESOLVED", reportedAt: hoursAgo(5), resolvedAt: hoursAgo(1) }),
        ],
        TARGETS,
      ),
    ).toBe(0.5);
  });
});
