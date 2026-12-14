"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
import { NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PAGE_SIZES } from "@/lib/constants";

const SORTS = [
  { value: "reportedAt", label: "Date reported" },
  { value: "priority", label: "Priority" },
  { value: "status", label: "Status" },
  { value: "updatedAt", label: "Last updated" },
  { value: "room", label: "Room number" },
];

export function SortControls() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sort = params.get("sort") ?? "reportedAt";
  const dir = params.get("dir") === "asc" ? "asc" : "desc";
  const pageSize = params.get("pageSize") ?? "20";

  function set(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) next.set(k, v);
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor="sort" className="text-xs text-muted">
        Sort by
      </label>
      <NativeSelect id="sort" wrapperClassName="w-40" className="h-8 text-xs" value={sort} onChange={(e) => set({ sort: e.target.value })}>
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </NativeSelect>
      <Button variant="outline" size="sm" onClick={() => set({ dir: dir === "asc" ? "desc" : "asc" })} aria-label={`Sort direction: ${dir === "asc" ? "ascending" : "descending"}`}>
        {dir === "asc" ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
        {dir === "asc" ? "Asc" : "Desc"}
      </Button>
      <label htmlFor="pageSize" className="ml-2 text-xs text-muted">
        Rows
      </label>
      <NativeSelect id="pageSize" wrapperClassName="w-20" className="h-8 text-xs" value={pageSize} onChange={(e) => set({ pageSize: e.target.value })}>
        {PAGE_SIZES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
