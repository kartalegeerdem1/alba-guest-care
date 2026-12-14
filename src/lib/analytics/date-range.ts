/** Resolves dashboard / analytics period selections into concrete date ranges. */
import { endOfDay, startOfDay, subDays } from "date-fns";
import { formatDate, parseDateInput } from "@/lib/utils/format";

export const RANGE_PRESETS = ["today", "7d", "30d", "90d", "365d", "custom"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];
export const RANGE_LABELS: Record<RangePreset, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "365d": "Last 12 months",
  custom: "Custom",
};

export type DateRange = { preset: RangePreset; from: Date; to: Date; label: string };

export function resolveDateRange(
  params: { range?: string | null; from?: string | null; to?: string | null },
  now: Date = new Date(),
  defaultPreset: RangePreset = "30d",
): DateRange {
  const preset = (RANGE_PRESETS as readonly string[]).includes(params.range ?? "")
    ? (params.range as RangePreset)
    : params.from || params.to
      ? "custom"
      : defaultPreset;

  if (preset === "custom") {
    const fromDate = parseDateInput(params.from);
    const toDate = parseDateInput(params.to);
    let from = fromDate ? startOfDay(fromDate) : startOfDay(subDays(now, 29));
    let to = toDate ? endOfDay(toDate) : endOfDay(now);
    if (from > to) [from, to] = [startOfDay(to), endOfDay(from)];
    return { preset, from, to, label: `${formatDate(from)} – ${formatDate(to)}` };
  }
  const days = { today: 1, "7d": 7, "30d": 30, "90d": 90, "365d": 365 }[preset];
  return { preset, from: startOfDay(subDays(now, days - 1)), to: endOfDay(now), label: RANGE_LABELS[preset] };
}

/** The window of equal length immediately before `range` (for trend comparison). */
export function previousRange(range: { from: Date; to: Date }): { from: Date; to: Date } {
  const length = range.to.getTime() - range.from.getTime();
  return { from: new Date(range.from.getTime() - length - 1), to: new Date(range.from.getTime() - 1) };
}
