"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormAction } from "@/components/ui/use-form-action";
import { Trash2 } from "lucide-react";
import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, type Status } from "@/lib/constants";
import type { ActionResult } from "@/lib/services/errors";
import { assignAction, deleteComplaintAction, priorityAction, progressNoteAction, resolutionNotesAction, statusAction } from "@/app/actions/complaints";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";

const initial: ActionResult = { ok: true };

function Feedback({ state }: { state: ActionResult }) {
  if (!state.ok) return <Alert tone="error" className="text-xs">{state.error}</Alert>;
  if (state.message) return <Alert tone="success" className="text-xs">{state.message}</Alert>;
  return null;
}

/** Status workflow — offers only transitions that are valid for this role. */
export function StatusPanel({ id, current, transitions, resolutionNotes }: { id: number; current: Status; transitions: Status[]; resolutionNotes: string | null }) {
  const [state, onSubmit, pending] = useFormAction(statusAction.bind(null, id), initial);
  const [next, setNext] = useState<string>(transitions[0] ?? "");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && state.message) {
      formRef.current?.reset();
      setNext(transitions[0] ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const transitionKey = transitions.join(",");
  useEffect(() => setNext(transitionKey.split(",")[0] ?? ""), [transitionKey]);

  if (transitions.length === 0) {
    return <p className="text-xs text-muted">“{STATUS_LABELS[current]}” durumundan rolünüzün yapabileceği başka bir durum değişikliği yok.</p>;
  }
  const needsNotes = next === "RESOLVED";
  const err = state.ok ? {} : (state.fieldErrors ?? {});
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      <Feedback state={state} />
      <Field label="Yeni durum" htmlFor="status">
        <NativeSelect id="status" name="status" value={next} onChange={(e) => setNext(e.target.value)}>
          {transitions.map((s) => (
            <option key={s} value={s}>
              {s === "IN_PROGRESS" && (current === "RESOLVED" || current === "CLOSED") ? "Yeniden aç (İşlemde)" : s === "PENDING" ? "Beklemede — ek işlem gerekiyor" : s === "RESOLVED" ? "Çözüldü — iş tamamlandı" : STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {needsNotes ? (
        <Field label="Çözüm notu *" htmlFor="resolutionNotes" error={err.resolutionNotes} hint="Çözmek için zorunlu: ne yapıldı?">
          <Textarea id="resolutionNotes" name="resolutionNotes" rows={3} defaultValue={resolutionNotes ?? ""} aria-invalid={!!err.resolutionNotes} />
        </Field>
      ) : (
        <Field label="Açıklama" htmlFor="status-note" hint="İsteğe bağlı — geçmişe kaydedilir">
          <Input id="status-note" name="note" maxLength={1000} placeholder={next === "PENDING" ? "örn. yedek parça bekleniyor" : ""} />
        </Field>
      )}
      <SubmitButton size="sm" className="w-full" pendingText="Güncelleniyor…" pending={pending}>
        Durumu güncelle
      </SubmitButton>
    </form>
  );
}

export function PriorityPanel({ id, priority }: { id: number; priority: string }) {
  const [state, onSubmit, pending] = useFormAction(priorityAction.bind(null, id), initial);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Feedback state={state} />
      <div className="flex gap-2">
        <NativeSelect name="priority" defaultValue={priority} aria-label="Öncelik" key={priority}>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </NativeSelect>
        <SubmitButton size="sm" variant="outline" className="h-9" pending={pending}>
          Kaydet
        </SubmitButton>
      </div>
    </form>
  );
}

type Option = { id: number; name: string };
export function AssignmentPanel({ id, departmentId, assigneeId, departments, employees }: { id: number; departmentId: number | null; assigneeId: number | null; departments: Option[]; employees: (Option & { departmentId: number | null })[] }) {
  const [state, onSubmit, pending] = useFormAction(assignAction.bind(null, id), initial);
  const [dept, setDept] = useState(departmentId ? String(departmentId) : "");
  const [assignee, setAssignee] = useState(assigneeId ? String(assigneeId) : "");
  useEffect(() => {
    setDept(departmentId ? String(departmentId) : "");
    setAssignee(assigneeId ? String(assigneeId) : "");
  }, [departmentId, assigneeId]);
  const list = dept ? employees.filter((e) => String(e.departmentId) === dept) : employees;
  const err = state.ok ? {} : (state.fieldErrors ?? {});
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Feedback state={state} />
      <Field label="Departman" htmlFor="departmentId" error={err.departmentId}>
        <NativeSelect
          id="departmentId"
          name="departmentId"
          value={dept}
          onChange={(e) => {
            setDept(e.target.value);
            setAssignee("");
          }}
        >
          <option value="">Atanmamış</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Personel" htmlFor="assigneeId" error={err.assigneeId}>
        <NativeSelect id="assigneeId" name="assigneeId" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">Belirli bir personel yok</option>
          {list.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <SubmitButton size="sm" variant="outline" className="w-full" pendingText="Kaydediliyor…" pending={pending}>
        Atamayı kaydet
      </SubmitButton>
    </form>
  );
}

export function ResolutionNotesPanel({ id, notes }: { id: number; notes: string | null }) {
  const [state, action] = useActionState(resolutionNotesAction.bind(null, id), initial);
  const err = state.ok ? {} : (state.fieldErrors ?? {});
  return (
    <form action={action} className="space-y-3">
      <Feedback state={state} />
      <Field label="Çözüm notu" htmlFor="rn" error={err.resolutionNotes}>
        <Textarea id="rn" name="resolutionNotes" rows={3} defaultValue={notes ?? ""} key={notes ?? ""} placeholder="Yapılan işlemler, değişen parçalar, misafirin tepkisi…" />
      </Field>
      <SubmitButton size="sm" variant="outline" className="w-full" pendingText="Kaydediliyor…">
        Notu kaydet
      </SubmitButton>
    </form>
  );
}

export function ProgressNotePanel({ id }: { id: number }) {
  const [state, action] = useActionState(progressNoteAction.bind(null, id), initial);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && state.message) ref.current?.reset();
  }, [state]);
  const err = state.ok ? {} : (state.fieldErrors ?? {});
  return (
    <form ref={ref} action={action} className="space-y-2">
      <Feedback state={state} />
      <Textarea name="note" rows={2} placeholder="İç not ekleyin…" aria-label="İlerleme notu" aria-invalid={!!err.note} maxLength={1000} />
      <div className="flex justify-end">
        <SubmitButton size="sm" variant="outline" pendingText="Ekleniyor…">
          Not ekle
        </SubmitButton>
      </div>
    </form>
  );
}

export function DeleteComplaintButton({ id, code }: { id: number; code: string }) {
  const [state, action] = useActionState(deleteComplaintAction.bind(null, id), initial);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-danger hover:bg-danger-tint">
          <Trash2 /> Sil
        </Button>
      </DialogTrigger>
      <DialogContent title={`${code} silinsin mi?`} description="Şikâyet kalıcı olarak silinir. Geçmiş kayıtları denetim izinde saklanır; bildirimler kalır ancak bağlantıları kaldırılır.">
        <form action={action} className="space-y-4">
          <Feedback state={state} />
          <Field label="Neden (isteğe bağlı)" htmlFor="reason">
            <Input id="reason" name="reason" placeholder="örn. mükerrer kayıt" maxLength={500} />
          </Field>
          <Field label="Onaylamak için SİL yazın" htmlFor="confirm">
            <Input id="confirm" name="confirm" autoComplete="off" required />
          </Field>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Vazgeç
              </Button>
            </DialogClose>
            <SubmitButton variant="danger" pendingText="Siliniyor…">
              Şikâyeti sil
            </SubmitButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
