import { z } from "zod";
import { PRIORITIES, SOURCES, STATUSES } from "@/lib/constants";

const optionalId = z
  .union([z.literal(""), z.coerce.number().int().positive()])
  .optional()
  .transform((v) => (v === "" || v === undefined ? null : v));

const reportedAt = z
  .string({ message: "Tarih ve saat zorunludur." })
  .min(1, { message: "Tarih ve saat zorunludur." })
  .transform((v, ctx) => {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Geçerli bir tarih ve saat girin." });
      return z.NEVER;
    }
    return d;
  })
  .refine((d) => d.getTime() <= Date.now() + 5 * 60_000, { message: "Şikâyet zamanı gelecekte olamaz." })
  .refine((d) => d.getFullYear() >= 2000, { message: "Gerçekçi bir tarih girin." });

const complaintDetails = {
  guestName: z
    .string()
    .trim()
    .max(100, { message: "Misafir adı en fazla 100 karakter olabilir." })
    .optional()
    .transform((v) => (v ? v : null)),
  roomNumber: z
    .string({ message: "Oda numarası zorunludur." })
    .trim()
    .min(1, { message: "Oda numarası zorunludur." })
    .max(10, { message: "Oda numarası en fazla 10 karakter olabilir." })
    .regex(/^[A-Za-z0-9-]+$/, { message: "Yalnızca harf, rakam veya '-' kullanın (örn. 304, 12A, LOBI)." })
    .transform((v) => v.toUpperCase()),
  reportedAt,
  categoryId: z.coerce.number({ message: "Bir kategori seçin." }).int().positive({ message: "Bir kategori seçin." }),
  description: z
    .string({ message: "Açıklama zorunludur." })
    .trim()
    .min(10, { message: "Şikâyeti en az 10 karakterle açıklayın." })
    .max(2000, { message: "Açıklama en fazla 2000 karakter olabilir." }),
  source: z.enum(SOURCES, { message: "Şikâyetin nasıl iletildiğini seçin." }),
};

export const complaintCreateSchema = z.object({
  ...complaintDetails,
  priority: z.enum(PRIORITIES, { message: "Bir öncelik seçin." }),
  departmentId: optionalId,
  assigneeId: optionalId,
});
export type ComplaintCreateInput = z.infer<typeof complaintCreateSchema>;

export const complaintUpdateSchema = z.object(complaintDetails);
export type ComplaintUpdateInput = z.infer<typeof complaintUpdateSchema>;

export const assignmentSchema = z.object({ departmentId: optionalId, assigneeId: optionalId });
export const prioritySchema = z.object({ priority: z.enum(PRIORITIES, { message: "Geçerli bir öncelik seçin." }) });

export const statusUpdateSchema = z.object({
  status: z.enum(STATUSES, { message: "Geçerli bir durum seçin." }),
  resolutionNotes: z
    .string()
    .trim()
    .max(2000, { message: "Çözüm notu en fazla 2000 karakter olabilir." })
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
  note: z.string().trim().min(2, { message: "Önce bir not yazın." }).max(1000, { message: "Not en fazla 1000 karakter olabilir." }),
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
