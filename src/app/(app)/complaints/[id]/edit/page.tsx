import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { updateComplaintAction } from "@/app/actions/complaints";
import { ComplaintForm } from "@/components/complaints/complaint-form";
import { toDateTimeInput } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Şikâyeti düzenle" };

export default async function EditComplaintPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const complaint = await prisma.complaint.findUnique({ where: { id } });
  if (!complaint) notFound();
  if (!can.editComplaint(user, complaint)) redirect(`/complaints/${id}`);

  const categories = await prisma.category.findMany({
    where: { OR: [{ active: true }, { id: complaint.categoryId }] },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="font-mono text-xs font-semibold text-accent-strong">{complaint.code}</p>
        <h2 className="font-display text-2xl font-semibold text-ink">Şikâyet ayrıntılarını düzenle</h2>
        <p className="mt-1 text-sm text-muted">Öncelik, atama ve durum şikâyet sayfasından değiştirilir. Her değişiklik geçmişe kaydedilir.</p>
      </div>
      <ComplaintForm
        mode="edit"
        action={updateComplaintAction.bind(null, id)}
        defaults={{
          guestName: complaint.guestName ?? "",
          roomNumber: complaint.roomNumber,
          reportedAt: toDateTimeInput(complaint.reportedAt),
          categoryId: String(complaint.categoryId),
          description: complaint.description,
          source: complaint.source,
        }}
        categories={categories}
        departments={[]}
        employees={[]}
        cancelHref={`/complaints/${id}`}
      />
    </div>
  );
}
