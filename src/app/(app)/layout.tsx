import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth/session";
import { syncOverdueNotifications, unreadCount } from "@/lib/services/notifications";
import { prisma } from "@/lib/db";
import { getBrandAssets } from "@/lib/brand/assets";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Lazy overdue detection: runs on navigation, creates notifications once per complaint.
  await syncOverdueNotifications();
  const [unread, demo] = await Promise.all([unreadCount(user.id), prisma.setting.findUnique({ where: { key: "system.demoData" } })]);
  return (
    <AppShell user={user} unread={unread} demoData={demo?.value === "true"} logoSrc={getBrandAssets().logo}>
      {children}
    </AppShell>
  );
}
