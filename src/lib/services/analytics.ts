/**
 * Loads complaint records from the database and composes the pure analytics
 * functions into dashboard / analytics view models. No figure is hard-coded.
 */
import type { Prisma } from "@prisma/client";
import { subMonths, startOfMonth, endOfDay, subDays, startOfDay } from "date-fns";
import { prisma } from "@/lib/db";
import { OPEN_STATUSES, type Priority, type Status } from "@/lib/constants";
import type { Actor } from "@/lib/auth/permissions";
import type { ComplaintRecord } from "@/lib/analytics/types";
import { scopeWhere } from "./complaint-query";
import { getRecurringConfig, getResolutionTargets } from "./settings";
import { categoryDistribution, computeKpis, priorityDistribution, statusDistribution } from "@/lib/analytics/statistics";
import { autoGranularity, bucketByPeriod, volumeSummary, weekdayDistribution } from "@/lib/analytics/timeseries";
import { departmentPerformance } from "@/lib/analytics/department";
import { computeResolutionStats } from "@/lib/analytics/resolution";
import { findOverdue, hoursPastDeadline, slaComplianceRate } from "@/lib/analytics/overdue";
import { detectRecurring, repeatRoomKeys } from "@/lib/analytics/recurring";
import { rankByAttention } from "@/lib/analytics/prioritisation";
import { previousRange, type DateRange } from "@/lib/analytics/date-range";

export async function loadComplaintRecords(where: Prisma.ComplaintWhereInput): Promise<ComplaintRecord[]> {
  const rows = await prisma.complaint.findMany({
    where,
    select: {
      id: true,
      code: true,
      roomNumber: true,
      reportedAt: true,
      resolvedAt: true,
      status: true,
      priority: true,
      categoryId: true,
      departmentId: true,
      assigneeId: true,
      description: true,
      category: { select: { name: true } },
      department: { select: { name: true } },
    },
    orderBy: { reportedAt: "asc" },
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    roomNumber: r.roomNumber,
    reportedAt: r.reportedAt,
    resolvedAt: r.resolvedAt,
    status: r.status as Status,
    priority: r.priority as Priority,
    categoryId: r.categoryId,
    categoryName: r.category.name,
    departmentId: r.departmentId,
    departmentName: r.department?.name ?? null,
    assigneeId: r.assigneeId,
    description: r.description,
  }));
}

const inRange = (range: { from: Date; to: Date }): Prisma.ComplaintWhereInput => ({ reportedAt: { gte: range.from, lte: range.to } });

export async function getDashboardData(actor: Actor, range: DateRange, now: Date = new Date()) {
  const scope = scopeWhere(actor);
  const [targets, recurringConfig, categories, departments] = await Promise.all([
    getResolutionTargets(),
    getRecurringConfig(),
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const monthsFrom = startOfMonth(subMonths(now, 11));
  const [periodRecords, openRecords, yearRecords, recurringWindow] = await Promise.all([
    loadComplaintRecords({ AND: [scope, inRange(range)] }),
    loadComplaintRecords({ AND: [scope, { status: { in: OPEN_STATUSES } }] }),
    loadComplaintRecords({ AND: [scope, { reportedAt: { gte: monthsFrom, lte: now } }] }),
    loadComplaintRecords({ AND: [scope, { reportedAt: { gte: startOfDay(subDays(now, recurringConfig.windowDays - 1)) } }] }),
  ]);

  const recurring = detectRecurring(recurringWindow, [], recurringConfig);
  const repeatKeys = repeatRoomKeys(recurring);
  const granularity = autoGranularity(range.from, range.to);
  const recentIds = await prisma.complaint.findMany({
    where: scope,
    orderBy: { createdAt: "desc" },
    take: 6,
    include: { category: { select: { name: true } }, department: { select: { name: true } } },
  });

  const attention = rankByAttention(openRecords, targets, repeatKeys, now)
    .filter((s) => s.complaint.priority === "URGENT" || s.complaint.priority === "HIGH" || s.score >= 60)
    .slice(0, 6);
  const overdue = findOverdue(openRecords, targets, now)
    .map((c) => ({ ...c, hoursOverdue: hoursPastDeadline(c, targets, now) }))
    .sort((a, b) => b.hoursOverdue - a.hoursOverdue);

  return {
    targets,
    granularity,
    kpis: computeKpis(periodRecords, openRecords, targets, now),
    overTime: bucketByPeriod(periodRecords, granularity, range.from, range.to),
    byCategory: categoryDistribution(periodRecords, categories.map((c) => c.name)),
    byStatus: statusDistribution(periodRecords),
    byPriority: priorityDistribution(periodRecords),
    departments: departmentPerformance(periodRecords, targets, actor.role === "HOUSEKEEPING" ? [] : departments, now),
    monthly: bucketByPeriod(yearRecords, "month", monthsFrom, endOfDay(now)),
    recent: recentIds,
    attention,
    overdue,
    topCategories: categoryDistribution(periodRecords).filter((r) => r.count > 0).slice(0, 5),
  };
}

export async function getAnalyticsData(actor: Actor, range: DateRange, now: Date = new Date()) {
  const scope = scopeWhere(actor);
  const prev = previousRange(range);
  const [targets, recurringConfig, categories, departments] = await Promise.all([
    getResolutionTargets(),
    getRecurringConfig(),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const [records, previousRecords] = await Promise.all([
    loadComplaintRecords({ AND: [scope, inRange(range)] }),
    loadComplaintRecords({ AND: [scope, inRange(prev)] }),
  ]);
  const daily = bucketByPeriod(records, "day", range.from, range.to);
  const weekly = bucketByPeriod(records, "week", range.from, range.to);
  const monthly = bucketByPeriod(records, "month", range.from, range.to);
  const resolution = computeResolutionStats(records);

  return {
    targets,
    recurringConfig,
    total: records.length,
    previousTotal: previousRecords.length,
    categories: categoryDistribution(records, categories.filter((c) => c.active).map((c) => c.name)),
    daily,
    weekly,
    monthly,
    dailySummary: volumeSummary(daily),
    weeklySummary: volumeSummary(weekly),
    monthlySummary: volumeSummary(monthly),
    weekdays: weekdayDistribution(records),
    resolution,
    previousResolution: computeResolutionStats(previousRecords),
    slaCompliance: slaComplianceRate(records, targets),
    openOverdue: findOverdue(records, targets, now).length,
    departments: departmentPerformance(records, targets, departments, now),
    recurring: detectRecurring(records, previousRecords, recurringConfig),
    byPriority: priorityDistribution(records),
    byStatus: statusDistribution(records),
  };
}
export type AnalyticsData = Awaited<ReturnType<typeof getAnalyticsData>>;
