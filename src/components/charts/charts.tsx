"use client";
/**
 * Chart components (Recharts). Series colours come from the Alba logo:
 * series-1 teal #007F79 and series-2 orange #D4740E form a blue-green/orange
 * pair that stays distinct for colour-vision deficiency, and both reach 3:1
 * contrast on white.
 * Every chart ships a tooltip and a visually-hidden data table for screen readers.
 */
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type TipEntry = { dataKey?: unknown; name?: unknown; value?: unknown; color?: string; payload?: Record<string, unknown> };
type TipProps = { active?: boolean; payload?: readonly TipEntry[]; label?: unknown; unit?: string; percentKey?: string };

export const SERIES_1 = "#007f79";
export const SERIES_2 = "#d4740e";
const GRID = "#e8ebef";
const AXIS = "#7a8594";
const tick = { fill: AXIS, fontSize: 11 };

type Row = Record<string, string | number | null>;

function ChartTooltip({ active, payload, label, unit, percentKey }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-medium text-ink">{String(label ?? (payload[0]?.payload as Row)?.label ?? "")}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 text-ink-soft">
          <span className="size-2 rounded-full" style={{ background: p.color ?? String(p.payload?.fill ?? SERIES_1) }} />
          {String(p.name)}: <span className="font-semibold text-ink">{String(p.value)}</span>
          {unit ? ` ${unit}` : ""}
          {percentKey && typeof (p.payload as Row)[percentKey] === "number" ? <span className="text-faint">(%{(((p.payload as Row)[percentKey] as number) * 100).toFixed(1).replace(".", ",")})</span> : null}
        </p>
      ))}
    </div>
  );
}

function SrTable({ caption, rows, columns }: { caption: string; rows: Row[]; columns: { key: string; label: string }[] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {columns.map((c) => (
              <td key={c.key}>{r[c.key]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function legendFormatter(value: string) {
  return <span style={{ color: "#3c4556", fontSize: 12 }}>{value}</span>;
}

/** Complaints vs resolved over time (line chart, two series). */
export function TrendChart({ data, height = 260, caption = "Zaman içinde şikâyetler" }: { data: { label: string; count: number; resolved: number }[]; height?: number; caption?: string }) {
  const dense = data.length > 20;
  return (
    <figure>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={18} />
            <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
            <Tooltip content={(p) => <ChartTooltip active={p.active} payload={p.payload as readonly TipEntry[]} label={p.label} />} cursor={{ stroke: "#cfd5dd", strokeDasharray: "3 3" }} />
            <Legend iconType="plainline" formatter={legendFormatter} wrapperStyle={{ paddingTop: 8 }} />
            <Line type="monotone" dataKey="count" name="Şikâyet" stroke={SERIES_1} strokeWidth={2} dot={dense ? false : { r: 3, strokeWidth: 0, fill: SERIES_1 }} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
            <Line type="monotone" dataKey="resolved" name="Çözülen" stroke={SERIES_2} strokeWidth={2} strokeDasharray="5 3" dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption={caption} rows={data} columns={[{ key: "label", label: "Dönem" }, { key: "count", label: "Şikâyet" }, { key: "resolved", label: "Çözülen" }]} />
    </figure>
  );
}

/** Single-series column chart; optional per-bar colours (e.g. status), labelled on the axis. */
export function ColumnChart({ data, height = 240, colors, name = "Şikâyet", caption }: { data: { label: string; count: number; percentage?: number }[]; height?: number; colors?: string[]; name?: string; caption: string }) {
  return (
    <figure>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />
            <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
            <Tooltip content={(p) => <ChartTooltip active={p.active} payload={p.payload as readonly TipEntry[]} label={p.label} percentKey="percentage" />} cursor={{ fill: "#e5f4f3", opacity: 0.6 }} />
            <Bar dataKey="count" name={name} fill={SERIES_1} radius={[4, 4, 0, 0]} maxBarSize={48}>
              {colors ? data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />) : null}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption={caption} rows={data} columns={[{ key: "label", label: "Grup" }, { key: "count", label: name }]} />
    </figure>
  );
}

/** Horizontal bars — good for long category names. */
export function HorizontalBarChart({ data, height, caption, name = "Şikâyet" }: { data: { label: string; count: number; percentage?: number }[]; height?: number; caption: string; name?: string }) {
  const h = height ?? Math.max(160, data.length * 34 + 20);
  return (
    <figure>
      <div style={{ height: h }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="label" width={128} tick={{ ...tick, fill: "#3c4556", fontSize: 12 }} tickLine={false} axisLine={false} />
            <Tooltip content={(p) => <ChartTooltip active={p.active} payload={p.payload as readonly TipEntry[]} label={p.label} percentKey="percentage" />} cursor={{ fill: "#e5f4f3", opacity: 0.6 }} />
            <Bar dataKey="count" name={name} fill={SERIES_1} radius={[0, 4, 4, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption={caption} rows={data} columns={[{ key: "label", label: "Grup" }, { key: "count", label: name }]} />
    </figure>
  );
}

/** Department comparison: resolved + outstanding stacked (= assigned). */
export function DepartmentChart({ data, height }: { data: { label: string; resolved: number; outstanding: number }[]; height?: number }) {
  const h = height ?? Math.max(180, data.length * 44 + 50);
  return (
    <figure>
      <div style={{ height: h }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }} barCategoryGap="30%">
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="label" width={128} tick={{ ...tick, fill: "#3c4556", fontSize: 12 }} tickLine={false} axisLine={false} />
            <Tooltip content={(p) => <ChartTooltip active={p.active} payload={p.payload as readonly TipEntry[]} label={p.label} />} cursor={{ fill: "#e5f4f3", opacity: 0.6 }} />
            <Legend iconType="circle" iconSize={8} formatter={legendFormatter} wrapperStyle={{ paddingTop: 8 }} />
            <Bar dataKey="resolved" name="Çözülen" stackId="a" fill={SERIES_1} stroke="#fff" strokeWidth={2} maxBarSize={20} />
            <Bar dataKey="outstanding" name="Bekleyen" stackId="a" fill={SERIES_2} stroke="#fff" strokeWidth={2} radius={[0, 4, 4, 0]} maxBarSize={20} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption="Departman performansı" rows={data} columns={[{ key: "label", label: "Departman" }, { key: "resolved", label: "Çözülen" }, { key: "outstanding", label: "Bekleyen" }]} />
    </figure>
  );
}

export const STATUS_COLORS = ["#355f8f", "#94661c", "#6a5182", "#2f6b4f", "#555d6b"];
/** Ordinal teal ramp (light → dark) for Low → Urgent, from the logo teal. */
export const PRIORITY_COLORS = ["#7cc9c3", "#34a8a0", "#00807a", "#004f4b"];
