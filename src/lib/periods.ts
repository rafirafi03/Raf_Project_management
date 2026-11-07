import {
  differenceInCalendarDays,
  differenceInCalendarMonths,
  endOfMonth,
  endOfYear,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  subYears,
} from "date-fns";
import { parseDate, toISODate } from "./format";

export type PeriodKey =
  | "this_month"
  | "last_month"
  | "last_3_months"
  | "last_6_months"
  | "this_year"
  | "last_year"
  | "all_time"
  | "custom";

export const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "last_3_months", label: "Last 3 Months" },
  { value: "last_6_months", label: "Last 6 Months" },
  { value: "this_year", label: "This Year" },
  { value: "last_year", label: "Last Year" },
  { value: "all_time", label: "All Time" },
  { value: "custom", label: "Custom Range" },
];

/** Inclusive range of ISO dates. String comparison is safe for `yyyy-MM-dd`. */
export interface DateRange {
  from: string;
  to: string;
}

export function inRange(date: string | null | undefined, range: DateRange) {
  return !!date && date >= range.from && date <= range.to;
}

/**
 * Resolve a preset to concrete dates. "Last N months" includes the current
 * month (e.g. Last 3 Months in November = September 1 → today).
 */
export function resolvePeriod(
  key: PeriodKey,
  opts: { custom?: Partial<DateRange>; earliest?: string | null; now?: Date } = {},
): DateRange {
  const now = opts.now ?? new Date();
  const today = toISODate(now);
  switch (key) {
    case "this_month":
      return { from: toISODate(startOfMonth(now)), to: today };
    case "last_month": {
      const m = subMonths(now, 1);
      return { from: toISODate(startOfMonth(m)), to: toISODate(endOfMonth(m)) };
    }
    case "last_3_months":
      return { from: toISODate(startOfMonth(subMonths(now, 2))), to: today };
    case "last_6_months":
      return { from: toISODate(startOfMonth(subMonths(now, 5))), to: today };
    case "this_year":
      return { from: toISODate(startOfYear(now)), to: today };
    case "last_year": {
      const y = subYears(now, 1);
      return { from: toISODate(startOfYear(y)), to: toISODate(endOfYear(y)) };
    }
    case "all_time":
      return { from: opts.earliest ?? toISODate(startOfYear(now)), to: today };
    case "custom": {
      const from = opts.custom?.from || toISODate(startOfMonth(now));
      const to = opts.custom?.to || today;
      return from <= to ? { from, to } : { from: to, to: from };
    }
  }
}

/** The equivalent span immediately before `range`, for period-over-period deltas. */
export function previousRange(key: PeriodKey, range: DateRange): DateRange | null {
  if (key === "all_time") return null;
  const from = parseDate(range.from)!;
  const to = parseDate(range.to)!;
  const monthAligned =
    from.getDate() === 1 && (key !== "custom" || toISODate(endOfMonth(to)) === range.to);
  if (monthAligned) {
    // Shift by whole months; compare like-for-like elapsed days for "to date" ranges.
    const months = differenceInCalendarMonths(to, from) + 1;
    return { from: toISODate(subMonths(from, months)), to: toISODate(subMonths(to, months)) };
  }
  const days = differenceInCalendarDays(to, from) + 1;
  return { from: toISODate(subDays(from, days)), to: toISODate(subDays(to, days)) };
}

export function describeRange(range: DateRange, pattern: (d: string) => string) {
  return range.from === range.to ? pattern(range.from) : `${pattern(range.from)} – ${pattern(range.to)}`;
}
