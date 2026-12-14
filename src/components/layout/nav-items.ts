import { BarChart3, Bell, FilePlus2, LayoutDashboard, ListChecks, Settings } from "lucide-react";
import type { Role } from "@/lib/constants";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Genel Bakış", icon: LayoutDashboard, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
  { href: "/complaints", label: "Şikâyetler", icon: ListChecks, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
  { href: "/complaints/new", label: "Yeni Şikâyet", icon: FilePlus2, roles: ["SUPERVISOR", "FRONT_OFFICE"] },
  { href: "/analytics", label: "Analiz ve Rapor", icon: BarChart3, roles: ["SUPERVISOR", "FRONT_OFFICE"] },
  { href: "/notifications", label: "Bildirimler", icon: Bell, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
  { href: "/settings", label: "Ayarlar", icon: Settings, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
] as const satisfies readonly { href: string; label: string; roles: readonly Role[]; icon: unknown }[];

export function navFor(role: Role) {
  return NAV_ITEMS.filter((i) => (i.roles as readonly Role[]).includes(role));
}

/** Title shown in the top bar for a pathname. */
export function titleFor(pathname: string): string {
  if (pathname === "/complaints/new") return "Yeni Şikâyet";
  if (/^\/complaints\/\d+\/edit/.test(pathname)) return "Şikâyeti Düzenle";
  if (/^\/complaints\/\d+/.test(pathname)) return "Şikâyet Ayrıntısı";
  if (pathname.startsWith("/analytics/report")) return "Analiz Raporu";
  const item = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  return item?.label ?? "Alba Ankara";
}
