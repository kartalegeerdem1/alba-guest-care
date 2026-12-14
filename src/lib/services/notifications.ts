/**
 * Internal notification service (no email/SMS). Notifications are rows in the
 * Notification table, addressed to individual users.
 */
import { prisma, type Db } from "@/lib/db";
import { PRIORITY_LABELS, type NotificationType } from "@/lib/constants";
import { deadlineFor } from "@/lib/analytics/overdue";
import { getResolutionTargets } from "./settings";
import type { Priority } from "@/lib/constants";

type RecipientQuery = {
  departmentId?: number | null;
  assigneeId?: number | null;
  supervisors?: boolean;
  userIds?: (number | null | undefined)[];
  excludeUserId?: number;
};

/** Resolve the set of active users who should receive a notification. */
export async function resolveRecipients(db: Db, q: RecipientQuery): Promise<number[]> {
  const or: object[] = [];
  if (q.supervisors) or.push({ role: "SUPERVISOR" });
  if (q.departmentId) or.push({ departmentId: q.departmentId });
  const explicit = [q.assigneeId, ...(q.userIds ?? [])].filter((id): id is number => typeof id === "number");
  if (explicit.length) or.push({ id: { in: explicit } });
  if (or.length === 0) return [];
  const users = await db.user.findMany({ where: { active: true, OR: or }, select: { id: true } });
  return users.map((u) => u.id).filter((id) => id !== q.excludeUserId);
}

export async function notify(
  db: Db,
  recipients: number[],
  payload: { type: NotificationType; title: string; message: string; complaintId: number | null },
) {
  const unique = [...new Set(recipients)];
  if (unique.length === 0) return 0;
  await db.notification.createMany({ data: unique.map((userId) => ({ userId, ...payload })) });
  return unique.length;
}

/**
 * Overdue detection job. Finds open complaints whose deadline has passed and
 * that have not been flagged yet, marks them and notifies supervisors, the
 * responsible department and the assignee. The conditional updateMany acts as
 * a lock so concurrent requests cannot notify twice for the same complaint.
 * Runs lazily on page loads (cheap for a hotel-sized dataset) — no cron needed.
 */
export async function syncOverdueNotifications(now: Date = new Date(), db: typeof prisma = prisma): Promise<number> {
  const targets = await getResolutionTargets(db);
  const candidates = await db.complaint.findMany({
    where: { status: { in: ["NEW", "IN_PROGRESS", "PENDING"] }, overdueNotifiedAt: null },
    select: { id: true, code: true, priority: true, reportedAt: true, roomNumber: true, departmentId: true, assigneeId: true },
  });
  const overdue = candidates.filter((c) => now > deadlineFor({ priority: c.priority as Priority, reportedAt: c.reportedAt }, targets));
  let flagged = 0;
  for (const c of overdue) {
    await db.$transaction(async (tx) => {
      const claim = await tx.complaint.updateMany({ where: { id: c.id, overdueNotifiedAt: null }, data: { overdueNotifiedAt: now } });
      if (claim.count !== 1) return;
      const recipients = await resolveRecipients(tx, { supervisors: true, departmentId: c.departmentId, assigneeId: c.assigneeId });
      await notify(tx, recipients, {
        type: "OVERDUE",
        title: `${c.code} hedef süreyi aştı`,
        message: `Oda ${c.roomNumber}: ${PRIORITY_LABELS[c.priority as Priority].toLocaleLowerCase("tr-TR")} öncelik için ${targets[c.priority as Priority]} saatlik çözüm hedefi geçti.`,
        complaintId: c.id,
      });
      flagged++;
    });
  }
  return flagged;
}

export function unreadCount(userId: number) {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

export async function listNotifications(userId: number, opts: { filter?: "all" | "unread"; take?: number; skip?: number } = {}) {
  const where = { userId, ...(opts.filter === "unread" ? { readAt: null } : {}) };
  const [items, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: opts.take ?? 30,
      skip: opts.skip ?? 0,
      include: { complaint: { select: { id: true, code: true, status: true } } },
    }),
    prisma.notification.count({ where }),
  ]);
  return { items, total };
}

/** Mark one notification read/unread — scoped to its owner so users cannot touch others'. */
export async function setNotificationRead(userId: number, id: number, read: boolean) {
  const res = await prisma.notification.updateMany({ where: { id, userId }, data: { readAt: read ? new Date() : null } });
  return res.count === 1;
}

export async function markAllRead(userId: number) {
  const res = await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  return res.count;
}
