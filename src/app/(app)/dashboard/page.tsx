import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { resolveDateRange } from "@/lib/analytics/date-range";
import { getDashboardData } from "@/lib/services/analytics";
import { roomImagesFor } from "@/lib/brand/assets";
import { formatDateTime, formatHours, formatPercent, relativeTime, toDateInput } from "@/lib/utils/format";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { PriorityBadge, StatusBadge } from "@/components/ui/badges";
import { RoomTag } from "@/components/ui/room-tag";
import { KpiStrip } from "@/components/dashboard/kpi-card";
import { RangePicker } from "@/components/dashboard/range-picker";
import { ChartTabs } from "@/components/dashboard/chart-tabs";

export const metadata: Metadata = { title: "Genel Bakış" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const now = new Date();
  const range = resolveDateRange(sp, now);
  const d = await getDashboardData(user, range, now);
  const granularityLabel = { day: "günlük", week: "haftalık", month: "aylık" }[d.granularity];
  const period = `from=${toDateInput(range.from)}&to=${toDateInput(range.to)}`;

  // Overdue first, then the highest attention scores — one short "act now" list.
  const overdueIds = new Set(d.overdue.map((c) => c.id));
  const hoursOver = new Map(d.overdue.map((c) => [c.id, c.hoursOverdue]));
  const actNow = [...d.overdue, ...d.attention.map((a) => a.complaint).filter((c) => !overdueIds.has(c.id))].slice(0, 5);
  const rooms = roomImagesFor([...actNow.map((c) => c.roomNumber), ...d.recent.map((c) => c.roomNumber)]);
  const hour = now.getHours();
  const badge = (c: { id: number; status: string }) =>
    overdueIds.has(c.id) ? (
      <span className="whitespace-nowrap rounded-full bg-danger-tint px-2 py-0.5 text-xs font-medium text-danger">+{formatHours(hoursOver.get(c.id))} gecikme</span>
    ) : (
      <StatusBadge status={c.status} />
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm text-muted">
            {hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar"}, {user.name.split(" ")[0]}
          </p>
          <h2 className="font-display text-2xl font-semibold text-ink">Genel bakış</h2>
          <p className="mt-1 text-sm text-muted">
            {range.label} · {user.role === "HOUSEKEEPING" ? "Kat hizmetleri şikâyetleri" : "Tüm departmanlar"}
          </p>
        </div>
        <RangePicker preset={range.preset} from={toDateInput(range.from)} to={toDateInput(range.to)} />
      </div>

      <KpiStrip
        items={[
          { label: "Toplam", value: d.kpis.total, href: `/complaints?${period}` },
          { label: "Yeni", value: d.kpis.newCount, href: `/complaints?status=NEW&${period}` },
          { label: "İşlemde", value: d.kpis.inProgress + d.kpis.pending, hint: `${d.kpis.pending} beklemede`, href: `/complaints?status=IN_PROGRESS,PENDING&${period}` },
          { label: "Çözülen", value: d.kpis.resolved, href: `/complaints?status=RESOLVED,CLOSED&${period}` },
          { label: "Süresi aşan", value: d.kpis.overdue, tone: "danger", hint: "şu an açık", href: "/complaints?overdue=1" },
          { label: "Çözüm oranı", value: formatPercent(d.kpis.resolutionRate, 0) },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader
            title="Öncelikli işler"
            description="Süresi aşan ve en çok ilgi gerektiren açık şikâyetler"
            action={<Link href="/complaints?status=NEW,IN_PROGRESS,PENDING&sort=priority" className="text-xs font-medium text-accent hover:underline">Tümü</Link>}
          />
          {actNow.length ? (
            <ul className="divide-y divide-line">
              {actNow.map((c) => (
                <li key={c.id}>
                  <Link href={`/complaints/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-subtle">
                    <RoomTag room={c.roomNumber} src={rooms[c.roomNumber]} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink-soft">{c.categoryName}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="hidden font-mono text-[0.7rem] text-faint sm:inline">{c.code}</span>
                        <PriorityBadge priority={c.priority} />
                        <span className="sm:hidden">{badge(c)}</span>
                      </div>
                    </div>
                    <span className="hidden sm:inline-flex">{badge(c)}</span>
                    <ChevronRight className="size-4 shrink-0 text-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Sparkles />} title="Şu an acil bir iş yok" description="Süresi aşan veya yüksek öncelikli açık şikâyet bulunmuyor." />
          )}
        </Card>

        <Card>
          <CardHeader title="Son şikâyetler" action={<Link href="/complaints" className="text-xs font-medium text-accent hover:underline">Listeyi aç</Link>} />
          {d.recent.length ? (
            <ul className="divide-y divide-line">
              {d.recent.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link href={`/complaints/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-subtle">
                    <RoomTag room={c.roomNumber} src={rooms[c.roomNumber]} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink-soft">{c.category.name}</p>
                      <p className="truncate text-xs text-faint">{c.description}</p>
                    </div>
                    <StatusBadge status={c.status} className="hidden sm:inline-flex" />
                    <span className="w-20 shrink-0 text-right text-xs text-faint" title={formatDateTime(c.reportedAt)}>
                      {relativeTime(c.reportedAt, now)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CheckCircle2 />} title="Henüz şikâyet yok" />
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Grafikler" description={range.label} />
        {d.kpis.total ? (
          <ChartTabs
            overTime={d.overTime}
            monthly={d.monthly}
            byStatus={d.byStatus}
            byCategory={d.byCategory}
            byPriority={d.byPriority}
            departments={d.departments.map((x) => ({ label: x.departmentName, resolved: x.resolved, outstanding: x.outstanding }))}
            granularityLabel={granularityLabel}
          />
        ) : (
          <EmptyState title="Bu dönemde şikâyet yok" description="Eğilimleri görmek için daha geniş bir dönem seçin." />
        )}
      </Card>
    </div>
  );
}
