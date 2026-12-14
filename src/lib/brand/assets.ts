/**
 * Optional brand imagery (logo, hotel photos, room photos).
 *
 * The application never downloads images from the internet. Official images
 * supplied by the hotel are simply copied into /public and picked up here:
 *
 *   public/brand/logo.(svg|png|webp)       → logo (sidebar + sign-in page)
 *   public/brand/exterior.(jpg|jpeg|webp|png)  → sign-in page, main photo
 *   public/brand/interior.(jpg|jpeg|webp|png)  → sign-in page, second photo
 *   public/rooms/<room>.(jpg|jpeg|webp|png)    → photo for one room, e.g. 304.jpg
 *   public/rooms/floor-<n>.(jpg|…)             → photo for every room on floor n
 *   public/rooms/default.(jpg|…)               → photo for any other room
 *
 * When a file is missing a neutral placeholder is shown instead, so nothing
 * ever pretends to be an official photo of the hotel.
 */
import "server-only";
import fs from "node:fs";
import path from "node:path";

const PUBLIC_DIR = path.join(process.cwd(), "public");
const IMAGE_EXT = ["svg", "png", "webp", "jpg", "jpeg"];

function findFile(dir: string, base: string): string | null {
  for (const ext of IMAGE_EXT) {
    const rel = `${dir}/${base}.${ext}`;
    if (fs.existsSync(path.join(PUBLIC_DIR, rel))) return `/${rel}`;
  }
  return null;
}

export type BrandAssets = { logo: string | null; exterior: string | null; interior: string | null };

export function getBrandAssets(): BrandAssets {
  return {
    logo: findFile("brand", "logo"),
    exterior: findFile("brand", "exterior"),
    interior: findFile("brand", "interior"),
  };
}

/** Photo URL for a room number, or null when no photo has been provided. */
export function roomImageFor(roomNumber: string): string | null {
  const room = roomNumber.trim().toUpperCase();
  if (!/^[A-Z0-9-]{1,10}$/.test(room)) return null;
  const exact = findFile("rooms", room);
  if (exact) return exact;
  const floor = /^\d{3,4}$/.test(room) ? room.slice(0, room.length - 2) : null;
  return (floor && findFile("rooms", `floor-${floor}`)) || findFile("rooms", "default");
}

/** Map of room → photo URL for a list of rooms (only rooms that have a photo). */
export function roomImagesFor(rooms: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of new Set(rooms)) {
    const img = roomImageFor(r);
    if (img) out[r] = img;
  }
  return out;
}

/** Number of room photo files provided in public/rooms. */
export function countRoomPhotos(): number {
  try {
    return fs.readdirSync(path.join(PUBLIC_DIR, "rooms")).filter((f) => IMAGE_EXT.includes(f.split(".").pop()?.toLowerCase() ?? "")).length;
  } catch {
    return 0;
  }
}
