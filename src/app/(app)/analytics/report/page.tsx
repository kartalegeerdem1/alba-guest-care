import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { resolveDateRange } from "@/lib/analytics/date-range";
import { getAnalyticsData } from "@/lib/services/analytics";
import { formatDate, formatDateTime, formatHours, formatPercent, toDateInput } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/analytics/print-button";

export const metadata: Metadata = { title: "Analytics report" };

/** Print-optimised analytical report (use the browser's "Save as PDF"). */
export default async function ReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  if (!can.viewAnalytics(user)) redirect("/dashboard");
  const sp = await searchParams;
  const now = new Date();
  const range = resolveDateRange(sp, now, "90d");
  const a = await getAnalyticsData(user, range, now);
  const q = new URLSearchParams({ range: range.preset, from: toDateInput(range.from), to: toDateInput(range.to) }).toString();

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/analytics?${q}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" /> Back to analytics
        </Link>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <a href={`/api/export/analytics?${q}`} download>
              <Download /> Summary CSV
            </a>
          </Button>
          <PrintButton />
        </div>
      </div>

      <article className="mx-auto max-w-4xl rounded-xl border border-line bg-surface p-8 shadow-card print:border-0 print:p-0 print:shadow-none sm:p-12">
        <header className="flex items-start justify-between border-b-2 border-gold pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-strong">Alba Ankara Hotel · Guest Care</p>
            <h1 className="mt-2 font-display text-4xl font-semibold text-ink">Guest complaint report</h1>
            <p className="mt-1 text-sm text-muted">
              {formatDate(range.from)} – {formatDate(range.to)}
            </p>
          </div>
          <div className="text-right text-xs text-muted">
            <p>Generated {formatDateTime(now)}</p>
            <p>by {user.name}</p>
          </div>
        </header>

        <Section title="1. Summary">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Fig label="Complaints" value={String(a.total)} note={`previous period: ${a.previousTotal}`} />
            <Fig label="Resolution rate" value={formatPercent(a.resolution.resolutionRate, 0)} note={`${a.resolution.resolvedCount} resolved`} />
            <Fig label="Avg. resolution" value={formatHours(a.resolution.averageHours)} note={`median ${formatHours(a.resolution.medianHours)}`} />
            <Fig label="Within target" value={formatPercent(a.slaCompliance, 0)} note={`${a.openOverdue} open & overdue`} />
          </div>
        </Section>

        <Section title="2. Complaints by category">
          <Table head={["Category", "Count", "Share"]} rows={a.categories.map((c) => [c.label, c.count, formatPercent(c.percentage)])} />
        </Section>

        <Section title="3. Resolution performance">
          <Table
            head={["Measure", "Value"]}
            rows={[
              ["Average resolution time", formatHours(a.resolution.averageHours)],
              ["Fastest resolution", `${formatHours(a.resolution.fastest?.hours)} ${a.resolution.fastest ? `(${a.resolution.fastest.code})` : ""}`],
              ["Slowest resolution", `${formatHours(a.resolution.slowest?.hours)} ${a.resolution.slowest ? `(${a.resolution.slowest.code})` : ""}`],
              ["Resolution rate", formatPercent(a.resolution.resolutionRate)],
              ["Unresolved complaints", a.resolution.unresolvedCount],
            ]}
          />
        </Section>

        <Section title="4. Department performance">
          <Table
            head={["Department", "Assigned", "Resolved", "Outstanding", "Avg. time", "Rate"]}
            rows={a.departments.map((d) => [d.departmentName, d.assigned, d.resolved, d.outstanding, formatHours(d.averageResolutionHours), formatPercent(d.resolutionRate, 0)])}
          />
        </Section>

        <Section title="5. Volume by month and week">
          <div className="grid gap-6 sm:grid-cols-2">
            <Table head={["Month", "Complaints", "Resolved"]} rows={a.monthly.map((b) => [b.label, b.count, b.resolved])} />
            <Table head={["Week starting", "Complaints"]} rows={a.weekly.map((b) => [formatDate(b.start), b.count])} />
          </div>
        </Section>

        <Section title="6. Recurring problems">
          {a.recurring.categories.length + a.recurring.rooms.length + a.recurring.issues.length === 0 ? (
            <p className="text-sm text-muted">No recurring problems met the configured thresholds.</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
              {a.recurring.categories.map((c) => (
                <li key={c.categoryName}>
                  <strong>{c.categoryName}</strong>: {c.count} complaints (previous period {c.previousCount}).
                </li>
              ))}
              {a.recurring.rooms.map((r) => (
                <li key={r.roomNumber + r.categoryName}>
                  <strong>Room {r.roomNumber}</strong> — {r.count} × {r.categoryName} ({r.codes.join(", ")}).
                </li>
              ))}
              {a.recurring.issues.map((i) => (
                <li key={i.issueId}>
                  <strong>{i.label}</strong> mentioned in {i.count} complaints (rooms {i.rooms.join(", ")}).
                </li>
              ))}
            </ul>
          )}
        </Section>
        <p className="mt-10 border-t border-line pt-4 text-[0.7rem] text-faint">All figures are calculated from records stored in the Guest Care system at the time of generation.</p>
      </article>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 break-inside-avoid">
      <h2 className="mb-3 font-display text-xl font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
function Fig({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="border-l-2 border-gold pl-3">
      <p className="text-[0.68rem] uppercase tracking-wider text-muted">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-[0.7rem] text-faint">{note}</p>
    </div>
  );
}
function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-line-strong text-left text-xs text-muted">
          {head.map((h, i) => (
            <th key={h} className={`py-1.5 font-medium ${i ? "text-right" : ""}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line/60">
            {r.map((c, j) => (
              <td key={j} className={`py-1.5 ${j ? "text-right tabular-nums" : "text-ink-soft"}`}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
