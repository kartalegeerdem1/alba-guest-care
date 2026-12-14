import { prisma, type Db } from "@/lib/db";
import { DEFAULT_RECURRING, DEFAULT_TARGET_HOURS, PRIORITIES, SETTING_KEYS } from "@/lib/constants";
import type { ResolutionTargets } from "@/lib/analytics/types";
import type { RecurringConfig } from "@/lib/analytics/recurring";

async function readNumbers(db: Db, keys: string[]): Promise<Map<string, number>> {
  const rows = await db.setting.findMany({ where: { key: { in: keys } } });
  const map = new Map<string, number>();
  for (const r of rows) {
    const n = Number(r.value);
    if (Number.isFinite(n) && n > 0) map.set(r.key, n);
  }
  return map;
}

/** Resolution targets (hours) per priority, falling back to defaults. */
export async function getResolutionTargets(db: Db = prisma): Promise<ResolutionTargets> {
  const values = await readNumbers(db, PRIORITIES.map(SETTING_KEYS.targetHours));
  return Object.fromEntries(
    PRIORITIES.map((p) => [p, values.get(SETTING_KEYS.targetHours(p)) ?? DEFAULT_TARGET_HOURS[p]]),
  ) as ResolutionTargets;
}

export async function getRecurringConfig(db: Db = prisma): Promise<RecurringConfig & { windowDays: number }> {
  const v = await readNumbers(db, [
    SETTING_KEYS.recurringWindowDays,
    SETTING_KEYS.recurringCategoryThreshold,
    SETTING_KEYS.recurringRoomThreshold,
    SETTING_KEYS.recurringIssueThreshold,
  ]);
  return {
    windowDays: v.get(SETTING_KEYS.recurringWindowDays) ?? DEFAULT_RECURRING.windowDays,
    categoryThreshold: v.get(SETTING_KEYS.recurringCategoryThreshold) ?? DEFAULT_RECURRING.categoryThreshold,
    roomThreshold: v.get(SETTING_KEYS.recurringRoomThreshold) ?? DEFAULT_RECURRING.roomThreshold,
    issueThreshold: v.get(SETTING_KEYS.recurringIssueThreshold) ?? DEFAULT_RECURRING.issueThreshold,
  };
}

export async function saveSettings(
  entries: { key: string; value: string | number; description?: string }[],
  updatedById: number | null,
  db: Db = prisma,
) {
  for (const e of entries) {
    await db.setting.upsert({
      where: { key: e.key },
      create: { key: e.key, value: String(e.value), description: e.description, updatedById },
      update: { value: String(e.value), updatedById },
    });
  }
}
