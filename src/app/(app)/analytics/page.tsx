import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, Download, FileText, Repeat, Sheet } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { resolveDateRange } from "@/lib/analytics/date-range";
import { getAnalyticsData } from "@/lib/services/analytics";
import { formatDate, formatHours, formatPercent, toDateInput } from "@/lib/utils/format";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RangePicker } from "@/components/dashboard/range-picker";
import { DepartmentChart, HorizontalBarChart } from "@/components/charts/charts";
import { TimeAnalysis } from "@/components/analytics/time-analysis";
import Link from "next/link";

export const metadata: Metadata = { title: "Analytics" };

function Delta({ current, previous, invert = false }: { current: number | null; previous: number | null; invert?: boolean }) {
  if (current === null || previous === null || previous === 0) return <span className="text-xs text-faint">no comparison</span>;
  const change = (current - previous) / previous;
  if (Math.abs(change) < 0.005) return <span className="text-xs text-muted">unchanged vs. previous period</span>;
  const good = invert ? change < 0 : change > 0;
  const Icon = change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${good ? "text-success" : "text-danger"}`}>
      <Icon className="size-3.5" />
      {formatPercent(Math.abs(change), 0)} vs. previous period
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">{value}</p>
      {sub ? <div className="mt-1">{sub}</div> : null}
    </div>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  if (!can.viewAnalytics(user)) redirect("/dashboard");
  const sp = await searchParams;
  const now = new Date();
  const range = resolveDateRange(sp, now, "90d");
  const a = await getAnalyticsData(user, range, now);
  const from = toDateInput(range.from);
  const to = toDateInput(range.to);
  const rangeQuery = new URLSearchParams({ range: range.preset, from, to }).toString();
  const toBuckets = (b: typeof a.daily) => b.map((x) => ({ label: x.label, count: x.count, resolved: x.resolved }));
  const summary = (s: typeof a.dailySummary) => ({ average: s.average, peakLabel: s.peak?.label ?? null, peakCount: s.peak?.count ?? 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <h2 className="font-display text-3xl font-semibold text-ink">Analytics & reporting</h2>
          <p className="mt-1 text-sm text-muted">
            {formatDate(range.from)} – {formatDate(range.to)} · calculated live from {a.total} stored complaint records
          </p>
        </div>
        <RangePicker preset={range.preset} from={from} to={to} />
      </div>

      {/* F. Reporting */}
      <Card>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-gold-tint text-gold-strong">
              <FileText className="size-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-ink">Reports for this period</p>
              <p className="text-xs text-muted">Generate a printable report or download the data.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={`/api/export/complaints?from=${from}&to=${to}`} download>
                <Sheet /> Complaints CSV
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/export/analytics?${rangeQuery}`} download>
                <Download /> Summary CSV
              </a>
            </Button>
            <Button asChild variant="gold" size="sm">
              <Link href={`/analytics/report?${rangeQuery}`}>
                <FileText /> Generate report
              </Link>
            </Button>
          </div>
        </div>
      </Card>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Complaints" value={String(a.total)} sub={<Delta current={a.total} previous={a.previousTotal} invert />} />
        <Stat label="Resolution rate" value={formatPercent(a.resolution.resolutionRate, 0)} sub={<Delta current={a.resolution.resolutionRate} previous={a.previousResolution.resolutionRate} />} />
        <Stat label="Avg. resolution" value={formatHours(a.resolution.averageHours)} sub={<Delta current={a.resolution.averageHours} previous={a.previousResolution.averageHours} invert />} />
        <Stat label="Within target" value={formatPercent(a.slaCompliance, 0)} sub={<span className="text-xs text-muted">of resolved complaints</span>} />
        <Stat label="Unresolved" value={String(a.resolution.unresolvedCount)} sub={<span className="text-xs text-muted">{a.openOverdue} currently overdue</span>} />
      </section>

      {a.total === 0 ? (
        <Card>
          <EmptyState title="No complaints in this period" description="Select a wider date range to analyse." />
        </Card>
      ) : (
        <>
          {/* A. Category analysis */}
          <Card>
            <CardHeader title="A · Category analysis" description="Frequency and percentage distribution by category" />
            <CardBody className="grid gap-6 lg:grid-cols-2">
              <HorizontalBarChart data={a.categories} caption="Complaints by category" />
              <table className="w-full self-start text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-faint">
                    <th className="py-2 font-medium">Category</th>
                    <th className="py-2 text-right font-medium">Count</th>
                    <th className="py-2 text-right font-medium">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {a.categories.map((c) => (
                    <tr key={c.key} className="border-b border-line/60 last:border-0">
                      <td className="py-2 text-ink-soft">{c.label}</td>
                      <td className="py-2 text-right tabular-nums">{c.count}</td>
                      <td className="py-2 text-right tabular-nums">
                        <span className="inline-flex items-center gap-2">
                          <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-subtle sm:inline-block">
                            <span className="block h-full rounded-full bg-series-1" style={{ width: `${c.percentage * 100}%` }} />
                          </span>
                          {formatPercent(c.percentage)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr className="font-medium">
                    <td className="pt-2">Total</td>
                    <td className="pt-2 text-right tabular-nums">{a.total}</td>
                    <td className="pt-2 text-right tabular-nums">100%</td>
                  </tr>
                </tbody>
              </table>
            </CardBody>
          </Card>

          {/* B. Time-based analysis */}
          <Card>
            <CardHeader title="B · Time-based analysis" description="Complaint volume across days, weeks and months" />
            <CardBody>
              <TimeAnalysis
                daily={toBuckets(a.daily)}
                weekly={toBuckets(a.weekly)}
                monthly={toBuckets(a.monthly)}
                summaries={{ day: summary(a.dailySummary), week: summary(a.weeklySummary), month: summary(a.monthlySummary) }}
                weekdays={a.weekdays}
              />
            </CardBody>
          </Card>

          {/* C. Resolution performance */}
          <Card>
            <CardHeader title="C · Resolution performance" description="Resolution time = time from guest report to resolution" />
            <CardBody>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
                <Metric label="Average" value={formatHours(a.resolution.averageHours)} />
                <Metric label="Median" value={formatHours(a.resolution.medianHours)} />
                <Metric label="Fastest" value={formatHours(a.resolution.fastest?.hours)} note={a.resolution.fastest?.code} />
                <Metric label="Slowest" value={formatHours(a.resolution.slowest?.hours)} note={a.resolution.slowest?.code} />
                <Metric label="Resolution rate" value={formatPercent(a.resolution.resolutionRate)} note={`${a.resolution.resolvedCount} of ${a.resolution.total}`} />
                <Metric label="Unresolved" value={String(a.resolution.unresolvedCount)} note="New, in progress or pending" />
              </div>
              <p className="mt-5 text-xs text-muted">
                Targets: Urgent {a.targets.URGENT}h · High {a.targets.HIGH}h · Medium {a.targets.MEDIUM}h · Low {a.targets.LOW}h. {formatPercent(a.slaCompliance, 0)} of resolved complaints met their target.
              </p>
            </CardBody>
          </Card>

          {/* D. Department performance */}
          <Card>
            <CardHeader title="D · Department performance" description="Assigned, resolved and outstanding complaints with average resolution time" />
            <CardBody className="grid gap-6 lg:grid-cols-2">
              <DepartmentChart data={a.departments.map((d) => ({ label: d.departmentName, resolved: d.resolved, outstanding: d.outstanding }))} />
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-faint">
                      <th className="py-2 font-medium">Department</th>
                      <th className="py-2 text-right font-medium">Assigned</th>
                      <th className="py-2 text-right font-medium">Resolved</th>
                      <th className="py-2 text-right font-medium">Outstanding</th>
                      <th className="py-2 text-right font-medium">Avg. time</th>
                      <th className="py-2 text-right font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.departments.map((d) => (
                      <tr key={d.departmentName} className="border-b border-line/60 last:border-0">
                        <td className="py-2 text-ink-soft">{d.departmentName}</td>
                        <td className="py-2 text-right tabular-nums">{d.assigned}</td>
                        <td className="py-2 text-right tabular-nums">{d.resolved}</td>
                        <td className="py-2 text-right tabular-nums">
                          {d.outstanding}
                          {d.overdue ? <span className="ml-1 text-xs text-danger">({d.overdue} overdue)</span> : null}
                        </td>
                        <td className="py-2 text-right tabular-nums">{formatHours(d.averageResolutionHours)}</td>
                        <td className="py-2 text-right tabular-nums">{formatPercent(d.resolutionRate, 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>

          {/* E. Recurring problem detection */}
          <Card>
            <CardHeader title="E · Recurring problem detection" description="Transparent rule-based detection — thresholds are configurable in Settings" />
            <CardBody className="space-y-6">
              <div className="grid gap-3 text-xs text-muted md:grid-cols-3">
                <Rule n={1} text={`A category with ≥ ${a.recurringConfig.categoryThreshold} complaints in the period is recurring; compared with the previous period of equal length.`} />
                <Rule n={2} text={`The same room with ≥ ${a.recurringConfig.roomThreshold} complaints in the same category is a repeat room issue.`} />
                <Rule n={3} text={`An issue keyword (e.g. air conditioning, Wi-Fi) found in ≥ ${a.recurringConfig.issueThreshold} descriptions is a recurring issue.`} />
              </div>

              <div className="grid gap-6 xl:grid-cols-3">
                <RecurringList title="Recurring categories" empty="No category reached the threshold.">
                  {a.recurring.categories.map((c) => (
                    <li key={c.categoryName} className="py-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="font-medium text-ink">{c.categoryName}</span>
                        <span className="tabular-nums text-ink">{c.count}</span>
                      </div>
                      <p className="text-xs text-muted">
                        Previous period: {c.previousCount}
                        {c.changeRatio !== null ? ` (${c.changeRatio >= 0 ? "+" : ""}${(c.changeRatio * 100).toFixed(0)}%)` : ""} · {c.rooms.length} rooms
                      </p>
                    </li>
                  ))}
                </RecurringList>
                <RecurringList title="Repeat issues in the same room" empty="No room had repeated complaints in one category.">
                  {a.recurring.rooms.map((r) => (
                    <li key={`${r.roomNumber}-${r.categoryName}`} className="py-2.5">
                      <div className="flex items-baseline justify-between">
                        <Link href={`/complaints?q=${r.roomNumber}&from=${from}&to=${to}`} className="font-medium text-ink hover:text-gold-strong">
                          Room {r.roomNumber} · {r.categoryName}
                        </Link>
                        <span className="tabular-nums text-ink">{r.count}×</span>
                      </div>
                      <p className="text-xs text-muted">
                        {formatDate(r.firstReported)} → {formatDate(r.lastReported)} · {r.openCount ? <span className="text-danger">{r.openCount} still open</span> : "all resolved"}
                      </p>
                      <p className="mt-0.5 font-mono text-[0.68rem] text-faint">{r.codes.join(", ")}</p>
                    </li>
                  ))}
                </RecurringList>
                <RecurringList title="Recurring issues (keywords)" empty="No issue keyword reached the threshold.">
                  {a.recurring.issues.map((i) => (
                    <li key={i.issueId} className="py-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="font-medium text-ink">{i.label}</span>
                        <span className="tabular-nums text-ink">{i.count}</span>
                      </div>
                      <p className="text-xs text-muted">Rooms: {i.rooms.join(", ")}</p>
                    </li>
                  ))}
                </RecurringList>
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg bg-subtle px-4 py-3">
      <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-faint">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{value}</p>
      {note ? <p className="mt-0.5 truncate font-mono text-[0.68rem] text-muted">{note}</p> : null}
    </div>
  );
}

function Rule({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex gap-2.5 rounded-lg border border-line bg-subtle px-3 py-2.5">
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-navy text-[0.65rem] font-semibold text-white">{n}</span>
      <p>{text}</p>
    </div>
  );
}

function RecurringList({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold-strong">
        <Repeat className="size-3.5" /> {title}
      </p>
      {children.length ? <ul className="divide-y divide-line/70 text-sm">{children}</ul> : <p className="py-3 text-sm text-faint">{empty}</p>}
    </div>
  );
}
