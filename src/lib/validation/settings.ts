import { z } from "zod";
import { PRIORITIES, ROLES } from "@/lib/constants";

const optionalId = z
  .union([z.literal(""), z.coerce.number().int().positive()])
  .optional()
  .transform((v) => (v === "" || v === undefined ? null : v));

const password = z
  .string()
  .min(8, { message: "Şifre en az 8 karakter olmalıdır." })
  .max(100)
  .regex(/[A-Za-z]/, { message: "Şifre en az bir harf içermelidir." })
  .regex(/\d/, { message: "Şifre en az bir rakam içermelidir." });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: "Geçerli bir e-posta adresi girin." }),
  password: z.string().min(1, { message: "Şifrenizi girin." }),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, { message: "Ad zorunludur." }).max(80),
  email: z.string().trim().toLowerCase().email({ message: "Geçerli bir e-posta adresi girin." }),
  role: z.enum(ROLES, { message: "Bir rol seçin." }),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  departmentId: optionalId,
  password,
});

export const userUpdateSchema = z.object({
  id: z.coerce.number().int().positive(),
  name: z.string().trim().min(2, { message: "Ad zorunludur." }).max(80),
  email: z.string().trim().toLowerCase().email({ message: "Geçerli bir e-posta adresi girin." }),
  role: z.enum(ROLES, { message: "Bir rol seçin." }),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  departmentId: optionalId,
  active: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  password: z.union([z.literal(""), password]).optional().transform((v) => v || null),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, { message: "Mevcut şifrenizi girin." }),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "Şifreler eşleşmiyor.", path: ["confirmPassword"] });

export const departmentSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, { message: "Ad zorunludur." }).max(60),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,6}$/, { message: "Kod 2–6 büyük harften oluşmalıdır." }),
  description: z.string().trim().max(200).optional().transform((v) => v || null),
  active: z.preprocess((v) => v === undefined || v === "on" || v === "true" || v === true, z.boolean()),
});

export const categorySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, { message: "Ad zorunludur." }).max(60),
  description: z.string().trim().max(200).optional().transform((v) => v || null),
  active: z.preprocess((v) => v === undefined || v === "on" || v === "true" || v === true, z.boolean()),
});

const hours = z.coerce
  .number({ message: "Saat cinsinden bir sayı girin." })
  .min(0.25, { message: "En az 0,25 saat (15 dakika) olmalıdır." })
  .max(720, { message: "En fazla 720 saat (30 gün) olabilir." });

export const targetsSchema = z
  .object(Object.fromEntries(PRIORITIES.map((p) => [p, hours])) as Record<(typeof PRIORITIES)[number], typeof hours>)
  .refine((t) => t.URGENT <= t.HIGH && t.HIGH <= t.MEDIUM && t.MEDIUM <= t.LOW, {
    message: "Yüksek öncelikler daha kısa (veya eşit) hedefe sahip olmalı: Acil ≤ Yüksek ≤ Orta ≤ Düşük.",
    path: ["_form"],
  });

export const recurringSchema = z.object({
  windowDays: z.coerce.number().int().min(7).max(365),
  categoryThreshold: z.coerce.number().int().min(2).max(100),
  roomThreshold: z.coerce.number().int().min(2).max(20),
  issueThreshold: z.coerce.number().int().min(2).max(100),
});
