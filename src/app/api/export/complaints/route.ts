import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { parseComplaintFilters } from "@/lib/validation/filters";
import { exportComplaints } from "@/lib/services/complaint-query";
import { getResolutionTargets } from "@/lib/services/settings";
import { toCsv } from "@/lib/utils/csv";
import { isOverdue } from "@/lib/analytics/overdue";
import { resolutionHours } from "@/lib/analytics/resolution";
import { PRIORITY_LABELS, SOURCE_LABELS, STATUS_LABELS, type Priority, type Source, type Status } from "@/lib/constants";
import { toDateInput } from "@/lib/utils/format";

/** CSV export of complaints matching the same filters as the complaint list. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Oturum açılmamış" }, { status: 401 });
  if (!can.exportData(user)) return NextResponse.json({ error: "Bu işlem için yetkiniz yok" }, { status: 403 });

  const params: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => (params[k] = v));
  const filters = parseComplaintFilters(params);
  const targets = await getResolutionTargets();
  const rows = await exportComplaints(filters, user, targets);
  const now = new Date();

  const csv = toCsv(
    ["Şikâyet No", "Bildirim zamanı", "Oda", "Misafir", "Kategori", "Açıklama", "Kaynak", "Öncelik", "Durum", "Departman", "Atanan personel", "Süresi aştı", "Çözüm notu", "Çözüm zamanı", "Çözüm süresi (saat)", "Kaydeden", "Son güncelleme"],
    rows.map((c) => {
      const status = c.status as Status;
      const priority = c.priority as Priority;
      const hours = resolutionHours({ status, reportedAt: c.reportedAt, resolvedAt: c.resolvedAt });
      return [
        c.code,
        c.reportedAt,
        c.roomNumber,
        c.guestName,
        c.category.name,
        c.description,
        SOURCE_LABELS[c.source as Source] ?? c.source,
        PRIORITY_LABELS[priority],
        STATUS_LABELS[status],
        c.department?.name,
        c.assignee?.name,
        isOverdue({ priority, reportedAt: c.reportedAt, status, resolvedAt: c.resolvedAt }, targets, now) ? "Evet" : "Hayır",
        c.resolutionNotes,
        c.resolvedAt,
        hours === null ? "" : hours.toFixed(2),
        c.createdBy.name,
        c.updatedAt,
      ];
    }),
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="alba-sikayetler-${toDateInput(now)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
