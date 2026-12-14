/**
 * Role-based access control. Pure functions, used by server actions, route
 * handlers and pages (and, for convenience only, to hide UI controls).
 * The server ALWAYS re-checks these rules — hiding a button is never the guard.
 */
import type { Role, Status } from "@/lib/constants";

export type Actor = { id: number; role: Role; departmentId: number | null };
export type ComplaintScope = { departmentId: number | null; assigneeId: number | null };

export class PermissionError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "PermissionError";
  }
}

export const can = {
  viewDashboard: (a: Actor) => Boolean(a),
  viewAnalytics: (a: Actor) => a.role === "SUPERVISOR" || a.role === "FRONT_OFFICE",
  exportData: (a: Actor) => a.role === "SUPERVISOR" || a.role === "FRONT_OFFICE",
  createComplaint: (a: Actor) => a.role === "SUPERVISOR" || a.role === "FRONT_OFFICE",
  manageSettings: (a: Actor) => a.role === "SUPERVISOR",

  /** Supervisor and Front Office see every complaint; Housekeeping only its department's. */
  viewComplaint: (a: Actor, c: ComplaintScope) =>
    a.role !== "HOUSEKEEPING" ||
    (a.departmentId !== null && c.departmentId === a.departmentId) ||
    c.assigneeId === a.id,

  /** Edit core details (guest, room, category, description, source, date). */
  editComplaint: (a: Actor, c: ComplaintScope) =>
    (a.role === "SUPERVISOR" || a.role === "FRONT_OFFICE") && can.viewComplaint(a, c),
  assignComplaint: (a: Actor, c: ComplaintScope) =>
    (a.role === "SUPERVISOR" || a.role === "FRONT_OFFICE") && can.viewComplaint(a, c),
  changePriority: (a: Actor, c: ComplaintScope) =>
    (a.role === "SUPERVISOR" || a.role === "FRONT_OFFICE") && can.viewComplaint(a, c),
  deleteComplaint: (a: Actor) => a.role === "SUPERVISOR",
  /** Status updates and resolution notes. */
  updateProgress: (a: Actor, c: ComplaintScope) => can.viewComplaint(a, c),
};

/** Statuses each role may set. Housekeeping can work, request further action or complete. */
export function statusesAllowedForRole(role: Role): Status[] {
  switch (role) {
    case "SUPERVISOR":
      return ["NEW", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"];
    case "FRONT_OFFICE":
      return ["IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"];
    case "HOUSEKEEPING":
      return ["IN_PROGRESS", "PENDING", "RESOLVED"];
  }
}

export function assert(allowed: boolean, message?: string): asserts allowed {
  if (!allowed) throw new PermissionError(message);
}
