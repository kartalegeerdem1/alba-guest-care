/**
 * Recurring problem detection — deliberately simple and explainable.
 *
 * Three independent rules are evaluated over complaints in the analysis window:
 *
 *  1. Recurring CATEGORY  — a category with at least `categoryThreshold`
 *     complaints in the window. Compared with the previous window of equal
 *     length to show whether the problem is growing or shrinking.
 *  2. Repeat ROOM issue   — the same room has at least `roomThreshold`
 *     complaints in the SAME category within the window
 *     (e.g. room 304 reported "Bakım / Arıza" twice).
 *  3. Recurring ISSUE     — complaint descriptions are matched against a
 *     small, readable dictionary of known issue keywords (air conditioning,
 *     Wi-Fi, hot water…). An issue mentioned in at least `issueThreshold`
 *     complaints is flagged, together with the rooms involved.
 */
import type { ComplaintRecord } from "./types";

export type RecurringConfig = {
  categoryThreshold: number;
  roomThreshold: number;
  issueThreshold: number;
};

/** Keyword dictionary (Turkish + English guest phrasing). Case-insensitive. */
export const ISSUE_KEYWORDS: { id: string; label: string; patterns: RegExp[] }[] = [
  { id: "air_conditioning", label: "Klima / oda sıcaklığı", patterns: [/klima/i, /soğutmu?y/i, /çok sıcak/i, /air[\s-]?con/i, /cooling/i, /too hot/i] },
  { id: "heating", label: "Isıtma / kalorifer", patterns: [/kalorifer/i, /radyatör/i, /ısıtma/i, /ısınmıyor/i, /çok soğuk/i, /heating/i, /radiator/i] },
  { id: "hot_water", label: "Sıcak su", patterns: [/sıcak su/i, /su soğuk/i, /hot water/i] },
  { id: "plumbing", label: "Tesisat / sızıntı / gider", patterns: [/sızdır/i, /sızıntı/i, /damlat/i, /gider/i, /tıkan/i, /tuvalet/i, /sifon/i, /musluk/i, /batarya/i, /leak/i, /drain/i, /clog/i] },
  { id: "wifi", label: "Wi-Fi / internet", patterns: [/wi-?fi/i, /internet/i, /kablosuz/i, /bağlantı (kopuyor|kesiliyor)/i] },
  { id: "tv", label: "Televizyon / kumanda", patterns: [/televizyon/i, /kumanda/i, /\btv\b/i] },
  { id: "noise", label: "Gürültü (komşu oda, sokak, inşaat)", patterns: [/gürültü/i, /ses(li)? müzik/i, /yüksek ses/i, /inşaat/i, /bağır/i, /noise/i, /loud/i] },
  { id: "linen_towels", label: "Çarşaf ve havlu", patterns: [/havlu/i, /çarşaf/i, /nevresim/i, /yastık/i, /towel/i, /linen/i] },
  { id: "dust_dirt", label: "Toz, saç veya kir", patterns: [/toz/i, /saç/i, /kirli/i, /leke/i, /temizlenme/i, /dust/i, /dirty/i, /stain/i] },
  { id: "smell", label: "Kötü koku", patterns: [/koku/i, /sigara/i, /smell/i, /odou?r/i] },
  { id: "breakfast", label: "Kahvaltı kalitesi veya çeşitliliği", patterns: [/kahvaltı/i, /açık büfe/i, /kahve/i, /breakfast/i] },
  { id: "elevator", label: "Asansör", patterns: [/asansör/i, /elevator/i, /\blift\b/i] },
  { id: "key_card", label: "Kart / kapı kilidi", patterns: [/kart(ı|ı?yla)? kapı/i, /oda kartı/i, /kapı kilidi/i, /kapıyı açmıyor/i, /dışarıda kal/i, /key ?card/i, /locked out/i] },
  { id: "minibar", label: "Minibar / su ısıtıcı / buklet", patterns: [/minibar/i, /su ısıtıcı/i, /kettle/i, /buklet/i, /terlik/i, /fön/i, /saç kurutma/i] },
  { id: "waiting", label: "Uzun bekleme / yavaş hizmet", patterns: [/bekle/i, /gecik/i, /yavaş/i, /kuyruk/i, /\bwait/i, /delay/i] },
];

export function matchIssues(description: string): string[] {
  return ISSUE_KEYWORDS.filter((k) => k.patterns.some((p) => p.test(description))).map((k) => k.id);
}

export type RecurringCategory = {
  categoryName: string;
  count: number;
  previousCount: number;
  changeRatio: number | null; // (count − previous) / previous; null when previous is 0
  rooms: string[];
};
export type RepeatRoomIssue = {
  roomNumber: string;
  categoryName: string;
  count: number;
  codes: string[];
  firstReported: Date;
  lastReported: Date;
  openCount: number;
};
export type RecurringIssue = { issueId: string; label: string; count: number; rooms: string[]; codes: string[] };
export type RecurringReport = {
  categories: RecurringCategory[];
  rooms: RepeatRoomIssue[];
  issues: RecurringIssue[];
};

const OPEN = new Set(["NEW", "IN_PROGRESS", "PENDING"]);

export function detectRecurring(
  current: ComplaintRecord[],
  previous: ComplaintRecord[],
  config: RecurringConfig,
): RecurringReport {
  // Rule 1 — recurring categories
  const byCategory = new Map<string, ComplaintRecord[]>();
  for (const c of current) {
    if (!byCategory.has(c.categoryName)) byCategory.set(c.categoryName, []);
    byCategory.get(c.categoryName)!.push(c);
  }
  const previousCounts = new Map<string, number>();
  for (const c of previous) previousCounts.set(c.categoryName, (previousCounts.get(c.categoryName) ?? 0) + 1);

  const categories: RecurringCategory[] = [...byCategory.entries()]
    .filter(([, items]) => items.length >= config.categoryThreshold)
    .map(([categoryName, items]) => {
      const prev = previousCounts.get(categoryName) ?? 0;
      return {
        categoryName,
        count: items.length,
        previousCount: prev,
        changeRatio: prev > 0 ? (items.length - prev) / prev : null,
        rooms: [...new Set(items.map((c) => c.roomNumber))].sort(),
      };
    })
    .sort((a, b) => b.count - a.count);

  // Rule 2 — repeat issues in the same room and category
  const byRoomCategory = new Map<string, ComplaintRecord[]>();
  for (const c of current) {
    const key = `${c.roomNumber}::${c.categoryName}`;
    if (!byRoomCategory.has(key)) byRoomCategory.set(key, []);
    byRoomCategory.get(key)!.push(c);
  }
  const rooms: RepeatRoomIssue[] = [...byRoomCategory.values()]
    .filter((items) => items.length >= config.roomThreshold)
    .map((items) => {
      const sorted = [...items].sort((a, b) => a.reportedAt.getTime() - b.reportedAt.getTime());
      return {
        roomNumber: sorted[0].roomNumber,
        categoryName: sorted[0].categoryName,
        count: sorted.length,
        codes: sorted.map((c) => c.code),
        firstReported: sorted[0].reportedAt,
        lastReported: sorted[sorted.length - 1].reportedAt,
        openCount: sorted.filter((c) => OPEN.has(c.status)).length,
      };
    })
    .sort((a, b) => b.count - a.count || b.lastReported.getTime() - a.lastReported.getTime());

  // Rule 3 — recurring issues by keyword
  const byIssue = new Map<string, ComplaintRecord[]>();
  for (const c of current) {
    for (const id of matchIssues(c.description)) {
      if (!byIssue.has(id)) byIssue.set(id, []);
      byIssue.get(id)!.push(c);
    }
  }
  const issues: RecurringIssue[] = [...byIssue.entries()]
    .filter(([, items]) => items.length >= config.issueThreshold)
    .map(([issueId, items]) => ({
      issueId,
      label: ISSUE_KEYWORDS.find((k) => k.id === issueId)!.label,
      count: items.length,
      rooms: [...new Set(items.map((c) => c.roomNumber))].sort(),
      codes: items.map((c) => c.code),
    }))
    .sort((a, b) => b.count - a.count);

  return { categories, rooms, issues };
}

/** Set of "room::category" keys that are repeat issues — used by prioritisation. */
export function repeatRoomKeys(report: RecurringReport): Set<string> {
  return new Set(report.rooms.map((r) => `${r.roomNumber}::${r.categoryName}`));
}
