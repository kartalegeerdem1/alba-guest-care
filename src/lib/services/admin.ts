/** Supervisor administration: staff accounts, departments, categories, configuration. */
import { slugify } from "@/lib/utils/slug";
import { prisma } from "@/lib/db";
import { assert, can, type Actor } from "@/lib/auth/permissions";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { PRIORITIES, SETTING_KEYS, type Priority, type Role } from "@/lib/constants";
import { NotFoundError, ValidationError } from "./errors";
import { saveSettings } from "./settings";

function isUniqueViolation(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

export async function createUser(actor: Actor, input: { name: string; email: string; role: Role; jobTitle: string | null; departmentId: number | null; password: string }) {
  assert(can.manageSettings(actor));
  if (input.role === "HOUSEKEEPING" && !input.departmentId) throw new ValidationError("Kat hizmetleri personeli için departman seçilmelidir.", { departmentId: "Kat hizmetleri personeli için zorunludur." });
  try {
    return await prisma.user.create({
      data: { name: input.name, email: input.email, role: input.role, jobTitle: input.jobTitle, departmentId: input.departmentId, passwordHash: await hashPassword(input.password) },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ValidationError("Bu e-posta adresiyle bir hesap zaten var.", { email: "Bu e-posta adresi kullanılıyor." });
    throw err;
  }
}

export async function updateUser(
  actor: Actor,
  input: { id: number; name: string; email: string; role: Role; jobTitle: string | null; departmentId: number | null; active: boolean; password: string | null },
) {
  assert(can.manageSettings(actor));
  const existing = await prisma.user.findUnique({ where: { id: input.id } });
  if (!existing) throw new NotFoundError("Personel bulunamadı.");
  if (input.id === actor.id && (!input.active || input.role !== "SUPERVISOR")) {
    throw new ValidationError("Kendi şef hesabınızı pasifleştiremez veya rolünü düşüremezsiniz.");
  }
  if (existing.role === "SUPERVISOR" && (input.role !== "SUPERVISOR" || !input.active)) {
    const otherSupervisors = await prisma.user.count({ where: { role: "SUPERVISOR", active: true, id: { not: input.id } } });
    if (otherSupervisors === 0) throw new ValidationError("En az bir aktif şef hesabı kalmalıdır.");
  }
  if (input.role === "HOUSEKEEPING" && !input.departmentId) throw new ValidationError("Kat hizmetleri personeli için departman seçilmelidir.", { departmentId: "Kat hizmetleri personeli için zorunludur." });
  try {
    return await prisma.user.update({
      where: { id: input.id },
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        jobTitle: input.jobTitle,
        departmentId: input.departmentId,
        active: input.active,
        ...(input.password ? { passwordHash: await hashPassword(input.password) } : {}),
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ValidationError("Bu e-posta adresiyle bir hesap zaten var.", { email: "Bu e-posta adresi kullanılıyor." });
    throw err;
  }
}

export async function changeOwnPassword(actor: Actor, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: actor.id } });
  if (!user) throw new NotFoundError();
  if (!(await verifyPassword(currentPassword, user.passwordHash))) throw new ValidationError("Mevcut şifre hatalı.", { currentPassword: "Şifre hatalı." });
  await prisma.user.update({ where: { id: actor.id }, data: { passwordHash: await hashPassword(newPassword) } });
}

export async function saveDepartment(actor: Actor, input: { id?: number; name: string; code: string; description: string | null; active: boolean }) {
  assert(can.manageSettings(actor));
  try {
    if (input.id) {
      if (!input.active) {
        const staff = await prisma.user.count({ where: { departmentId: input.id, active: true } });
        if (staff) throw new ValidationError(`Önce bu departmandaki ${staff} aktif personel hesabını taşıyın veya pasifleştirin.`);
      }
      return await prisma.department.update({ where: { id: input.id }, data: { name: input.name, code: input.code, description: input.description, active: input.active } });
    }
    return await prisma.department.create({ data: { name: input.name, code: input.code, description: input.description, active: input.active } });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ValidationError("Bu ad veya kodla bir departman zaten var.");
    throw err;
  }
}

/** Hard delete only when nothing references the department; otherwise deactivate it. */
export async function deleteDepartment(actor: Actor, id: number) {
  assert(can.manageSettings(actor));
  const [users, complaints] = await Promise.all([prisma.user.count({ where: { departmentId: id } }), prisma.complaint.count({ where: { departmentId: id } })]);
  if (users || complaints) throw new ValidationError(`Bu departman ${users} personel hesabı ve ${complaints} şikâyet kaydında kullanılıyor. Geçmiş kayıtların bozulmaması için silmek yerine pasifleştirin.`);
  await prisma.department.delete({ where: { id } });
}

export { slugify };

export async function saveCategory(actor: Actor, input: { id?: number; name: string; description: string | null; active: boolean }) {
  assert(can.manageSettings(actor));
  const slug = slugify(input.name) || `category-${Date.now()}`;
  try {
    if (input.id) return await prisma.category.update({ where: { id: input.id }, data: { name: input.name, slug, description: input.description, active: input.active } });
    const max = await prisma.category.aggregate({ _max: { sortOrder: true } });
    return await prisma.category.create({ data: { name: input.name, slug, description: input.description, active: input.active, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ValidationError("Bu adla bir kategori zaten var.", { name: "Bu ad kullanılıyor." });
    throw err;
  }
}

export async function deleteCategory(actor: Actor, id: number) {
  assert(can.manageSettings(actor));
  const used = await prisma.complaint.count({ where: { categoryId: id } });
  if (used) throw new ValidationError(`Bu kategori ${used} şikâyet kaydında kullanılıyor. İstatistiklerin doğru kalması için silmek yerine pasifleştirin.`);
  await prisma.category.delete({ where: { id } });
}

export async function saveResolutionTargets(actor: Actor, targets: Record<Priority, number>) {
  assert(can.manageSettings(actor));
  await prisma.$transaction(async (tx) => {
    await saveSettings(PRIORITIES.map((p) => ({ key: SETTING_KEYS.targetHours(p), value: targets[p] })), actor.id, tx);
    // Deadlines changed → allow overdue notifications to be re-evaluated for open complaints.
    await tx.complaint.updateMany({ where: { status: { in: ["NEW", "IN_PROGRESS", "PENDING"] } }, data: { overdueNotifiedAt: null } });
  });
}

export async function saveRecurringSettings(actor: Actor, cfg: { windowDays: number; categoryThreshold: number; roomThreshold: number; issueThreshold: number }) {
  assert(can.manageSettings(actor));
  await saveSettings(
    [
      { key: SETTING_KEYS.recurringWindowDays, value: cfg.windowDays },
      { key: SETTING_KEYS.recurringCategoryThreshold, value: cfg.categoryThreshold },
      { key: SETTING_KEYS.recurringRoomThreshold, value: cfg.roomThreshold },
      { key: SETTING_KEYS.recurringIssueThreshold, value: cfg.issueThreshold },
    ],
    actor.id,
  );
}
