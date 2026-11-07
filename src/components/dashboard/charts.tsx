"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps as TooltipProps,
} from "recharts";
import { useSettings } from "@/components/providers/settings-provider";
import { SERIES, YEAR_SERIES } from "@/lib/constants";
import type { MonthRow } from "@/lib/finance";

const GRID = "#ececef";
const AXIS_TICK = { fill: "#898781", fontSize: 12 };

export type MetricKey = "revenue" | "projectValue" | "earnings";

export const METRIC_META: Record<MetricKey, { label: string; color: string; description: string }> = {
  revenue: { label: "Revenue", color: SERIES.revenue, description: "Money received, by payment date" },
  projectValue: { label: "Project value", color: SERIES.projectValue, description: "Value of projects agreed, by agreement date" },
  earnings: { label: "Earnings", color: SERIES.earnings, description: "Your share of projects agreed, by agreement date" },
};

interface TooltipRow {
  name: string;
  value: number | null;
  color: string;
}

function ChartTooltip({ title, rows, footer }: { title: string; rows: TooltipRow[]; footer?: string }) {
  const { money } = useSettings();
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <div className="mb-1.5 font-medium text-foreground">{title}</div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-[2px]" style={{ background: r.color }} />
              {r.name}
            </span>
            <span className="font-medium text-foreground tabular">{r.value === null ? "—" : money(r.value)}</span>
          </div>
        ))}
      </div>
      {footer && <div className="mt-1.5 border-t pt-1.5 text-muted-foreground">{footer}</div>}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Single-metric monthly columns. Months outside the selected range are shown faded for context. */
export function MetricBarChart({
  data,
  metric,
  inRangeKeys,
  height = 280,
}: {
  data: MonthRow[];
  metric: MetricKey;
  inRangeKeys: Set<string>;
  height?: number;
}) {
  const { moneyCompact } = useSettings();
  const { color, label } = METRIC_META[metric];
  return (
    <div style={{ height }} role="img" aria-label={`${label} by month`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="key"
            tickFormatter={(k: string) => data.find((d) => d.key === k)?.label ?? k}
            tick={AXIS_TICK}
            axisLine={{ stroke: "#d4d4d8" }}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis
            tickFormatter={(v: number) => moneyCompact(v)}
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={56}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(24,24,27,0.04)" }}
            content={(props: TooltipProps) => {
              const row = props.payload?.[0]?.payload as MonthRow | undefined;
              if (!props.active || !row) return null;
              const count = metric === "revenue" ? row.payments : row.projects;
              return (
                <ChartTooltip
                  title={row.fullLabel}
                  rows={[{ name: label, value: row[metric], color }]}
                  footer={
                    metric === "revenue"
                      ? `${count} payment${count === 1 ? "" : "s"}`
                      : `${count} project${count === 1 ? "" : "s"} agreed`
                  }
                />
              );
            }}
          />
          <Bar dataKey={metric} name={label} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.key} fill={color} fillOpacity={inRangeKeys.has(d.key) ? 1 : 0.28} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Revenue vs earnings vs project value per month — grouped columns on one money axis. */
export function ComparisonChart({ data, height = 260 }: { data: MonthRow[]; height?: number }) {
  const { moneyCompact } = useSettings();
  const keys: MetricKey[] = ["revenue", "projectValue", "earnings"];
  return (
    <div style={{ height }} role="img" aria-label="Monthly revenue, project value and earnings compared">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="key"
            tickFormatter={(k: string) => data.find((d) => d.key === k)?.label ?? k}
            tick={AXIS_TICK}
            axisLine={{ stroke: "#d4d4d8" }}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis tickFormatter={(v: number) => moneyCompact(v)} tick={AXIS_TICK} axisLine={false} tickLine={false} width={56} />
          <Tooltip
            cursor={{ fill: "rgba(24,24,27,0.04)" }}
            content={(props: TooltipProps) => {
              const row = props.payload?.[0]?.payload as MonthRow | undefined;
              if (!props.active || !row) return null;
              return (
                <ChartTooltip
                  title={row.fullLabel}
                  rows={keys.map((k) => ({ name: METRIC_META[k].label, value: row[k], color: METRIC_META[k].color }))}
                />
              );
            }}
          />
          {keys.map((k) => (
            <Bar
              key={k}
              dataKey={k}
              name={METRIC_META[k].label}
              fill={METRIC_META[k].color}
              radius={[4, 4, 0, 0]}
              maxBarSize={14}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Jan–Dec revenue, one line per year. */
export function YearTrendChart({
  data,
  years,
  height = 260,
}: {
  data: Record<string, string | number | null>[];
  years: number[];
  height?: number;
}) {
  const { moneyCompact } = useSettings();
  const colorFor = (i: number) => YEAR_SERIES[i] ?? YEAR_SERIES[YEAR_SERIES.length - 1];
  return (
    <div style={{ height }} role="img" aria-label="Monthly revenue by year">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="month" tick={AXIS_TICK} axisLine={{ stroke: "#d4d4d8" }} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tickFormatter={(v: number) => moneyCompact(v)} tick={AXIS_TICK} axisLine={false} tickLine={false} width={56} />
          <Tooltip
            cursor={{ stroke: "#a1a1aa", strokeWidth: 1 }}
            content={(props: TooltipProps) => {
              const row = props.payload?.[0]?.payload as Record<string, number | null> | undefined;
              if (!props.active || !row) return null;
              return (
                <ChartTooltip
                  title={String(row.month)}
                  rows={years.map((y, i) => ({ name: String(y), value: row[String(y)], color: colorFor(i) }))}
                />
              );
            }}
          />
          {years.map((y, i) => (
            <Line
              key={y}
              type="monotone"
              dataKey={String(y)}
              name={String(y)}
              stroke={colorFor(i)}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "#ffffff" }}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
