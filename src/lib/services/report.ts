/** Builds the analytical summary rows used by the summary CSV download. */
import type { AnalyticsData } from "./analytics";
import { formatPercent } from "@/lib/utils/format";
import type { CsvValue } from "@/lib/utils/csv";

const h = (n: number | null | undefined) => (n === null || n === undefined ? "" : n.toFixed(2));

export const SUMMARY_HEADERS = ["Bölüm", "Kalem", "Değer", "Ayrıntı"];

export function analyticsSummaryRows(a: AnalyticsData, from: Date, to: Date): CsvValue[][] {
  const rows: CsvValue[][] = [
    ["Dönem", "Başlangıç", from.toISOString().slice(0, 10), ""],
    ["Dönem", "Bitiş", to.toISOString().slice(0, 10), ""],
    ["Genel", "Toplam şikâyet", a.total, `Önceki dönem: ${a.previousTotal}`],
    ["Çözüm", "Çözülen", a.resolution.resolvedCount, ""],
    ["Çözüm", "Çözülmemiş", a.resolution.unresolvedCount, ""],
    ["Çözüm", "Çözüm oranı", formatPercent(a.resolution.resolutionRate), ""],
    ["Çözüm", "Ortalama çözüm süresi (saat)", h(a.resolution.averageHours), ""],
    ["Çözüm", "Medyan çözüm süresi (saat)", h(a.resolution.medianHours), ""],
    ["Çözüm", "En hızlı çözüm (saat)", h(a.resolution.fastest?.hours), a.resolution.fastest?.code ?? ""],
    ["Çözüm", "En yavaş çözüm (saat)", h(a.resolution.slowest?.hours), a.resolution.slowest?.code ?? ""],
    ["Çözüm", "Hedef sürede çözülen", formatPercent(a.slaCompliance), ""],
    ["Çözüm", "Şu an süresi aşan", a.openOverdue, ""],
  ];
  for (const c of a.categories) rows.push(["Kategori", c.label, c.count, formatPercent(c.percentage)]);
  for (const s of a.byStatus) rows.push(["Durum", s.label, s.count, formatPercent(s.percentage)]);
  for (const p of a.byPriority) rows.push(["Öncelik", p.label, p.count, formatPercent(p.percentage)]);
  for (const d of a.departments) {
    rows.push(["Departman", d.departmentName, d.assigned, `çözülen ${d.resolved}; bekleyen ${d.outstanding}; süresi aşan ${d.overdue}; ort. saat ${h(d.averageResolutionHours)}; oran ${formatPercent(d.resolutionRate)}`]);
  }
  for (const b of a.daily) if (b.count) rows.push(["Günlük hacim", b.start.toISOString().slice(0, 10), b.count, `çözülen ${b.resolved}`]);
  for (const b of a.weekly) rows.push(["Haftalık hacim", `${b.start.toISOString().slice(0, 10)} haftası`, b.count, `çözülen ${b.resolved}`]);
  for (const b of a.monthly) rows.push(["Aylık hacim", b.label, b.count, `çözülen ${b.resolved}`]);
  for (const c of a.recurring.categories) rows.push(["Tekrarlayan kategori", c.categoryName, c.count, `önceki ${c.previousCount}; odalar ${c.rooms.join(" ")}`]);
  for (const r of a.recurring.rooms) rows.push(["Odada tekrarlayan sorun", `Oda ${r.roomNumber} - ${r.categoryName}`, r.count, `${r.codes.join(" ")}; açık ${r.openCount}`]);
  for (const i of a.recurring.issues) rows.push(["Tekrarlayan sorun", i.label, i.count, `odalar ${i.rooms.join(" ")}`]);
  return rows;
}
