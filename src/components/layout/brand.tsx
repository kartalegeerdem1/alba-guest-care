import { cn } from "@/lib/utils";

/**
 * Alba mark. Uses the hotel logo when it has been placed in public/brand/logo.*;
 * otherwise a plain typographic mark. On dark backgrounds the logo sits on a
 * white card so its original colours stay intact.
 */
export function BrandMark({ className, inverted = false, logoSrc, subtitle = true }: { className?: string; inverted?: boolean; logoSrc?: string | null; subtitle?: boolean }) {
  if (logoSrc) {
    return (
      <div className={cn("flex items-center gap-3", className)}>
        <span className={cn("inline-flex shrink-0", inverted && "rounded-lg bg-white/95 px-3 py-2 shadow-pop")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} alt="Alba Ankara Hotel" className={cn("w-auto object-contain", inverted ? "h-14" : "h-11")} />
        </span>
        {subtitle && !inverted ? <span className="border-l border-line pl-3 text-[0.7rem] font-medium leading-tight text-muted">Misafir<br />Şikâyet Takibi</span> : null}
      </div>
    );
  }
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className={cn("grid size-8 place-items-center rounded-md text-base font-bold", inverted ? "bg-white text-primary" : "bg-primary text-white")}>A</div>
      <div className="leading-none">
        <div className={cn("text-[1.05rem] font-semibold tracking-tight", inverted ? "text-white" : "text-ink")}>Alba Ankara</div>
        {subtitle ? <div className={cn("mt-1 text-[0.68rem] font-medium", inverted ? "text-white/70" : "text-muted")}>Misafir Şikâyet Takibi</div> : null}
      </div>
    </div>
  );
}

/** Thin stripe in the colours of the arc in the Alba logo. */
export function BrandArc({ className }: { className?: string }) {
  return <div className={cn("brand-arc h-1 w-full", className)} aria-hidden />;
}
