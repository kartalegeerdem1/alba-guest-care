"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRIORITIES, PRIORITY_LABELS, STATUSES, STATUS_LABELS } from "@/lib/constants";
import { Input, NativeSelect, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Option = { id: number; name: string };

export function ComplaintFilterBar({
  categories,
  departments,
  employees,
  activeCount,
  showDepartment = true,
}: {
  categories: Option[];
  departments: Option[];
  employees: Option[];
  activeCount: number;
  showDepartment?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [expanded, setExpanded] = useState(activeCount > 0);

  useEffect(() => setQ(params.get("q") ?? ""), [params]);

  /** Apply changes to the URL; any filter change resets to page 1. */
  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (!("page" in changes)) next.delete("page");
    startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  function toggleList(key: "status" | "priority", value: string) {
    const current = (params.get(key) ?? "").split(",").filter(Boolean);
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    update({ [key]: next.join(",") || null });
  }

  const selected = (key: string) => (params.get(key) ?? "").split(",").filter(Boolean);

  return (
    <div className="rounded-xl border border-line bg-surface shadow-card">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: q.trim() || null });
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Şikâyet no, misafir adı, oda numarası veya açıklamada ara…"
            className="pl-9 pr-20"
            aria-label="Şikâyet ara"
          />
          <Button type="submit" size="sm" variant="ghost" className="absolute right-1 top-1/2 -translate-y-1/2">
            Ara
          </Button>
        </form>
        <div className="flex items-center gap-2">
          {pending ? <Loader2 className="size-4 animate-spin text-muted" aria-label="Yükleniyor" /> : null}
          <Button variant="outline" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
            <SlidersHorizontal /> Filtreler
            {activeCount > 0 ? <span className="rounded-full bg-primary px-1.5 text-[0.65rem] font-semibold text-white">{activeCount}</span> : null}
          </Button>
          {activeCount > 0 ? (
            <Button variant="ghost" onClick={() => startTransition(() => router.push(pathname))}>
              <X /> Temizle
            </Button>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div className="space-y-4 border-t border-line px-4 py-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <ChipGroup label="Durum" values={STATUSES} labels={STATUS_LABELS} selected={selected("status")} onToggle={(v) => toggleList("status", v)} />
            <ChipGroup label="Öncelik" values={PRIORITIES} labels={PRIORITY_LABELS} selected={selected("priority")} onToggle={(v) => toggleList("priority", v)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <FilterSelect label="Kategori" value={params.get("category") ?? ""} onChange={(v) => update({ category: v })} options={categories} />
            {showDepartment ? (
              <FilterSelect label="Departman" value={params.get("department") ?? ""} onChange={(v) => update({ department: v })} options={departments} noneLabel="Atanmamış" />
            ) : null}
            <FilterSelect label="Personel" value={params.get("assignee") ?? ""} onChange={(v) => update({ assignee: v })} options={employees} noneLabel="Atanmamış" />
            <div className="space-y-1.5">
              <Label htmlFor="f-from">Başlangıç</Label>
              <Input id="f-from" type="date" value={params.get("from") ?? ""} max={params.get("to") ?? undefined} onChange={(e) => update({ from: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-to">Bitiş</Label>
              <Input id="f-to" type="date" value={params.get("to") ?? ""} min={params.get("from") ?? undefined} onChange={(e) => update({ to: e.target.value })} />
            </div>
            <div className="flex items-end">
              <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line-strong px-3 text-sm text-ink-soft has-[:checked]:border-danger/40 has-[:checked]:bg-danger-tint has-[:checked]:text-danger">
                <input type="checkbox" className="accent-[var(--color-danger)]" checked={params.get("overdue") === "1"} onChange={(e) => update({ overdue: e.target.checked ? "1" : null })} />
                Yalnızca süresi aşanlar
              </label>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ChipGroup<T extends string>({ label, values, labels, selected, onToggle }: { label: string; values: readonly T[]; labels: Record<T, string>; selected: string[]; onToggle: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => {
          const on = selected.includes(v);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(v)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                on ? "border-primary bg-primary text-white" : "border-line-strong bg-surface text-ink-soft hover:border-accent hover:text-ink",
              )}
            >
              {labels[v]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function FilterSelect({ label, value, onChange, options, noneLabel }: { label: string; value: string; onChange: (v: string) => void; options: Option[]; noneLabel?: string }) {
  const id = `f-${label.toLocaleLowerCase("tr-TR")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Tümü</option>
        {noneLabel ? <option value="none">{noneLabel}</option> : null}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
