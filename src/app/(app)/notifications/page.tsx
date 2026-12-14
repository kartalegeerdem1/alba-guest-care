import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowUpCircle, BellOff, CheckCheck, CheckCircle2, FilePlus2, Mail, MailOpen, Users } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listNotifications, syncOverdueNotifications } from "@/lib/services/notifications";
import { markAllReadAction, toggleReadAction } from "@/app/actions/notifications";
import { formatDateTime, relativeTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import { Card, EmptyState } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import { Pagination } from "@/components/complaints/pagination";

export const metadata: Metadata = { title: "Bildirimler" };

const TYPE_META: Record<string, { icon: typeof FilePlus2; label: string; tone: string }> = {
  NEW_COMPLAINT: { icon: FilePlus2, label: "Yeni şikâyet", tone: "bg-info-tint text-info" },
  ASSIGNED: { icon: Users, label: "Atama", tone: "bg-accent-tint text-accent-strong" },
  PRIORITY_INCREASED: { icon: ArrowUpCircle, label: "Öncelik yükseldi", tone: "bg-warning-tint text-warning" },
  OVERDUE: { icon: AlertTriangle, label: "Süre aşımı", tone: "bg-danger-tint text-danger" },
  RESOLVED: { icon: CheckCircle2, label: "Çözüldü", tone: "bg-success-tint text-success" },
};
const PAGE_SIZE = 20;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const user = await requireUser();
  await syncOverdueNotifications();
  const sp = await searchParams;
  const filter = sp.filter === "unread" ? "unread" : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ items, total }, unread] = await Promise.all([
    listNotifications(user.id, { filter, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    listNotifications(user.id, { filter: "unread", take: 0 }).then((r) => r.total),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Bildirimler</h2>
          <p className="mt-1 text-sm text-muted">{unread ? `${unread} okunmamış bildirim` : "Okunmamış bildiriminiz yok."}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-surface p-0.5">
            {(["all", "unread"] as const).map((f) => (
              <Link key={f} href={f === "all" ? "/notifications" : "/notifications?filter=unread"} className={cn("rounded-md px-3 py-1.5 text-xs font-medium", filter === f ? "bg-primary text-white" : "text-ink-soft hover:text-ink")}>
                {f === "all" ? "Tümü" : `Okunmamış (${unread})`}
              </Link>
            ))}
          </div>
          {unread ? (
            <form action={markAllReadAction}>
              <SubmitButton variant="outline" size="sm">
                <CheckCheck /> Tümünü okundu say
              </SubmitButton>
            </form>
          ) : null}
        </div>
      </div>

      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon={<BellOff />} title={filter === "unread" ? "Okunmamış bildirim yok" : "Henüz bildirim yok"} description="Yeni, atanan, önceliği yükselen, süresi aşan ve çözülen şikâyetler için bildirim alırsınız." />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const meta = TYPE_META[n.type] ?? TYPE_META.NEW_COMPLAINT;
              const Icon = meta.icon;
              const isUnread = !n.readAt;
              return (
                <li key={n.id} className={cn("flex gap-4 px-5 py-4", isUnread && "bg-accent-tint/40")}>
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", meta.tone)}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      {isUnread ? <span className="size-2 rounded-full bg-accent" aria-label="Okunmamış" /> : null}
                      <p className={cn("text-sm", isUnread ? "font-semibold text-ink" : "font-medium text-ink-soft")}>{n.title}</p>
                    </div>
                    <p className="mt-0.5 text-sm text-muted">{n.message}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-faint">
                      <span>{meta.label}</span>
                      <time title={formatDateTime(n.createdAt)}>{relativeTime(n.createdAt)}</time>
                      {n.complaint ? (
                        <Link href={`/complaints/${n.complaint.id}`} className="font-medium text-accent-strong hover:underline">
                          {n.complaint.code} aç
                        </Link>
                      ) : n.complaintId === null && n.type !== "OVERDUE" ? (
                        <span>Şikâyet artık mevcut değil</span>
                      ) : null}
                    </div>
                  </div>
                  <form action={toggleReadAction}>
                    <input type="hidden" name="id" value={n.id} />
                    <input type="hidden" name="read" value={isUnread ? "true" : "false"} />
                    <button type="submit" className="rounded-md p-1.5 text-faint hover:bg-subtle hover:text-ink" aria-label={isUnread ? "Okundu say" : "Okunmadı say"} title={isUnread ? "Okundu say" : "Okunmadı say"}>
                      {isUnread ? <MailOpen className="size-4" /> : <Mail className="size-4" />}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
        {total > PAGE_SIZE ? <Pagination page={page} pageCount={Math.ceil(total / PAGE_SIZE)} total={total} pageSize={PAGE_SIZE} baseParams={new URLSearchParams(filter === "unread" ? { filter } : {})} /> : null}
      </Card>
    </div>
  );
}
