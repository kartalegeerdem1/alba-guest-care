/**
 * Complaint status workflow (state machine).
 *
 *   NEW ──► IN_PROGRESS ◄──► PENDING
 *    │          │              │
 *    └──────────┴──► RESOLVED ◄┘ ──► CLOSED
 *                       │              │
 *                       └─ re-open ◄───┘  (back to IN_PROGRESS)
 *
 * - A complaint cannot go back to NEW once work has started.
 * - CLOSED is only reachable from RESOLVED (it must be resolved first).
 * - Resolving requires resolution notes (enforced in validateTransition).
 */
import { STATUS_LABELS, type Role, type Status } from "@/lib/constants";
import { statusesAllowedForRole } from "@/lib/auth/permissions";

export const STATUS_TRANSITIONS: Record<Status, Status[]> = {
  NEW: ["IN_PROGRESS", "PENDING", "RESOLVED"],
  IN_PROGRESS: ["PENDING", "RESOLVED"],
  PENDING: ["IN_PROGRESS", "RESOLVED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: ["IN_PROGRESS"],
};

export function isValidTransition(from: Status, to: Status): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

/** Next statuses a given role may choose from the current status. */
export function availableTransitions(from: Status, role: Role): Status[] {
  const roleAllowed = statusesAllowedForRole(role);
  return STATUS_TRANSITIONS[from].filter((s) => {
    if (!roleAllowed.includes(s)) return false;
    // Re-opening a CLOSED complaint is a supervisor decision.
    if (from === "CLOSED" && role !== "SUPERVISOR") return false;
    return true;
  });
}

export type TransitionCheck = { ok: true } | { ok: false; error: string };

export function validateTransition(params: {
  from: Status;
  to: Status;
  role: Role;
  resolutionNotes: string | null | undefined;
}): TransitionCheck {
  const { from, to, role, resolutionNotes } = params;
  if (from === to) return { ok: false, error: "Şikâyet zaten bu durumda." };
  if (!isValidTransition(from, to)) {
    return { ok: false, error: `Şikâyet "${STATUS_LABELS[from]}" durumundan "${STATUS_LABELS[to]}" durumuna geçemez.` };
  }
  if (!availableTransitions(from, role).includes(to)) {
    return { ok: false, error: "Rolünüz bu durumu ayarlayamaz." };
  }
  if (to === "RESOLVED" && !(resolutionNotes && resolutionNotes.trim().length >= 5)) {
    return { ok: false, error: "Şikâyeti çözüldü olarak işaretlemek için çözüm notu (en az 5 karakter) gereklidir." };
  }
  return { ok: true };
}
