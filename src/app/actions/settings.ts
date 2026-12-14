"use server";
import { requireActor, revalidateAll } from "./_helpers";
import { toActionError, type ActionResult } from "@/lib/services/errors";
import { fieldErrors } from "@/lib/validation/complaint";
import { categorySchema, departmentSchema, passwordChangeSchema, recurringSchema, targetsSchema, userCreateSchema, userUpdateSchema } from "@/lib/validation/settings";
import * as admin from "@/lib/services/admin";
import type { ZodType } from "zod";

const values = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

/** Shared wrapper: validate → run service → revalidate → ActionResult. */
async function run<T>(schema: ZodType<T>, fd: FormData, fn: (actor: Awaited<ReturnType<typeof requireActor>>, data: T) => Promise<unknown>, message: string): Promise<ActionResult> {
  const parsed = schema.safeParse(values(fd));
  if (!parsed.success) {
    const errs = fieldErrors(parsed.error);
    return { ok: false, error: errs._form ?? "Lütfen işaretli alanları düzeltin.", fieldErrors: errs };
  }
  try {
    const actor = await requireActor();
    await fn(actor, parsed.data);
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message };
}

export async function changePasswordAction(_p: ActionResult, fd: FormData) {
  return run(passwordChangeSchema, fd, (a, d) => admin.changeOwnPassword(a, d.currentPassword, d.newPassword), "Şifre değiştirildi.");
}
export async function createUserAction(_p: ActionResult, fd: FormData) {
  return run(userCreateSchema, fd, (a, d) => admin.createUser(a, d), "Personel hesabı oluşturuldu.");
}
export async function updateUserAction(_p: ActionResult, fd: FormData) {
  return run(userUpdateSchema, fd, (a, d) => admin.updateUser(a, d), "Personel güncellendi.");
}
export async function saveDepartmentAction(_p: ActionResult, fd: FormData) {
  return run(departmentSchema, fd, (a, d) => admin.saveDepartment(a, d), "Departman kaydedildi.");
}
export async function deleteDepartmentAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const actor = await requireActor();
    await admin.deleteDepartment(actor, Number(fd.get("id")));
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message: "Departman silindi." };
}
export async function saveCategoryAction(_p: ActionResult, fd: FormData) {
  return run(categorySchema, fd, (a, d) => admin.saveCategory(a, d), "Kategori kaydedildi.");
}
export async function deleteCategoryAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const actor = await requireActor();
    await admin.deleteCategory(actor, Number(fd.get("id")));
  } catch (err) {
    return toActionError(err);
  }
  revalidateAll();
  return { ok: true, message: "Kategori silindi." };
}
export async function saveTargetsAction(_p: ActionResult, fd: FormData) {
  return run(targetsSchema, fd, (a, d) => admin.saveResolutionTargets(a, d), "Çözüm hedefleri kaydedildi. Süre aşımları yeniden hesaplandı.");
}
export async function saveRecurringAction(_p: ActionResult, fd: FormData) {
  return run(recurringSchema, fd, (a, d) => admin.saveRecurringSettings(a, d), "Tekrarlayan sorun eşikleri kaydedildi.");
}
