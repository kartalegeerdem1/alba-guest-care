"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ColumnChart, TrendChart } from "@/components/charts/charts";

type Bucket = { label: string; count: number; resolved: number };
type Summary = { average: number; peakLabel: string | null; peakCount: number };

/** Daily / weekly / monthly volume, switchable. */
export function TimeAnalysis({ daily, weekly, monthly, summaries, weekdays }: { daily: Bucket[]; weekly: Bucket[]; monthly: Bucket[]; summaries: Record<"day" | "week" | "month", Summary>; weekdays: { label: string; count: number }[] }) {
  const [g, setG] = useState<"day" | "week" | "month">(daily.length > 62 ? "week" : "day");
  const data = g === "day" ? daily : g === "week" ? weekly : monthly;
  const s = summaries[g];
  const unit = { day: "gün", week: "hafta", month: "ay" }[g];
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-line bg-subtle p-0.5" role="tablist" aria-label="Zaman aralığı">
            {(["day", "week", "month"] as const).map((k) => (
              <button key={k} role="tab" aria-selected={g === k} onClick={() => setG(k)} className={cn("rounded-md px-3 py-1 text-xs font-medium", g === k ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink")}>
                {k === "day" ? "Günlük" : k === "week" ? "Haftalık" : "Aylık"}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">
            Ortalama <strong className="text-ink">{s.average.toFixed(1).replace(".", ",")}</strong> / {unit}
            {s.peakLabel ? (
              <>
                {" "}
                · en yoğun <strong className="text-ink">{s.peakLabel}</strong> ({s.peakCount})
              </>
            ) : null}
          </p>
        </div>
        <TrendChart data={data} caption={`${unit} başına şikâyet`} height={280} />
      </div>
      <div>
        <p className="mb-4 text-xs font-medium text-muted">Haftanın günlerine göre</p>
        <ColumnChart data={weekdays} caption="Haftanın günlerine göre şikâyetler" height={280} />
      </div>
    </div>
  );
}
