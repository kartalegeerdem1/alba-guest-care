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

export const metadata: Metadata = { title: "Settings" };

const TABS = [
  { id: "profile", label: "My profile" },
  { id: "staff", label: "Employees" },
  { id: "departments", label: "Departments" },
  { id: "categories", label: "Categories" },
  { id: "targets", label: "Resolution targets" },
  { id: "system", label: "System" },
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
        <h2 className="font-display text-3xl font-semibold text-ink">Settings</h2>
        <p className="mt-1 text-sm text-muted">{isAdmin ? "Manage staff, departments, categories and system configuration." : "Manage your account."}</p>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label="Settings sections">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/settings?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium", tab === t.id ? "border-gold text-ink" : "border-transparent text-muted hover:text-ink")}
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
        <CardHeader title="Profile" />
        <CardBody>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <Item label="Name">{u.name}</Item>
            <Item label="Email">{u.email}</Item>
            <Item label="Role">{ROLE_LABELS[u.role as Role]}</Item>
            <Item label="Department">{u.department?.name ?? "—"}</Item>
            <Item label="Job title">{u.jobTitle ?? "—"}</Item>
            <Item label="Last sign-in">{formatDateTime(u.lastLoginAt)}</Item>
          </dl>
          <p className="mt-5 text-xs text-muted">Profile details are maintained by the Front Office Supervisor.</p>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Change password" />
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
      <CardHeader title={`Employees (${users.length})`} description="Accounts are deactivated rather than deleted, so complaint history stays attributable." action={<AddUserButton departments={departments} />} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-subtle/60 text-left text-[0.68rem] font-semibold uppercase tracking-wider text-muted">
              <th className="px-5 py-2.5">Name</th>
              <th className="px-3 py-2.5">Role</th>
              <th className="px-3 py-2.5">Department</th>
              <th className="px-3 py-2.5 text-right">Assigned</th>
              <th className="px-3 py-2.5">Last sign-in</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {users.map((u) => (
              <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                <td className="px-5 py-3">
                  <p className="font-medium text-ink">
                    {u.name} {u.id === currentUserId ? <span className="text-xs font-normal text-faint">(you)</span> : null}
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
                <td className="px-3 py-3">{u.active ? <Pill className="text-success">Active</Pill> : <Pill>Inactive</Pill>}</td>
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
      <CardHeader title="Departments" description="Departments that complaints can be routed to." action={<DepartmentDialog />} />
      <ul className="divide-y divide-line/70">
        {depts.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
            <Pill className="font-mono">{d.code}</Pill>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {d.name} {!d.active ? <span className="text-xs font-normal text-faint">· inactive</span> : null}
              </p>
              <p className="text-xs text-muted">{d.description ?? "—"}</p>
            </div>
            <p className="text-xs text-muted">
              {d._count.users} staff · {d._count.complaints} complaints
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
      <CardHeader title="Complaint categories" description="Inactive categories stay in historical statistics but cannot be chosen for new complaints." action={<CategoryDialog />} />
      <ul className="divide-y divide-line/70">
        {cats.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {c.name} {!c.active ? <span className="text-xs font-normal text-faint">· inactive</span> : null}
              </p>
              {c.description ? <p className="text-xs text-muted">{c.description}</p> : null}
            </div>
            <p className="text-xs text-muted">{c._count.complaints} complaints</p>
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
        <CardHeader title="Resolution targets" description="A complaint is overdue when it is still open after (reported time + target for its priority). Higher priorities must have shorter targets." />
        <CardBody>
          <TargetsForm targets={targets} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Recurring-problem detection" description="Thresholds used by the analytics page and the dashboard's attention ranking." />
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
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="System information" />
        <CardBody>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <Item label="Application">Alba Guest Care v{packageJson.version}</Item>
            <Item label="Database">SQLite (Prisma {deps["@prisma/client"]?.replace("^", "")})</Item>
            <Item label="Framework">Next.js {deps.next}</Item>
            <Item label="Node.js">{process.version}</Item>
            <Item label="Complaints stored">{complaints} ({open} open)</Item>
            <Item label="Active staff accounts">{users}</Item>
            <Item label="History entries">{history}</Item>
            <Item label="Notifications">{notifications}</Item>
            <Item label="Server time">{formatDateTime(new Date())}</Item>
            <Item label="Time zone">{Intl.DateTimeFormat().resolvedOptions().timeZone}</Item>
          </dl>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Stored configuration" />
        <CardBody className="p-0">
          <table className="w-full text-xs">
            <tbody className="divide-y divide-line/70">
              {settings.map((s) => (
                <tr key={s.key}>
                  <td className="px-5 py-2 font-mono text-ink-soft">{s.key}</td>
                  <td className="px-3 py-2 font-semibold tabular-nums">{s.value}</td>
                  <td className="px-3 py-2 text-muted">{s.updatedBy ? `by ${s.updatedBy.name}` : "seed"}</td>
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
      <dt className="text-[0.68rem] font-semibold uppercase tracking-wider text-faint">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}
