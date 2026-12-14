import { describe, expect, it } from "vitest";
import { availableTransitions, isValidTransition, validateTransition } from "@/lib/services/status-workflow";
import { can } from "@/lib/auth/permissions";
import { complaintCreateSchema } from "@/lib/validation/complaint";
import { parseComplaintFilters, activeFilterCount } from "@/lib/validation/filters";
import { targetsSchema, userCreateSchema } from "@/lib/validation/settings";
import { buildComplaintOrderBy, buildComplaintWhere, scopeWhere } from "@/lib/services/complaint-query";
import { csvCell, toCsv } from "@/lib/utils/csv";
import { previousRange, resolveDateRange } from "@/lib/analytics/date-range";
import { formatHours, parseDateInput } from "@/lib/utils/format";
import { TARGETS } from "../helpers";

const supervisor = { id: 1, role: "SUPERVISOR" as const, departmentId: 1 };
const frontOffice = { id: 2, role: "FRONT_OFFICE" as const, departmentId: 1 };
const housekeeping = { id: 3, role: "HOUSEKEEPING" as const, departmentId: 2 };

describe("status workflow", () => {
  it("allows and forbids the right transitions", () => {
    expect(isValidTransition("NEW", "IN_PROGRESS")).toBe(true);
    expect(isValidTransition("NEW", "CLOSED")).toBe(false);
    expect(isValidTransition("IN_PROGRESS", "NEW")).toBe(false);
    expect(isValidTransition("RESOLVED", "CLOSED")).toBe(true);
    expect(isValidTransition("CLOSED", "RESOLVED")).toBe(false);
  });

  it("requires resolution notes to resolve", () => {
    expect(validateTransition({ from: "IN_PROGRESS", to: "RESOLVED", role: "HOUSEKEEPING", resolutionNotes: "" }).ok).toBe(false);
    expect(validateTransition({ from: "IN_PROGRESS", to: "RESOLVED", role: "HOUSEKEEPING", resolutionNotes: "Room re-cleaned" }).ok).toBe(true);
    expect(validateTransition({ from: "NEW", to: "NEW", role: "SUPERVISOR", resolutionNotes: null }).ok).toBe(false);
  });

  it("limits transitions by role", () => {
    expect(availableTransitions("RESOLVED", "HOUSEKEEPING")).toEqual(["IN_PROGRESS"]);
    expect(availableTransitions("RESOLVED", "FRONT_OFFICE")).toEqual(["CLOSED", "IN_PROGRESS"]);
    expect(availableTransitions("CLOSED", "FRONT_OFFICE")).toEqual([]);
    expect(availableTransitions("CLOSED", "SUPERVISOR")).toEqual(["IN_PROGRESS"]);
    expect(validateTransition({ from: "RESOLVED", to: "CLOSED", role: "HOUSEKEEPING", resolutionNotes: "x" }).ok).toBe(false);
  });
});

describe("permissions", () => {
  const hkComplaint = { departmentId: 2, assigneeId: null };
  const foComplaint = { departmentId: 1, assigneeId: null };
  it("supervisor can do everything", () => {
    expect(can.deleteComplaint(supervisor)).toBe(true);
    expect(can.manageSettings(supervisor)).toBe(true);
    expect(can.viewComplaint(supervisor, hkComplaint)).toBe(true);
  });
  it("front office manages complaints but cannot delete or administer", () => {
    expect(can.createComplaint(frontOffice)).toBe(true);
    expect(can.assignComplaint(frontOffice, hkComplaint)).toBe(true);
    expect(can.deleteComplaint(frontOffice)).toBe(false);
    expect(can.manageSettings(frontOffice)).toBe(false);
  });
  it("housekeeping only sees and updates its own department's complaints", () => {
    expect(can.viewComplaint(housekeeping, hkComplaint)).toBe(true);
    expect(can.viewComplaint(housekeeping, foComplaint)).toBe(false);
    expect(can.viewComplaint(housekeeping, { departmentId: 1, assigneeId: 3 })).toBe(true);
    expect(can.updateProgress(housekeeping, hkComplaint)).toBe(true);
    expect(can.editComplaint(housekeeping, hkComplaint)).toBe(false);
    expect(can.createComplaint(housekeeping)).toBe(false);
    expect(can.viewAnalytics(housekeeping)).toBe(false);
  });
});

describe("validation", () => {
  const valid = { roomNumber: "304a", reportedAt: "2026-12-01T10:00", categoryId: "1", description: "Air conditioning not working", source: "PHONE", priority: "HIGH", departmentId: "", assigneeId: "" };
  it("accepts and normalises a valid complaint", () => {
    const r = complaintCreateSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.roomNumber).toBe("304A");
      expect(r.data.departmentId).toBeNull();
      expect(r.data.guestName).toBeNull();
    }
  });
  it("rejects missing, malformed and future values", () => {
    const r = complaintCreateSchema.safeParse({ ...valid, roomNumber: "", description: "short", priority: "CRITICAL", reportedAt: "2099-01-01T00:00", source: "FAX" });
    expect(r.success).toBe(false);
    const fields = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["roomNumber", "description", "priority", "reportedAt", "source"]));
    expect(complaintCreateSchema.safeParse({ ...valid, roomNumber: "3'; DROP" }).success).toBe(false);
  });
  it("validates passwords and resolution-target ordering", () => {
    expect(userCreateSchema.safeParse({ name: "Test", email: "a@b.co", role: "FRONT_OFFICE", password: "short" }).success).toBe(false);
    expect(userCreateSchema.safeParse({ name: "Test", email: "a@b.co", role: "FRONT_OFFICE", password: "longenough1" }).success).toBe(true);
    expect(targetsSchema.safeParse({ URGENT: 2, HIGH: 8, MEDIUM: 24, LOW: 72 }).success).toBe(true);
    expect(targetsSchema.safeParse({ URGENT: 10, HIGH: 8, MEDIUM: 24, LOW: 72 }).success).toBe(false);
  });
});

describe("filter parsing & query building", () => {
  it("parses URL params leniently", () => {
    const f = parseComplaintFilters({ q: " 304 ", status: "NEW,BOGUS,PENDING", priority: "URGENT", category: "3", department: "none", page: "-4", pageSize: "999", sort: "evil", dir: "asc" });
    expect(f).toMatchObject({ q: "304", status: ["NEW", "PENDING"], priority: ["URGENT"], category: 3, department: "none", page: 1, pageSize: 20, sort: "reportedAt", dir: "asc" });
    expect(activeFilterCount(f)).toBe(5);
    expect(activeFilterCount(parseComplaintFilters({}))).toBe(0);
  });
  it("combines all criteria with AND and scopes housekeeping", () => {
    const f = parseComplaintFilters({ q: "12", status: "NEW", from: "2026-12-01", to: "2026-12-10", overdue: "1" });
    const where = buildComplaintWhere(f, housekeeping, TARGETS);
    const and = where.AND as object[];
    expect(and[0]).toEqual(scopeWhere(housekeeping));
    expect(JSON.stringify(and)).toContain('"id":12'); // numeric search also matches the internal id
    expect(and).toHaveLength(5); // scope, search, status, date range, overdue
    expect(scopeWhere(supervisor)).toEqual({});
  });
  it("sorts by severity ranks, not alphabetically", () => {
    expect(buildComplaintOrderBy({ sort: "priority", dir: "desc" })[0]).toEqual({ priorityRank: "desc" });
    expect(buildComplaintOrderBy({ sort: "status", dir: "asc" })[0]).toEqual({ statusRank: "asc" });
  });
});

describe("utilities", () => {
  it("escapes CSV and neutralises formula injection", () => {
    expect(csvCell('He said "hi", then left')).toBe('"He said ""hi"", then left"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a", "b"], [[1, "x\ny"]])).toBe('﻿a,b\r\n1,"x\ny"\r\n');
  });
  it("resolves date ranges", () => {
    const now = new Date("2026-12-14T15:00:00");
    const r = resolveDateRange({ range: "7d" }, now);
    expect(r.from.getDate()).toBe(8);
    expect(r.to.getDate()).toBe(14);
    const c = resolveDateRange({ from: "2026-12-10", to: "2026-12-01" }, now);
    expect(c.preset).toBe("custom");
    expect(c.from < c.to).toBe(true); // swapped when inverted
    const prev = previousRange(r);
    expect(prev.to.getTime()).toBe(r.from.getTime() - 1);
    expect(parseDateInput("2026-02-30")).toBeNull();
    expect(formatHours(26)).toBe("1 g 2 sa");
    expect(formatHours(0.5)).toBe("30 dk");
  });
});
