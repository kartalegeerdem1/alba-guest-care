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
 *     (e.g. room 304 reported "Maintenance" twice).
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

/** Keyword dictionary (English + common Turkish guest phrasing). Case-insensitive. */
export const ISSUE_KEYWORDS: { id: string; label: string; patterns: RegExp[] }[] = [
  { id: "air_conditioning", label: "Air conditioning / room temperature", patterns: [/air[\s-]?con/i, /\ba\/?c\b/i, /klima/i, /too (hot|cold)/i, /cooling/i] },
  { id: "heating", label: "Heating / radiator", patterns: [/heating/i, /radiator/i, /kalorifer/i, /heater/i] },
  { id: "hot_water", label: "Hot water", patterns: [/hot water/i, /no warm water/i, /sıcak su/i, /water (was|is) cold/i] },
  { id: "plumbing", label: "Plumbing / leaks / drains", patterns: [/leak/i, /drain/i, /clog/i, /toilet/i, /flush/i, /tap\b/i, /faucet/i] },
  { id: "wifi", label: "Wi-Fi / internet", patterns: [/wi-?fi/i, /internet/i, /wireless/i, /connection drop/i] },
  { id: "tv", label: "Television / remote", patterns: [/\btv\b/i, /television/i, /remote control/i] },
  { id: "noise", label: "Noise (neighbours, street, works)", patterns: [/noise/i, /noisy/i, /loud/i, /gürültü/i, /construction/i] },
  { id: "linen_towels", label: "Linen & towels", patterns: [/towel/i, /linen/i, /sheet/i, /pillow/i, /bedding/i] },
  { id: "dust_dirt", label: "Dust, hair or dirt in room", patterns: [/dust/i, /\bhair\b/i, /dirty/i, /stain/i, /not cleaned/i, /unclean/i] },
  { id: "smell", label: "Bad smell / odour", patterns: [/smell/i, /odou?r/i, /smok/i] },
  { id: "breakfast", label: "Breakfast quality or variety", patterns: [/breakfast/i, /kahvaltı/i, /buffet/i, /coffee/i] },
  { id: "elevator", label: "Elevator", patterns: [/elevator/i, /\blift\b/i, /asansör/i] },
  { id: "key_card", label: "Key card / door lock", patterns: [/key ?card/i, /door lock/i, /\block(ed)? out\b/i] },
  { id: "minibar", label: "Minibar / kettle / amenities", patterns: [/minibar/i, /kettle/i, /amenit/i, /toiletr/i, /slipper/i] },
  { id: "waiting", label: "Long waiting time / slow service", patterns: [/wait(ed|ing)/i, /slow/i, /delay/i, /queue/i] },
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
