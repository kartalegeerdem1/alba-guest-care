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

export const metadata: Metadata = { title: "Analiz ve Rapor" };

const SECTIONS = [
  { id: "category", label: "Kategori" },
  { id: "time", label: "Zaman" },
  { id: "resolution", label: "Çözüm performansı" },
  { id: "department", label: "Departman" },
  { id: "recurring", label: "Tekrarlayan sorunlar" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

function SectionTabs({ current, query }: { current: SectionId; query: string }) {
  return (
    <nav className="flex flex-wrap gap-1 border-b border-line" aria-label="Analiz bölümleri">
      {SECTIONS.map((s) => (
        <Link
          key={s.id}
          href={`/analytics?${query}&section=${s.id}`}
          scroll={false}
          aria-current={current === s.id ? "page" : undefined}
          className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium ${current === s.id ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}

function Delta({ current, previous, invert = false }: { current: number | null; previous: number | null; invert?: boolean }) {
  if (current === null || previous === null || previous === 0) return <span className="text-xs text-faint">karşılaştırma yok</span>;
  const change = (current - previous) / previous;
  if (Math.abs(change) < 0.005) return <span className="text-xs text-muted">önceki döneme göre değişmedi</span>;
  const good = invert ? change < 0 : change > 0;
  const Icon = change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${good ? "text-success" : "text-danger"}`}>
      <Icon className="size-3.5" />
      önceki döneme göre {formatPercent(Math.abs(change), 0)}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-xs font-medium text-muted">{label}</p>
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
  const section = SECTIONS.some((x) => x.id === sp.section) ? (sp.section as SectionId) : "category";
  const summary = (s: typeof a.dailySummary) => ({ average: s.average, peakLabel: s.peak?.label ?? null, peakCount: s.peak?.count ?? 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Analiz ve rapor</h2>
          <p className="mt-1 text-sm text-muted">
            {formatDate(range.from)} – {formatDate(range.to)} · kayıtlı {a.total} şikâyetten anlık hesaplanır
          </p>
        </div>
        <RangePicker preset={range.preset} from={from} to={to} />
      </div>

      {/* F. Reporting */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button asChild variant="outline" size="sm">
          <a href={`/api/export/complaints?from=${from}&to=${to}`} download>
            <Sheet /> Şikâyetler (CSV)
          </a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <a href={`/api/export/analytics?${rangeQuery}`} download>
            <Download /> Özet (CSV)
          </a>
        </Button>
        <Button asChild variant="accent" size="sm">
          <Link href={`/analytics/report?${rangeQuery}`}>
            <FileText /> Rapor oluştur
          </Link>
        </Button>
      </div>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card lg:grid-cols-5">
        <Stat label="Şikâyet" value={String(a.total)} sub={<Delta current={a.total} previous={a.previousTotal} invert />} />
        <Stat label="Çözüm oranı" value={formatPercent(a.resolution.resolutionRate, 0)} sub={<Delta current={a.resolution.resolutionRate} previous={a.previousResolution.resolutionRate} />} />
        <Stat label="Ort. çözüm süresi" value={formatHours(a.resolution.averageHours)} sub={<Delta current={a.resolution.averageHours} previous={a.previousResolution.averageHours} invert />} />
        <Stat label="Hedef sürede" value={formatPercent(a.slaCompliance, 0)} sub={<span className="text-xs text-muted">çözülen şikâyetlerin</span>} />
        <Stat label="Çözülmemiş" value={String(a.resolution.unresolvedCount)} sub={<span className="text-xs text-muted">{a.openOverdue} tanesi süreyi aştı</span>} />
      </section>

      {a.total === 0 ? (
        <Card>
          <EmptyState title="Bu dönemde şikâyet yok" description="Analiz için daha geniş bir tarih aralığı seçin." />
        </Card>
      ) : (
        <>
          <SectionTabs current={section} query={rangeQuery} />

          {/* A. Category analysis */}
          {section === "category" ? (
            <Card>
              <CardHeader title="Kategori analizi" description="Kategorilere göre sayı ve yüzde dağılımı" />
              <CardBody className="grid gap-6 lg:grid-cols-2">
                <HorizontalBarChart data={a.categories} caption="Kategoriye göre şikâyetler" />
                <table className="w-full self-start text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-faint">
                      <th className="py-2 font-medium">Kategori</th>
                      <th className="py-2 text-right font-medium">Sayı</th>
                      <th className="py-2 text-right font-medium">Pay</th>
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
                      <td className="pt-2">Toplam</td>
                      <td className="pt-2 text-right tabular-nums">{a.total}</td>
                      <td className="pt-2 text-right tabular-nums">%100</td>
                    </tr>
                  </tbody>
                </table>
              </CardBody>
            </Card>
          ) : null}

          {/* B. Time-based analysis */}
          {section === "time" ? (
            <Card>
              <CardHeader title="Zaman analizi" description="Günlere, haftalara ve aylara göre şikâyet hacmi" />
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
          ) : null}

          {/* C. Resolution performance */}
          {section === "resolution" ? (
            <Card>
              <CardHeader title="Çözüm performansı" description="Çözüm süresi = misafirin bildiriminden çözüme kadar geçen süre" />
              <CardBody>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
                  <Metric label="Ortalama" value={formatHours(a.resolution.averageHours)} />
                  <Metric label="Medyan" value={formatHours(a.resolution.medianHours)} />
                  <Metric label="En hızlı" value={formatHours(a.resolution.fastest?.hours)} note={a.resolution.fastest?.code} />
                  <Metric label="En yavaş" value={formatHours(a.resolution.slowest?.hours)} note={a.resolution.slowest?.code} />
                  <Metric label="Çözüm oranı" value={formatPercent(a.resolution.resolutionRate)} note={`${a.resolution.total} kayıttan ${a.resolution.resolvedCount}`} />
                  <Metric label="Çözülmemiş" value={String(a.resolution.unresolvedCount)} note="Yeni, işlemde veya beklemede" />
                </div>
                <p className="mt-5 text-xs text-muted">
                  Hedefler: Acil {a.targets.URGENT} sa · Yüksek {a.targets.HIGH} sa · Orta {a.targets.MEDIUM} sa · Düşük {a.targets.LOW} sa. Çözülen şikâyetlerin {formatPercent(a.slaCompliance, 0)}{" "}
                  kadarı hedef süre içinde çözüldü.
                </p>
              </CardBody>
            </Card>
          ) : null}

          {/* D. Department performance */}
          {section === "department" ? (
            <Card>
              <CardHeader title="Departman performansı" description="Atanan, çözülen ve bekleyen şikâyetler ile ortalama çözüm süresi" />
              <CardBody className="grid gap-6 lg:grid-cols-2">
                <DepartmentChart data={a.departments.map((d) => ({ label: d.departmentName, resolved: d.resolved, outstanding: d.outstanding }))} />
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-faint">
                        <th className="py-2 font-medium">Departman</th>
                        <th className="py-2 text-right font-medium">Atanan</th>
                        <th className="py-2 text-right font-medium">Çözülen</th>
                        <th className="py-2 text-right font-medium">Bekleyen</th>
                        <th className="py-2 text-right font-medium">Ort. süre</th>
                        <th className="py-2 text-right font-medium">Oran</th>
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
                            {d.overdue ? <span className="ml-1 text-xs text-danger">({d.overdue} süresi aştı)</span> : null}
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
          ) : null}

          {/* E. Recurring problem detection */}
          {section === "recurring" ? (
            <Card>
              <CardHeader title="Tekrarlayan sorunlar" description="Kurala dayalı, açıklanabilir tespit — eşikler Ayarlar sayfasından değiştirilebilir" />
              <CardBody className="space-y-6">
                <details className="rounded-lg border border-line bg-subtle px-4 py-3 text-xs text-muted">
                  <summary className="cursor-pointer font-medium text-ink-soft">Nasıl hesaplanır?</summary>
                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    <Rule n={1} text={`Dönemde en az ${a.recurringConfig.categoryThreshold} şikâyet alan kategori tekrarlayan sayılır; aynı uzunluktaki önceki dönemle karşılaştırılır.`} />
                    <Rule n={2} text={`Aynı odada aynı kategoride en az ${a.recurringConfig.roomThreshold} şikâyet varsa odada tekrarlayan sorun sayılır.`} />
                    <Rule n={3} text={`Bir sorun anahtar kelimesi (örn. klima, Wi-Fi) en az ${a.recurringConfig.issueThreshold} açıklamada geçiyorsa tekrarlayan sorun sayılır.`} />
                  </div>
                </details>

                <div className="grid gap-6 xl:grid-cols-3">
                  <RecurringList title="Tekrarlayan kategoriler" empty="Eşiğe ulaşan kategori yok.">
                    {a.recurring.categories.map((c) => (
                      <li key={c.categoryName} className="py-2.5">
                        <div className="flex items-baseline justify-between">
                          <span className="font-medium text-ink">{c.categoryName}</span>
                          <span className="tabular-nums text-ink">{c.count}</span>
                        </div>
                        <p className="text-xs text-muted">
                          Önceki dönem: {c.previousCount}
                          {c.changeRatio !== null ? ` (${c.changeRatio >= 0 ? "+" : ""}${(c.changeRatio * 100).toFixed(0)}%)` : ""} · {c.rooms.length} oda
                        </p>
                      </li>
                    ))}
                  </RecurringList>
                  <RecurringList title="Aynı odada tekrarlayanlar" empty="Aynı kategoride tekrar eden oda şikâyeti yok.">
                    {a.recurring.rooms.map((r) => (
                      <li key={`${r.roomNumber}-${r.categoryName}`} className="py-2.5">
                        <div className="flex items-baseline justify-between">
                          <Link href={`/complaints?q=${r.roomNumber}&from=${from}&to=${to}`} className="font-medium text-ink hover:text-accent-strong">
                            Oda {r.roomNumber} · {r.categoryName}
                          </Link>
                          <span className="tabular-nums text-ink">{r.count}×</span>
                        </div>
                        <p className="text-xs text-muted">
                          {formatDate(r.firstReported)} → {formatDate(r.lastReported)} · {r.openCount ? <span className="text-danger">{r.openCount} tanesi hâlâ açık</span> : "tümü çözüldü"}
                        </p>
                        <p className="mt-0.5 font-mono text-[0.68rem] text-faint">{r.codes.join(", ")}</p>
                      </li>
                    ))}
                  </RecurringList>
                  <RecurringList title="Tekrarlayan konular (anahtar kelime)" empty="Eşiğe ulaşan konu yok.">
                    {a.recurring.issues.map((i) => (
                      <li key={i.issueId} className="py-2.5">
                        <div className="flex items-baseline justify-between">
                          <span className="font-medium text-ink">{i.label}</span>
                          <span className="tabular-nums text-ink">{i.count}</span>
                        </div>
                        <p className="text-xs text-muted">Odalar: {i.rooms.join(", ")}</p>
                      </li>
                    ))}
                  </RecurringList>
                </div>
              </CardBody>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg bg-subtle px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{value}</p>
      {note ? <p className="mt-0.5 truncate font-mono text-[0.68rem] text-muted">{note}</p> : null}
    </div>
  );
}

function Rule({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex gap-2.5 rounded-lg border border-line bg-subtle px-3 py-2.5">
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[0.65rem] font-semibold text-white">{n}</span>
      <p>{text}</p>
    </div>
  );
}

function RecurringList({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
        <Repeat className="size-3.5" /> {title}
      </p>
      {children.length ? <ul className="divide-y divide-line text-sm">{children}</ul> : <p className="py-3 text-sm text-faint">{empty}</p>}
    </div>
  );
}
