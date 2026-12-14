import { describe, expect, it } from "vitest";
import { categoryDistribution, computeKpis, distribution, priorityDistribution, statusDistribution } from "@/lib/analytics/statistics";
import { autoGranularity, bucketByPeriod, volumeSummary, weekdayDistribution } from "@/lib/analytics/timeseries";
import { departmentPerformance } from "@/lib/analytics/department";
import { NOW, TARGETS, hoursAgo, rec } from "../helpers";

describe("distribution", () => {
  it("counts, computes percentages and sorts by frequency", () => {
    const rows = distribution(["a", "b", "a", "c", "a", "b"], (x) => x);
    expect(rows.map((r) => [r.key, r.count])).toEqual([["a", 3], ["b", 2], ["c", 1]]);
    expect(rows[0].percentage).toBe(0.5);
    expect(rows.reduce((s, r) => s + r.percentage, 0)).toBeCloseTo(1);
  });

  it("includes zero-count groups when all keys are given", () => {
    const rows = categoryDistribution([rec({ categoryName: "Noise" })], ["Noise", "Other"]);
    expect(rows.find((r) => r.key === "Other")?.count).toBe(0);
    expect(statusDistribution([rec({ status: "NEW" })]).map((r) => r.key)).toEqual(["NEW", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"]);
    expect(priorityDistribution([]).every((r) => r.count === 0 && r.percentage === 0)).toBe(true);
  });
});

describe("KPIs", () => {
  it("computes dashboard KPIs from records", () => {
    const inRange = [
      rec({ status: "NEW" }),
      rec({ status: "NEW" }),
      rec({ status: "IN_PROGRESS" }),
      rec({ status: "PENDING" }),
      rec({ status: "RESOLVED", resolvedAt: hoursAgo(1) }),
      rec({ status: "CLOSED", resolvedAt: hoursAgo(1) }),
    ];
    const allOpen = [rec({ priority: "URGENT", reportedAt: hoursAgo(5) }), rec({ priority: "LOW", reportedAt: hoursAgo(5) })];
    const k = computeKpis(inRange, allOpen, TARGETS, NOW);
    expect(k).toEqual({ total: 6, newCount: 2, inProgress: 1, pending: 1, resolved: 2, overdue: 1, resolutionRate: 2 / 6 });
  });
});

describe("time series", () => {
  it("buckets by day and fills empty days", () => {
    const from = new Date("2026-12-10T00:00:00");
    const to = new Date("2026-12-12T23:59:59");
    const buckets = bucketByPeriod(
      [rec({ reportedAt: new Date("2026-12-10T09:00:00") }), rec({ reportedAt: new Date("2026-12-10T22:00:00"), status: "RESOLVED" }), rec({ reportedAt: new Date("2026-12-12T08:00:00") }), rec({ reportedAt: new Date("2026-12-20T08:00:00") })],
      "day",
      from,
      to,
    );
    expect(buckets.map((b) => b.count)).toEqual([2, 0, 1]);
    expect(buckets[0].resolved).toBe(1);
  });

  it("buckets by ISO week (Monday start) and by month", () => {
    const from = new Date("2026-11-01T00:00:00");
    const to = new Date("2026-12-31T23:59:59");
    const data = [rec({ reportedAt: new Date("2026-12-07T10:00:00") }), rec({ reportedAt: new Date("2026-12-13T10:00:00") }), rec({ reportedAt: new Date("2026-11-15T10:00:00") })];
    const weeks = bucketByPeriod(data, "week", from, to);
    const dec7 = weeks.find((w) => w.start.getDate() === 7 && w.start.getMonth() === 11);
    expect(dec7?.count).toBe(2); // Mon 7 Dec – Sun 13 Dec
    expect(bucketByPeriod(data, "month", from, to).map((b) => b.count)).toEqual([1, 2]);
  });

  it("weekday distribution, volume summary and auto granularity", () => {
    const w = weekdayDistribution([rec({ reportedAt: new Date("2026-12-14T10:00:00") })]); // Monday
    expect(w[0]).toEqual({ label: "Mon", count: 1 });
    const s = volumeSummary(bucketByPeriod([rec({ reportedAt: new Date("2026-12-10T10:00:00") })], "day", new Date("2026-12-10T00:00:00"), new Date("2026-12-11T23:00:00")));
    expect(s.average).toBe(0.5);
    expect(s.peak?.count).toBe(1);
    expect(autoGranularity(new Date("2026-12-01"), new Date("2026-12-14"))).toBe("day");
    expect(autoGranularity(new Date("2026-09-01"), new Date("2026-12-14"))).toBe("week");
    expect(autoGranularity(new Date("2025-12-01"), new Date("2026-12-14"))).toBe("month");
  });
});

describe("department performance", () => {
  it("compares departments and keeps unassigned complaints visible", () => {
    const rows = departmentPerformance(
      [
        rec({ departmentId: 1, departmentName: "HK", status: "RESOLVED", reportedAt: hoursAgo(10), resolvedAt: hoursAgo(6) }),
        rec({ departmentId: 1, departmentName: "HK", status: "RESOLVED", reportedAt: hoursAgo(10), resolvedAt: hoursAgo(8) }),
        rec({ departmentId: 1, departmentName: "HK", status: "NEW", priority: "URGENT", reportedAt: hoursAgo(5) }),
        rec({ departmentId: null, departmentName: null, status: "NEW" }),
      ],
      TARGETS,
      [{ id: 1, name: "HK" }, { id: 2, name: "FB" }],
      NOW,
    );
    const hk = rows.find((r) => r.departmentName === "HK")!;
    expect(hk).toMatchObject({ assigned: 3, resolved: 2, outstanding: 1, overdue: 1 });
    expect(hk.averageResolutionHours).toBeCloseTo(3);
    expect(hk.resolutionRate).toBeCloseTo(2 / 3);
    expect(rows.find((r) => r.departmentName === "FB")).toMatchObject({ assigned: 0, averageResolutionHours: null, resolutionRate: null });
    expect(rows.find((r) => r.departmentName === "Unassigned")?.assigned).toBe(1);
  });
});
