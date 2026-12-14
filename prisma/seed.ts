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
import { slugify } from "../src/lib/utils/slug";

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
  { email: "supervisor@alba-demo.local", password: "Supervisor#2026", name: "Elif Demir", role: "SUPERVISOR", jobTitle: "Ön Büro Şefi", dept: "FO" },
  { email: "frontoffice@alba-demo.local", password: "FrontOffice#2026", name: "Mert Kaya", role: "FRONT_OFFICE", jobTitle: "Resepsiyonist", dept: "FO" },
  { email: "zeynep.arslan@alba-demo.local", password: "Staff#2026", name: "Zeynep Arslan", role: "FRONT_OFFICE", jobTitle: "Misafir İlişkileri", dept: "FO" },
  { email: "can.yildiz@alba-demo.local", password: "Staff#2026", name: "Can Yıldız", role: "FRONT_OFFICE", jobTitle: "Gece Müdürü", dept: "FO" },
  { email: "deniz.acar@alba-demo.local", password: "Staff#2026", name: "Deniz Acar", role: "FRONT_OFFICE", jobTitle: "Resepsiyonist", dept: "FO" },
  { email: "housekeeping@alba-demo.local", password: "Housekeeping#2026", name: "Ayşe Çelik", role: "HOUSEKEEPING", jobTitle: "Kat Hizmetleri Müdürü", dept: "HK" },
  { email: "hakan.ozturk@alba-demo.local", password: "Staff#2026", name: "Hakan Öztürk", role: "HOUSEKEEPING", jobTitle: "Kat Şefi", dept: "HK" },
  { email: "fatma.sahin@alba-demo.local", password: "Staff#2026", name: "Fatma Şahin", role: "HOUSEKEEPING", jobTitle: "Oda Görevlisi", dept: "HK" },
  { email: "burak.polat@alba-demo.local", password: "Staff#2026", name: "Burak Polat", role: "HOUSEKEEPING", jobTitle: "Oda Görevlisi", dept: "HK" },
] as const;

const DEPARTMENTS = [
  { code: "FO", name: "Ön Büro", description: "Resepsiyon, misafir ilişkileri ve konsiyerj." },
  { code: "HK", name: "Kat Hizmetleri", description: "Oda temizliği, çarşaf-havlu, buklet ve genel alanlar." },
  { code: "TS", name: "Teknik Servis", description: "Oda bakımı, klima, tesisat ve elektrik." },
  { code: "FB", name: "Yiyecek & İçecek", description: "Kahvaltı salonu, oda servisi ve bar." },
];

// category → [department code, description templates]
const TEMPLATES: Record<string, { dept: string; texts: string[] }> = {
  "Oda Temizliği": {
    dept: "HK",
    texts: [
      "Misafir girişte lavabo ve duşta saç buldu.",
      "Masa ve komodinlerde toz var; oda temizlenmemiş görünüyor.",
      "Misafir havluları yere bırakmasına rağmen havlular değiştirilmedi.",
      "Çarşafta leke var, misafir temiz nevresim istedi.",
      "Günlük temizlikte banyo çöpü boşaltılmadı.",
      "Odada kötü koku var, muhtemelen halıdan geliyor.",
    ],
  },
  "Bakım / Arıza": {
    dept: "TS",
    texts: [
      "Klima soğutmuyor, oda gece çok sıcak.",
      "Duş gideri tıkalı, kabinde su birikiyor.",
      "Sabah banyoda sıcak su yok.",
      "Banyodaki musluk sürekli damlatıyor.",
      "Başucu lambası bozuk, yanmıyor.",
      "Oda kartı kapıyı açmıyor, misafir dışarıda kaldı.",
      "Kalorifer çalışmıyor, misafir odanın çok soğuk olduğunu söylüyor.",
    ],
  },
  "Gürültü": {
    dept: "FO",
    texts: [
      "Gece yarısından sonra yan odadan yüksek sesli müzik geliyor.",
      "Kocatepe tarafından sokak gürültüsü; misafir daha sessiz bir oda istedi.",
      "Sabah saatlerindeki inşaat gürültüsü misafirin uykusunu böldü.",
      "Koridordaki misafirler gece geç saatte çok gürültülüydü.",
    ],
  },
  "Personel Davranışı": {
    dept: "FO",
    texts: [
      "Misafir, giriş işlemini yapan personeli aceleci ve soğuk buldu.",
      "Misafir, geç çıkış sorduğunda bir personelin kaba davrandığını söyledi.",
      "Oda görevlisi 'Rahatsız Etmeyin' kartına rağmen odaya girdi.",
    ],
  },
  "Yemek ve Kahvaltı": {
    dept: "FB",
    texts: [
      "Kahvaltı açık büfesinde yumurta bitti ve yenilenmedi.",
      "Kahvaltıda kahve soğuktu, kahve makinesi arızalıydı.",
      "Kahvaltıda glütensiz seçenek çok az.",
      "Oda servisi siparişi 50 dakika gecikti ve soğuk geldi.",
      "Kahvaltı salonunda masalar geç toplandı.",
    ],
  },
  "Oda Olanakları": {
    dept: "TS",
    texts: [
      "Televizyon kumandası çalışmıyor, kanal değiştirilemiyor.",
      "Odada Wi-Fi bağlantısı sürekli kopuyor.",
      "Odada su ısıtıcı yok.",
      "Kasa ekranı boş, değerli eşyalar kilitlenemiyor.",
      "Minibar soğutmuyor.",
      "Banyoda saç kurutma makinesi yok.",
    ],
  },
  "Hizmet Kalitesi": {
    dept: "FO",
    texts: [
      "Giriş sırasında resepsiyonda uzun süre beklendi.",
      "İstenen uyandırma araması yapılmadı.",
      "Resepsiyondan ayarlanan taksi zamanında gelmedi.",
      "Misafir bavullarının odaya çıkarılmasını uzun süre bekledi.",
      "Faturada hatalı bir minibar ücreti vardı.",
    ],
  },
  "Diğer": {
    dept: "FO",
    texts: [
      "Misafir otopark sordu; otopark doluydu.",
      "Asansör bir süre hizmet dışı kaldı.",
      "Misafir akşam saatlerinde lobiyi çok soğuk buldu.",
    ],
  },
};

const GUESTS = [
  "Demo Misafir A. Yılmaz", "Demo Misafir J. Weber", "Demo Misafir M. Rossi", "Demo Misafir S. Kaplan", "Demo Misafir L. Martin",
  "Demo Misafir O. Güneş", "Demo Misafir K. Novak", "Demo Misafir P. Ivanova", "Demo Misafir R. Haddad", "Demo Misafir T. Erdem",
  "Demo Misafir N. Dubois", "Demo Misafir E. Johansson", null, null, null,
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
  if (/dışarıda kaldı|damlatıyor|sıcak su yok/i.test(text)) return pick(["HIGH", "URGENT"] as const);
  if (category === "Bakım / Arıza") return pick(["MEDIUM", "HIGH", "HIGH", "URGENT"] as const);
  if (category === "Oda Temizliği" || category === "Personel Davranışı") return pick(["MEDIUM", "MEDIUM", "HIGH"] as const);
  return pick(["LOW", "LOW", "MEDIUM", "MEDIUM", "HIGH"] as const);
}

function buildPlans(): Plan[] {
  const plans: Plan[] = [
    // Deliberate recurring patterns (for recurring-problem detection)
    { category: "Bakım / Arıza", text: "Klima soğutmuyor, oda gece çok sıcak.", room: "304", daysAgo: 24, priority: "HIGH" },
    { category: "Bakım / Arıza", text: "Klima çok ses yapıyor ve hâlâ düzgün soğutmuyor.", room: "304", daysAgo: 12, priority: "HIGH" },
    { category: "Bakım / Arıza", text: "Misafir odadaki klimanın yine çalışmadığını söylüyor.", room: "304", daysAgo: 2, priority: "URGENT", forceStatus: "IN_PROGRESS" },
    { category: "Oda Temizliği", text: "Yatağın altında ve dolap raflarında toz var.", room: "512", daysAgo: 18, priority: "MEDIUM" },
    { category: "Oda Temizliği", text: "Yastıkta saç bulundu, misafir temizlik standardından memnun değil.", room: "512", daysAgo: 4, priority: "HIGH", forceStatus: "PENDING" },
    { category: "Gürültü", text: "Gece yarısından sonra yan odadan yüksek sesli müzik geliyor.", room: "208", daysAgo: 9, priority: "MEDIUM" },
    { category: "Gürültü", text: "Gece boyunca odanın yanındaki servis asansöründen gürültü geliyor.", room: "208", daysAgo: 3, priority: "MEDIUM", forceStatus: "NEW" },
    { category: "Oda Olanakları", text: "Odada Wi-Fi bağlantısı sürekli kopuyor.", room: "411", daysAgo: 15, priority: "MEDIUM" },
    { category: "Oda Olanakları", text: "Wi-Fi çok yavaş, misafir görüntülü görüşmeye katılamıyor.", room: "607", daysAgo: 8, priority: "MEDIUM" },
    { category: "Oda Olanakları", text: "Altıncı katta internet yok, Wi-Fi ağı görünmüyor.", room: "610", daysAgo: 1, priority: "HIGH", forceStatus: "NEW" },
    { category: "Yemek ve Kahvaltı", text: "Kahvaltı açık büfesinde yumurta bitti ve yenilenmedi.", room: "115", daysAgo: 6, priority: "LOW" },
    { category: "Yemek ve Kahvaltı", text: "Kahvaltıda kahve soğuktu, kahve makinesi arızalıydı.", room: "302", daysAgo: 5, priority: "LOW" },
    // Open items that will be overdue → triggers overdue notifications
    { category: "Bakım / Arıza", text: "Banyodaki musluk sürekli damlatıyor.", room: "109", daysAgo: 1.4, priority: "URGENT", forceStatus: "IN_PROGRESS" },
    { category: "Oda Temizliği", text: "Günlük temizlikte banyo çöpü boşaltılmadı.", room: "406", daysAgo: 2.5, priority: "MEDIUM", forceStatus: "NEW" },
    { category: "Hizmet Kalitesi", text: "Faturada hatalı bir minibar ücreti vardı.", room: "203", daysAgo: 4.2, priority: "LOW", forceStatus: "PENDING" },
    // Fresh items that are still within target
    { category: "Oda Temizliği", text: "Misafir havluları yere bırakmasına rağmen havlular değiştirilmedi.", room: "215", daysAgo: 0.1, priority: "MEDIUM", forceStatus: "NEW" },
    { category: "Personel Davranışı", text: "Misafir, giriş işlemini yapan personeli aceleci ve soğuk buldu.", room: "118", daysAgo: 0.3, priority: "MEDIUM", forceStatus: "NEW" },
  ];
  const categories = Object.keys(TEMPLATES);
  // Category weights: cleanliness & maintenance occur most often.
  const weighted = categories.flatMap((c) => Array(c === "Oda Temizliği" || c === "Bakım / Arıza" ? 3 : c === "Diğer" ? 1 : 2).fill(c));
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
      data: { name, slug: slugify(name), sortOrder: i },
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
      ...PRIORITIES.map((p) => ({ key: SETTING_KEYS.targetHours(p), value: String(DEFAULT_TARGET_HOURS[p]), description: `${PRIORITY_LABELS[p]} öncelik için çözüm hedefi (saat)` })),
      { key: SETTING_KEYS.recurringWindowDays, value: String(DEFAULT_RECURRING.windowDays), description: "Tekrarlayan sorun analiz penceresi (gün)" },
      { key: SETTING_KEYS.recurringCategoryThreshold, value: String(DEFAULT_RECURRING.categoryThreshold), description: "Kategoriyi tekrarlayan saymak için gereken şikâyet sayısı" },
      { key: SETTING_KEYS.recurringRoomThreshold, value: String(DEFAULT_RECURRING.roomThreshold), description: "Aynı oda ve kategoride tekrar saymak için gereken şikâyet sayısı" },
      { key: SETTING_KEYS.recurringIssueThreshold, value: String(DEFAULT_RECURRING.issueThreshold), description: "Aynı sorun anahtar kelimesi için gereken şikâyet sayısı" },
      { key: "system.demoData", value: "true", description: "Veritabanı kurgusal demo verisi içeriyor" },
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
          "Sorun kontrol edilip giderildi; misafir bilgilendirildi ve memnun.",
          "Oda kat hizmetleri tarafından yeniden temizlendi, kat şefi kontrol etti.",
          "Teknisyen arızayı giderdi; misafirle birlikte test edildi.",
          "Misafirden özür dilendi ve ikram içecek sunuldu.",
          "Misafir aynı tipte başka bir odaya taşındı.",
          "Yenisi odaya teslim edildi.",
        ])
      : status === "PENDING"
        ? "Yedek parça / misafirin uygun olması bekleniyor."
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
      { action: "CREATED", note: `${PRIORITY_LABELS[plan.priority]} öncelikle kaydedildi.`, actorId: creator.id, createdAt: reportedAt },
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
          title: `Yeni ${PRIORITY_LABELS[plan.priority].toLocaleLowerCase("tr-TR")} öncelikli şikâyet: ${code}`,
          message: `Oda ${plan.room} · ${plan.category}: ${plan.text}`,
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
