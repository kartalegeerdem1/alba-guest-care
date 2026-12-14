# Alba Guest Care: Guest Feedback & Complaint Management System

An internal web application for **Alba Ankara Hotel** (Kocatepe, Kızılay, Ankara). It replaces paper complaint forms and logbooks with one shared system: Front Office registers complaints, Housekeeping works on the ones assigned to it, and the Front Office Supervisor oversees everything through live dashboards, analytics and reports.

> **Demonstration data is fictional.** Every guest, staff member, room and complaint in the seed data was invented for demonstration. None of it is a real Alba Hotel record, and nothing here implies the hotel has approved any feature.

---

## Technology stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router, Server Components, Server Actions) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4, shadcn/ui-style components on Radix UI primitives |
| Database | SQLite through the Prisma ORM 6 (migrations + seed script) |
| Charts | Recharts |
| Icons | Lucide React |
| Validation | Zod (shared by the server and the forms) |
| Auth | bcrypt-hashed passwords and a signed HS256 session cookie (httpOnly) via `jose` |
| Tests | Vitest (unit + database integration tests) |

It runs entirely on your machine. It needs no paid services, API keys, e-mail/SMS providers or cloud infrastructure, and fonts are bundled through npm, so it also works offline.

---

## Installation

Requirements: **Node.js 20 or newer** (tested with Node 22) and npm.

```bash
cd alba-feedback
npm run setup
```

`npm run setup` does four things:
1. creates `.env` from `.env.example` if it doesn't exist yet,
2. installs the dependencies (and generates the Prisma client),
3. applies the database migrations (this creates `prisma/dev.db`),
4. seeds the demonstration data.

### Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite file location. Default `file:./dev.db` (that is, `prisma/dev.db`). |
| `AUTH_SECRET` | Secret used to sign session cookies. **Change it** for any shared installation (at least 16 characters). |
| `INSECURE_COOKIES` | Optional. Set to `true` only if you run the *production* build over plain HTTP on a hostname other than `localhost` (for example, a LAN IP). Otherwise the browser drops the secure session cookie. |

---

## Running the application

Development mode (hot reload):

```bash
npm run dev
```

Production mode (faster; recommended for day-to-day use):

```bash
npm run build
npm start
```

Then open **http://localhost:3000**.

---

## Demonstration accounts

| Role | Email | Password |
|---|---|---|
| **Front Office Supervisor** | `supervisor@alba-demo.local` | `Supervisor#2026` |
| **Front Office** | `frontoffice@alba-demo.local` | `FrontOffice#2026` |
| **Housekeeping** | `housekeeping@alba-demo.local` | `Housekeeping#2026` |

The seed creates six more fictional staff accounts (nine in total), all with the password `Staff#2026`:
`zeynep.arslan@`, `can.yildiz@`, `deniz.acar@` (Front Office) and `hakan.ozturk@`, `fatma.sahin@`, `burak.polat@` (Housekeeping), all `…@alba-demo.local`.

---

## Database

* **Location:** `prisma/dev.db`, a single SQLite file. Data persists across restarts.
* **Browse and edit visually:** `npm run db:studio` opens Prisma Studio at http://localhost:5555.
* **Any SQLite tool** (DB Browser for SQLite, DBeaver, `sqlite3 prisma/dev.db`) can open the file.
* **Reset to fresh demo data:** `npm run db:reset` (drops the data, re-applies the migrations and re-seeds).
* **Re-seed only:** `npm run db:seed`.
* **Schema:** `prisma/schema.prisma`. **Migrations:** `prisma/migrations/`.

### Data model

| Model | Purpose |
|---|---|
| `User` | Staff accounts: role, department, bcrypt password hash, active flag |
| `Department` | Front Office, Housekeeping, Technical Service, Food & Beverage (editable) |
| `Category` | The 8 required complaint categories (editable; can be deactivated) |
| `Complaint` | The complaint itself: readable code (`CMP-2026-0042`), guest, room, time, category, source, priority, status, department, assignee, resolution notes and dates, creator, timestamps |
| `ComplaintHistory` | Audit trail of every change (status, priority, reassignment, edits, notes, resolution, deletion) |
| `Notification` | Internal per-user notifications with read/unread state |
| `Setting` | Key/value configuration (resolution targets, recurring-problem thresholds) |

Integrity rules:
* Foreign keys use `RESTRICT`, so a department or category that is still in use cannot be deleted. Deactivate it instead.
* **Deleting a complaint keeps its audit trail.** A `DELETED` history entry is written first, and history rows keep the complaint code with `complaintId` set to `NULL`. Notifications are kept as well.
* Every multi-step write (complaint + history + notifications) runs inside **one database transaction**.
* Staff accounts are deactivated rather than deleted, and at least one active supervisor must always remain.

---

## Main features

### Roles and permissions (enforced on the server)
| | Supervisor | Front Office | Housekeeping |
|---|:-:|:-:|:-:|
| Dashboard | ✓ (all) | ✓ (all) | ✓ (own department) |
| View complaints | all | all | assigned to Housekeeping / to them |
| Register complaints | ✓ | ✓ | – |
| Edit details, assign, change priority | ✓ | ✓ | – |
| Update status / resolution notes | ✓ | ✓ | ✓ (In Progress, Pending = *further action needed*, Resolved = *completed*) |
| Close / re-open | ✓ / ✓ | ✓ / – | – |
| Delete | ✓ | – | – |
| Analytics, reports, CSV export | ✓ | ✓ | – |
| Settings (staff, departments, categories, targets) | ✓ | own password | own password |

Every rule lives in `src/lib/auth/permissions.ts` and is checked again inside the service layer and the route handlers. Hidden buttons are only a convenience, not the protection.

### Complaint management
* Create, view, edit, and delete (supervisor only; you must type `DELETE` to confirm).
* Assign to a department and/or an employee. An employee must belong to the chosen department.
* **Status workflow (state machine):** `New → In Progress ⇄ Pending → Resolved → Closed`, with re-open back to In Progress. Invalid transitions (for example New → Closed) are rejected, and resolving requires resolution notes.
* A complete history timeline on every complaint, plus free-form progress notes.
* A priority suggestion while registering (based on keywords such as *leak*, *locked out* or *no hot water*). Staff always make the final choice.

### Search, filtering and data management
Free-text search by complaint ID, guest name, room number or description. Combinable filters for status (multi-select), priority (multi-select), category, department, employee, date range and *overdue only*. You can sort by date, priority, status, last update or room, change the sort direction, page through results, and clear all filters at once. Everything lives in the URL, so a filtered view can be shared or bookmarked.

### Dashboard
KPI cards (Total, New, In Progress, Resolved, Overdue, Resolution rate) and charts: complaints over time, by category, by status, by priority, department performance, and a 12-month trend. It also has lists for *Needs attention* (ranked by attention score), *Overdue*, *Recent complaints* and *Most reported categories*. The period selector offers Daily, Weekly, Monthly, Quarter, Year or a Custom range. Every figure is computed from the database on each request.

### Analytics and reporting
* **A. Category analysis:** frequency and percentage per category.
* **B. Time-based analysis:** volume per day, week and month, the busiest period, and a weekday pattern.
* **C. Resolution performance:** average, median, fastest and slowest resolution (with complaint ID), resolution rate, unresolved count, and the share resolved within target. Each figure is compared with the previous period.
* **D. Department performance:** assigned, resolved, outstanding and overdue complaints, average resolution time and rate.
* **E. Recurring problem detection:** see below.
* **F. Reporting:** a printable report (*Print / Save as PDF*), a **CSV export of complaint records** (respects the current filters), and a **CSV analytical summary** of every section.

### Notifications
Internal notifications are created when a complaint is **registered**, **assigned to another department or employee**, **escalated in priority**, becomes **overdue**, or is **resolved**. The notification centre shows read/unread state, lets you mark items read or unread or mark all as read, and has an unread badge in the top bar and sidebar.

### Settings (supervisor)
Manage employee accounts (create, edit, deactivate, reset password), departments, complaint categories, **resolution targets per priority**, and recurring-problem thresholds. The system tab shows record counts, versions and the stored configuration. Every user can change their own password.

---

## Business logic and algorithms

Each algorithm is a pure, separately tested function in `src/lib/analytics/`:

| Algorithm | File | How it works |
|---|---|---|
| Dynamic statistics | `statistics.ts` | Frequency/percentage distributions and KPI calculation over stored records |
| Resolution time | `resolution.ts` | `resolvedAt − reportedAt`; average, median, fastest, slowest; rate = resolved ÷ total (`null`, never a fake 0%, for an empty set) |
| Overdue detection | `overdue.ts` | `deadline = reportedAt + target[priority]`. An open complaint (New, In Progress or Pending) past its deadline is overdue. Targets are configurable (defaults: Urgent 2h, High 8h, Medium 24h, Low 72h). |
| Overdue notifications | `services/notifications.ts` | Runs whenever pages load (no cron needed). A conditional update "claims" each overdue complaint so it is notified **once**, and the flag resets when the priority, the reported time or the targets change. |
| Recurring problems | `recurring.ts` | Three transparent rules: (1) a category with ≥ N complaints in the period, with its trend against the previous period; (2) the same **room + category** at least *k* times; (3) **issue keywords** (air conditioning, Wi-Fi, hot water and so on, in English and Turkish) found in ≥ M descriptions, listing the rooms involved. |
| Department performance | `department.ts` | Groups by department; unassigned complaints stay visible as "Unassigned" |
| Time series | `timeseries.ts` | Day, ISO week or month buckets with zero-filled gaps; weekday distribution |
| Filtering and sorting | `services/complaint-query.ts` | Builds one Prisma query from all criteria. Priority and status sort by severity rank, not alphabetically. Housekeeping row-level scoping is applied in the query itself. |
| Prioritisation | `prioritisation.ts` | Attention score = priority weight (40/25/12/5) + time pressure (up to 45) + overdue (+20) + not started (+5) + repeat room issue (+10). The reasons are shown in the UI. |

---

## Project structure

```
alba-feedback/
├── prisma/
│   ├── schema.prisma           # relational schema
│   ├── migrations/             # SQL migrations
│   └── seed.ts                 # fictional demo data (54 complaints, 9 staff)
├── src/
│   ├── middleware.ts           # redirects unauthenticated requests to /login
│   ├── app/
│   │   ├── login/              # sign-in page
│   │   ├── (app)/              # authenticated area (shared shell layout)
│   │   │   ├── dashboard/  complaints/  complaints/new/  complaints/[id]/(edit)
│   │   │   ├── analytics/  analytics/report/  notifications/  settings/
│   │   ├── actions/            # server actions (validate → service → revalidate)
│   │   └── api/export/         # CSV endpoints (complaints, analytics summary)
│   ├── components/
│   │   ├── ui/                 # design-system primitives (button, input, dialog…)
│   │   ├── layout/ complaints/ dashboard/ charts/ analytics/ settings/
│   └── lib/
│       ├── constants.ts        # roles, statuses, priorities, sources, settings keys
│       ├── db.ts               # Prisma client
│       ├── auth/               # password hashing, session token, permissions
│       ├── validation/         # Zod schemas
│       ├── services/           # database operations & business workflows
│       ├── analytics/          # pure algorithms (tested)
│       └── utils/              # formatting, CSV
└── tests/
    ├── unit/                   # algorithms, workflow, permissions, validation, CSV
    └── integration/            # services against a real SQLite test database
```

---

## Testing

```bash
npm test            # all automated tests (unit + integration)
npm run typecheck   # TypeScript
npm run lint        # ESLint
```

Integration tests run against a separate database (`prisma/test.db`). It is rebuilt from the migrations on every run, so your demo data is never touched.

**Automated coverage (55 tests):** resolution and overdue maths, SLA states, distributions, KPIs, time bucketing, department performance, recurring detection, the attention score and priority suggestion, the status state machine, role permissions, Zod validation, URL filter parsing, CSV escaping (including formula-injection protection), and date ranges. The integration tests cover complaint creation (codes, history, notifications, transactions), server-side RBAC, the whole status workflow, priority escalation, reassignment, field-level edit history, deletion that keeps the audit trail, one-time overdue notifications, per-user read state, combined search/filter/sort/pagination, the housekeeping scope, persistence through a fresh connection, and administration rules.

---

## Notes and limitations

* SQLite is designed for one server process. That suits a single-hotel installation with about nine users, but a multi-server deployment would need PostgreSQL. With Prisma that switch is mostly a one-line change of `provider`.
* Text search is case-insensitive for Latin letters. Turkish-specific case folding (`İ/i`, `I/ı`) follows SQLite's default behaviour.
* Dates are bucketed and displayed in the server's time zone, so run the server with the hotel's time zone (Europe/Istanbul).
* PDF output comes from the browser's *Print → Save as PDF* on the report page. No server-side PDF engine is bundled.
