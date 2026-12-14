/**
 * Central definitions of enumerated domain values.
 * SQLite has no enum type, so these lists are the single source of truth
 * for validation (Zod), UI labels and business rules.
 */

export const ROLES = ["SUPERVISOR", "FRONT_OFFICE", "HOUSEKEEPING"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  SUPERVISOR: "Front Office Supervisor",
  FRONT_OFFICE: "Front Office",
  HOUSEKEEPING: "Housekeeping",
};

export const STATUSES = ["NEW", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<Status, string> = {
  NEW: "New",
  IN_PROGRESS: "In Progress",
  PENDING: "Pending",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};
/** Statuses that count as "open" (still require work). */
export const OPEN_STATUSES: Status[] = ["NEW", "IN_PROGRESS", "PENDING"];
/** Statuses that count as "resolved" for KPI purposes. */
export const DONE_STATUSES: Status[] = ["RESOLVED", "CLOSED"];

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};
/** Ordinal rank used for sorting and for detecting priority increases. */
export const PRIORITY_RANK: Record<Priority, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, URGENT: 4 };
export const STATUS_RANK: Record<Status, number> = {
  NEW: 1,
  IN_PROGRESS: 2,
  PENDING: 3,
  RESOLVED: 4,
  CLOSED: 5,
};

export const SOURCES = [
  "FRONT_DESK",
  "PHONE",
  "EMAIL",
  "IN_ROOM_CALL",
  "GUEST_SURVEY",
  "ONLINE_REVIEW",
  "STAFF_OBSERVATION",
] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_LABELS: Record<Source, string> = {
  FRONT_DESK: "Front Desk (in person)",
  PHONE: "Phone",
  EMAIL: "Email",
  IN_ROOM_CALL: "In-room call",
  GUEST_SURVEY: "Guest survey",
  ONLINE_REVIEW: "Online review",
  STAFF_OBSERVATION: "Staff observation",
};

export const HISTORY_ACTIONS = [
  "CREATED",
  "UPDATED",
  "STATUS_CHANGED",
  "PRIORITY_CHANGED",
  "DEPARTMENT_ASSIGNED",
  "EMPLOYEE_ASSIGNED",
  "NOTE_ADDED",
  "RESOLVED",
  "DELETED",
] as const;
export type HistoryAction = (typeof HISTORY_ACTIONS)[number];

export const NOTIFICATION_TYPES = [
  "NEW_COMPLAINT",
  "ASSIGNED",
  "PRIORITY_INCREASED",
  "OVERDUE",
  "RESOLVED",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Default categories required by the specification (configurable in Settings). */
export const DEFAULT_CATEGORIES = [
  "Room Cleanliness",
  "Maintenance",
  "Noise",
  "Staff Behaviour",
  "Food and Breakfast",
  "Room Facilities",
  "Service Quality",
  "Other",
] as const;

/** Setting keys stored in the Setting table. */
export const SETTING_KEYS = {
  targetHours: (p: Priority) => `resolutionTarget.${p}`,
  recurringWindowDays: "recurring.windowDays",
  recurringCategoryThreshold: "recurring.categoryThreshold",
  recurringRoomThreshold: "recurring.roomThreshold",
  recurringIssueThreshold: "recurring.issueThreshold",
} as const;

/** Defaults used when a setting has not been stored yet. */
export const DEFAULT_TARGET_HOURS: Record<Priority, number> = {
  URGENT: 2,
  HIGH: 8,
  MEDIUM: 24,
  LOW: 72,
};
export const DEFAULT_RECURRING = { windowDays: 30, categoryThreshold: 5, roomThreshold: 2, issueThreshold: 3 };

export const PAGE_SIZES = [10, 20, 50] as const;
