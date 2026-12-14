import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { resolveDateRange } from "@/lib/analytics/date-range";
import { getAnalyticsData } from "@/lib/services/analytics";
import { analyticsSummaryRows, SUMMARY_HEADERS } from "@/lib/services/report";
import { toCsv } from "@/lib/utils/csv";
import { toDateInput } from "@/lib/utils/format";

/** Analytical summary (all sections A–E) as a downloadable CSV. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Oturum açılmamış" }, { status: 401 });
  if (!can.viewAnalytics(user)) return NextResponse.json({ error: "Bu işlem için yetkiniz yok" }, { status: 403 });
  const sp = req.nextUrl.searchParams;
  const range = resolveDateRange({ range: sp.get("range"), from: sp.get("from"), to: sp.get("to") }, new Date(), "90d");
  const data = await getAnalyticsData(user, range);
  const csv = toCsv(SUMMARY_HEADERS, analyticsSummaryRows(data, range.from, range.to));
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="alba-analiz-ozeti-${toDateInput(range.from)}_${toDateInput(range.to)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
