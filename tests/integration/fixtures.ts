import { prisma } from "@/lib/db";
import { DEFAULT_TARGET_HOURS, PRIORITIES, SETTING_KEYS, type Role } from "@/lib/constants";
import { hashPassword } from "@/lib/auth/password";

/** Resets the test database and creates a small, known fixture. */
export async function resetFixture() {
  await prisma.notification.deleteMany();
  await prisma.complaintHistory.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.user.deleteMany();
  await prisma.category.deleteMany();
  await prisma.department.deleteMany();

  const fo = await prisma.department.create({ data: { name: "Front Office", code: "FO" } });
  const hk = await prisma.department.create({ data: { name: "Housekeeping", code: "HK" } });
  const ts = await prisma.department.create({ data: { name: "Technical Service", code: "TS" } });
  const cleanliness = await prisma.category.create({ data: { name: "Room Cleanliness", slug: "room-cleanliness", sortOrder: 0 } });
  const maintenance = await prisma.category.create({ data: { name: "Maintenance", slug: "maintenance", sortOrder: 1 } });
  const passwordHash = await hashPassword("Password1");
  const mk = (email: string, name: string, role: Role, departmentId: number) => prisma.user.create({ data: { email, name, role, departmentId, passwordHash } });
  const supervisor = await mk("sup@test.local", "Sup Visor", "SUPERVISOR", fo.id);
  const frontOffice = await mk("fo@test.local", "Front Agent", "FRONT_OFFICE", fo.id);
  const housekeeper = await mk("hk@test.local", "House Keeper", "HOUSEKEEPING", hk.id);
  const housekeeper2 = await mk("hk2@test.local", "House Keeper Two", "HOUSEKEEPING", hk.id);
  await prisma.setting.createMany({ data: PRIORITIES.map((p) => ({ key: SETTING_KEYS.targetHours(p), value: String(DEFAULT_TARGET_HOURS[p]) })) });

  const actor = (u: { id: number; role: string; departmentId: number | null }) => ({ id: u.id, role: u.role as Role, departmentId: u.departmentId });
  return {
    depts: { fo, hk, ts },
    cats: { cleanliness, maintenance },
    users: { supervisor, frontOffice, housekeeper, housekeeper2 },
    actors: { supervisor: actor(supervisor), frontOffice: actor(frontOffice), housekeeper: actor(housekeeper) },
  };
}

export const input = (over: Record<string, unknown> = {}) => ({
  guestName: "Test Guest",
  roomNumber: "304",
  reportedAt: new Date(Date.now() - 60_000),
  categoryId: 0,
  description: "Air conditioning is not working",
  source: "PHONE" as const,
  priority: "MEDIUM" as const,
  departmentId: null as number | null,
  assigneeId: null as number | null,
  ...over,
});
