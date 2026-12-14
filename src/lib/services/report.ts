/** Builds the analytical summary rows used by the summary CSV download. */
import type { AnalyticsData } from "./analytics";
import { formatPercent } from "@/lib/utils/format";
import type { CsvValue } from "@/lib/utils/csv";

const h = (n: number | null | undefined) => (n === null || n === undefined ? "" : n.toFixed(2));

export const SUMMARY_HEADERS = ["Section", "Item", "Value", "Detail"];

export function analyticsSummaryRows(a: AnalyticsData, from: Date, to: Date): CsvValue[][] {
  const rows: CsvValue[][] = [
    ["Period", "From", from.toISOString().slice(0, 10), ""],
    ["Period", "To", to.toISOString().slice(0, 10), ""],
    ["Overview", "Total complaints", a.total, `Previous period: ${a.previousTotal}`],
    ["Resolution", "Resolved", a.resolution.resolvedCount, ""],
    ["Resolution", "Unresolved", a.resolution.unresolvedCount, ""],
    ["Resolution", "Resolution rate", formatPercent(a.resolution.resolutionRate), ""],
    ["Resolution", "Average resolution time (hours)", h(a.resolution.averageHours), ""],
    ["Resolution", "Median resolution time (hours)", h(a.resolution.medianHours), ""],
    ["Resolution", "Fastest resolution (hours)", h(a.resolution.fastest?.hours), a.resolution.fastest?.code ?? ""],
    ["Resolution", "Slowest resolution (hours)", h(a.resolution.slowest?.hours), a.resolution.slowest?.code ?? ""],
    ["Resolution", "Resolved within target", formatPercent(a.slaCompliance), ""],
    ["Resolution", "Currently overdue", a.openOverdue, ""],
  ];
  for (const c of a.categories) rows.push(["Category", c.label, c.count, formatPercent(c.percentage)]);
  for (const s of a.byStatus) rows.push(["Status", s.label, s.count, formatPercent(s.percentage)]);
  for (const p of a.byPriority) rows.push(["Priority", p.label, p.count, formatPercent(p.percentage)]);
  for (const d of a.departments) {
    rows.push(["Department", d.departmentName, d.assigned, `resolved ${d.resolved}; outstanding ${d.outstanding}; overdue ${d.overdue}; avg hours ${h(d.averageResolutionHours)}; rate ${formatPercent(d.resolutionRate)}`]);
  }
  for (const b of a.daily) if (b.count) rows.push(["Daily volume", b.start.toISOString().slice(0, 10), b.count, `resolved ${b.resolved}`]);
  for (const b of a.weekly) rows.push(["Weekly volume", `Week of ${b.start.toISOString().slice(0, 10)}`, b.count, `resolved ${b.resolved}`]);
  for (const b of a.monthly) rows.push(["Monthly volume", b.label, b.count, `resolved ${b.resolved}`]);
  for (const c of a.recurring.categories) rows.push(["Recurring category", c.categoryName, c.count, `previous ${c.previousCount}; rooms ${c.rooms.join(" ")}`]);
  for (const r of a.recurring.rooms) rows.push(["Repeat room issue", `Room ${r.roomNumber} - ${r.categoryName}`, r.count, `${r.codes.join(" ")}; open ${r.openCount}`]);
  for (const i of a.recurring.issues) rows.push(["Recurring issue", i.label, i.count, `rooms ${i.rooms.join(" ")}`]);
  return rows;
}
