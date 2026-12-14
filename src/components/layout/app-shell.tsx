"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, LogOut, Menu, Search, Settings, UserRound, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { BrandMark } from "./brand";
import { navFor, titleFor } from "./nav-items";
import { logoutAction } from "@/app/actions/auth";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type ShellUser = { name: string; email: string; role: Role; jobTitle: string | null; departmentName: string | null };

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function AppShell({ user, unread, demoData, children }: { user: ShellUser; unread: number; demoData: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <div className="min-h-screen">
      {/* Sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0 shadow-pop" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/dashboard" aria-label="Alba Guest Care — dashboard">
            <BrandMark />
          </Link>
          <button className="rounded-md p-1.5 text-muted hover:bg-subtle lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 px-3 py-4" aria-label="Main">
          <p className="px-3 pb-2 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-faint">Workspace</p>
          {navFor(user.role).map((item) => {
            const active =
              item.href === "/complaints"
                ? pathname === "/complaints" || (/^\/complaints\/\d+/.test(pathname))
                : pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-gold-tint text-ink" : "text-ink-soft hover:bg-subtle hover:text-ink",
                )}
              >
                {active ? <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-gold" aria-hidden /> : null}
                <Icon className={cn("size-4", active ? "text-gold-strong" : "text-faint group-hover:text-muted")} />
                {item.label}
                {item.href === "/notifications" && unread > 0 ? (
                  <span className="ml-auto rounded-full bg-navy px-1.5 py-px text-[0.65rem] font-semibold text-white">{unread > 99 ? "99+" : unread}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-4">
          <p className="text-xs font-medium text-ink-soft">{user.departmentName ?? "—"}</p>
          <p className="text-[0.7rem] text-faint">{ROLE_LABELS[user.role]}</p>
          {demoData ? <p className="mt-2 inline-flex rounded bg-gold-tint px-1.5 py-0.5 text-[0.62rem] font-medium text-gold-strong">Fictional demo data</p> : null}
        </div>
      </aside>
      {mobileOpen ? <div className="fixed inset-0 z-30 bg-navy/20 lg:hidden" onClick={() => setMobileOpen(false)} aria-hidden /> : null}

      <div className="lg:pl-64">
        <TopBar user={user} unread={unread} title={titleFor(pathname)} onMenu={() => setMobileOpen(true)} />
        <main className="print-full mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function TopBar({ user, unread, title, onMenu }: { user: ShellUser; unread: number; title: string; onMenu: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button className="-ml-1 rounded-md p-2 text-ink-soft hover:bg-surface lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="size-5" />
      </button>
      <div className="min-w-0">
        <p className="hidden text-[0.65rem] font-medium uppercase tracking-[0.18em] text-faint sm:block">Alba Ankara Hotel</p>
        <h1 className="truncate text-base font-semibold text-ink sm:text-lg">{title}</h1>
      </div>

      <form
        role="search"
        className="ml-auto hidden w-full max-w-xs md:block"
        onSubmit={(e) => {
          e.preventDefault();
          const term = q.trim();
          router.push(term ? `/complaints?q=${encodeURIComponent(term)}` : "/complaints");
        }}
      >
        <label className="relative block">
          <span className="sr-only">Search complaints</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ID, guest, room, text…"
            className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm placeholder:text-faint focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20"
          />
        </label>
      </form>

      <div className="ml-auto flex items-center gap-1 md:ml-2">
        <Link href="/complaints" className="rounded-lg p-2 text-ink-soft hover:bg-surface md:hidden" aria-label="Search complaints">
          <Search className="size-5" />
        </Link>
        <Link href="/notifications" className="relative rounded-lg p-2 text-ink-soft hover:bg-surface" aria-label={`Notifications (${unread} unread)`}>
          <Bell className="size-5" />
          {unread > 0 ? (
            <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[0.6rem] font-semibold leading-4 text-white ring-2 ring-canvas">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger className="ml-1 flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 text-left hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40" aria-label="Profile menu">
            <span className="grid size-8 place-items-center rounded-full bg-navy text-xs font-semibold text-white">{initials(user.name)}</span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-sm font-medium text-ink">{user.name}</span>
              <span className="block text-[0.7rem] text-muted">{user.jobTitle ?? ROLE_LABELS[user.role]}</span>
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>
              <p className="text-sm font-medium text-ink">{user.name}</p>
              <p className="text-xs text-muted">{user.email}</p>
              <p className="mt-1 text-[0.7rem] text-faint">
                {ROLE_LABELS[user.role]}
                {user.departmentName ? ` · ${user.departmentName}` : ""}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => router.push("/settings")}>
              <UserRound /> My profile & password
            </DropdownMenuItem>
            {user.role === "SUPERVISOR" ? (
              <DropdownMenuItem onSelect={() => router.push("/settings?tab=staff")}>
                <Settings /> System settings
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void logoutAction()} className="text-danger data-[highlighted]:text-danger">
              <LogOut className="!text-danger" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
