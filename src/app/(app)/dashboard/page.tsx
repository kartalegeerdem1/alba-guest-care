import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ClipboardList, Clock4, Gauge, Inbox, Sparkles, Timer } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { resolveDateRange } from "@/lib/analytics/date-range";
import { getDashboardData } from "@/lib/services/analytics";
import { formatDateTime, formatHours, formatPercent, relativeTime, toDateInput } from "@/lib/utils/format";
import { STATUS_LABELS, type Status } from "@/lib/constants";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/ui/card";
import { PriorityBadge, StatusBadge } from "@/components/ui/badges";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RangePicker } from "@/components/dashboard/range-picker";
import { ColumnChart, DepartmentChart, HorizontalBarChart, PRIORITY_COLORS, STATUS_COLORS, TrendChart } from "@/components/charts/charts";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const now = new Date();
  const range = resolveDateRange(sp, now);
  const d = await getDashboardData(user, range, now);
  const granularityLabel = { day: "per day", week: "per week", month: "per month" }[d.granularity];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <p className="text-sm text-muted">Good {now.getHours() < 12 ? "morning" : now.getHours() < 18 ? "afternoon" : "evening"}, {user.name.split(" ")[0]}</p>
          <h2 className="font-display text-3xl font-semibold text-ink">Operations overview</h2>
          <p className="mt-1 text-sm text-muted">
            {range.label} · {user.role === "HOUSEKEEPING" ? "Housekeeping complaints" : "All departments"}
          </p>
        </div>
        <RangePicker preset={range.preset} from={toDateInput(range.from)} to={toDateInput(range.to)} />
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Key figures">
        <KpiCard label="Total" value={d.kpis.total} hint="Reported in period" icon={<ClipboardList />} href={`/complaints?from=${toDateInput(range.from)}&to=${toDateInput(range.to)}`} />
        <KpiCard label="New" value={d.kpis.newCount} hint="Not yet started" icon={<Inbox />} tone="gold" href={`/complaints?status=NEW&from=${toDateInput(range.from)}&to=${toDateInput(range.to)}`} />
        <KpiCard label="In progress" value={d.kpis.inProgress} hint={`${d.kpis.pending} more pending`} icon={<Timer />} href={`/complaints?status=IN_PROGRESS,PENDING&from=${toDateInput(range.from)}&to=${toDateInput(range.to)}`} />
        <KpiCard label="Resolved" value={d.kpis.resolved} hint="Resolved or closed" icon={<CheckCircle2 />} tone="success" href={`/complaints?status=RESOLVED,CLOSED&from=${toDateInput(range.from)}&to=${toDateInput(range.to)}`} />
        <KpiCard label="Overdue" value={d.kpis.overdue} hint="Open past target · live" icon={<AlertTriangle />} tone="danger" href="/complaints?overdue=1" />
        <KpiCard label="Resolution rate" value={formatPercent(d.kpis.resolutionRate, 0)} hint="Resolved ÷ total in period" icon={<Gauge />} />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Complaints over time" description={`Reported vs. resolved ${granularityLabel}`} />
          <CardBody>
            {d.kpis.total ? <TrendChart data={d.overTime} /> : <EmptyState title="No complaints in this period" description="Choose a wider period to see trends." />}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="By status" description="Current status of complaints reported in the period" />
          <CardBody>
            <ColumnChart caption="Complaints by status" data={d.byStatus} colors={STATUS_COLORS} />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="By category" description="Frequency of each complaint category" />
          <CardBody>
            <HorizontalBarChart caption="Complaints by category" data={d.byCategory} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="By priority" />
          <CardBody>
            <ColumnChart caption="Complaints by priority" data={d.byPriority} colors={PRIORITY_COLORS} />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Department performance" description="Resolved vs. outstanding complaints per department" />
          <CardBody>
            <DepartmentChart data={d.departments.map((x) => ({ label: x.departmentName, resolved: x.resolved, outstanding: x.outstanding }))} />
            <table className="mt-4 w-full text-xs">
              <thead>
                <tr className="border-b border-line text-left text-faint">
                  <th className="py-1.5 font-medium">Department</th>
                  <th className="py-1.5 text-right font-medium">Assigned</th>
                  <th className="py-1.5 text-right font-medium">Rate</th>
                  <th className="py-1.5 text-right font-medium">Avg. time</th>
                  <th className="py-1.5 text-right font-medium">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {d.departments.map((x) => (
                  <tr key={x.departmentName} className="border-b border-line/60 last:border-0">
                    <td className="py-1.5 text-ink-soft">{x.departmentName}</td>
                    <td className="py-1.5 text-right tabular-nums">{x.assigned}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatPercent(x.resolutionRate, 0)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatHours(x.averageResolutionHours)}</td>
                    <td className={`py-1.5 text-right tabular-nums ${x.overdue ? "font-semibold text-danger" : ""}`}>{x.overdue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Monthly trend" description="Complaints reported per month, last 12 months" />
          <CardBody>
            <TrendChart data={d.monthly} caption="Monthly complaint trend" height={300} />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Needs attention"
            description="Open high-priority complaints, ranked by attention score"
            action={<Link href="/complaints?status=NEW,IN_PROGRESS,PENDING&sort=priority" className="text-xs font-medium text-gold-strong hover:underline">View all</Link>}
          />
          {d.attention.length ? (
            <ul className="divide-y divide-line/70">
              {d.attention.map(({ complaint: c, score, reasons }) => (
                <li key={c.id}>
                  <Link href={`/complaints/${c.id}`} className="flex items-start gap-3 px-5 py-3 hover:bg-gold-tint/30">
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-navy text-xs font-semibold tabular-nums text-white" title="Attention score">
                      {score}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold">{c.code}</span>
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="mt-0.5 truncate text-sm text-ink">
                        Room {c.roomNumber} · {c.categoryName}
                      </p>
                      <p className="truncate text-xs text-faint">{reasons.slice(1).join(" · ")}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Sparkles />} title="Nothing urgent right now" description="No open high-priority complaints." />
          )}
        </Card>
        <Card>
          <CardHeader
            title="Overdue complaints"
            description="Open complaints past their resolution target"
            action={<Link href="/complaints?overdue=1" className="text-xs font-medium text-gold-strong hover:underline">View all</Link>}
          />
          {d.overdue.length ? (
            <ul className="divide-y divide-line/70">
              {d.overdue.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link href={`/complaints/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-gold-tint/30">
                    <Clock4 className="size-4 shrink-0 text-danger" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink">
                        <span className="font-mono text-xs font-semibold">{c.code}</span> · Room {c.roomNumber} · {c.categoryName}
                      </p>
                      <p className="text-xs text-muted">
                        {c.departmentName ?? "Unassigned"} · {STATUS_LABELS[c.status as Status]}
                      </p>
                    </div>
                    <span className="whitespace-nowrap text-xs font-semibold text-danger">+{formatHours(c.hoursOverdue)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CheckCircle2 />} title="No overdue complaints" description="Every open complaint is within its target." />
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Recent complaints" action={<Link href="/complaints" className="text-xs font-medium text-gold-strong hover:underline">Open list</Link>} />
          {d.recent.length ? (
            <ul className="divide-y divide-line/70">
              {d.recent.map((c) => (
                <li key={c.id}>
                  <Link href={`/complaints/${c.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-gold-tint/30">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink">
                        <span className="font-mono text-xs font-semibold">{c.code}</span> · Room {c.roomNumber} · {c.category.name}
                      </p>
                      <p className="truncate text-xs text-muted">{c.description}</p>
                    </div>
                    <div className="hidden shrink-0 sm:block">
                      <StatusBadge status={c.status} />
                    </div>
                    <span className="w-20 shrink-0 text-right text-xs text-faint" title={formatDateTime(c.reportedAt)}>
                      {relativeTime(c.reportedAt, now)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No complaints yet" />
          )}
        </Card>
        <Card>
          <CardHeader title="Most reported categories" description={range.label} />
          <CardBody>
            {d.topCategories.length ? (
              <ol className="space-y-3">
                {d.topCategories.map((c, i) => (
                  <li key={c.key}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-ink">
                        <span className="mr-2 font-display text-base font-semibold text-gold">{i + 1}</span>
                        {c.label}
                      </span>
                      <span className="tabular-nums text-muted">
                        {c.count} · {formatPercent(c.percentage, 0)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle">
                      <div className="h-full rounded-full bg-series-1" style={{ width: `${Math.max(3, c.percentage * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">No complaints in this period.</p>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
