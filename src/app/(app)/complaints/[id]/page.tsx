import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Pencil, ShieldAlert } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { getComplaintForActor } from "@/lib/services/complaints";
import { getResolutionTargets } from "@/lib/services/settings";
import { availableTransitions } from "@/lib/services/status-workflow";
import { deadlineFor, slaState } from "@/lib/analytics/overdue";
import { resolutionHours } from "@/lib/analytics/resolution";
import { SOURCE_LABELS, type Priority, type Source, type Status } from "@/lib/constants";
import { formatDateTime, formatHours } from "@/lib/utils/format";
import { roomImageFor } from "@/lib/brand/assets";
import { RoomTag } from "@/components/ui/room-tag";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { DueSoonBadge, OverdueBadge, PriorityBadge, StatusBadge } from "@/components/ui/badges";
import { HistoryTimeline } from "@/components/complaints/history-timeline";
import { AssignmentPanel, DeleteComplaintButton, PriorityPanel, ProgressNotePanel, ResolutionNotesPanel, StatusPanel } from "@/components/complaints/action-panels";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = Number((await params).id);
  const c = Number.isInteger(id) && id > 0 ? await prisma.complaint.findUnique({ where: { id }, select: { code: true } }) : null;
  return { title: c?.code ?? "Şikâyet" };
}

export default async function ComplaintDetailPage({ params, searchParams }: Props) {
  const user = await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!Number.isInteger(id) || id <= 0) notFound();

  const complaint = await getComplaintForActor(user, id);
  if (!complaint) notFound();
  if (complaint === "forbidden") {
    return (
      <Card>
        <EmptyState
          icon={<ShieldAlert />}
          title="Erişim kısıtlı"
          description="Bu şikâyet departmanınıza atanmamış."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/complaints">Şikâyetlere dön</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  const now = new Date();
  const targets = await getResolutionTargets();
  const status = complaint.status as Status;
  const priority = complaint.priority as Priority;
  const sla = slaState({ priority, reportedAt: complaint.reportedAt, status, resolvedAt: complaint.resolvedAt }, targets, now);
  const deadline = deadlineFor({ priority, reportedAt: complaint.reportedAt }, targets);
  const resHours = resolutionHours({ status, reportedAt: complaint.reportedAt, resolvedAt: complaint.resolvedAt });

  const canAssign = can.assignComplaint(user, complaint);
  const [departments, employees] = canAssign
    ? await Promise.all([
        prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
        prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, departmentId: true } }),
      ])
    : [[], []];

  return (
    <div className="space-y-6">
      <Link href="/complaints" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Tüm şikâyetler
      </Link>

      {sp.created ? <Alert tone="success">Şikâyet kaydedildi. Sorumlu ekip bilgilendirildi.</Alert> : null}
      {sp.updated ? <Alert tone="success">Değişiklikler kaydedildi ve geçmişe işlendi.</Alert> : null}

      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="flex items-start gap-4">
          <RoomTag room={complaint.roomNumber} src={roomImageFor(complaint.roomNumber)} size="lg" className="hidden sm:inline-flex [&>span:last-child]:hidden" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-accent-strong">{complaint.code}</span>
              <StatusBadge status={status} />
              <PriorityBadge priority={priority} />
              {sla === "overdue" ? <OverdueBadge /> : sla === "due_soon" ? <DueSoonBadge /> : null}
            </div>
            <h2 className="mt-2 font-display text-2xl font-semibold text-ink">
              Oda {complaint.roomNumber} · {complaint.category.name}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {formatDateTime(complaint.reportedAt)} · {SOURCE_LABELS[complaint.source as Source] ?? complaint.source}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {can.editComplaint(user, complaint) ? (
            <Button asChild variant="outline">
              <Link href={`/complaints/${complaint.id}/edit`}>
                <Pencil /> Düzenle
              </Link>
            </Button>
          ) : null}
          {can.deleteComplaint(user) ? <DeleteComplaintButton id={complaint.id} code={complaint.code} /> : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Misafir geri bildirimi" />
            <CardBody className="space-y-5">
              <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-ink">{complaint.description}</p>
              <dl className="grid gap-x-6 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
                <Detail label="Misafir">{complaint.guestName ?? <span className="text-faint">Kaydedilmedi</span>}</Detail>
                <Detail label="Departman">{complaint.department?.name ?? <span className="text-faint">Atanmamış</span>}</Detail>
                <Detail label="Atanan personel">{complaint.assignee?.name ?? <span className="text-faint">—</span>}</Detail>
                <Detail label="Kaydeden">{complaint.createdBy.name}</Detail>
                <Detail label="Çözüm hedefi">
                  {targets[priority]} sa · son {formatDateTime(deadline)}
                </Detail>
                <Detail label="Çözüm zamanı">{formatDateTime(complaint.resolvedAt)}</Detail>
              </dl>
              {resHours !== null ? (
                <p className="flex items-center gap-2 rounded-lg bg-subtle px-3 py-2 text-xs text-ink-soft">
                  <Clock className="size-3.5 text-accent" />
                  <strong>{formatHours(resHours)}</strong> içinde çözüldü — {targets[priority]} saatlik hedefin {sla === "met" ? "içinde" : "dışında"}.
                </p>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Geçmiş" description="Bu şikâyetteki tüm değişikliklerin kaydı." />
            <CardBody>
              <div className="mb-6">
                <ProgressNotePanel id={complaint.id} />
              </div>
              <HistoryTimeline entries={complaint.history} />
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader title="Durumu güncelle" description={user.role === "HOUSEKEEPING" ? "Tamamlandı olarak işaretleyin veya ek işlem isteyin." : undefined} />
            <CardBody>
              <StatusPanel id={complaint.id} current={status} transitions={availableTransitions(status, user.role)} resolutionNotes={complaint.resolutionNotes} />
            </CardBody>
          </Card>
          {can.changePriority(user, complaint) ? (
            <Card>
              <CardHeader title="Öncelik" description="Önceliği yükseltmek sorumlu ekibi bilgilendirir." />
              <CardBody>
                <PriorityPanel id={complaint.id} priority={priority} />
              </CardBody>
            </Card>
          ) : null}
          {canAssign ? (
            <Card>
              <CardHeader title="Atama" />
              <CardBody>
                <AssignmentPanel id={complaint.id} departmentId={complaint.departmentId} assigneeId={complaint.assigneeId} departments={departments} employees={employees} />
              </CardBody>
            </Card>
          ) : null}
          <Card>
            <CardHeader title="Çözüm notu" description="Şikâyeti çözmek için ne yapıldı?" />
            <CardBody>
              {can.updateProgress(user, complaint) ? (
                <ResolutionNotesPanel id={complaint.id} notes={complaint.resolutionNotes} />
              ) : complaint.resolutionNotes ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{complaint.resolutionNotes}</p>
              ) : (
                <p className="text-sm text-faint">Henüz çözüm notu yok.</p>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}
