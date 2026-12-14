import { ArrowRight, CircleDot, FilePlus2, Flag, MessageSquareText, Pencil, CheckCircle2, Trash2, Users, UserRound } from "lucide-react";
import { formatDateTime } from "@/lib/utils/format";
import { ROLE_LABELS, type Role } from "@/lib/constants";

type Entry = {
  id: number;
  action: string;
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  note: string | null;
  createdAt: Date;
  actor: { name: string; role: string };
};

const META: Record<string, { icon: typeof CircleDot; label: string; tone: string }> = {
  CREATED: { icon: FilePlus2, label: "Complaint registered", tone: "bg-info-tint text-info" },
  UPDATED: { icon: Pencil, label: "Details edited", tone: "bg-subtle text-ink-soft" },
  STATUS_CHANGED: { icon: CircleDot, label: "Status changed", tone: "bg-warning-tint text-warning" },
  PRIORITY_CHANGED: { icon: Flag, label: "Priority changed", tone: "bg-danger-tint text-danger" },
  DEPARTMENT_ASSIGNED: { icon: Users, label: "Department assigned", tone: "bg-gold-tint text-gold-strong" },
  EMPLOYEE_ASSIGNED: { icon: UserRound, label: "Employee assigned", tone: "bg-gold-tint text-gold-strong" },
  NOTE_ADDED: { icon: MessageSquareText, label: "Note", tone: "bg-subtle text-ink-soft" },
  RESOLVED: { icon: CheckCircle2, label: "Resolved", tone: "bg-success-tint text-success" },
  DELETED: { icon: Trash2, label: "Deleted", tone: "bg-danger-tint text-danger" },
};

export function HistoryTimeline({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) return <p className="text-sm text-muted">No history yet.</p>;
  return (
    <ol className="relative space-y-5 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-line">
      {entries.map((e) => {
        const meta = META[e.action] ?? META.UPDATED;
        const Icon = meta.icon;
        const label = e.action === "NOTE_ADDED" && e.field === "resolutionNotes" ? "Resolution notes updated" : e.action === "UPDATED" && e.field ? `${e.field} edited` : meta.label;
        return (
          <li key={e.id} className="relative flex gap-3">
            <span className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-surface ${meta.tone}`}>
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-sm font-medium text-ink">{label}</p>
                <time className="text-xs text-faint">{formatDateTime(e.createdAt)}</time>
              </div>
              <p className="text-xs text-muted">
                by {e.actor.name} · {ROLE_LABELS[e.actor.role as Role] ?? e.actor.role}
              </p>
              {(e.oldValue || e.newValue) && e.field !== "resolutionNotes" && e.field !== "Description" ? (
                <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded bg-subtle px-1.5 py-0.5 text-muted line-through decoration-faint">{e.oldValue ?? "—"}</span>
                  <ArrowRight className="size-3 text-faint" />
                  <span className="rounded bg-gold-tint px-1.5 py-0.5 font-medium text-ink">{e.newValue ?? "—"}</span>
                </p>
              ) : null}
              {(e.field === "resolutionNotes" || e.field === "Description") && e.newValue ? (
                <p className="mt-1.5 whitespace-pre-line rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-ink-soft">{e.newValue}</p>
              ) : null}
              {e.note ? <p className="mt-1.5 whitespace-pre-line rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-ink-soft">{e.note}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
