import type { Metadata } from "next";
import Link from "next/link";
import { Download, FilePlus2, Inbox } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { activeFilterCount, parseComplaintFilters } from "@/lib/validation/filters";
import { searchComplaints } from "@/lib/services/complaint-query";
import { getResolutionTargets } from "@/lib/services/settings";
import { ComplaintFilterBar } from "@/components/complaints/filter-bar";
import { SortControls } from "@/components/complaints/sort-controls";
import { ComplaintTable } from "@/components/complaints/complaint-table";
import { Pagination } from "@/components/complaints/pagination";
import { Card, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Complaints" };

type SP = Record<string, string | string[] | undefined>;

export default async function ComplaintsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const filters = parseComplaintFilters(sp);
  const targets = await getResolutionTargets();

  const [result, categories, departments, employees] = await Promise.all([
    searchComplaints(filters, user, targets),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({
      where: user.role === "HOUSEKEEPING" ? { departmentId: user.departmentId } : {},
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  // Preserve the current query for pagination and export links.
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v && k !== "deleted") query.set(k, v);
  const exportQuery = new URLSearchParams(query);
  exportQuery.delete("page");
  const active = activeFilterCount(filters);
  const deleted = typeof sp.deleted === "string" ? sp.deleted : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-3xl font-semibold text-ink">Complaints</h2>
          <p className="mt-1 text-sm text-muted">
            {user.role === "HOUSEKEEPING" ? "Complaints assigned to Housekeeping." : "All registered guest complaints and feedback."}
          </p>
        </div>
        <div className="flex gap-2">
          {can.exportData(user) ? (
            <Button asChild variant="outline">
              <a href={`/api/export/complaints?${exportQuery.toString()}`} download>
                <Download /> Export CSV
              </a>
            </Button>
          ) : null}
          {can.createComplaint(user) ? (
            <Button asChild variant="gold">
              <Link href="/complaints/new">
                <FilePlus2 /> New complaint
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {deleted ? <Alert tone="success">Complaint {deleted} was deleted. Its history entries were kept in the audit trail.</Alert> : null}

      <ComplaintFilterBar categories={categories} departments={departments} employees={employees} activeCount={active} showDepartment={user.role !== "HOUSEKEEPING"} />

      <Card className="overflow-hidden">
        <div className="flex flex-col justify-between gap-2 border-b border-line px-5 py-3 sm:flex-row sm:items-center">
          <p className="text-sm text-ink-soft">
            <span className="font-semibold text-ink">{result.total}</span> {result.total === 1 ? "complaint" : "complaints"}
            {active ? " match the current filters" : ""}
          </p>
          <SortControls />
        </div>
        {result.items.length === 0 ? (
          <EmptyState
            icon={<Inbox />}
            title="No complaints found"
            description={active ? "Try removing a filter or widening the date range." : "Complaints registered by the Front Office will appear here."}
            action={
              active ? (
                <Button asChild variant="outline" size="sm">
                  <Link href="/complaints">Clear filters</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <ComplaintTable rows={result.items} targets={targets} />
            <Pagination page={result.page} pageCount={result.pageCount} total={result.total} pageSize={result.pageSize} baseParams={query} />
          </>
        )}
      </Card>
    </div>
  );
}
