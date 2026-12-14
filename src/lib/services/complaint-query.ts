/**
 * Multi-criteria filtering, search, sorting and pagination of complaints,
 * translated into a single Prisma query (all work happens in the database).
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { OPEN_STATUSES, PRIORITIES } from "@/lib/constants";
import type { Actor } from "@/lib/auth/permissions";
import type { ResolutionTargets } from "@/lib/analytics/types";
import type { ComplaintFilters } from "@/lib/validation/filters";
import { parseDateInput } from "@/lib/utils/format";
import { endOfDay, startOfDay } from "date-fns";

/** Row-level security: what this actor is allowed to see at all. */
export function scopeWhere(actor: Actor): Prisma.ComplaintWhereInput {
  if (actor.role !== "HOUSEKEEPING") return {};
  return { OR: [{ departmentId: actor.departmentId ?? -1 }, { assigneeId: actor.id }] };
}

/** "Overdue" expressed as a DB condition: open and reported before (now − target) for its priority. */
export function overdueWhere(targets: ResolutionTargets, now: Date = new Date()): Prisma.ComplaintWhereInput {
  return {
    status: { in: OPEN_STATUSES },
    OR: PRIORITIES.map((p) => ({ priority: p, reportedAt: { lt: new Date(now.getTime() - targets[p] * 3_600_000) } })),
  };
}

export function buildComplaintWhere(
  filters: ComplaintFilters,
  actor: Actor,
  targets: ResolutionTargets,
  now: Date = new Date(),
): Prisma.ComplaintWhereInput {
  const and: Prisma.ComplaintWhereInput[] = [scopeWhere(actor)];

  if (filters.q) {
    const q = filters.q;
    const or: Prisma.ComplaintWhereInput[] = [
      { code: { contains: q } },
      { guestName: { contains: q } },
      { roomNumber: { contains: q } },
      { description: { contains: q } },
    ];
    if (/^\d+$/.test(q)) or.push({ id: Number(q) });
    and.push({ OR: or });
  }
  if (filters.status.length) and.push({ status: { in: filters.status } });
  if (filters.priority.length) and.push({ priority: { in: filters.priority } });
  if (filters.category) and.push({ categoryId: filters.category === "none" ? -1 : filters.category });
  if (filters.department) and.push({ departmentId: filters.department === "none" ? null : filters.department });
  if (filters.assignee) and.push({ assigneeId: filters.assignee === "none" ? null : filters.assignee });

  const from = parseDateInput(filters.from);
  const to = parseDateInput(filters.to);
  if (from || to) {
    and.push({ reportedAt: { ...(from ? { gte: startOfDay(from) } : {}), ...(to ? { lte: endOfDay(to) } : {}) } });
  }
  if (filters.overdue) and.push(overdueWhere(targets, now));
  return { AND: and };
}

export function buildComplaintOrderBy(filters: Pick<ComplaintFilters, "sort" | "dir">): Prisma.ComplaintOrderByWithRelationInput[] {
  const dir = filters.dir;
  switch (filters.sort) {
    case "priority":
      return [{ priorityRank: dir }, { reportedAt: "desc" }];
    case "status":
      return [{ statusRank: dir }, { reportedAt: "desc" }];
    case "updatedAt":
      return [{ updatedAt: dir }];
    case "room":
      return [{ roomNumber: dir }, { reportedAt: "desc" }];
    default:
      return [{ reportedAt: dir }, { id: dir }];
  }
}

export const complaintListInclude = {
  category: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true } },
} satisfies Prisma.ComplaintInclude;

export async function searchComplaints(filters: ComplaintFilters, actor: Actor, targets: ResolutionTargets) {
  const where = buildComplaintWhere(filters, actor, targets);
  const total = await prisma.complaint.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / filters.pageSize));
  const page = Math.min(filters.page, pageCount);
  const items = await prisma.complaint.findMany({
    where,
    orderBy: buildComplaintOrderBy(filters),
    skip: (page - 1) * filters.pageSize,
    take: filters.pageSize,
    include: complaintListInclude,
  });
  return { items, total, page, pageCount, pageSize: filters.pageSize };
}

/** All matching rows (no pagination) — used for CSV export. */
export async function exportComplaints(filters: ComplaintFilters, actor: Actor, targets: ResolutionTargets) {
  return prisma.complaint.findMany({
    where: buildComplaintWhere(filters, actor, targets),
    orderBy: buildComplaintOrderBy(filters),
    include: { ...complaintListInclude, createdBy: { select: { name: true } } },
  });
}
