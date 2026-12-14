import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Server-rendered pagination using links (works without JS, shareable URLs). */
export function Pagination({ page, pageCount, total, pageSize, baseParams }: { page: number; pageCount: number; total: number; pageSize: number; baseParams: URLSearchParams }) {
  const href = (p: number) => {
    const params = new URLSearchParams(baseParams);
    params.set("page", String(p));
    return `?${params.toString()}`;
  };
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);

  return (
    <nav className="flex flex-col items-center justify-between gap-3 border-t border-line px-5 py-3 sm:flex-row" aria-label="Sayfalama">
      <p className="text-xs text-muted">
        <span className="font-medium text-ink">{total}</span> kayıttan <span className="font-medium text-ink">{start}</span>–<span className="font-medium text-ink">{end}</span> gösteriliyor
      </p>
      <div className="flex items-center gap-1">
        <PageLink href={href(page - 1)} disabled={page <= 1} label="Önceki sayfa">
          <ChevronLeft className="size-4" />
        </PageLink>
        {pages.map((p, i) => (
          <span key={p} className="flex items-center">
            {i > 0 && p - pages[i - 1] > 1 ? <span className="px-1 text-xs text-faint">…</span> : null}
            <PageLink href={href(p)} active={p === page} label={`Sayfa ${p}`}>
              {p}
            </PageLink>
          </span>
        ))}
        <PageLink href={href(page + 1)} disabled={page >= pageCount} label="Sonraki sayfa">
          <ChevronRight className="size-4" />
        </PageLink>
      </div>
    </nav>
  );
}

function PageLink({ href, children, disabled, active, label }: { href: string; children: React.ReactNode; disabled?: boolean; active?: boolean; label: string }) {
  const cls = cn(
    "grid h-8 min-w-8 place-items-center rounded-md px-2 text-xs font-medium",
    active ? "bg-primary text-white" : "text-ink-soft hover:bg-subtle",
    disabled && "pointer-events-none opacity-40",
  );
  if (disabled) return <span className={cls} aria-disabled aria-label={label}>{children}</span>;
  return (
    <Link href={href} className={cls} aria-label={label} aria-current={active ? "page" : undefined} scroll={false}>
      {children}
    </Link>
  );
}
