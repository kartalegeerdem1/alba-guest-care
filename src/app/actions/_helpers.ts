import "server-only";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { PermissionError } from "@/lib/auth/permissions";

/** The authenticated actor for a server action. Throws if the session is missing/invalid. */
export async function requireActor() {
  const user = await getCurrentUser();
  if (!user) throw new PermissionError("Your session has expired. Please sign in again.");
  return user;
}

/** Refresh every server-rendered view that depends on complaint data (incl. the layout badge). */
export function revalidateAll() {
  revalidatePath("/", "layout");
}
