import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import * as admin from "@/lib/services/admin";
import { createComplaint } from "@/lib/services/complaints";
import { getResolutionTargets } from "@/lib/services/settings";
import { verifyPassword } from "@/lib/auth/password";
import { input, resetFixture } from "./fixtures";

let f: Awaited<ReturnType<typeof resetFixture>>;
beforeEach(async () => {
  f = await resetFixture();
});

describe("administration", () => {
  it("only supervisors can manage staff; passwords are hashed", async () => {
    const data = { name: "New Person", email: "new@test.local", role: "FRONT_OFFICE" as const, jobTitle: null, departmentId: f.depts.fo.id, password: "Secret123" };
    await expect(admin.createUser(f.actors.frontOffice, data)).rejects.toThrow();
    const u = await admin.createUser(f.actors.supervisor, data);
    expect(u.passwordHash).not.toContain("Secret123");
    expect(await verifyPassword("Secret123", u.passwordHash)).toBe(true);
    await expect(admin.createUser(f.actors.supervisor, data)).rejects.toThrow(/already exists/);
  });

  it("keeps at least one active supervisor", async () => {
    const s = f.users.supervisor;
    const base = { id: s.id, name: s.name, email: s.email, jobTitle: null, departmentId: s.departmentId, password: null };
    await expect(admin.updateUser(f.actors.supervisor, { ...base, role: "SUPERVISOR", active: false })).rejects.toThrow(/own supervisor/);
    const other = await admin.createUser(f.actors.supervisor, { name: "Second Sup", email: "s2@test.local", role: "SUPERVISOR", jobTitle: null, departmentId: f.depts.fo.id, password: "Secret123" });
    const otherActor = { id: other.id, role: "SUPERVISOR" as const, departmentId: other.departmentId };
    await admin.updateUser(otherActor, { ...base, role: "FRONT_OFFICE", active: true }); // allowed: another supervisor remains
    await expect(admin.updateUser(otherActor, { id: other.id, name: other.name, email: other.email, jobTitle: null, departmentId: other.departmentId, password: null, role: "FRONT_OFFICE", active: true })).rejects.toThrow();
  });

  it("protects referenced departments and categories from deletion", async () => {
    await createComplaint(f.actors.frontOffice, input({ categoryId: f.cats.cleanliness.id, departmentId: f.depts.hk.id }));
    await expect(admin.deleteCategory(f.actors.supervisor, f.cats.cleanliness.id)).rejects.toThrow(/Deactivate/);
    await expect(admin.deleteDepartment(f.actors.supervisor, f.depts.hk.id)).rejects.toThrow(/Deactivate/);
    await admin.deleteCategory(f.actors.supervisor, f.cats.maintenance.id);
    expect(await prisma.category.count()).toBe(1);
    const c = await admin.saveCategory(f.actors.supervisor, { name: "Wi-Fi & Technology", description: null, active: true });
    expect(c.slug).toBe("wi-fi-technology");
  });

  it("persists resolution targets", async () => {
    await admin.saveResolutionTargets(f.actors.supervisor, { URGENT: 1, HIGH: 4, MEDIUM: 12, LOW: 48 });
    expect(await getResolutionTargets()).toEqual({ URGENT: 1, HIGH: 4, MEDIUM: 12, LOW: 48 });
    await expect(admin.saveResolutionTargets(f.actors.frontOffice, { URGENT: 1, HIGH: 4, MEDIUM: 12, LOW: 48 })).rejects.toThrow();
  });

  it("changing own password requires the current password", async () => {
    await expect(admin.changeOwnPassword(f.actors.housekeeper, "wrong", "NewPass123")).rejects.toThrow(/incorrect/);
    await admin.changeOwnPassword(f.actors.housekeeper, "Password1", "NewPass123");
    const u = await prisma.user.findUniqueOrThrow({ where: { id: f.users.housekeeper.id } });
    expect(await verifyPassword("NewPass123", u.passwordHash)).toBe(true);
  });
});
