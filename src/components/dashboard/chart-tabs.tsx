"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ColumnChart, DepartmentChart, HorizontalBarChart, PRIORITY_COLORS, STATUS_COLORS, TrendChart } from "@/components/charts/charts";

type Dist = { label: string; count: number; percentage?: number };
type Trend = { label: string; count: number; resolved: number };


/** One chart at a time keeps the dashboard calm; all six remain one click away. */
export function ChartTabs({
  overTime,
  monthly,
  byStatus,
  byCategory,
  byPriority,
  departments,
  granularityLabel,
}: {
  overTime: Trend[];
  monthly: Trend[];
  byStatus: Dist[];
  byCategory: Dist[];
  byPriority: Dist[];
  departments: { label: string; resolved: number; outstanding: number }[];
  granularityLabel: string;
}) {
  const tabs = [
    { id: "time", label: "Zaman içinde", note: `Bildirilen ve çözülen şikâyetler (${granularityLabel})` },
    { id: "category", label: "Kategori", note: "Kategorilere göre şikâyet sayısı" },
    { id: "status", label: "Durum", note: "Dönemde bildirilen şikâyetlerin güncel durumu" },
    { id: "priority", label: "Öncelik", note: "Önceliğe göre dağılım" },
    { id: "department", label: "Departman", note: "Departman başına çözülen ve bekleyen" },
    { id: "monthly", label: "Aylık eğilim", note: "Son 12 ayda aylık şikâyet sayısı" },
  ] as const;
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("time");
  const current = tabs.find((t) => t.id === tab)!;

  return (
    <div>
      <div className="flex flex-wrap gap-1 border-b border-line px-4" role="tablist" aria-label="Grafikler">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px border-b-2 px-3 py-3 text-sm font-medium transition-colors",
              tab === t.id ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="p-5" role="tabpanel">
        <p className="mb-4 text-xs text-muted">{current.note}</p>
        {tab === "time" ? <TrendChart data={overTime} height={300} /> : null}
        {tab === "category" ? <HorizontalBarChart caption="Kategoriye göre şikâyetler" data={byCategory} /> : null}
        {tab === "status" ? <ColumnChart caption="Duruma göre şikâyetler" data={byStatus} colors={STATUS_COLORS} height={280} /> : null}
        {tab === "priority" ? <ColumnChart caption="Önceliğe göre şikâyetler" data={byPriority} colors={PRIORITY_COLORS} height={280} /> : null}
        {tab === "department" ? <DepartmentChart data={departments} /> : null}
        {tab === "monthly" ? <TrendChart data={monthly} caption="Aylık şikâyet eğilimi" height={300} /> : null}
      </div>
    </div>
  );
}
