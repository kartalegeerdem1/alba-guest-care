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
import { PRIORITY_LABELS, type Priority } from "@/lib/constants";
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
  reasons.push(`${PRIORITY_LABELS[c.priority].toLocaleLowerCase("tr-TR")} öncelik (+${PRIORITY_POINTS[c.priority]})`);

  const elapsedHours = Math.max(0, (now.getTime() - c.reportedAt.getTime()) / 3_600_000);
  const ratio = Math.min(1.5, elapsedHours / targets[c.priority]);
  const timePoints = Math.round(30 * ratio);
  if (timePoints > 0) {
    score += timePoints;
    reasons.push(`hedef sürenin %${Math.round(ratio * 100)} kadarı doldu (+${timePoints})`);
  }
  if (isOverdue(c, targets, now)) {
    score += 20;
    reasons.push("süresi aşıldı (+20)");
  }
  if (c.status === "NEW") {
    score += 5;
    reasons.push("henüz başlanmadı (+5)");
  }
  if (repeatKeys.has(`${c.roomNumber}::${c.categoryName}`)) {
    score += 10;
    reasons.push("bu odada tekrarlayan sorun (+10)");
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

const URGENT_PATTERNS = [
  /su bas|yerde su|sızdır|sızıntı|leak|flood/i,
  /duman|yangın|yanık|gaz kokusu|smoke|fire|gas/i,
  /yaralan|düştü|kayd[ıi]|kanı?yor|injur|hurt|fell/i,
  /güvenlik|çalındı|hırsız|dışarıda kal|kapıyı açmıyor|odaya giremi|stolen|locked out/i,
  /elektrik yok|elektrik kesik|no power/i,
  /alerji|allerg/i,
];
const HIGH_PATTERNS = [
  /sıcak su|hot water/i,
  /klima|kalorifer|ısıtma|çok sıcak|çok soğuk|air[\s-]?con|heating/i,
  /tahtakurusu|böcek|hamamböceği|bed ?bug|insect/i,
  /kaba|bağırd|hakaret|ayrımcı|rude|insult/i,
  /bozuk|çalışmıyor|arızalı|broken|not working/i,
];

/** Categories that normally need same-day action (default category names). */
const SAME_DAY_CATEGORIES = ["Bakım / Arıza", "Oda Temizliği", "Personel Davranışı"];

export function suggestPriority(categoryName: string, description: string): { priority: Priority; reason: string } {
  const text = description ?? "";
  if (URGENT_PATTERNS.some((p) => p.test(text))) return { priority: "URGENT", reason: "güvenlik, emniyet veya su baskını riski içeriyor" };
  if (HIGH_PATTERNS.some((p) => p.test(text))) return { priority: "HIGH", reason: "misafirin konaklamasını etkileyen bir arıza içeriyor" };
  if (SAME_DAY_CATEGORIES.includes(categoryName)) {
    return { priority: "MEDIUM", reason: `${categoryName} şikâyetleri genellikle aynı gün ele alınmalı` };
  }
  return { priority: "LOW", reason: "aciliyet belirtisi bulunamadı" };
}
