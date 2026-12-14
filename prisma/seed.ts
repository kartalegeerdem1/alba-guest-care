/**
 * Demonstration seed data. EVERYTHING HERE IS FICTIONAL — guest names, staff
 * names, rooms and complaints were invented for demonstration and are not
 * real Alba Ankara Hotel records.
 *
 * Dates are generated relative to "now" so the dashboard always has recent data.
 * A seeded pseudo-random generator makes the output reproducible.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_RECURRING,
  DEFAULT_TARGET_HOURS,
  PRIORITIES,
  PRIORITY_LABELS,
  PRIORITY_RANK,
  SETTING_KEYS,
  STATUS_LABELS,
  STATUS_RANK,
  type Priority,
  type Source,
  type Status,
} from "../src/lib/constants";

const prisma = new PrismaClient();
const HOUR = 3_600_000;

// Deterministic PRNG (mulberry32)
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261214);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + rand() * (max - min);

export const DEMO_ACCOUNTS = [
  { email: "supervisor@alba-demo.local", password: "Supervisor#2026", name: "Elif Demir", role: "SUPERVISOR", jobTitle: "Front Office Supervisor", dept: "FO" },
  { email: "frontoffice@alba-demo.local", password: "FrontOffice#2026", name: "Mert Kaya", role: "FRONT_OFFICE", jobTitle: "Front Office Agent", dept: "FO" },
  { email: "zeynep.arslan@alba-demo.local", password: "Staff#2026", name: "Zeynep Arslan", role: "FRONT_OFFICE", jobTitle: "Guest Relations Agent", dept: "FO" },
  { email: "can.yildiz@alba-demo.local", password: "Staff#2026", name: "Can Yıldız", role: "FRONT_OFFICE", jobTitle: "Night Auditor", dept: "FO" },
  { email: "deniz.acar@alba-demo.local", password: "Staff#2026", name: "Deniz Acar", role: "FRONT_OFFICE", jobTitle: "Front Office Agent", dept: "FO" },
  { email: "housekeeping@alba-demo.local", password: "Housekeeping#2026", name: "Ayşe Çelik", role: "HOUSEKEEPING", jobTitle: "Executive Housekeeper", dept: "HK" },
  { email: "hakan.ozturk@alba-demo.local", password: "Staff#2026", name: "Hakan Öztürk", role: "HOUSEKEEPING", jobTitle: "Floor Supervisor", dept: "HK" },
  { email: "fatma.sahin@alba-demo.local", password: "Staff#2026", name: "Fatma Şahin", role: "HOUSEKEEPING", jobTitle: "Room Attendant", dept: "HK" },
  { email: "burak.polat@alba-demo.local", password: "Staff#2026", name: "Burak Polat", role: "HOUSEKEEPING", jobTitle: "Room Attendant", dept: "HK" },
] as const;

const DEPARTMENTS = [
  { code: "FO", name: "Front Office", description: "Reception, guest relations and concierge." },
  { code: "HK", name: "Housekeeping", description: "Room cleaning, linen, amenities and public areas." },
  { code: "TS", name: "Technical Service", description: "Maintenance of rooms, HVAC, plumbing and electrics." },
  { code: "FB", name: "Food & Beverage", description: "Breakfast room, room service and bar." },
];

// category → [department code, description templates]
const TEMPLATES: Record<string, { dept: string; texts: string[] }> = {
  "Room Cleanliness": {
    dept: "HK",
    texts: [
      "Guest found hair in the bathroom sink and shower on arrival.",
      "Dust on the desk and bedside tables; room did not look cleaned.",
      "Towels were not replaced although the guest left them on the floor.",
      "Stain on the bed sheet, guest asked for fresh linen.",
      "Bathroom bin was not emptied during daily service.",
      "Guest reported a bad smell in the room, possibly from the carpet.",
    ],
  },
  Maintenance: {
    dept: "TS",
    texts: [
      "Air conditioning is not cooling, room too hot at night.",
      "Shower drain is clogged and water collects in the cabin.",
      "No hot water in the bathroom in the morning.",
      "Bathroom tap is leaking continuously.",
      "Bedside lamp is broken and does not switch on.",
      "Key card does not open the door, guest was locked out.",
      "Heating radiator not working, guest says the room is too cold.",
    ],
  },
  Noise: {
    dept: "FO",
    texts: [
      "Loud music from the neighbouring room after midnight.",
      "Street noise from Kocatepe side; guest requested a quieter room.",
      "Construction noise in the morning disturbed the guest's sleep.",
      "Guests in the corridor were very loud late at night.",
    ],
  },
  "Staff Behaviour": {
    dept: "FO",
    texts: [
      "Guest felt the check-in agent was unfriendly and in a hurry.",
      "Guest said a staff member was rude when asked about late checkout.",
      "Room attendant entered despite the do-not-disturb sign.",
    ],
  },
  "Food and Breakfast": {
    dept: "FB",
    texts: [
      "Breakfast buffet ran out of eggs and was not refilled.",
      "Coffee at breakfast was cold and the machine was out of order.",
      "Limited gluten-free options at breakfast.",
      "Room service order arrived 50 minutes late and cold.",
      "Breakfast area tables were not cleared quickly.",
    ],
  },
  "Room Facilities": {
    dept: "TS",
    texts: [
      "TV remote control not working, channels cannot be changed.",
      "Wi-Fi connection drops repeatedly in the room.",
      "Kettle in the room is missing.",
      "Safe box display is blank, cannot lock valuables.",
      "Minibar not cooling.",
      "Hair dryer is missing from the bathroom.",
    ],
  },
  "Service Quality": {
    dept: "FO",
    texts: [
      "Long waiting time at reception during check-in.",
      "Wake-up call was not made as requested.",
      "Taxi booked via reception did not arrive on time.",
      "Guest waited a long time for luggage to be brought to the room.",
      "Invoice had an incorrect minibar charge.",
    ],
  },
  Other: {
    dept: "FO",
    texts: [
      "Guest asked about parking availability; car park was full.",
      "Elevator was out of service for some time.",
      "Guest found the lobby too cold in the evening.",
    ],
  },
};

const GUESTS = [
  "Demo Guest A. Yılmaz", "Demo Guest J. Weber", "Demo Guest M. Rossi", "Demo Guest S. Kaplan", "Demo Guest L. Martin",
  "Demo Guest O. Güneş", "Demo Guest K. Novak", "Demo Guest P. Ivanova", "Demo Guest R. Haddad", "Demo Guest T. Erdem",
  "Demo Guest N. Dubois", "Demo Guest E. Johansson", null, null, null,
];
const ROOMS = Array.from({ length: 6 }, (_, f) => Array.from({ length: 12 }, (_, r) => `${f + 1}${String(r + 1).padStart(2, "0")}`)).flat();
const SOURCES: Source[] = ["FRONT_DESK", "FRONT_DESK", "PHONE", "IN_ROOM_CALL", "IN_ROOM_CALL", "EMAIL", "GUEST_SURVEY", "ONLINE_REVIEW", "STAFF_OBSERVATION"];

type Plan = {
  category: string;
  text: string;
  room: string;
  daysAgo: number;
  priority: Priority;
  forceStatus?: Status;
};

function priorityFor(category: string, text: string): Priority {
  if (/locked out|leak|no hot water/i.test(text)) return pick(["HIGH", "URGENT"] as const);
  if (category === "Maintenance") return pick(["MEDIUM", "HIGH", "HIGH", "URGENT"] as const);
  if (category === "Room Cleanliness" || category === "Staff Behaviour") return pick(["MEDIUM", "MEDIUM", "HIGH"] as const);
  return pick(["LOW", "LOW", "MEDIUM", "MEDIUM", "HIGH"] as const);
}

function buildPlans(): Plan[] {
  const plans: Plan[] = [
    // Deliberate recurring patterns (for recurring-problem detection)
    { category: "Maintenance", text: "Air conditioning is not cooling, room too hot at night.", room: "304", daysAgo: 24, priority: "HIGH" },
    { category: "Maintenance", text: "Air conditioning makes a loud noise and still not cooling properly.", room: "304", daysAgo: 12, priority: "HIGH" },
    { category: "Maintenance", text: "Guest says the air conditioning in the room stopped working again.", room: "304", daysAgo: 2, priority: "URGENT", forceStatus: "IN_PROGRESS" },
    { category: "Room Cleanliness", text: "Dust under the bed and on the wardrobe shelves.", room: "512", daysAgo: 18, priority: "MEDIUM" },
    { category: "Room Cleanliness", text: "Hair found on the pillow, guest unhappy with cleaning standard.", room: "512", daysAgo: 4, priority: "HIGH", forceStatus: "PENDING" },
    { category: "Noise", text: "Loud music from the neighbouring room after midnight.", room: "208", daysAgo: 9, priority: "MEDIUM" },
    { category: "Noise", text: "Noise from the service lift next to the room during the night.", room: "208", daysAgo: 3, priority: "MEDIUM", forceStatus: "NEW" },
    { category: "Room Facilities", text: "Wi-Fi connection drops repeatedly in the room.", room: "411", daysAgo: 15, priority: "MEDIUM" },
    { category: "Room Facilities", text: "Wi-Fi is very slow, guest cannot join video calls.", room: "607", daysAgo: 8, priority: "MEDIUM" },
    { category: "Room Facilities", text: "No internet connection on the sixth floor, Wi-Fi not found.", room: "610", daysAgo: 1, priority: "HIGH", forceStatus: "NEW" },
    { category: "Food and Breakfast", text: "Breakfast buffet ran out of eggs and was not refilled.", room: "115", daysAgo: 6, priority: "LOW" },
    { category: "Food and Breakfast", text: "Coffee at breakfast was cold and the machine was out of order.", room: "302", daysAgo: 5, priority: "LOW" },
    // Open items that will be overdue → triggers overdue notifications
    { category: "Maintenance", text: "Bathroom tap is leaking continuously.", room: "109", daysAgo: 1.4, priority: "URGENT", forceStatus: "IN_PROGRESS" },
    { category: "Room Cleanliness", text: "Bathroom bin was not emptied during daily service.", room: "406", daysAgo: 2.5, priority: "MEDIUM", forceStatus: "NEW" },
    { category: "Service Quality", text: "Invoice had an incorrect minibar charge.", room: "203", daysAgo: 4.2, priority: "LOW", forceStatus: "PENDING" },
    // Fresh items that are still within target
    { category: "Room Cleanliness", text: "Towels were not replaced although the guest left them on the floor.", room: "215", daysAgo: 0.1, priority: "MEDIUM", forceStatus: "NEW" },
    { category: "Staff Behaviour", text: "Guest felt the check-in agent was unfriendly and in a hurry.", room: "118", daysAgo: 0.3, priority: "MEDIUM", forceStatus: "NEW" },
  ];
  const categories = Object.keys(TEMPLATES);
  // Category weights: cleanliness & maintenance occur most often.
  const weighted = categories.flatMap((c) => Array(c === "Room Cleanliness" || c === "Maintenance" ? 3 : c === "Other" ? 1 : 2).fill(c));
  while (plans.length < 54) {
    const category = pick(weighted);
    const text = pick(TEMPLATES[category].texts);
    plans.push({ category, text, room: pick(ROOMS), daysAgo: between(0.5, 120), priority: priorityFor(category, text) });
  }
  return plans;
}

/** Realistic resolution duration (hours) by priority; ~15% breach their target. */
function resolutionDuration(priority: Priority): number {
  const target = DEFAULT_TARGET_HOURS[priority];
  return rand() < 0.15 ? target * between(1.2, 3) : target * between(0.1, 0.95);
}

async function main() {
  console.log("Resetting database…");
  await prisma.notification.deleteMany();
  await prisma.complaintHistory.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.user.deleteMany();
  await prisma.category.deleteMany();
  await prisma.department.deleteMany();

  const depts = new Map<string, { id: number; name: string }>();
  for (const d of DEPARTMENTS) depts.set(d.code, await prisma.department.create({ data: d }));

  const categories = new Map<string, number>();
  for (const [i, name] of DEFAULT_CATEGORIES.entries()) {
    const c = await prisma.category.create({
      data: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), sortOrder: i },
    });
    categories.set(name, c.id);
  }

  const users: { id: number; role: string; deptCode: string; name: string }[] = [];
  for (const a of DEMO_ACCOUNTS) {
    const u = await prisma.user.create({
      data: {
        email: a.email,
        name: a.name,
        role: a.role,
        jobTitle: a.jobTitle,
        departmentId: depts.get(a.dept)!.id,
        passwordHash: await bcrypt.hash(a.password, 10),
      },
    });
    users.push({ id: u.id, role: a.role, deptCode: a.dept, name: a.name });
  }
  const supervisor = users[0];
  const frontOffice = users.filter((u) => u.role === "FRONT_OFFICE" || u.role === "SUPERVISOR");
  const housekeeping = users.filter((u) => u.role === "HOUSEKEEPING");

  await prisma.setting.createMany({
    data: [
      ...PRIORITIES.map((p) => ({ key: SETTING_KEYS.targetHours(p), value: String(DEFAULT_TARGET_HOURS[p]), description: `Resolution target for ${PRIORITY_LABELS[p]} priority (hours)` })),
      { key: SETTING_KEYS.recurringWindowDays, value: String(DEFAULT_RECURRING.windowDays), description: "Dashboard recurring-problem window (days)" },
      { key: SETTING_KEYS.recurringCategoryThreshold, value: String(DEFAULT_RECURRING.categoryThreshold), description: "Complaints in a category to flag it as recurring" },
      { key: SETTING_KEYS.recurringRoomThreshold, value: String(DEFAULT_RECURRING.roomThreshold), description: "Complaints in the same room & category to flag a repeat issue" },
      { key: SETTING_KEYS.recurringIssueThreshold, value: String(DEFAULT_RECURRING.issueThreshold), description: "Complaints mentioning the same issue keyword to flag it" },
      { key: "system.demoData", value: "true", description: "Database contains fictional demonstration data" },
    ],
  });

  const now = Date.now();
  const plans = buildPlans().sort((a, b) => b.daysAgo - a.daysAgo); // oldest first → ids follow time
  let created = 0;

  for (const plan of plans) {
    const reportedAt = new Date(now - plan.daysAgo * 24 * HOUR - Math.floor(rand() * 60) * 60_000);
    const deptCode = TEMPLATES[plan.category]?.dept ?? "FO";
    const dept = depts.get(deptCode)!;
    const creator = pick(frontOffice);
    const assignee = deptCode === "HK" ? pick(housekeeping) : deptCode === "FO" && rand() < 0.6 ? pick(frontOffice) : null;

    // Decide status: older complaints are mostly finished.
    let status: Status;
    let resolvedAt: Date | null = null;
    let closedAt: Date | null = null;
    if (plan.forceStatus) {
      status = plan.forceStatus;
    } else {
      const duration = resolutionDuration(plan.priority);
      const resolvedTime = reportedAt.getTime() + duration * HOUR;
      const unresolvedChance = plan.daysAgo > 10 ? 0.05 : 0.3;
      if (resolvedTime < now && rand() > unresolvedChance) {
        resolvedAt = new Date(resolvedTime);
        const closeTime = resolvedTime + between(2, 48) * HOUR;
        if (closeTime < now && plan.daysAgo > 3 && rand() < 0.6) {
          status = "CLOSED";
          closedAt = new Date(closeTime);
        } else status = "RESOLVED";
      } else {
        status = pick(["IN_PROGRESS", "PENDING", "NEW"] as const);
      }
    }
    const resolutionNotes = resolvedAt
      ? pick([
          "Issue checked and fixed; guest informed and satisfied.",
          "Room re-cleaned by housekeeping and inspected by floor supervisor.",
          "Technician repaired the fault; tested together with the guest.",
          "Apologised to the guest and offered a complimentary drink.",
          "Guest moved to another room of the same type.",
          "Replacement item delivered to the room.",
        ])
      : status === "PENDING"
        ? "Waiting for spare part / guest availability."
        : null;

    const complaint = await prisma.complaint.create({
      data: {
        code: `TMP-${created}`,
        guestName: pick(GUESTS),
        roomNumber: plan.room,
        reportedAt,
        description: plan.text,
        source: pick(SOURCES),
        priority: plan.priority,
        priorityRank: PRIORITY_RANK[plan.priority],
        status,
        statusRank: STATUS_RANK[status],
        resolutionNotes,
        resolvedAt,
        closedAt,
        categoryId: categories.get(plan.category)!,
        departmentId: dept.id,
        assigneeId: assignee?.id ?? null,
        createdById: creator.id,
        createdAt: reportedAt,
      },
    });
    const code = `CMP-${reportedAt.getFullYear()}-${String(complaint.id).padStart(4, "0")}`;
    await prisma.complaint.update({ where: { id: complaint.id }, data: { code } });

    // History consistent with the final state
    const history: { action: string; field?: string; oldValue?: string; newValue?: string; note?: string; actorId: number; createdAt: Date }[] = [
      { action: "CREATED", note: `Registered with ${PRIORITY_LABELS[plan.priority]} priority.`, actorId: creator.id, createdAt: reportedAt },
      { action: "DEPARTMENT_ASSIGNED", field: "department", newValue: dept.name, actorId: creator.id, createdAt: new Date(reportedAt.getTime() + 60_000) },
    ];
    const worker = assignee ?? creator;
    if (assignee) history.push({ action: "EMPLOYEE_ASSIGNED", field: "assignee", newValue: assignee.name, actorId: creator.id, createdAt: new Date(reportedAt.getTime() + 120_000) });
    if (status !== "NEW") {
      const startAt = new Date(Math.min(reportedAt.getTime() + 0.2 * HOUR, resolvedAt?.getTime() ?? now));
      history.push({ action: "STATUS_CHANGED", field: "status", oldValue: STATUS_LABELS.NEW, newValue: STATUS_LABELS.IN_PROGRESS, actorId: worker.id, createdAt: startAt });
    }
    if (status === "PENDING") {
      history.push({ action: "STATUS_CHANGED", field: "status", oldValue: STATUS_LABELS.IN_PROGRESS, newValue: STATUS_LABELS.PENDING, note: resolutionNotes ?? undefined, actorId: worker.id, createdAt: new Date(reportedAt.getTime() + 0.5 * HOUR) });
    }
    if (resolvedAt) {
      history.push({ action: "RESOLVED", field: "status", oldValue: STATUS_LABELS.IN_PROGRESS, newValue: STATUS_LABELS.RESOLVED, note: resolutionNotes ?? undefined, actorId: worker.id, createdAt: resolvedAt });
    }
    if (closedAt) {
      history.push({ action: "STATUS_CHANGED", field: "status", oldValue: STATUS_LABELS.RESOLVED, newValue: STATUS_LABELS.CLOSED, actorId: supervisor.id, createdAt: closedAt });
    }
    await prisma.complaintHistory.createMany({ data: history.map((h) => ({ ...h, complaintId: complaint.id, complaintCode: code })) });

    // A few realistic notifications for recent complaints
    if (plan.daysAgo < 7) {
      const recipients = new Set<number>([supervisor.id, ...users.filter((u) => u.deptCode === deptCode).map((u) => u.id)]);
      recipients.delete(creator.id);
      await prisma.notification.createMany({
        data: [...recipients].map((userId) => ({
          userId,
          complaintId: complaint.id,
          type: "NEW_COMPLAINT",
          title: `New ${PRIORITY_LABELS[plan.priority].toLowerCase()}-priority complaint ${code}`,
          message: `Room ${plan.room} · ${plan.category}: ${plan.text}`,
          createdAt: reportedAt,
          readAt: plan.daysAgo > 3 ? new Date(reportedAt.getTime() + HOUR) : null,
        })),
      });
    }
    created++;
  }

  // Mark old open complaints as already notified, so the overdue job only
  // raises notifications for the recent, demonstrative ones on first load.
  await prisma.complaint.updateMany({
    where: { status: { in: ["NEW", "IN_PROGRESS", "PENDING"] }, reportedAt: { lt: new Date(now - 10 * 24 * HOUR) } },
    data: { overdueNotifiedAt: new Date(now) },
  });

  console.log(`Seeded ${DEPARTMENTS.length} departments, ${DEFAULT_CATEGORIES.length} categories, ${users.length} users, ${created} complaints.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
