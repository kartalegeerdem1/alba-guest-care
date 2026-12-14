"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarRange, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PRESETS = [
  { value: "today", label: "Daily" },
  { value: "7d", label: "Weekly" },
  { value: "30d", label: "Monthly" },
  { value: "90d", label: "Quarter" },
  { value: "365d", label: "Year" },
];

/** Period selector: preset ranges plus a custom from/to. State lives in the URL. */
export function RangePicker({ preset, from, to }: { preset: string; from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [custom, setCustom] = useState(preset === "custom");
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);

  function go(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    start(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 shadow-card" role="group" aria-label="Period">
        {PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => {
              setCustom(false);
              go({ range: p.value, from: null, to: null });
            }}
            aria-pressed={!custom && preset === p.value}
            className={cn("rounded-md px-3 py-1.5 text-xs font-medium transition-colors", !custom && preset === p.value ? "bg-navy text-white" : "text-ink-soft hover:text-ink")}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setCustom(true)}
          aria-pressed={custom}
          className={cn("inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium", custom ? "bg-navy text-white" : "text-ink-soft hover:text-ink")}
        >
          <CalendarRange className="size-3.5" /> Custom
        </button>
      </div>
      {custom ? (
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            go({ range: "custom", from: f, to: t });
          }}
        >
          <Input type="date" value={f} max={t} onChange={(e) => setF(e.target.value)} className="h-8 w-36 text-xs" aria-label="From date" required />
          <span className="text-xs text-faint">to</span>
          <Input type="date" value={t} min={f} onChange={(e) => setT(e.target.value)} className="h-8 w-36 text-xs" aria-label="To date" required />
          <Button size="sm" type="submit">
            Apply
          </Button>
        </form>
      ) : null}
      {pending ? <Loader2 className="size-4 animate-spin text-muted" /> : null}
    </div>
  );
}
