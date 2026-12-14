"use server";
import { z } from "zod";
import { requireActor, revalidateAll } from "./_helpers";
import { markAllRead, setNotificationRead } from "@/lib/services/notifications";

const idSchema = z.coerce.number().int().positive();

export async function toggleReadAction(fd: FormData) {
  const actor = await requireActor();
  const id = idSchema.safeParse(fd.get("id"));
  if (!id.success) return;
  await setNotificationRead(actor.id, id.data, fd.get("read") === "true");
  revalidateAll();
}

export async function markAllReadAction() {
  const actor = await requireActor();
  await markAllRead(actor.id);
  revalidateAll();
}
