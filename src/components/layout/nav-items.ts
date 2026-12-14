import { BarChart3, Bell, FilePlus2, LayoutDashboard, ListChecks, Settings } from "lucide-react";
import type { Role } from "@/lib/constants";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
  { href: "/complaints", label: "Complaints", icon: ListChecks, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
  { href: "/complaints/new", label: "New Complaint", icon: FilePlus2, roles: ["SUPERVISOR", "FRONT_OFFICE"] },
  { href: "/analytics", label: "Analytics", icon: BarChart3, roles: ["SUPERVISOR", "FRONT_OFFICE"] },
  { href: "/notifications", label: "Notifications", icon: Bell, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] },
] as const satisfies readonly { href: string; label: string; roles: readonly Role[]; icon: unknown }[];

export function navFor(role: Role) {
  return NAV_ITEMS.filter((i) => (i.roles as readonly Role[]).includes(role));
}

/** Title shown in the top bar for a pathname. */
export function titleFor(pathname: string): string {
  if (pathname === "/complaints/new") return "New Complaint";
  if (/^\/complaints\/\d+\/edit/.test(pathname)) return "Edit Complaint";
  if (/^\/complaints\/\d+/.test(pathname)) return "Complaint Details";
  if (pathname.startsWith("/analytics/report")) return "Analytics Report";
  const item = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  return item?.label ?? "Alba Guest Care";
}
