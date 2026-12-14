/** Domain errors thrown by services and translated into user messages by actions. */
export class NotFoundError extends Error {
  constructor(message = "The requested record was not found.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(message: string, public fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ValidationError";
  }
}

export { PermissionError } from "@/lib/auth/permissions";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Convert any thrown error into a safe ActionResult (never leaks internals). */
export function toActionError(err: unknown): { ok: false; error: string; fieldErrors?: Record<string, string> } {
  if (err instanceof ValidationError) return { ok: false, error: err.message, fieldErrors: err.fieldErrors };
  if (err instanceof Error && (err.name === "PermissionError" || err.name === "NotFoundError")) {
    return { ok: false, error: err.message };
  }
  console.error(err);
  return { ok: false, error: "Something went wrong while saving. Please try again." };
}
