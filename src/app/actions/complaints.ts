"use server";
import { redirect } from "next/navigation";
import { requireActor, revalidateAll } from "./_helpers";
import { toActionError, type ActionResult } from "@/lib/services/errors";
import {
  addProgressNote,
  assignComplaint,
  changePriority,
  changeStatus,
  createComplaint,
  deleteComplaint,
  updateComplaintDetails,
  updateResolutionNotes,
} from "@/lib/services/complaints";
import {
  assignmentSchema,
  complaintCreateSchema,
  complaintUpdateSchema,
  fieldErrors,
  noteSchema,
  prioritySchema,
  statusUpdateSchema,
} from "@/lib/validation/complaint";

export type FormState = ActionResult & { values?: Record<string, string> };

const formValues = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

export async function createComplaintAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formValues(fd);
  const parsed = complaintCreateSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values };
  let id: number;
  try {
    const actor = await requireActor();
    id = (await createComplaint(actor, parsed.data)).id;
  } catch (err) {
    return { ...toActionError(err), values };
  }
  revalidateAll();
  redirect(`/complaints/${id}?created=1`);
}

export async function updateComplaintAction(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const values = formValues(fd);
  const parsed = complaintUpdateSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values };
  try {
    const actor = await requireActor();
    await updateComplaintDetails(actor, id, parsed.data);
  } catch (err) {
    return { ...toActionError(err), values };
  }
  revalidateAll();
  redirect(`/complaints/${id}?updated=1`);
}

export async function assignAction(id: number, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = assignmentSchema.safeParse(formValues(fd));
  if (!parsed.success) return { ok: false, error: "Invalid assignment.", fieldErrors: fieldErrors(parsed.error) };
  try {
    const actor = await requireActor();
    await assignComplaint(actor, id, parsed.data.departmentId, parsed.data.assigneeId);
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message: "Assignment saved." };
}

export async function priorityAction(id: number, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = prioritySchema.safeParse(formValues(fd));
  if (!parsed.success) return { ok: false, error: "Choose a valid priority." };
  try {
    const actor = await requireActor();
    await changePriority(actor, id, parsed.data.priority);
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message: "Priority updated." };
}

export async function statusAction(id: number, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = statusUpdateSchema.safeParse(formValues(fd));
  if (!parsed.success) return { ok: false, error: "Invalid status update.", fieldErrors: fieldErrors(parsed.error) };
  try {
    const actor = await requireActor();
    await changeStatus(actor, id, parsed.data);
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message: "Status updated." };
}

export async function resolutionNotesAction(id: number, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = noteSchema.safeParse({ note: fd.get("resolutionNotes") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, fieldErrors: { resolutionNotes: parsed.error.issues[0].message } };
  try {
    const actor = await requireActor();
    await updateResolutionNotes(actor, id, parsed.data.note);
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message: "Resolution notes saved." };
}

export async function progressNoteAction(id: number, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = noteSchema.safeParse({ note: fd.get("note") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, fieldErrors: { note: parsed.error.issues[0].message } };
  try {
    const actor = await requireActor();
    await addProgressNote(actor, id, parsed.data.note);
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message: "Note added to history." };
}

export async function deleteComplaintAction(id: number, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const confirm = String(fd.get("confirm") ?? "");
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 500) || null;
  let code: string;
  try {
    const actor = await requireActor();
    if (confirm !== "DELETE") return { ok: false, error: "Type DELETE to confirm." };
    code = (await deleteComplaint(actor, id, reason)).code;
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  redirect(`/complaints?deleted=${encodeURIComponent(code)}`);
}
