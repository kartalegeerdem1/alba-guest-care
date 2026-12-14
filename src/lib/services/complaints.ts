/**
 * Complaint service — every write runs in a database transaction together with
 * its ComplaintHistory entries and notifications, so either all of it is
 * stored or none of it is. Permission checks are enforced here (server-side),
 * independently of what the UI shows.
 */
import { prisma, type Tx } from "@/lib/db";
import {
  PRIORITY_LABELS,
  PRIORITY_RANK,
  STATUS_LABELS,
  STATUS_RANK,
  SOURCE_LABELS,
  type HistoryAction,
  type Priority,
  type Source,
  type Status,
} from "@/lib/constants";
import { assert, can, type Actor } from "@/lib/auth/permissions";
import { validateTransition } from "./status-workflow";
import { NotFoundError, ValidationError } from "./errors";
import { notify, resolveRecipients } from "./notifications";
import type { ComplaintCreateInput, ComplaintUpdateInput } from "@/lib/validation/complaint";
import { formatDateTime } from "@/lib/utils/format";

type HistoryEntry = {
  action: HistoryAction;
  field?: string;
  oldValue?: string | null;
  newValue?: string | null;
  note?: string | null;
};

async function writeHistory(tx: Tx, complaint: { id: number; code: string }, actorId: number, entries: HistoryEntry[]) {
  if (entries.length === 0) return;
  await tx.complaintHistory.createMany({
    data: entries.map((e) => ({
      complaintId: complaint.id,
      complaintCode: complaint.code,
      actorId,
      action: e.action,
      field: e.field ?? null,
      oldValue: e.oldValue ?? null,
      newValue: e.newValue ?? null,
      note: e.note ?? null,
    })),
  });
}

export function complaintCode(id: number, year: number) {
  return `CMP-${year}-${String(id).padStart(4, "0")}`;
}

async function loadForWrite(tx: Tx, id: number) {
  const c = await tx.complaint.findUnique({
    where: { id },
    include: { category: true, department: true, assignee: true },
  });
  if (!c) throw new NotFoundError("Complaint not found. It may have been deleted.");
  return c;
}

/**
 * Validates department/assignee consistency and returns normalised ids.
 * - An assignee must be an active employee.
 * - If both are given, the employee must belong to that department.
 * - If only an employee is given, their department is used.
 */
async function resolveAssignment(tx: Tx, departmentId: number | null, assigneeId: number | null) {
  if (departmentId !== null) {
    const dept = await tx.department.findUnique({ where: { id: departmentId } });
    if (!dept || !dept.active) throw new ValidationError("Choose an active department.", { departmentId: "Choose an active department." });
  }
  if (assigneeId === null) return { departmentId, assigneeId };
  const user = await tx.user.findUnique({ where: { id: assigneeId } });
  if (!user || !user.active) throw new ValidationError("Choose an active employee.", { assigneeId: "Choose an active employee." });
  if (departmentId !== null && user.departmentId !== null && user.departmentId !== departmentId) {
    throw new ValidationError("The selected employee does not belong to the selected department.", {
      assigneeId: "This employee belongs to a different department.",
    });
  }
  return { departmentId: departmentId ?? user.departmentId, assigneeId };
}

// ---------------------------------------------------------------- create

export async function createComplaint(actor: Actor, input: ComplaintCreateInput) {
  assert(can.createComplaint(actor), "Your role cannot register complaints.");
  return prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({ where: { id: input.categoryId } });
    if (!category || !category.active) throw new ValidationError("Choose an active category.", { categoryId: "Choose an active category." });
    const assignment = await resolveAssignment(tx, input.departmentId, input.assigneeId);

    const created = await tx.complaint.create({
      data: {
        code: `TMP-${crypto.randomUUID()}`,
        guestName: input.guestName,
        roomNumber: input.roomNumber,
        reportedAt: input.reportedAt,
        description: input.description,
        source: input.source,
        priority: input.priority,
        priorityRank: PRIORITY_RANK[input.priority],
        status: "NEW",
        statusRank: STATUS_RANK.NEW,
        categoryId: category.id,
        departmentId: assignment.departmentId,
        assigneeId: assignment.assigneeId,
        createdById: actor.id,
      },
    });
    const complaint = await tx.complaint.update({
      where: { id: created.id },
      data: { code: complaintCode(created.id, input.reportedAt.getFullYear()) },
      include: { department: true },
    });

    await writeHistory(tx, complaint, actor.id, [
      { action: "CREATED", note: `Registered via ${SOURCE_LABELS[input.source]} with ${PRIORITY_LABELS[input.priority]} priority.` },
      ...(complaint.department ? [{ action: "DEPARTMENT_ASSIGNED" as const, field: "department", newValue: complaint.department.name }] : []),
    ]);

    const recipients = await resolveRecipients(tx, {
      supervisors: true,
      departmentId: complaint.departmentId,
      assigneeId: complaint.assigneeId,
      excludeUserId: actor.id,
    });
    await notify(tx, recipients, {
      type: "NEW_COMPLAINT",
      title: `New ${PRIORITY_LABELS[input.priority].toLowerCase()}-priority complaint ${complaint.code}`,
      message: `Room ${complaint.roomNumber} · ${category.name}: ${truncate(complaint.description, 120)}`,
      complaintId: complaint.id,
    });
    return complaint;
  });
}

// ---------------------------------------------------------------- edit details

export async function updateComplaintDetails(actor: Actor, id: number, input: ComplaintUpdateInput) {
  return prisma.$transaction(async (tx) => {
    const current = await loadForWrite(tx, id);
    assert(can.editComplaint(actor, current), "Your role cannot edit complaint details.");

    const entries: HistoryEntry[] = [];
    const data: Record<string, unknown> = {};
    const track = (field: string, label: string, oldV: string | null, newV: string | null, value: unknown) => {
      if ((oldV ?? "") === (newV ?? "")) return;
      data[field] = value;
      entries.push({ action: "UPDATED", field: label, oldValue: oldV, newValue: newV });
    };

    track("guestName", "Guest name", current.guestName, input.guestName, input.guestName);
    track("roomNumber", "Room number", current.roomNumber, input.roomNumber, input.roomNumber);
    track("description", "Description", current.description, input.description, input.description);
    track("source", "Source", SOURCE_LABELS[current.source as Source], SOURCE_LABELS[input.source], input.source);
    if (current.reportedAt.getTime() !== input.reportedAt.getTime()) {
      data.reportedAt = input.reportedAt;
      data.overdueNotifiedAt = null; // deadline moved
      entries.push({ action: "UPDATED", field: "Reported at", oldValue: formatDateTime(current.reportedAt), newValue: formatDateTime(input.reportedAt) });
    }
    if (current.categoryId !== input.categoryId) {
      const category = await tx.category.findUnique({ where: { id: input.categoryId } });
      if (!category || !category.active) throw new ValidationError("Choose an active category.", { categoryId: "Choose an active category." });
      data.categoryId = category.id;
      entries.push({ action: "UPDATED", field: "Category", oldValue: current.category.name, newValue: category.name });
    }
    if (entries.length === 0) return current;
    const updated = await tx.complaint.update({ where: { id }, data });
    await writeHistory(tx, updated, actor.id, entries);
    return updated;
  });
}

// ---------------------------------------------------------------- assignment

export async function assignComplaint(actor: Actor, id: number, departmentId: number | null, assigneeId: number | null) {
  return prisma.$transaction(async (tx) => {
    const current = await loadForWrite(tx, id);
    assert(can.assignComplaint(actor, current), "Your role cannot reassign complaints.");
    const next = await resolveAssignment(tx, departmentId, assigneeId);

    const deptChanged = next.departmentId !== current.departmentId;
    const assigneeChanged = next.assigneeId !== current.assigneeId;
    if (!deptChanged && !assigneeChanged) return current;

    const updated = await tx.complaint.update({
      where: { id },
      data: { departmentId: next.departmentId, assigneeId: next.assigneeId },
      include: { department: true, assignee: true },
    });

    const entries: HistoryEntry[] = [];
    if (deptChanged) {
      entries.push({ action: "DEPARTMENT_ASSIGNED", field: "department", oldValue: current.department?.name ?? null, newValue: updated.department?.name ?? null });
    }
    if (assigneeChanged) {
      entries.push({ action: "EMPLOYEE_ASSIGNED", field: "assignee", oldValue: current.assignee?.name ?? null, newValue: updated.assignee?.name ?? null });
    }
    await writeHistory(tx, updated, actor.id, entries);

    if (deptChanged && updated.departmentId) {
      const recipients = await resolveRecipients(tx, { departmentId: updated.departmentId, excludeUserId: actor.id });
      await notify(tx, recipients, {
        type: "ASSIGNED",
        title: `${updated.code} assigned to ${updated.department!.name}`,
        message: `Room ${updated.roomNumber}${current.department ? ` (previously ${current.department.name})` : ""}. Please review and take action.`,
        complaintId: updated.id,
      });
    }
    if (assigneeChanged && updated.assigneeId && updated.assigneeId !== actor.id) {
      await notify(tx, [updated.assigneeId], {
        type: "ASSIGNED",
        title: `${updated.code} was assigned to you`,
        message: `Room ${updated.roomNumber} · ${current.category.name} · ${PRIORITY_LABELS[updated.priority as Priority]} priority.`,
        complaintId: updated.id,
      });
    }
    return updated;
  });
}

// ---------------------------------------------------------------- priority

export async function changePriority(actor: Actor, id: number, priority: Priority) {
  return prisma.$transaction(async (tx) => {
    const current = await loadForWrite(tx, id);
    assert(can.changePriority(actor, current), "Your role cannot change priority.");
    const oldPriority = current.priority as Priority;
    if (oldPriority === priority) return current;

    const updated = await tx.complaint.update({
      where: { id },
      // The SLA deadline depends on priority, so overdue detection restarts.
      data: { priority, priorityRank: PRIORITY_RANK[priority], overdueNotifiedAt: null },
    });
    await writeHistory(tx, updated, actor.id, [
      { action: "PRIORITY_CHANGED", field: "priority", oldValue: PRIORITY_LABELS[oldPriority], newValue: PRIORITY_LABELS[priority] },
    ]);

    if (PRIORITY_RANK[priority] > PRIORITY_RANK[oldPriority]) {
      const recipients = await resolveRecipients(tx, {
        supervisors: true,
        departmentId: updated.departmentId,
        assigneeId: updated.assigneeId,
        excludeUserId: actor.id,
      });
      await notify(tx, recipients, {
        type: "PRIORITY_INCREASED",
        title: `${updated.code} escalated to ${PRIORITY_LABELS[priority]}`,
        message: `Room ${updated.roomNumber}: priority raised from ${PRIORITY_LABELS[oldPriority]} to ${PRIORITY_LABELS[priority]}.`,
        complaintId: updated.id,
      });
    }
    return updated;
  });
}

// ---------------------------------------------------------------- status

export async function changeStatus(
  actor: Actor,
  id: number,
  input: { status: Status; resolutionNotes: string | null; note: string | null },
  now: Date = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const current = await loadForWrite(tx, id);
    assert(can.updateProgress(actor, current), "You cannot update this complaint.");
    const from = current.status as Status;
    const to = input.status;
    const notes = input.resolutionNotes ?? current.resolutionNotes;
    const check = validateTransition({ from, to, role: actor.role, resolutionNotes: notes });
    if (!check.ok) throw new ValidationError(check.error, to === "RESOLVED" ? { resolutionNotes: check.error } : { status: check.error });

    const reopening = (from === "RESOLVED" || from === "CLOSED") && to === "IN_PROGRESS";
    const data: Record<string, unknown> = { status: to, statusRank: STATUS_RANK[to] };
    if (to === "RESOLVED") data.resolvedAt = now;
    if (to === "CLOSED") data.closedAt = now;
    if (reopening) Object.assign(data, { resolvedAt: null, closedAt: null, overdueNotifiedAt: null });
    if (input.resolutionNotes && input.resolutionNotes !== current.resolutionNotes) data.resolutionNotes = input.resolutionNotes;

    const updated = await tx.complaint.update({ where: { id }, data });
    const entries: HistoryEntry[] = [
      {
        action: to === "RESOLVED" ? "RESOLVED" : "STATUS_CHANGED",
        field: "status",
        oldValue: STATUS_LABELS[from],
        newValue: STATUS_LABELS[to],
        note: input.note ?? (reopening ? "Complaint re-opened." : null),
      },
    ];
    if (data.resolutionNotes) {
      entries.push({ action: "NOTE_ADDED", field: "resolutionNotes", oldValue: current.resolutionNotes, newValue: input.resolutionNotes });
    }
    await writeHistory(tx, updated, actor.id, entries);

    if (to === "RESOLVED") {
      const recipients = await resolveRecipients(tx, { supervisors: true, userIds: [updated.createdById], excludeUserId: actor.id });
      await notify(tx, recipients, {
        type: "RESOLVED",
        title: `${updated.code} resolved`,
        message: `Room ${updated.roomNumber}: ${truncate(updated.resolutionNotes ?? "", 140)}`,
        complaintId: updated.id,
      });
    }
    return updated;
  });
}

// ---------------------------------------------------------------- notes

/** Adds/replaces resolution notes without changing status. */
export async function updateResolutionNotes(actor: Actor, id: number, resolutionNotes: string) {
  return prisma.$transaction(async (tx) => {
    const current = await loadForWrite(tx, id);
    assert(can.updateProgress(actor, current), "You cannot update this complaint.");
    if (current.resolutionNotes === resolutionNotes) return current;
    const updated = await tx.complaint.update({ where: { id }, data: { resolutionNotes } });
    await writeHistory(tx, updated, actor.id, [
      { action: "NOTE_ADDED", field: "resolutionNotes", oldValue: current.resolutionNotes, newValue: resolutionNotes },
    ]);
    return updated;
  });
}

/** Adds an internal progress note to the history (e.g. "Technician called"). */
export async function addProgressNote(actor: Actor, id: number, note: string) {
  return prisma.$transaction(async (tx) => {
    const current = await loadForWrite(tx, id);
    assert(can.updateProgress(actor, current), "You cannot update this complaint.");
    // Touch updatedAt so the complaint surfaces as recently updated.
    const updated = await tx.complaint.update({ where: { id }, data: { updatedAt: new Date() } });
    await writeHistory(tx, updated, actor.id, [{ action: "NOTE_ADDED", note }]);
    return updated;
  });
}

// ---------------------------------------------------------------- delete

/**
 * Deletes a complaint. A DELETED history entry is written first; history rows
 * keep the complaint code and their complaintId is set to NULL by the database,
 * so the audit trail survives. Notifications are kept (link set to NULL).
 */
export async function deleteComplaint(actor: Actor, id: number, reason: string | null = null) {
  assert(can.deleteComplaint(actor), "Only the supervisor can delete complaints.");
  return prisma.$transaction(async (tx) => {
    const current = await loadForWrite(tx, id);
    await writeHistory(tx, current, actor.id, [
      {
        action: "DELETED",
        note: reason ?? `Deleted complaint (room ${current.roomNumber}, ${current.category.name}, status ${STATUS_LABELS[current.status as Status]}).`,
      },
    ]);
    await tx.complaint.delete({ where: { id } });
    return { code: current.code };
  });
}

// ---------------------------------------------------------------- read

export async function getComplaintForActor(actor: Actor, id: number) {
  const complaint = await prisma.complaint.findUnique({
    where: { id },
    include: {
      category: true,
      department: true,
      assignee: { select: { id: true, name: true, jobTitle: true } },
      createdBy: { select: { id: true, name: true } },
      history: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { actor: { select: { id: true, name: true, role: true } } } },
    },
  });
  if (!complaint) return null;
  if (!can.viewComplaint(actor, complaint)) return "forbidden" as const;
  return complaint;
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
