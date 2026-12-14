/**
 * Complaint prioritisation.
 *
 * 1. attentionScore — ranks OPEN complaints for the "needs attention" lists.
 *    The score is a transparent sum of points; the reasons are returned so the
 *    UI can explain why a complaint is near the top:
 *      • Priority weight      Urgent 40 · High 25 · Medium 12 · Low 5
 *      • Time pressure        up to 45 pts: 30 × (elapsed ÷ target), capped at 1.5×
 *      • Overdue              +20
 *      • Not yet started      +5 (status New)
 *      • Repeat room issue    +10 (same room & category reported before)
 *
 * 2. suggestPriority — a hint shown while registering a complaint, based on
 *    safety-related keywords and the category. Staff always make the final choice.
 */
import type { Priority } from "@/lib/constants";
import type { ComplaintRecord, ResolutionTargets } from "./types";
import { isOpen } from "./resolution";
import { isOverdue } from "./overdue";

const PRIORITY_POINTS: Record<Priority, number> = { URGENT: 40, HIGH: 25, MEDIUM: 12, LOW: 5 };

export type ScoredComplaint<T> = { complaint: T; score: number; reasons: string[] };

export function attentionScore(
  c: Pick<ComplaintRecord, "priority" | "reportedAt" | "status" | "resolvedAt" | "roomNumber" | "categoryName">,
  targets: ResolutionTargets,
  repeatKeys: Set<string> = new Set(),
  now: Date = new Date(),
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = PRIORITY_POINTS[c.priority];
  reasons.push(`${c.priority.toLowerCase()} priority (+${PRIORITY_POINTS[c.priority]})`);

  const elapsedHours = Math.max(0, (now.getTime() - c.reportedAt.getTime()) / 3_600_000);
  const ratio = Math.min(1.5, elapsedHours / targets[c.priority]);
  const timePoints = Math.round(30 * ratio);
  if (timePoints > 0) {
    score += timePoints;
    reasons.push(`${Math.round(ratio * 100)}% of target time used (+${timePoints})`);
  }
  if (isOverdue(c, targets, now)) {
    score += 20;
    reasons.push("overdue (+20)");
  }
  if (c.status === "NEW") {
    score += 5;
    reasons.push("not started (+5)");
  }
  if (repeatKeys.has(`${c.roomNumber}::${c.categoryName}`)) {
    score += 10;
    reasons.push("repeat issue in this room (+10)");
  }
  return { score, reasons };
}

/** Open complaints ordered from most to least urgent. */
export function rankByAttention<T extends Parameters<typeof attentionScore>[0]>(
  complaints: T[],
  targets: ResolutionTargets,
  repeatKeys: Set<string> = new Set(),
  now: Date = new Date(),
): ScoredComplaint<T>[] {
  return complaints
    .filter(isOpen)
    .map((complaint) => ({ complaint, ...attentionScore(complaint, targets, repeatKeys, now) }))
    .sort((a, b) => b.score - a.score || a.complaint.reportedAt.getTime() - b.complaint.reportedAt.getTime());
}

const URGENT_PATTERNS = [/leak|flood|water on the floor/i, /smoke|fire|burn|gas/i, /injur|hurt|bleed|fell|slipp/i, /secur|stolen|theft|lock(ed)? out|cannot enter/i, /no (power|electricity)/i, /allerg/i];
const HIGH_PATTERNS = [/no hot water|hot water/i, /air[\s-]?con|heating|klima|too (hot|cold)/i, /bed ?bug|insect|cockroach/i, /rude|shout|insult|discriminat/i, /broken|not working|doesn'?t work/i];

export function suggestPriority(categoryName: string, description: string): { priority: Priority; reason: string } {
  const text = description ?? "";
  if (URGENT_PATTERNS.some((p) => p.test(text))) return { priority: "URGENT", reason: "mentions a safety, security or flooding risk" };
  if (HIGH_PATTERNS.some((p) => p.test(text))) return { priority: "HIGH", reason: "mentions a failure that affects the guest's stay" };
  if (["Maintenance", "Room Cleanliness", "Staff Behaviour"].includes(categoryName)) {
    return { priority: "MEDIUM", reason: `${categoryName} issues usually need same-day action` };
  }
  return { priority: "LOW", reason: "no urgency indicators found" };
}
