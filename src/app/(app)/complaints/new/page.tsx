import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { createComplaintAction } from "@/app/actions/complaints";
import { ComplaintForm } from "@/components/complaints/complaint-form";
import { toDateTimeInput } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Yeni şikâyet" };

export default async function NewComplaintPage() {
  const user = await requireUser();
  if (!can.createComplaint(user)) redirect("/complaints?denied=1");
  const [categories, departments, employees] = await Promise.all([
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, departmentId: true } }),
  ]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">Yeni şikâyet kaydı</h2>
        <p className="mt-1 text-sm text-muted">Misafirin geri bildirimini kaydedin. * işaretli alanlar zorunludur.</p>
      </div>
      <ComplaintForm
        mode="create"
        action={createComplaintAction}
        defaults={{ reportedAt: toDateTimeInput(new Date()), priority: "MEDIUM", source: "FRONT_DESK" }}
        categories={categories}
        departments={departments}
        employees={employees}
        cancelHref="/complaints"
      />
    </div>
  );
}
