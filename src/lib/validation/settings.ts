import { z } from "zod";
import { PRIORITIES, ROLES } from "@/lib/constants";

const optionalId = z
  .union([z.literal(""), z.coerce.number().int().positive()])
  .optional()
  .transform((v) => (v === "" || v === undefined ? null : v));

const password = z
  .string()
  .min(8, { message: "Password must be at least 8 characters." })
  .max(100)
  .regex(/[A-Za-z]/, { message: "Password must contain a letter." })
  .regex(/\d/, { message: "Password must contain a digit." });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: "Enter a valid email address." }),
  password: z.string().min(1, { message: "Enter your password." }),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, { message: "Name is required." }).max(80),
  email: z.string().trim().toLowerCase().email({ message: "Enter a valid email address." }),
  role: z.enum(ROLES, { message: "Choose a role." }),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  departmentId: optionalId,
  password,
});

export const userUpdateSchema = z.object({
  id: z.coerce.number().int().positive(),
  name: z.string().trim().min(2, { message: "Name is required." }).max(80),
  email: z.string().trim().toLowerCase().email({ message: "Enter a valid email address." }),
  role: z.enum(ROLES, { message: "Choose a role." }),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  departmentId: optionalId,
  active: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  password: z.union([z.literal(""), password]).optional().transform((v) => v || null),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, { message: "Enter your current password." }),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "Passwords do not match.", path: ["confirmPassword"] });

export const departmentSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, { message: "Name is required." }).max(60),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,6}$/, { message: "Code must be 2–6 letters." }),
  description: z.string().trim().max(200).optional().transform((v) => v || null),
  active: z.preprocess((v) => v === undefined || v === "on" || v === "true" || v === true, z.boolean()),
});

export const categorySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, { message: "Name is required." }).max(60),
  description: z.string().trim().max(200).optional().transform((v) => v || null),
  active: z.preprocess((v) => v === undefined || v === "on" || v === "true" || v === true, z.boolean()),
});

const hours = z.coerce
  .number({ message: "Enter a number of hours." })
  .min(0.25, { message: "Minimum is 0.25 hours (15 minutes)." })
  .max(720, { message: "Maximum is 720 hours (30 days)." });

export const targetsSchema = z
  .object(Object.fromEntries(PRIORITIES.map((p) => [p, hours])) as Record<(typeof PRIORITIES)[number], typeof hours>)
  .refine((t) => t.URGENT <= t.HIGH && t.HIGH <= t.MEDIUM && t.MEDIUM <= t.LOW, {
    message: "Higher priorities must have shorter (or equal) targets: Urgent ≤ High ≤ Medium ≤ Low.",
    path: ["_form"],
  });

export const recurringSchema = z.object({
  windowDays: z.coerce.number().int().min(7).max(365),
  categoryThreshold: z.coerce.number().int().min(2).max(100),
  roomThreshold: z.coerce.number().int().min(2).max(20),
  issueThreshold: z.coerce.number().int().min(2).max(100),
});
