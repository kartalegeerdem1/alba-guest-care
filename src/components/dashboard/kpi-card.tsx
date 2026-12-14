import { cn } from "@/lib/utils";

export function KpiCard({ label, value, hint, icon, tone = "default", href }: { label: string; value: string | number; hint?: string; icon: React.ReactNode; tone?: "default" | "danger" | "success" | "gold"; href?: string }) {
  const body = (
    <div className={cn("h-full rounded-xl border border-line bg-surface p-4 shadow-card transition-colors", href && "hover:border-gold/50")}>
      <div className="flex items-center justify-between">
        <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-muted">{label}</p>
        <span
          className={cn(
            "grid size-7 place-items-center rounded-lg [&_svg]:size-3.5",
            tone === "danger" ? "bg-danger-tint text-danger" : tone === "success" ? "bg-success-tint text-success" : tone === "gold" ? "bg-gold-tint text-gold-strong" : "bg-subtle text-ink-soft",
          )}
        >
          {icon}
        </span>
      </div>
      <p className={cn("mt-3 text-3xl font-semibold leading-none tracking-tight tabular-nums", tone === "danger" && Number(value) > 0 ? "text-danger" : "text-ink")}>{value}</p>
      {hint ? <p className="mt-2 text-xs text-muted">{hint}</p> : null}
    </div>
  );
  return href ? (
    <a href={href} className="block">
      {body}
    </a>
  ) : (
    body
  );
}
