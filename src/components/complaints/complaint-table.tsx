import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PriorityBadge, StatusBadge, OverdueBadge, DueSoonBadge } from "@/components/ui/badges";
import { formatDateTime, relativeTime } from "@/lib/utils/format";
import { slaState } from "@/lib/analytics/overdue";
import type { ResolutionTargets } from "@/lib/analytics/types";
import type { Priority, Status } from "@/lib/constants";
import { RoomTag } from "@/components/ui/room-tag";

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

export function ComplaintTable({ rows, targets, roomImages = {}, now = new Date() }: { rows: ComplaintRow[]; targets: ResolutionTargets; roomImages?: Record<string, string>; now?: Date }) {
  return (
    <>
      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-subtle text-left text-xs font-medium text-muted">
              <th className="px-5 py-2.5">Oda</th>
              <th className="px-3 py-2.5">Şikâyet</th>
              <th className="px-3 py-2.5">Öncelik</th>
              <th className="px-3 py-2.5">Durum</th>
              <th className="px-3 py-2.5">Sorumlu</th>
              <th className="px-3 py-2.5">Bildirim</th>
              <th className="w-8" aria-label="Aç" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((c) => (
              <tr key={c.id} className="group relative transition-colors hover:bg-subtle">
                <td className="px-5 py-3">
                  <RoomTag room={c.roomNumber} src={roomImages[c.roomNumber]} />
                </td>
                <td className="max-w-96 px-3 py-3">
                  <Link href={`/complaints/${c.id}`} className="font-medium text-ink after:absolute after:inset-0 group-hover:text-accent">
                    {c.category.name}
                  </Link>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                    <span className="font-mono text-faint">{c.code}</span> · {c.description}
                  </p>
                </td>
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
                  <p className="text-ink-soft">{c.department?.name ?? <span className="text-faint">Atanmamış</span>}</p>
                  {c.assignee ? <p className="text-xs text-muted">{c.assignee.name}</p> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-xs text-muted" title={formatDateTime(c.reportedAt)}>
                  {formatDateTime(c.reportedAt)}
                </td>
                <td className="pr-4">
                  <ChevronRight className="size-4 text-faint group-hover:text-accent" />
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
            <Link href={`/complaints/${c.id}`} className="block px-4 py-3.5 active:bg-accent-tint/40">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold">{c.code}</span>
                <PriorityBadge priority={c.priority} />
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <RoomTag room={c.roomNumber} src={roomImages[c.roomNumber]} />
                <span className="text-sm text-ink-soft">· {c.category.name}</span>
              </div>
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
