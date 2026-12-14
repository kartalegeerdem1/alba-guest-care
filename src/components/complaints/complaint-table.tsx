import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PriorityBadge, StatusBadge, OverdueBadge, DueSoonBadge } from "@/components/ui/badges";
import { formatDateTime, relativeTime } from "@/lib/utils/format";
import { slaState } from "@/lib/analytics/overdue";
import type { ResolutionTargets } from "@/lib/analytics/types";
import type { Priority, Status } from "@/lib/constants";

export type ComplaintRow = {
  id: number;
  code: string;
  guestName: string | null;
  roomNumber: string;
  reportedAt: Date;
  resolvedAt: Date | null;
  description: string;
  status: string;
  priority: string;
  category: { name: string };
  department: { name: string } | null;
  assignee: { name: string } | null;
};

function Sla({ c, targets, now }: { c: ComplaintRow; targets: ResolutionTargets; now: Date }) {
  const state = slaState({ priority: c.priority as Priority, reportedAt: c.reportedAt, status: c.status as Status, resolvedAt: c.resolvedAt }, targets, now);
  if (state === "overdue") return <OverdueBadge />;
  if (state === "due_soon") return <DueSoonBadge />;
  return null;
}

export function ComplaintTable({ rows, targets, now = new Date() }: { rows: ComplaintRow[]; targets: ResolutionTargets; now?: Date }) {
  return (
    <>
      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-subtle/60 text-left text-[0.68rem] font-semibold uppercase tracking-wider text-muted">
              <th className="px-5 py-2.5">Complaint</th>
              <th className="px-3 py-2.5">Room / Guest</th>
              <th className="px-3 py-2.5">Category</th>
              <th className="px-3 py-2.5">Priority</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">Assigned to</th>
              <th className="px-3 py-2.5">Reported</th>
              <th className="w-8" aria-label="Open" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((c) => (
              <tr key={c.id} className="group relative transition-colors hover:bg-gold-tint/30">
                <td className="max-w-80 px-5 py-3">
                  <Link href={`/complaints/${c.id}`} className="font-mono text-xs font-semibold text-ink after:absolute after:inset-0 group-hover:text-gold-strong">
                    {c.code}
                  </Link>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted">{c.description}</p>
                </td>
                <td className="px-3 py-3">
                  <p className="font-medium text-ink">Room {c.roomNumber}</p>
                  <p className="text-xs text-muted">{c.guestName ?? "Guest not recorded"}</p>
                </td>
                <td className="px-3 py-3 text-ink-soft">{c.category.name}</td>
                <td className="px-3 py-3">
                  <PriorityBadge priority={c.priority} />
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={c.status} />
                    <Sla c={c} targets={targets} now={now} />
                  </div>
                </td>
                <td className="px-3 py-3">
                  <p className="text-ink-soft">{c.department?.name ?? <span className="text-faint">Unassigned</span>}</p>
                  {c.assignee ? <p className="text-xs text-muted">{c.assignee.name}</p> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-xs text-muted" title={formatDateTime(c.reportedAt)}>
                  {formatDateTime(c.reportedAt)}
                </td>
                <td className="pr-4">
                  <ChevronRight className="size-4 text-faint group-hover:text-gold" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y divide-line md:hidden">
        {rows.map((c) => (
          <li key={c.id}>
            <Link href={`/complaints/${c.id}`} className="block px-4 py-3.5 active:bg-gold-tint/40">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold">{c.code}</span>
                <PriorityBadge priority={c.priority} />
              </div>
              <p className="mt-1 text-sm font-medium">
                Room {c.roomNumber} · <span className="font-normal text-ink-soft">{c.category.name}</span>
              </p>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{c.description}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <StatusBadge status={c.status} />
                <Sla c={c} targets={targets} now={now} />
                <span className="ml-auto text-[0.7rem] text-faint">{relativeTime(c.reportedAt, now)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
