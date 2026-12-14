/**
 * Complaint list query parameters. Every value from the URL is untrusted, so
 * it is parsed leniently: invalid values are dropped instead of erroring.
 */
import { z } from "zod";
import { PAGE_SIZES, PRIORITIES, STATUSES } from "@/lib/constants";

export const SORT_FIELDS = ["reportedAt", "priority", "status", "updatedAt", "room"] as const;
export type SortField = (typeof SORT_FIELDS)[number];

const csvList = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => {
      const raw = (Array.isArray(v) ? v : (v ?? "").split(",")).map((s) => s.trim()).filter(Boolean);
      return raw.filter((s): s is T[number] => (values as readonly string[]).includes(s));
    });

const idParam = z
  .string()
  .optional()
  .transform((v) => {
    if (v === "none") return "none" as const;
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? n : undefined;
  });

const dateParam = z
  .string()
  .optional()
  .transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined));

export const complaintFilterSchema = z.object({
  q: z
    .string()
    .optional()
    .transform((v) => v?.trim().slice(0, 100) || undefined),
  status: csvList(STATUSES),
  priority: csvList(PRIORITIES),
  category: idParam,
  department: idParam,
  assignee: idParam,
  from: dateParam,
  to: dateParam,
  overdue: z
    .string()
    .optional()
    .transform((v) => v === "1" || v === "true"),
  sort: z
    .string()
    .optional()
    .transform((v) => ((SORT_FIELDS as readonly string[]).includes(v ?? "") ? (v as SortField) : "reportedAt")),
  dir: z
    .string()
    .optional()
    .transform((v) => (v === "asc" ? "asc" : "desc") as "asc" | "desc"),
  page: z
    .string()
    .optional()
    .transform((v) => Math.max(1, Math.floor(Number(v)) || 1)),
  pageSize: z
    .string()
    .optional()
    .transform((v) => ((PAGE_SIZES as readonly number[]).includes(Number(v)) ? Number(v) : 20)),
});
export type ComplaintFilters = z.infer<typeof complaintFilterSchema>;

/** Normalise Next.js searchParams (string | string[] | undefined) and parse. */
export function parseComplaintFilters(params: Record<string, string | string[] | undefined>): ComplaintFilters {
  const flat: Record<string, string | string[] | undefined> = {};
  for (const [k, v] of Object.entries(params)) {
    flat[k] = k === "status" || k === "priority" ? v : Array.isArray(v) ? v[0] : v;
  }
  return complaintFilterSchema.parse(flat);
}

/** Number of active (non-default) filters — drives the "Clear filters" UI. */
export function activeFilterCount(f: ComplaintFilters): number {
  return [f.q, f.status.length, f.priority.length, f.category, f.department, f.assignee, f.from, f.to, f.overdue].filter(Boolean).length;
}
