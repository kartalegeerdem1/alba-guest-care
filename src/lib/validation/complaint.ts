import { z } from "zod";
import { PRIORITIES, SOURCES, STATUSES } from "@/lib/constants";

const optionalId = z
  .union([z.literal(""), z.coerce.number().int().positive()])
  .optional()
  .transform((v) => (v === "" || v === undefined ? null : v));

const reportedAt = z
  .string({ message: "Date and time are required." })
  .min(1, { message: "Date and time are required." })
  .transform((v, ctx) => {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
      return z.NEVER;
    }
    return d;
  })
  .refine((d) => d.getTime() <= Date.now() + 5 * 60_000, { message: "The complaint time cannot be in the future." })
  .refine((d) => d.getFullYear() >= 2000, { message: "Enter a realistic date." });

const complaintDetails = {
  guestName: z
    .string()
    .trim()
    .max(100, { message: "Guest name must be 100 characters or fewer." })
    .optional()
    .transform((v) => (v ? v : null)),
  roomNumber: z
    .string({ message: "Room number is required." })
    .trim()
    .min(1, { message: "Room number is required." })
    .max(10, { message: "Room number must be 10 characters or fewer." })
    .regex(/^[A-Za-z0-9-]+$/, { message: "Use letters, digits or '-' only (e.g. 304, 12A, LOBBY)." })
    .transform((v) => v.toUpperCase()),
  reportedAt,
  categoryId: z.coerce.number({ message: "Choose a category." }).int().positive({ message: "Choose a category." }),
  description: z
    .string({ message: "Description is required." })
    .trim()
    .min(10, { message: "Describe the complaint in at least 10 characters." })
    .max(2000, { message: "Description must be 2000 characters or fewer." }),
  source: z.enum(SOURCES, { message: "Choose how the complaint was received." }),
};

export const complaintCreateSchema = z.object({
  ...complaintDetails,
  priority: z.enum(PRIORITIES, { message: "Choose a priority." }),
  departmentId: optionalId,
  assigneeId: optionalId,
});
export type ComplaintCreateInput = z.infer<typeof complaintCreateSchema>;

export const complaintUpdateSchema = z.object(complaintDetails);
export type ComplaintUpdateInput = z.infer<typeof complaintUpdateSchema>;

export const assignmentSchema = z.object({ departmentId: optionalId, assigneeId: optionalId });
export const prioritySchema = z.object({ priority: z.enum(PRIORITIES, { message: "Choose a valid priority." }) });

export const statusUpdateSchema = z.object({
  status: z.enum(STATUSES, { message: "Choose a valid status." }),
  resolutionNotes: z
    .string()
    .trim()
    .max(2000, { message: "Resolution notes must be 2000 characters or fewer." })
    .optional()
    .transform((v) => (v ? v : null)),
  note: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v ? v : null)),
});

export const noteSchema = z.object({
  note: z.string().trim().min(2, { message: "Write a note first." }).max(1000, { message: "Notes must be 1000 characters or fewer." }),
});

/** Flatten Zod issues into { field: firstMessage } for form display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
