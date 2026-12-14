"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PRIORITIES, PRIORITY_LABELS, ROLES, ROLE_LABELS } from "@/lib/constants";
import type { ActionResult } from "@/lib/services/errors";
import {
  changePasswordAction,
  createUserAction,
  deleteCategoryAction,
  deleteDepartmentAction,
  saveCategoryAction,
  saveDepartmentAction,
  saveRecurringAction,
  saveTargetsAction,
  updateUserAction,
} from "@/app/actions/settings";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
const initial: ActionResult = { ok: true };

function Feedback({ state }: { state: ActionResult }) {
  if (!state.ok) return <Alert tone="error">{state.error}</Alert>;
  if (state.message) return <Alert tone="success">{state.message}</Alert>;
  return null;
}
const errs = (s: ActionResult) => (s.ok ? {} : (s.fieldErrors ?? {}));

/** Dialog containing a form; closes itself after a successful save. */
function FormDialog({ trigger, title, description, action, children }: { trigger: React.ReactNode; title: string; description?: string; action: Action; children: (e: Record<string, string>) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, initial);
  const last = useRef(state);
  useEffect(() => {
    if (state !== last.current && state.ok && state.message) setOpen(false);
    last.current = state;
  }, [state]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description}>
        <form action={formAction} className="space-y-4" noValidate>
          {!state.ok ? <Alert tone="error">{state.error}</Alert> : null}
          {children(errs(state))}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <SubmitButton pendingText="Kaydediliyor…">Kaydet</SubmitButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Dept = { id: number; name: string };
type UserRow = { id: number; name: string; email: string; role: string; jobTitle: string | null; departmentId: number | null; active: boolean };

function UserFields({ e, user, departments, isNew }: { e: Record<string, string>; user?: UserRow; departments: Dept[]; isNew: boolean }) {
  return (
    <>
      {user ? <input type="hidden" name="id" value={user.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ad soyad" htmlFor="u-name" error={e.name}>
          <Input id="u-name" name="name" defaultValue={user?.name} />
        </Field>
        <Field label="E-posta" htmlFor="u-email" error={e.email}>
          <Input id="u-email" name="email" type="email" defaultValue={user?.email} />
        </Field>
        <Field label="Rol" htmlFor="u-role" error={e.role}>
          <NativeSelect id="u-role" name="role" defaultValue={user?.role ?? "FRONT_OFFICE"}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Departman" htmlFor="u-dept" error={e.departmentId}>
          <NativeSelect id="u-dept" name="departmentId" defaultValue={user?.departmentId ?? ""}>
            <option value="">Yok</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Unvan" htmlFor="u-title" error={e.jobTitle}>
          <Input id="u-title" name="jobTitle" defaultValue={user?.jobTitle ?? ""} />
        </Field>
        <Field label={isNew ? "Şifre" : "Yeni şifre"} htmlFor="u-pw" error={e.password} hint={isNew ? "En az 8 karakter; en az bir harf ve bir rakam." : "Mevcut şifreyi korumak için boş bırakın."}>
          <Input id="u-pw" name="password" type="password" autoComplete="new-password" />
        </Field>
      </div>
      {!isNew ? (
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" name="active" defaultChecked={user?.active} className="accent-[var(--color-primary)]" /> Hesap aktif (pasif kullanıcılar giriş yapamaz)
        </label>
      ) : null}
    </>
  );
}

export function AddUserButton({ departments }: { departments: Dept[] }) {
  return (
    <FormDialog trigger={<Button variant="accent" size="sm"><Plus /> Personel ekle</Button>} title="Personel ekle" description="Yeni bir personel hesabı oluşturun." action={createUserAction}>
      {(e) => <UserFields e={e} departments={departments} isNew />}
    </FormDialog>
  );
}

export function EditUserButton({ user, departments }: { user: UserRow; departments: Dept[] }) {
  return (
    <FormDialog trigger={<Button variant="ghost" size="sm" aria-label={`${user.name} düzenle`}><Pencil /> Düzenle</Button>} title={`${user.name} düzenle`} action={updateUserAction}>
      {(e) => <UserFields e={e} user={user} departments={departments} isNew={false} />}
    </FormDialog>
  );
}

type DeptRow = { id: number; name: string; code: string; description: string | null; active: boolean };
export function DepartmentDialog({ dept }: { dept?: DeptRow }) {
  return (
    <FormDialog
      trigger={dept ? <Button variant="ghost" size="sm" aria-label={`${dept.name} düzenle`}><Pencil /> Düzenle</Button> : <Button variant="accent" size="sm"><Plus /> Departman ekle</Button>}
      title={dept ? `${dept.name} düzenle` : "Departman ekle"}
      action={saveDepartmentAction}
    >
      {(e) => (
        <>
          {dept ? <input type="hidden" name="id" value={dept.id} /> : null}
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field label="Ad" htmlFor="d-name" error={e.name}>
              <Input id="d-name" name="name" defaultValue={dept?.name} />
            </Field>
            <Field label="Kod" htmlFor="d-code" error={e.code}>
              <Input id="d-code" name="code" defaultValue={dept?.code} maxLength={6} />
            </Field>
          </div>
          <Field label="Açıklama" htmlFor="d-desc" error={e.description}>
            <Input id="d-desc" name="description" defaultValue={dept?.description ?? ""} />
          </Field>
          <input type="hidden" name="active" value="false" />
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="active" value="true" defaultChecked={dept?.active ?? true} className="accent-[var(--color-primary)]" /> Aktif (şikâyet atanabilir)
          </label>
        </>
      )}
    </FormDialog>
  );
}

type CatRow = { id: number; name: string; description: string | null; active: boolean };
export function CategoryDialog({ cat }: { cat?: CatRow }) {
  return (
    <FormDialog
      trigger={cat ? <Button variant="ghost" size="sm" aria-label={`${cat.name} düzenle`}><Pencil /> Düzenle</Button> : <Button variant="accent" size="sm"><Plus /> Kategori ekle</Button>}
      title={cat ? `${cat.name} düzenle` : "Kategori ekle"}
      action={saveCategoryAction}
    >
      {(e) => (
        <>
          {cat ? <input type="hidden" name="id" value={cat.id} /> : null}
          <Field label="Ad" htmlFor="c-name" error={e.name}>
            <Input id="c-name" name="name" defaultValue={cat?.name} />
          </Field>
          <Field label="Açıklama" htmlFor="c-desc" error={e.description}>
            <Input id="c-desc" name="description" defaultValue={cat?.description ?? ""} />
          </Field>
          <input type="hidden" name="active" value="false" />
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="active" value="true" defaultChecked={cat?.active ?? true} className="accent-[var(--color-primary)]" /> Aktif (yeni şikâyetlerde seçilebilir)
          </label>
        </>
      )}
    </FormDialog>
  );
}

export function DeleteRowButton({ id, kind, name }: { id: number; kind: "department" | "category"; name: string }) {
  const [state, action] = useActionState(kind === "department" ? deleteDepartmentAction : deleteCategoryAction, initial);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`${kind === "department" ? "Departman" : "Kategori"} "${name}" silinsin mi? Bu işlem geri alınamaz.`)) e.preventDefault();
      }}
      className="inline-flex flex-col items-end"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" size="sm" className="text-danger" aria-label={`${name} sil`}>
        <Trash2 />
      </Button>
      {!state.ok ? <p className="max-w-64 text-right text-xs text-danger" role="alert">{state.error}</p> : null}
    </form>
  );
}

export function TargetsForm({ targets }: { targets: Record<string, number> }) {
  const [state, action] = useActionState(saveTargetsAction, initial);
  const e = errs(state);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Feedback state={state} />
      <div className="grid gap-4 sm:grid-cols-4">
        {PRIORITIES.map((p) => (
          <Field key={p} label={`${PRIORITY_LABELS[p]} (saat)`} htmlFor={`t-${p}`} error={e[p]}>
            <Input id={`t-${p}`} name={p} type="number" step="0.25" min="0.25" max="720" defaultValue={targets[p]} />
          </Field>
        ))}
      </div>
      <div className="flex justify-end">
        <SubmitButton pendingText="Kaydediliyor…">Hedefleri kaydet</SubmitButton>
      </div>
    </form>
  );
}

export function RecurringForm({ cfg }: { cfg: { windowDays: number; categoryThreshold: number; roomThreshold: number; issueThreshold: number } }) {
  const [state, action] = useActionState(saveRecurringAction, initial);
  const e = errs(state);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Feedback state={state} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Analiz penceresi (gün)" htmlFor="r-w" error={e.windowDays}>
          <Input id="r-w" name="windowDays" type="number" min={7} max={365} defaultValue={cfg.windowDays} />
        </Field>
        <Field label="Kategori eşiği" htmlFor="r-c" error={e.categoryThreshold}>
          <Input id="r-c" name="categoryThreshold" type="number" min={2} max={100} defaultValue={cfg.categoryThreshold} />
        </Field>
        <Field label="Aynı oda eşiği" htmlFor="r-r" error={e.roomThreshold}>
          <Input id="r-r" name="roomThreshold" type="number" min={2} max={20} defaultValue={cfg.roomThreshold} />
        </Field>
        <Field label="Anahtar kelime eşiği" htmlFor="r-i" error={e.issueThreshold}>
          <Input id="r-i" name="issueThreshold" type="number" min={2} max={100} defaultValue={cfg.issueThreshold} />
        </Field>
      </div>
      <div className="flex justify-end">
        <SubmitButton pendingText="Kaydediliyor…">Eşikleri kaydet</SubmitButton>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, initial);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && state.message) ref.current?.reset();
  }, [state]);
  const e = errs(state);
  return (
    <form ref={ref} action={action} className="max-w-md space-y-4" noValidate>
      <Feedback state={state} />
      <Field label="Mevcut şifre" htmlFor="p-cur" error={e.currentPassword}>
        <Input id="p-cur" name="currentPassword" type="password" autoComplete="current-password" />
      </Field>
      <Field label="Yeni şifre" htmlFor="p-new" error={e.newPassword} hint="En az 8 karakter; en az bir harf ve bir rakam.">
        <Input id="p-new" name="newPassword" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Yeni şifre (tekrar)" htmlFor="p-conf" error={e.confirmPassword}>
        <Input id="p-conf" name="confirmPassword" type="password" autoComplete="new-password" />
      </Field>
      <SubmitButton pendingText="Kaydediliyor…">Şifreyi değiştir</SubmitButton>
    </form>
  );
}
