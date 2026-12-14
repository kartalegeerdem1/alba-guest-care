import { beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { assignComplaint, changePriority, changeStatus, createComplaint, deleteComplaint, getComplaintForActor, updateComplaintDetails, addProgressNote } from "@/lib/services/complaints";
import { syncOverdueNotifications, markAllRead, setNotificationRead, unreadCount } from "@/lib/services/notifications";
import { searchComplaints } from "@/lib/services/complaint-query";
import { parseComplaintFilters } from "@/lib/validation/filters";
import { getResolutionTargets } from "@/lib/services/settings";
import { input, resetFixture } from "./fixtures";

let f: Awaited<ReturnType<typeof resetFixture>>;
beforeEach(async () => {
  f = await resetFixture();
});

const notificationsFor = (userId: number) => prisma.notification.findMany({ where: { userId } });

describe("create complaint", () => {
  it("stores the complaint with a readable code, history and notifications in one transaction", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, departmentId: f.depts.hk.id, priority: "HIGH" }));
    expect(c.code).toMatch(/^CMP-\d{4}-\d{4}$/);
    expect(c.status).toBe("NEW");
    expect(c.priorityRank).toBe(3);
    const history = await prisma.complaintHistory.findMany({ where: { complaintId: c.id } });
    expect(history.map((h) => h.action).sort()).toEqual(["CREATED", "DEPARTMENT_ASSIGNED"]);
    // Supervisor + both housekeepers notified; the creator is not notified about their own action.
    expect(await notificationsFor(f.users.supervisor.id)).toHaveLength(1);
    expect(await notificationsFor(f.users.housekeeper.id)).toHaveLength(1);
    expect(await notificationsFor(f.users.housekeeper2.id)).toHaveLength(1);
    expect(await notificationsFor(f.users.frontOffice.id)).toHaveLength(0);
  });

  it("derives the department from the assignee and rejects mismatches", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, assigneeId: f.users.housekeeper.id }));
    expect(c.departmentId).toBe(f.depts.hk.id);
    await expect(createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, departmentId: f.depts.ts.id, assigneeId: f.users.housekeeper.id }))).rejects.toThrow(/does not belong/);
  });

  it("is refused for housekeeping (server-side RBAC) and for inactive categories", async () => {
    await expect(createComplaint(f.actors.housekeeper, input({ categoryId: f.cats.cleanliness.id }))).rejects.toThrow(/cannot register/);
    await prisma.category.update({ where: { id: f.cats.maintenance.id }, data: { active: false } });
    await expect(createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.maintenance.id }))).rejects.toThrow(/active category/);
    expect(await prisma.complaint.count()).toBe(0); // nothing half-written
  });
});

describe("workflow", () => {
  it("enforces valid status transitions and resolution notes", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, departmentId: f.depts.hk.id }));
    await expect(changeStatus(f.actors.housekeeper, c.id, { status: "CLOSED", resolutionNotes: null, note: null })).rejects.toThrow();
    await expect(changeStatus(f.actors.housekeeper, c.id, { status: "RESOLVED", resolutionNotes: null, note: null })).rejects.toThrow(/Resolution notes/);

    await changeStatus(f.actors.housekeeper, c.id, { status: "IN_PROGRESS", resolutionNotes: null, note: "On my way" });
    await changeStatus(f.actors.housekeeper, c.id, { status: "PENDING", resolutionNotes: null, note: "Need maintenance help" });
    const resolved = await changeStatus(f.actors.housekeeper, c.id, { status: "RESOLVED", resolutionNotes: "Room re-cleaned and inspected", note: null });
    expect(resolved.resolvedAt).toBeInstanceOf(Date);
    expect(resolved.statusRank).toBe(4);

    // Creator and supervisor are told it was resolved.
    const foNotes = await notificationsFor(f.users.frontOffice.id);
    expect(foNotes.map((n) => n.type)).toContain("RESOLVED");

    // Housekeeping cannot close; front office can.
    await expect(changeStatus(f.actors.housekeeper, c.id, { status: "CLOSED", resolutionNotes: null, note: null })).rejects.toThrow(/role/);
    const closed = await changeStatus(f.actors.frontOffice, c.id, { status: "CLOSED", resolutionNotes: null, note: null });
    expect(closed.closedAt).toBeInstanceOf(Date);

    // Only the supervisor may re-open a closed complaint; re-opening clears resolution dates.
    await expect(changeStatus(f.actors.frontOffice, c.id, { status: "IN_PROGRESS", resolutionNotes: null, note: null })).rejects.toThrow();
    const reopened = await changeStatus(f.actors.supervisor, c.id, { status: "IN_PROGRESS", resolutionNotes: null, note: null });
    expect(reopened.resolvedAt).toBeNull();

    const actions = (await prisma.complaintHistory.findMany({ where: { complaintId: c.id }, orderBy: { id: "asc" } })).map((h) => h.action);
    expect(actions).toEqual(["CREATED", "DEPARTMENT_ASSIGNED", "STATUS_CHANGED", "STATUS_CHANGED", "RESOLVED", "NOTE_ADDED", "STATUS_CHANGED", "STATUS_CHANGED"]);
  });

  it("notifies on priority increase only", async () => {
    const c = await createComplaint(f.actors.supervisor, input({ categoryId: f.cats.cleanliness.id, departmentId: f.depts.hk.id, priority: "LOW" }));
    await prisma.notification.deleteMany();
    await changePriority(f.actors.frontOffice, c.id, "URGENT");
    expect((await notificationsFor(f.users.housekeeper.id)).map((n) => n.type)).toEqual(["PRIORITY_INCREASED"]);
    await prisma.notification.deleteMany();
    await changePriority(f.actors.frontOffice, c.id, "MEDIUM");
    expect(await prisma.notification.count()).toBe(0);
    const h = await prisma.complaintHistory.findMany({ where: { complaintId: c.id, action: "PRIORITY_CHANGED" } });
    expect(h.map((x) => `${x.oldValue}->${x.newValue}`)).toEqual(["Low->Urgent", "Urgent->Medium"]);
    await expect(changePriority(f.actors.housekeeper, c.id, "HIGH")).rejects.toThrow(/permission|cannot/i);
  });

  it("reassigns between departments with history and notifications", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.maintenance.id, departmentId: f.depts.ts.id }));
    await prisma.notification.deleteMany();
    await assignComplaint(f.actors.frontOffice, c.id, f.depts.hk.id, f.users.housekeeper2.id);
    const types = (await notificationsFor(f.users.housekeeper2.id)).map((n) => n.type);
    expect(types).toEqual(["ASSIGNED", "ASSIGNED"]); // department + personal assignment
    expect((await notificationsFor(f.users.housekeeper.id)).length).toBe(1);
    const h = await prisma.complaintHistory.findMany({ where: { complaintId: c.id, action: { in: ["DEPARTMENT_ASSIGNED", "EMPLOYEE_ASSIGNED"] } }, orderBy: { id: "asc" } });
    expect(h.at(-2)).toMatchObject({ oldValue: "Technical Service", newValue: "Housekeeping" });
    expect(h.at(-1)).toMatchObject({ newValue: "House Keeper Two" });
    // Housekeeping now sees it, and cannot reassign.
    expect(await getComplaintForActor(f.actors.housekeeper, c.id)).not.toBe("forbidden");
    await expect(assignComplaint(f.actors.housekeeper, c.id, f.depts.ts.id, null)).rejects.toThrow();
  });

  it("records each edited field in history", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id }));
    await updateComplaintDetails(f.actors.frontOffice, c.id, { ...input({ categoryId: f.cats.maintenance.id, roomNumber: "305", reportedAt: c.reportedAt }), guestName: "Test Guest" });
    const h = await prisma.complaintHistory.findMany({ where: { complaintId: c.id, action: "UPDATED" } });
    expect(h.map((x) => x.field).sort()).toEqual(["Category", "Room number"]);
    await addProgressNote(f.actors.frontOffice, c.id, "Called the guest");
    expect(await prisma.complaintHistory.count({ where: { complaintId: c.id, action: "NOTE_ADDED" } })).toBe(1);
    await expect(updateComplaintDetails(f.actors.housekeeper, c.id, input({ categoryId: f.cats.cleanliness.id }))).rejects.toThrow();
  });
});

describe("delete", () => {
  it("only the supervisor can delete; audit trail and notifications survive", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, departmentId: f.depts.hk.id }));
    await expect(deleteComplaint(f.actors.frontOffice, c.id)).rejects.toThrow(/supervisor/);
    const notificationsBefore = await prisma.notification.count();
    await deleteComplaint(f.actors.supervisor, c.id, "Duplicate entry");
    expect(await prisma.complaint.findUnique({ where: { id: c.id } })).toBeNull();
    const history = await prisma.complaintHistory.findMany({ where: { complaintCode: c.code } });
    expect(history.length).toBeGreaterThanOrEqual(3);
    expect(history.every((h) => h.complaintId === null)).toBe(true);
    expect(history.find((h) => h.action === "DELETED")?.note).toBe("Duplicate entry");
    expect(await prisma.notification.count()).toBe(notificationsBefore);
    expect(await prisma.user.count()).toBe(4); // unrelated records untouched
  });
});

describe("overdue notifications", () => {
  it("notifies once per overdue complaint and again after re-prioritisation", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.maintenance.id, departmentId: f.depts.ts.id, priority: "URGENT", reportedAt: new Date(Date.now() - 5 * 3_600_000) }));
    await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.maintenance.id, priority: "LOW" }));
    expect(await syncOverdueNotifications()).toBe(1);
    expect(await syncOverdueNotifications()).toBe(0);
    expect(await prisma.notification.count({ where: { type: "OVERDUE", userId: f.users.supervisor.id } })).toBe(1);
    await changePriority(f.actors.supervisor, c.id, "HIGH"); // 8h target → no longer overdue
    expect(await syncOverdueNotifications()).toBe(0);
    await changePriority(f.actors.supervisor, c.id, "URGENT");
    expect(await syncOverdueNotifications()).toBe(1);
  });

  it("read/unread state is per user", async () => {
    await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, departmentId: f.depts.hk.id }));
    const n = (await notificationsFor(f.users.housekeeper.id))[0];
    expect(await unreadCount(f.users.housekeeper.id)).toBe(1);
    expect(await setNotificationRead(f.users.housekeeper2.id, n.id, true)).toBe(false); // not theirs
    expect(await setNotificationRead(f.users.housekeeper.id, n.id, true)).toBe(true);
    expect(await unreadCount(f.users.housekeeper.id)).toBe(0);
    expect(await markAllRead(f.users.supervisor.id)).toBe(1);
  });
});

describe("search & filtering", () => {
  it("combines search, filters, scope, sorting and pagination", async () => {
    const mk = (o: Record<string, unknown>) => createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, ...o }));
    await mk({ roomNumber: "101", priority: "LOW", departmentId: f.depts.hk.id, guestName: "Anna Weber" });
    await mk({ roomNumber: "102", priority: "URGENT", departmentId: f.depts.hk.id, description: "Towels missing in bathroom" });
    await mk({ roomNumber: "201", priority: "HIGH", departmentId: f.depts.fo.id, categoryId: f.cats.maintenance.id });
    const urgentOld = await mk({ roomNumber: "202", priority: "URGENT", departmentId: f.depts.fo.id, reportedAt: new Date(Date.now() - 10 * 3_600_000) });
    const targets = await getResolutionTargets();
    const run = (p: Record<string, string>, actor = f.actors.supervisor) => searchComplaints(parseComplaintFilters(p), actor, targets);

    expect((await run({ q: "weber" })).total).toBe(1); // guest name, case-insensitive
    expect((await run({ q: "towels" })).total).toBe(1); // description
    expect((await run({ q: "201" })).items.map((c) => c.roomNumber)).toEqual(["201"]); // room number
    expect((await run({ q: urgentOld.code })).items[0].id).toBe(urgentOld.id); // complaint ID
    expect((await run({ priority: "URGENT", department: String(f.depts.hk.id) })).total).toBe(1);
    expect((await run({ category: String(f.cats.maintenance.id) })).total).toBe(1);
    expect((await run({ overdue: "1" })).items.map((c) => c.id)).toEqual([urgentOld.id]);
    expect((await run({ status: "RESOLVED" })).total).toBe(0);

    const sorted = await run({ sort: "priority", dir: "desc" });
    expect(sorted.items.map((c) => c.priority).slice(0, 2)).toEqual(["URGENT", "URGENT"]);
    expect(sorted.items.at(-1)?.priority).toBe("LOW");

    const page2 = await run({ pageSize: "10", page: "2" });
    expect(page2.page).toBe(1); // clamped to the last page
    expect((await run({}, f.actors.housekeeper)).total).toBe(2); // housekeeping scope
  });
});

describe("persistence", () => {
  it("data is readable by a fresh database connection (simulated restart)", async () => {
    const c = await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id }));
    const fresh = new PrismaClient();
    try {
      const again = await fresh.complaint.findUnique({ where: { id: c.id } });
      expect(again?.code).toBe(c.code);
    } finally {
      await fresh.$disconnect();
    }
  });
});
