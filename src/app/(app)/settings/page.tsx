import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { getRecurringConfig, getResolutionTargets } from "@/lib/services/settings";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/badges";
import { AddUserButton, CategoryDialog, DeleteRowButton, DepartmentDialog, EditUserButton, PasswordForm, RecurringForm, TargetsForm } from "@/components/settings/settings-forms";
import packageJson from "../../../../package.json";
import { countRoomPhotos, getBrandAssets } from "@/lib/brand/assets";

export const metadata: Metadata = { title: "Ayarlar" };

const TABS = [
  { id: "profile", label: "Profilim" },
  { id: "staff", label: "Personel" },
  { id: "departments", label: "Departmanlar" },
  { id: "categories", label: "Kategoriler" },
  { id: "targets", label: "Hedef süreler" },
  { id: "system", label: "Sistem" },
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const isAdmin = can.manageSettings(user);
  const requested = (await searchParams).tab ?? "profile";
  const tab = isAdmin && TABS.some((t) => t.id === requested) ? requested : "profile";
  const tabs = isAdmin ? TABS : TABS.slice(0, 1);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">Ayarlar</h2>
        <p className="mt-1 text-sm text-muted">{isAdmin ? "Personel, departman, kategori ve sistem ayarlarını yönetin." : "Hesabınızı yönetin."}</p>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label="Ayar bölümleri">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/settings?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium", tab === t.id ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "profile" ? <ProfileTab userId={user.id} /> : null}
      {tab === "staff" ? <StaffTab currentUserId={user.id} /> : null}
      {tab === "departments" ? <DepartmentsTab /> : null}
      {tab === "categories" ? <CategoriesTab /> : null}
      {tab === "targets" ? <TargetsTab /> : null}
      {tab === "system" ? <SystemTab /> : null}
    </div>
  );
}

async function ProfileTab({ userId }: { userId: number }) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { department: true } });
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Profil" />
        <CardBody>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <Item label="Ad soyad">{u.name}</Item>
            <Item label="E-posta">{u.email}</Item>
            <Item label="Rol">{ROLE_LABELS[u.role as Role]}</Item>
            <Item label="Departman">{u.department?.name ?? "—"}</Item>
            <Item label="Unvan">{u.jobTitle ?? "—"}</Item>
            <Item label="Son giriş">{formatDateTime(u.lastLoginAt)}</Item>
          </dl>
          <p className="mt-5 text-xs text-muted">Profil bilgileri Ön Büro Şefi tarafından güncellenir.</p>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Şifre değiştir" />
        <CardBody>
          <PasswordForm />
        </CardBody>
      </Card>
    </div>
  );
}

async function StaffTab({ currentUserId }: { currentUserId: number }) {
  const [users, departments] = await Promise.all([
    prisma.user.findMany({ orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }], include: { department: true, _count: { select: { assignedComplaints: true } } } }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <Card className="overflow-hidden">
      <CardHeader title={`Personel (${users.length})`} description="Şikâyet geçmişi kişilerle eşleşmeye devam etsin diye hesaplar silinmez, pasifleştirilir." action={<AddUserButton departments={departments} />} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-subtle text-left text-xs font-medium text-muted">
              <th className="px-5 py-2.5">Ad soyad</th>
              <th className="px-3 py-2.5">Rol</th>
              <th className="px-3 py-2.5">Departman</th>
              <th className="px-3 py-2.5 text-right">Atanan</th>
              <th className="px-3 py-2.5">Son giriş</th>
              <th className="px-3 py-2.5">Durum</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                <td className="px-5 py-3">
                  <p className="font-medium text-ink">
                    {u.name} {u.id === currentUserId ? <span className="text-xs font-normal text-faint">(siz)</span> : null}
                  </p>
                  <p className="text-xs text-muted">{u.email}</p>
                </td>
                <td className="px-3 py-3 text-ink-soft">
                  {ROLE_LABELS[u.role as Role]}
                  {u.jobTitle ? <p className="text-xs text-faint">{u.jobTitle}</p> : null}
                </td>
                <td className="px-3 py-3 text-ink-soft">{u.department?.name ?? "—"}</td>
                <td className="px-3 py-3 text-right tabular-nums">{u._count.assignedComplaints}</td>
                <td className="px-3 py-3 text-xs text-muted">{formatDateTime(u.lastLoginAt)}</td>
                <td className="px-3 py-3">{u.active ? <Pill className="text-success">Aktif</Pill> : <Pill>Pasif</Pill>}</td>
                <td className="px-3 py-3 text-right">
                  <EditUserButton user={{ id: u.id, name: u.name, email: u.email, role: u.role, jobTitle: u.jobTitle, departmentId: u.departmentId, active: u.active }} departments={departments} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

async function DepartmentsTab() {
  const depts = await prisma.department.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { users: true, complaints: true } } } });
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Departmanlar" description="Şikâyetlerin yönlendirilebileceği departmanlar." action={<DepartmentDialog />} />
      <ul className="divide-y divide-line">
        {depts.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
            <Pill className="font-mono">{d.code}</Pill>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {d.name} {!d.active ? <span className="text-xs font-normal text-faint">· pasif</span> : null}
              </p>
              <p className="text-xs text-muted">{d.description ?? "—"}</p>
            </div>
            <p className="text-xs text-muted">
              {d._count.users} personel · {d._count.complaints} şikâyet
            </p>
            <div className="flex items-start">
              <DepartmentDialog dept={{ id: d.id, name: d.name, code: d.code, description: d.description, active: d.active }} />
              <DeleteRowButton id={d.id} kind="department" name={d.name} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

async function CategoriesTab() {
  const cats = await prisma.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { complaints: true } } } });
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Şikâyet kategorileri" description="Pasif kategoriler geçmiş istatistiklerde kalır ama yeni şikâyetlerde seçilemez." action={<CategoryDialog />} />
      <ul className="divide-y divide-line">
        {cats.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {c.name} {!c.active ? <span className="text-xs font-normal text-faint">· pasif</span> : null}
              </p>
              {c.description ? <p className="text-xs text-muted">{c.description}</p> : null}
            </div>
            <p className="text-xs text-muted">{c._count.complaints} şikâyet</p>
            <div className="flex items-start">
              <CategoryDialog cat={{ id: c.id, name: c.name, description: c.description, active: c.active }} />
              <DeleteRowButton id={c.id} kind="category" name={c.name} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

async function TargetsTab() {
  const [targets, recurring] = await Promise.all([getResolutionTargets(), getRecurringConfig()]);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Çözüm hedef süreleri" description="Bildirim zamanı + önceliğin hedef süresi geçtiği hâlde açık olan şikâyet süresi aşmış sayılır. Yüksek önceliklerin hedefi daha kısa olmalıdır." />
        <CardBody>
          <TargetsForm targets={targets} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Tekrarlayan sorun tespiti" description="Analiz sayfası ve genel bakıştaki öncelik sıralamasında kullanılan eşikler." />
        <CardBody>
          <RecurringForm cfg={recurring} />
        </CardBody>
      </Card>
    </div>
  );
}

async function SystemTab() {
  const [complaints, open, users, history, notifications, settings] = await Promise.all([
    prisma.complaint.count(),
    prisma.complaint.count({ where: { status: { in: ["NEW", "IN_PROGRESS", "PENDING"] } } }),
    prisma.user.count({ where: { active: true } }),
    prisma.complaintHistory.count(),
    prisma.notification.count(),
    prisma.setting.findMany({ orderBy: { key: "asc" }, include: { updatedBy: { select: { name: true } } } }),
  ]);
  const deps = packageJson.dependencies as Record<string, string>;
  const brand = getBrandAssets();
  const roomPhotos = countRoomPhotos();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Sistem bilgisi" />
        <CardBody>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <Item label="Uygulama">Alba Şikâyet Takibi v{packageJson.version}</Item>
            <Item label="Veritabanı">SQLite (Prisma {deps["@prisma/client"]?.replace("^", "")})</Item>
            <Item label="Altyapı">Next.js {deps.next}</Item>
            <Item label="Node.js">{process.version}</Item>
            <Item label="Kayıtlı şikâyet">{complaints} ({open} açık)</Item>
            <Item label="Aktif personel hesabı">{users}</Item>
            <Item label="Geçmiş kaydı">{history}</Item>
            <Item label="Bildirim">{notifications}</Item>
            <Item label="Sunucu saati">{formatDateTime(new Date())}</Item>
            <Item label="Saat dilimi">{Intl.DateTimeFormat().resolvedOptions().timeZone}</Item>
          </dl>
        </CardBody>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader title="Otel görselleri" description="Logo ve fotoğraflar internetten çekilmez; otelin resmî dosyaları sunucudaki public klasörüne kopyalanır." />
        <CardBody>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <Item label="Logo (public/brand/logo.*)">{brand.logo ? <span className="text-success">Yüklü</span> : <span className="text-faint">Yok — yazı logosu kullanılıyor</span>}</Item>
            <Item label="Dış cephe (public/brand/exterior.*)">{brand.exterior ? <span className="text-success">Yüklü</span> : <span className="text-faint">Yok</span>}</Item>
            <Item label="İç mekân (public/brand/interior.*)">{brand.interior ? <span className="text-success">Yüklü</span> : <span className="text-faint">Yok</span>}</Item>
            <Item label="Oda fotoğrafları (public/rooms/)">{roomPhotos ? <span className="text-success">{roomPhotos} dosya</span> : <span className="text-faint">Yok — simge gösteriliyor</span>}</Item>
          </dl>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Kayıtlı yapılandırma" />
        <CardBody className="p-0">
          <table className="w-full text-xs">
            <tbody className="divide-y divide-line">
              {settings.map((s) => (
                <tr key={s.key}>
                  <td className="px-5 py-2 font-mono text-ink-soft">{s.key}</td>
                  <td className="px-3 py-2 font-semibold tabular-nums">{s.value}</td>
                  <td className="px-3 py-2 text-muted">{s.updatedBy ? s.updatedBy.name : "başlangıç"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}
