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

      <Card className="p-5 sm:p-6">
        <SectionTitle title="Guest & location" />
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Room number *" htmlFor="roomNumber" error={err.roomNumber} hint="e.g. 304, LOBBY">
            <Input id="roomNumber" name="roomNumber" defaultValue={v.roomNumber} required maxLength={10} aria-invalid={!!err.roomNumber} autoFocus={mode === "create"} />
          </Field>
          <Field label="Guest name" htmlFor="guestName" error={err.guestName} hint="Optional">
            <Input id="guestName" name="guestName" defaultValue={v.guestName} maxLength={100} aria-invalid={!!err.guestName} />
          </Field>
          <Field label="Date & time reported *" htmlFor="reportedAt" error={err.reportedAt}>
            <Input id="reportedAt" name="reportedAt" type="datetime-local" defaultValue={v.reportedAt} required aria-invalid={!!err.reportedAt} />
          </Field>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle title="Complaint" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category *" htmlFor="categoryId" error={err.categoryId}>
            <NativeSelect id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-invalid={!!err.categoryId}>
              <option value="">Select a category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Source *" htmlFor="source" error={err.source}>
            <NativeSelect id="source" name="source" defaultValue={v.source ?? ""} aria-invalid={!!err.source}>
              <option value="">How was it received?</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Description *" htmlFor="description" error={err.description} className="sm:col-span-2" hint={`${description.length}/2000 characters`}>
            <Textarea
              id="description"
              name="description"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              placeholder="What did the guest report? Include specifics (what, where, since when)."
              aria-invalid={!!err.description}
            />
          </Field>
        </div>
      </Card>

      {mode === "create" ? (
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Priority & routing" />
          <div className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Priority *</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PRIORITIES.map((p) => (
                  <label
                    key={p}
                    className={cn(
                      "flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                      priority === p ? (p === "URGENT" ? "border-danger bg-danger-tint text-danger" : "border-navy bg-navy text-white") : "border-line-strong text-ink-soft hover:border-gold",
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
                  <Lightbulb className="mt-px size-3.5 shrink-0 text-gold" />
                  <span>
                    Suggested: <strong className="text-ink-soft">{PRIORITY_LABELS[suggestion.priority as Priority]}</strong> — {suggestion.reason}.{" "}
                    <button type="button" className="font-medium text-gold-strong underline-offset-2 hover:underline" onClick={() => setPriority(suggestion.priority)}>
                      Apply
                    </button>
                  </span>
                </p>
              ) : null}
            </fieldset>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Assign to department" htmlFor="departmentId" error={err.departmentId} hint="The responsible team is notified immediately.">
                <NativeSelect
                  id="departmentId"
                  name="departmentId"
                  value={departmentId}
                  onChange={(e) => {
                    setDepartmentId(e.target.value);
                    setAssigneeId("");
                  }}
                >
                  <option value="">Not assigned yet</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Assign to employee" htmlFor="assigneeId" error={err.assigneeId} hint={departmentId && visibleEmployees.length === 0 ? "No staff accounts in this department." : "Optional"}>
                <NativeSelect id="assigneeId" name="assigneeId" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={visibleEmployees.length === 0}>
                  <option value="">No specific employee</option>
                  {visibleEmployees.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="outline">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <SubmitButton variant="gold" pendingText="Saving…" pending={pending}>
          {mode === "create" ? "Register complaint" : "Save changes"}
        </SubmitButton>
      </div>
    </form>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-gold-strong">{title}</h3>;
}
