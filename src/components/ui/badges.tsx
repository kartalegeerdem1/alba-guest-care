import { cn } from "@/lib/utils";
import { PRIORITY_LABELS, STATUS_LABELS, type Priority, type Status } from "@/lib/constants";
import { AlertTriangle, ArrowDown, ArrowUp, Minus, ChevronsUp, Clock } from "lucide-react";

const statusStyles: Record<Status, string> = {
  NEW: "bg-info-tint text-info ring-info/15",
  IN_PROGRESS: "bg-warning-tint text-warning ring-warning/15",
  PENDING: "bg-[#f1edf6] text-[#6a5182] ring-[#6a5182]/15",
  RESOLVED: "bg-success-tint text-success ring-success/15",
  CLOSED: "bg-[#eef0f2] text-[#555d6b] ring-[#555d6b]/15",
};
const statusDot: Record<Status, string> = {
  NEW: "bg-info",
  IN_PROGRESS: "bg-warning",
  PENDING: "bg-[#6a5182]",
  RESOLVED: "bg-success",
  CLOSED: "bg-[#555d6b]",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = status as Status;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", statusStyles[s], className)}>
      <span className={cn("size-1.5 rounded-full", statusDot[s])} aria-hidden />
      {STATUS_LABELS[s] ?? status}
    </span>
  );
}

const priorityStyles: Record<Priority, string> = {
  LOW: "text-muted",
  MEDIUM: "text-info",
  HIGH: "text-warning",
  URGENT: "text-danger font-semibold",
};
const PriorityIcon = { LOW: ArrowDown, MEDIUM: Minus, HIGH: ArrowUp, URGENT: ChevronsUp };

export function PriorityBadge({ priority, className }: { priority: string; className?: string }) {
  const p = priority as Priority;
  const Icon = PriorityIcon[p] ?? Minus;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap", priorityStyles[p], className)}>
      <Icon className="size-3.5" aria-hidden />
      {PRIORITY_LABELS[p] ?? priority}
    </span>
  );
}

export function OverdueBadge({ label = "Süresi aştı" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-danger-tint px-2 py-0.5 text-xs font-medium text-danger ring-1 ring-inset ring-danger/15 whitespace-nowrap">
      <AlertTriangle className="size-3" aria-hidden />
      {label}
    </span>
  );
}

export function DueSoonBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-tint px-2 py-0.5 text-xs font-medium text-warning ring-1 ring-inset ring-warning/15 whitespace-nowrap">
      <Clock className="size-3" aria-hidden />
      Süresi yaklaşıyor
    </span>
  );
}

export function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-md bg-subtle px-1.5 py-0.5 text-xs font-medium text-ink-soft ring-1 ring-inset ring-line", className)}>{children}</span>;
}
