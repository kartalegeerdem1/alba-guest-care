import { describe, expect, it } from "vitest";
import { detectRecurring, matchIssues, repeatRoomKeys } from "@/lib/analytics/recurring";
import { attentionScore, rankByAttention, suggestPriority } from "@/lib/analytics/prioritisation";
import { NOW, TARGETS, hoursAgo, rec } from "../helpers";

const cfg = { categoryThreshold: 3, roomThreshold: 2, issueThreshold: 2 };

describe("recurring problem detection", () => {
  it("matches issue keywords in English and Turkish", () => {
    expect(matchIssues("Air conditioning is not cooling")).toContain("air_conditioning");
    expect(matchIssues("Klima çalışmıyor")).toContain("air_conditioning");
    expect(matchIssues("Wi-Fi keeps dropping")).toContain("wifi");
    expect(matchIssues("Lovely stay")).toEqual([]);
    expect(matchIssues("Klima soğutmuyor, oda gece çok sıcak.")).toContain("air_conditioning");
    expect(matchIssues("Odada Wi-Fi bağlantısı sürekli kopuyor.")).toContain("wifi");
    expect(matchIssues("Banyodaki musluk sürekli damlatıyor.")).toContain("plumbing");
    expect(matchIssues("Kahvaltıda kahve soğuktu.")).toContain("breakfast");
    expect(matchIssues("Harika bir konaklamaydı")).toEqual([]);
  });

  it("flags recurring categories with trend versus the previous period", () => {
    const current = [rec({ categoryName: "Noise", roomNumber: "101" }), rec({ categoryName: "Noise", roomNumber: "102" }), rec({ categoryName: "Noise", roomNumber: "101" }), rec({ categoryName: "Other" })];
    const previous = [rec({ categoryName: "Noise" }), rec({ categoryName: "Noise" })];
    const r = detectRecurring(current, previous, cfg);
    expect(r.categories).toHaveLength(1);
    expect(r.categories[0]).toMatchObject({ categoryName: "Noise", count: 3, previousCount: 2, changeRatio: 0.5, rooms: ["101", "102"] });
  });

  it("flags repeat issues in the same room and category", () => {
    const r = detectRecurring(
      [
        rec({ roomNumber: "304", categoryName: "Maintenance", reportedAt: hoursAgo(100), status: "RESOLVED" }),
        rec({ roomNumber: "304", categoryName: "Maintenance", reportedAt: hoursAgo(5), status: "IN_PROGRESS" }),
        rec({ roomNumber: "304", categoryName: "Noise" }),
        rec({ roomNumber: "305", categoryName: "Maintenance" }),
      ],
      [],
      cfg,
    );
    expect(r.rooms).toHaveLength(1);
    expect(r.rooms[0]).toMatchObject({ roomNumber: "304", categoryName: "Maintenance", count: 2, openCount: 1 });
    expect(r.rooms[0].firstReported < r.rooms[0].lastReported).toBe(true);
    expect(repeatRoomKeys(r).has("304::Maintenance")).toBe(true);
  });

  it("flags recurring issue keywords across rooms", () => {
    const r = detectRecurring([rec({ roomNumber: "411", description: "Wi-Fi drops" }), rec({ roomNumber: "607", description: "No internet" }), rec({ roomNumber: "101", description: "Towels missing" })], [], cfg);
    expect(r.issues.map((i) => i.issueId)).toEqual(["wifi"]);
    expect(r.issues[0].rooms).toEqual(["411", "607"]);
  });
});

describe("prioritisation", () => {
  it("scores urgent overdue complaints above fresh low ones and explains why", () => {
    const urgent = rec({ priority: "URGENT", reportedAt: hoursAgo(4), status: "IN_PROGRESS" });
    const low = rec({ priority: "LOW", reportedAt: hoursAgo(1) });
    const a = attentionScore(urgent, TARGETS, new Set(), NOW);
    const b = attentionScore(low, TARGETS, new Set(), NOW);
    expect(a.score).toBe(40 + 45 + 20); // priority + capped time pressure + overdue
    expect(a.reasons).toContain("süresi aşıldı (+20)");
    expect(a.score).toBeGreaterThan(b.score);
  });

  it("adds points for repeat room issues and not-started complaints", () => {
    const c = rec({ priority: "MEDIUM", reportedAt: hoursAgo(0), status: "NEW", roomNumber: "304", categoryName: "Maintenance" });
    const base = attentionScore(c, TARGETS, new Set(), NOW).score;
    expect(attentionScore(c, TARGETS, new Set(["304::Maintenance"]), NOW).score).toBe(base + 10);
    expect(base).toBe(12 + 5);
  });

  it("ranks only open complaints", () => {
    const ranked = rankByAttention([rec({ status: "RESOLVED", priority: "URGENT" }), rec({ priority: "LOW" }), rec({ priority: "HIGH" })], TARGETS, new Set(), NOW);
    expect(ranked).toHaveLength(2);
    expect(ranked[0].complaint.priority).toBe("HIGH");
  });

  it("suggests priority from keywords and category", () => {
    expect(suggestPriority("Bakım / Arıza", "Tavandan su sızıntısı var").priority).toBe("URGENT");
    expect(suggestPriority("Oda Olanakları", "Televizyon bozuk").priority).toBe("HIGH");
    expect(suggestPriority("Oda Temizliği", "Oda biraz dağınıktı").priority).toBe("MEDIUM");
    expect(suggestPriority("Diğer", "Otopark hakkında bilgi istedi").priority).toBe("LOW");
    // English phrasing is still recognised
    expect(suggestPriority("Diğer", "Water leak from the ceiling").priority).toBe("URGENT");
  });
});
