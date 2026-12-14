"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormAction } from "@/components/ui/use-form-action";
import { Lightbulb } from "lucide-react";
import { PRIORITIES, PRIORITY_LABELS, SOURCES, SOURCE_LABELS, type Priority } from "@/lib/constants";
import { suggestPriority } from "@/lib/analytics/prioritisation";
import type { FormState } from "@/app/actions/complaints";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Option = { id: number; name: string };
type Employee = Option & { departmentId: number | null };

export type ComplaintFormDefaults = {
  guestName?: string;
  roomNumber?: string;
  reportedAt: string; // yyyy-MM-ddTHH:mm
  categoryId?: string;
  description?: string;
  source?: string;
  priority?: string;
  departmentId?: string;
  assigneeId?: string;
};

export function ComplaintForm({
  mode,
  action,
  defaults,
  categories,
  departments,
  employees,
  cancelHref,
}: {
  mode: "create" | "edit";
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults: ComplaintFormDefaults;
  categories: Option[];
  departments: Option[];
  employees: Employee[];
  cancelHref: string;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(action, { ok: true });
  const v = { ...defaults, ...(state.values ?? {}) } as ComplaintFormDefaults;
  const err = state.ok ? {} : (state.fieldErrors ?? {});

  const [categoryId, setCategoryId] = useState(v.categoryId ?? "");
  const [description, setDescription] = useState(v.description ?? "");
  const [priority, setPriority] = useState<string>(v.priority ?? "MEDIUM");
  const [departmentId, setDepartmentId] = useState(v.departmentId ?? "");
  const [assigneeId, setAssigneeId] = useState(v.assigneeId ?? "");

  const categoryName = categories.find((c) => String(c.id) === categoryId)?.name ?? "";
  const suggestion = useMemo(() => (description.trim().length >= 10 ? suggestPriority(categoryName, description) : null), [categoryName, description]);
  const visibleEmployees = departmentId ? employees.filter((e) => String(e.departmentId) === departmentId) : employees;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {!state.ok ? <Alert tone="error">{state.error}</Alert> : null}

      <Card className="divide-y divide-line">
        <div className="p-5 sm:p-6">
          <SectionTitle title="Misafir ve konum" />
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Oda numarası *" htmlFor="roomNumber" error={err.roomNumber} hint="örn. 304, LOBI">
              <Input id="roomNumber" name="roomNumber" defaultValue={v.roomNumber} required maxLength={10} aria-invalid={!!err.roomNumber} autoFocus={mode === "create"} />
            </Field>
            <Field label="Misafir adı" htmlFor="guestName" error={err.guestName} hint="İsteğe bağlı">
              <Input id="guestName" name="guestName" defaultValue={v.guestName} maxLength={100} aria-invalid={!!err.guestName} />
            </Field>
            <Field label="Bildirim tarihi ve saati *" htmlFor="reportedAt" error={err.reportedAt}>
              <Input id="reportedAt" name="reportedAt" type="datetime-local" defaultValue={v.reportedAt} required aria-invalid={!!err.reportedAt} />
            </Field>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <SectionTitle title="Şikâyet" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Kategori *" htmlFor="categoryId" error={err.categoryId}>
              <NativeSelect id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-invalid={!!err.categoryId}>
                <option value="">Kategori seçin…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Kaynak *" htmlFor="source" error={err.source}>
              <NativeSelect id="source" name="source" defaultValue={v.source ?? ""} aria-invalid={!!err.source}>
                <option value="">Nasıl iletildi?</option>
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Açıklama *" htmlFor="description" error={err.description} className="sm:col-span-2" hint={`${description.length}/2000 karakter`}>
              <Textarea
                id="description"
                name="description"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={2000}
                placeholder="Misafir neyi bildirdi? Ayrıntı ekleyin (ne, nerede, ne zamandan beri)."
                aria-invalid={!!err.description}
              />
            </Field>
          </div>
        </div>

        {mode === "create" ? (
          <div className="p-5 sm:p-6">
            <SectionTitle title="Öncelik ve yönlendirme" />
            <div className="space-y-5">
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-ink-soft">Öncelik *</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PRIORITIES.map((p) => (
                    <label
                      key={p}
                      className={cn(
                        "flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                        priority === p
                          ? p === "URGENT"
                            ? "border-danger bg-danger-tint text-danger"
                            : "border-primary bg-primary text-white"
                          : "border-line-strong text-ink-soft hover:border-accent",
                      )}
                    >
                      <input type="radio" name="priority" value={p} checked={priority === p} onChange={() => setPriority(p)} className="sr-only" />
                      {PRIORITY_LABELS[p]}
                    </label>
                  ))}
                </div>
                {err.priority ? <p className="mt-1 text-xs text-danger">{err.priority}</p> : null}
                {suggestion && suggestion.priority !== priority ? (
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
                    <Lightbulb className="mt-px size-3.5 shrink-0 text-accent" />
                    <span>
                      Önerilen: <strong className="text-ink-soft">{PRIORITY_LABELS[suggestion.priority as Priority]}</strong> — {suggestion.reason}.{" "}
                      <button type="button" className="font-medium text-accent-strong underline-offset-2 hover:underline" onClick={() => setPriority(suggestion.priority)}>
                        Uygula
                      </button>
                    </span>
                  </p>
                ) : null}
              </fieldset>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Departmana ata" htmlFor="departmentId" error={err.departmentId} hint="Sorumlu ekip hemen bilgilendirilir.">
                  <NativeSelect
                    id="departmentId"
                    name="departmentId"
                    value={departmentId}
                    onChange={(e) => {
                      setDepartmentId(e.target.value);
                      setAssigneeId("");
                    }}
                  >
                    <option value="">Henüz atanmadı</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Personele ata" htmlFor="assigneeId" error={err.assigneeId} hint={departmentId && visibleEmployees.length === 0 ? "Bu departmanda personel hesabı yok." : "İsteğe bağlı"}>
                  <NativeSelect id="assigneeId" name="assigneeId" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={visibleEmployees.length === 0}>
                    <option value="">Belirli bir personel yok</option>
                    {visibleEmployees.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
            </div>
          </div>
        ) : null}
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="outline">
          <Link href={cancelHref}>Vazgeç</Link>
        </Button>
        <SubmitButton variant="accent" pendingText="Kaydediliyor…" pending={pending}>
          {mode === "create" ? "Şikâyeti kaydet" : "Değişiklikleri kaydet"}
        </SubmitButton>
      </div>
    </form>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h3 className="mb-4 text-sm font-semibold text-ink">{title}</h3>;
}
