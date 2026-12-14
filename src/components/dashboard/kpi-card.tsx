import { cn } from "@/lib/utils";

type Kpi = { label: string; value: string | number; hint?: string; tone?: "default" | "danger"; href?: string };

/** Key figures in one calm strip instead of six separate cards. */
export function KpiStrip({ items }: { items: Kpi[] }) {
  return (
    <section aria-label="Temel göstergeler" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card sm:grid-cols-3 xl:grid-cols-6">
      {items.map((k) => {
        const danger = k.tone === "danger" && Number(k.value) > 0;
        const body = (
          <>
            <p className="text-xs font-medium text-muted">{k.label}</p>
            <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums tracking-tight", danger ? "text-danger" : "text-ink")}>{k.value}</p>
            {k.hint ? <p className="mt-0.5 text-[0.7rem] text-faint">{k.hint}</p> : <p className="mt-0.5 text-[0.7rem] text-transparent" aria-hidden>.</p>}
          </>
        );
        return k.href ? (
          <a key={k.label} href={k.href} className="block bg-surface px-5 py-4 transition-colors hover:bg-subtle">
            {body}
          </a>
        ) : (
          <div key={k.label} className="bg-surface px-5 py-4">
            {body}
          </div>
        );
      })}
    </section>
  );
}
