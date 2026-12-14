import { BedDouble } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Room number with a small photo. The photo comes from public/rooms/ (official
 * hotel images, when provided); otherwise a neutral bed icon is shown.
 */
export function RoomTag({ room, src, size = "sm", className }: { room: string; src?: string | null; size?: "sm" | "lg"; className?: string }) {
  const box = size === "lg" ? "h-16 w-24 rounded-lg" : "h-7 w-10 rounded";
  return (
    <span className={cn("inline-flex items-center gap-2 align-middle", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`Oda ${room}`} loading="lazy" className={cn(box, "shrink-0 object-cover ring-1 ring-line")} />
      ) : (
        <span className={cn(box, "grid shrink-0 place-items-center bg-subtle text-faint ring-1 ring-line")} aria-hidden>
          <BedDouble className={size === "lg" ? "size-6" : "size-3.5"} />
        </span>
      )}
      <span className={cn("whitespace-nowrap", size === "lg" ? "text-base font-semibold text-ink" : "text-sm font-medium text-ink")}>Oda {room}</span>
    </span>
  );
}
