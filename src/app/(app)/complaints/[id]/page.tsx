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
  return { title: c?.code ?? "Complaint" };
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
        <EmptyState icon={<ShieldAlert />} title="Access restricted" description="This complaint is not assigned to your department." action={<Button asChild variant="outline" size="sm"><Link href="/complaints">Back to complaints</Link></Button>} />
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
        <ArrowLeft className="size-3.5" /> All complaints
      </Link>

      {sp.created ? <Alert tone="success">Complaint registered. The responsible team has been notified.</Alert> : null}
      {sp.updated ? <Alert tone="success">Changes saved and recorded in the history.</Alert> : null}

      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-gold-strong">{complaint.code}</span>
            <StatusBadge status={status} />
            <PriorityBadge priority={priority} />
            {sla === "overdue" ? <OverdueBadge /> : sla === "due_soon" ? <DueSoonBadge /> : null}
          </div>
          <h2 className="mt-2 font-display text-3xl font-semibold text-ink">
            Room {complaint.roomNumber} · {complaint.category.name}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Reported {formatDateTime(complaint.reportedAt)} via {SOURCE_LABELS[complaint.source as Source] ?? complaint.source}
          </p>
        </div>
        <div className="flex gap-2">
          {can.editComplaint(user, complaint) ? (
            <Button asChild variant="outline">
              <Link href={`/complaints/${complaint.id}/edit`}>
                <Pencil /> Edit details
              </Link>
            </Button>
          ) : null}
          {can.deleteComplaint(user) ? <DeleteComplaintButton id={complaint.id} code={complaint.code} /> : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Guest feedback" />
            <CardBody className="space-y-5">
              <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-ink">{complaint.description}</p>
              <dl className="grid gap-x-6 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
                <Detail label="Guest">{complaint.guestName ?? <span className="text-faint">Not recorded</span>}</Detail>
                <Detail label="Room">{complaint.roomNumber}</Detail>
                <Detail label="Category">{complaint.category.name}</Detail>
                <Detail label="Department">{complaint.department?.name ?? <span className="text-faint">Unassigned</span>}</Detail>
                <Detail label="Assigned employee">{complaint.assignee?.name ?? <span className="text-faint">—</span>}</Detail>
                <Detail label="Created by">{complaint.createdBy.name}</Detail>
                <Detail label="Resolution target">
                  {targets[priority]}h · due {formatDateTime(deadline)}
                </Detail>
                <Detail label="Resolved at">{formatDateTime(complaint.resolvedAt)}</Detail>
                <Detail label="Last updated">{formatDateTime(complaint.updatedAt)}</Detail>
              </dl>
              {resHours !== null ? (
                <p className="flex items-center gap-2 rounded-lg bg-subtle px-3 py-2 text-xs text-ink-soft">
                  <Clock className="size-3.5 text-gold" />
                  Resolved in <strong>{formatHours(resHours)}</strong> — {sla === "met" ? "within" : "outside"} the {targets[priority]}h target.
                </p>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Resolution notes" description="What was done to resolve the complaint." />
            <CardBody>
              {complaint.resolutionNotes ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{complaint.resolutionNotes}</p>
              ) : (
                <p className="text-sm text-faint">No resolution notes yet.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="History" description="Complete audit trail of changes to this complaint." />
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
            <CardHeader title="Update status" description={user.role === "HOUSEKEEPING" ? "Mark as completed or request further action." : undefined} />
            <CardBody>
              <StatusPanel id={complaint.id} current={status} transitions={availableTransitions(status, user.role)} resolutionNotes={complaint.resolutionNotes} />
            </CardBody>
          </Card>
          {can.changePriority(user, complaint) ? (
            <Card>
              <CardHeader title="Priority" description="Raising priority notifies the responsible team." />
              <CardBody>
                <PriorityPanel id={complaint.id} priority={priority} />
              </CardBody>
            </Card>
          ) : null}
          {canAssign ? (
            <Card>
              <CardHeader title="Assignment" />
              <CardBody>
                <AssignmentPanel id={complaint.id} departmentId={complaint.departmentId} assigneeId={complaint.assigneeId} departments={departments} employees={employees} />
              </CardBody>
            </Card>
          ) : null}
          {can.updateProgress(user, complaint) ? (
            <Card>
              <CardHeader title="Resolution notes" />
              <CardBody>
                <ResolutionNotesPanel id={complaint.id} notes={complaint.resolutionNotes} />
              </CardBody>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.68rem] font-semibold uppercase tracking-wider text-faint">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}
