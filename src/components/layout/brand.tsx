import { cn } from "@/lib/utils";

/** Alba wordmark — typographic, no external logo asset required. */
export function BrandMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className={cn("grid size-9 place-items-center rounded-lg border font-display text-xl font-semibold", inverted ? "border-gold/50 text-gold" : "border-gold/40 bg-gold-tint text-gold-strong")}>
        A
      </div>
      <div className="leading-none">
        <div className={cn("font-display text-[1.35rem] font-semibold tracking-wide", inverted ? "text-white" : "text-ink")}>Alba</div>
        <div className={cn("mt-0.5 text-[0.62rem] font-medium uppercase tracking-[0.22em]", inverted ? "text-white/60" : "text-muted")}>Ankara · Guest Care</div>
      </div>
    </div>
  );
}
