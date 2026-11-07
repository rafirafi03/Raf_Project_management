/**
 * All money maths lives here. Pages and charts never add numbers themselves.
 *
 * Rules
 * - Received   = sum of payment records (the only source of revenue).
 * - Pending    = My Earnings − Received, per project, never below 0.
 * - Revenue in a period uses payment dates.
 * - Project value / earnings in a period use the project's agreement date
 *   (start date, falling back to the day it was added).
 * - Cancelled projects keep their received payments (real cash) but add
 *   nothing to project value, earnings or pending.
 */
import { addMonths, format, parseISO, startOfMonth } from "date-fns";
import { ACTIVE_STATUSES } from "./constants";
import { toISODate, todayISO } from "./format";
import { inRange, type DateRange } from "./periods";
import type { PaymentStatus, Project, ProjectRecord } from "./types";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
/** Avoid floating point drift on money (paise precision). */
const round2 = (n: number) => Math.round(n * 100) / 100;

export const isCountable = (p: Pick<Project, "status">) => p.status !== "cancelled";

/** The date a project counts towards for value/earnings analytics. */
export function agreementDate(p: Pick<Project, "start_date" | "created_at">): string {
  return p.start_date ?? toISODate(new Date(p.created_at));
}

export interface ProjectFinancials {
  received: number;
  pending: number;
  /** 0–100 */
  completion: number;
  paymentStatus: PaymentStatus;
  netEarnings: number;
  lastPaymentDate: string | null;
  daysOverdue: number;
}

export function projectFinancials(p: ProjectRecord, today = todayISO()): ProjectFinancials {
  const received = round2(sum(p.payments.map((x) => x.amount)));
  const earnings = p.my_earnings;
  const cancelled = p.status === "cancelled";
  const pending = cancelled ? 0 : round2(Math.max(0, earnings - received));
  const completion = earnings > 0 ? Math.min(100, (received / earnings) * 100) : received > 0 ? 100 : 0;
  const lastPaymentDate =
    p.payments.length > 0 ? p.payments.map((x) => x.payment_date).sort().at(-1)! : null;

  let paymentStatus: PaymentStatus;
  let daysOverdue = 0;
  if (cancelled) paymentStatus = "closed";
  else if (earnings <= 0) paymentStatus = received > 0 ? "paid" : "not_set";
  else if (pending <= 0) paymentStatus = "paid";
  else if (p.due_date && p.due_date < today) {
    paymentStatus = "overdue";
    daysOverdue = Math.round(
      (parseISO(today).getTime() - parseISO(p.due_date).getTime()) / 86_400_000,
    );
  } else if (received > 0) paymentStatus = "partial";
  else paymentStatus = "unpaid";

  return {
    received,
    pending,
    completion,
    paymentStatus,
    netEarnings: round2(earnings - p.additional_expenses),
    lastPaymentDate,
    daysOverdue,
  };
}

/** Project + its derived numbers, computed once and shared by every view. */
export type ProjectView = ProjectRecord & { fin: ProjectFinancials; agreedOn: string };

export function withFinancials(projects: ProjectRecord[], today = todayISO()): ProjectView[] {
  return projects.map((p) => ({ ...p, fin: projectFinancials(p, today), agreedOn: agreementDate(p) }));
}

/* ------------------------------------------------------------------ */
/* Portfolio totals                                                    */
/* ------------------------------------------------------------------ */

export function portfolioTotals(projects: ProjectView[]) {
  const countable = projects.filter(isCountable);
  return {
    totalValue: round2(sum(countable.map((p) => p.total_project_amount))),
    totalEarnings: round2(sum(countable.map((p) => p.my_earnings))),
    totalExpenses: round2(sum(countable.map((p) => p.additional_expenses))),
    totalReceived: round2(sum(projects.map((p) => p.fin.received))),
    totalPending: round2(sum(projects.map((p) => p.fin.pending))),
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => ACTIVE_STATUSES.includes(p.status)).length,
    inProgress: projects.filter((p) => p.status === "in_progress").length,
    completedProjects: projects.filter((p) => p.status === "completed").length,
    overdueProjects: projects.filter((p) => p.fin.paymentStatus === "overdue").length,
  };
}

/* ------------------------------------------------------------------ */
/* Period metrics                                                      */
/* ------------------------------------------------------------------ */

export function periodMetrics(projects: ProjectView[], range: DateRange) {
  const payments = projects.flatMap((p) => p.payments).filter((x) => inRange(x.payment_date, range));
  const agreed = projects.filter((p) => isCountable(p) && inRange(p.agreedOn, range));
  return {
    revenue: round2(sum(payments.map((x) => x.amount))),
    paymentsCount: payments.length,
    projectValue: round2(sum(agreed.map((p) => p.total_project_amount))),
    earnings: round2(sum(agreed.map((p) => p.my_earnings))),
    pending: round2(sum(agreed.map((p) => p.fin.pending))),
    projectsCount: agreed.length,
  };
}

export type PeriodMetrics = ReturnType<typeof periodMetrics>;

/* ------------------------------------------------------------------ */
/* Time series                                                         */
/* ------------------------------------------------------------------ */

export interface MonthRow {
  key: string; // yyyy-MM
  label: string; // Nov
  fullLabel: string; // Nov 2026
  revenue: number;
  projectValue: number;
  earnings: number;
  projects: number;
  payments: number;
}

const monthKey = (iso: string) => iso.slice(0, 7);

function emptyMonth(d: Date): MonthRow {
  return {
    key: format(d, "yyyy-MM"),
    label: format(d, "MMM"),
    fullLabel: format(d, "MMM yyyy"),
    revenue: 0,
    projectValue: 0,
    earnings: 0,
    projects: 0,
    payments: 0,
  };
}

/** One row per calendar month between `from` and `to` (inclusive, ISO dates). */
export function monthlySeries(projects: ProjectView[], from: string, to: string): MonthRow[] {
  const rows = new Map<string, MonthRow>();
  for (let d = startOfMonth(parseISO(from)); toISODate(d) <= to; d = addMonths(d, 1)) {
    const row = emptyMonth(d);
    rows.set(row.key, row);
  }
  for (const p of projects) {
    for (const pay of p.payments) {
      const row = rows.get(monthKey(pay.payment_date));
      if (row) {
        row.revenue += pay.amount;
        row.payments += 1;
      }
    }
    if (!isCountable(p)) continue;
    const row = rows.get(monthKey(p.agreedOn));
    if (row) {
      row.projectValue += p.total_project_amount;
      row.earnings += p.my_earnings;
      row.projects += 1;
    }
  }
  return [...rows.values()].map((r) => ({
    ...r,
    revenue: round2(r.revenue),
    projectValue: round2(r.projectValue),
    earnings: round2(r.earnings),
  }));
}

/** Earliest date anywhere in the data (agreement or payment). */
export function earliestDate(projects: ProjectView[]): string | null {
  const dates = projects.flatMap((p) => [p.agreedOn, ...p.payments.map((x) => x.payment_date)]);
  return dates.length ? dates.sort()[0] : null;
}

export interface YearRow {
  year: number;
  revenue: number;
  projectValue: number;
  earnings: number;
  projects: number;
  payments: number;
}

export function yearlySeries(projects: ProjectView[], now = new Date()): YearRow[] {
  const first = earliestDate(projects);
  const startYear = first ? Number(first.slice(0, 4)) : now.getFullYear();
  const rows = new Map<number, YearRow>();
  for (let y = startYear; y <= now.getFullYear(); y++) {
    rows.set(y, { year: y, revenue: 0, projectValue: 0, earnings: 0, projects: 0, payments: 0 });
  }
  for (const p of projects) {
    for (const pay of p.payments) {
      const row = rows.get(Number(pay.payment_date.slice(0, 4)));
      if (row) {
        row.revenue += pay.amount;
        row.payments += 1;
      }
    }
    if (!isCountable(p)) continue;
    const row = rows.get(Number(p.agreedOn.slice(0, 4)));
    if (row) {
      row.projectValue += p.total_project_amount;
      row.earnings += p.my_earnings;
      row.projects += 1;
    }
  }
  return [...rows.values()];
}

/** Jan–Dec revenue per year, for overlaying years on one chart. Future months are null. */
export function yearOverlay(projects: ProjectView[], years: number[], now = new Date()) {
  const currentKey = format(now, "yyyy-MM");
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: format(new Date(2000, i, 1), "MMM"),
    index: i,
  }));
  const totals = new Map<string, number>();
  for (const p of projects)
    for (const pay of p.payments) {
      const k = monthKey(pay.payment_date);
      totals.set(k, (totals.get(k) ?? 0) + pay.amount);
    }
  return months.map(({ month, index }) => {
    const row: Record<string, string | number | null> = { month };
    for (const y of years) {
      const key = `${y}-${String(index + 1).padStart(2, "0")}`;
      row[String(y)] = key > currentKey ? null : round2(totals.get(key) ?? 0);
    }
    return row;
  });
}

/* ------------------------------------------------------------------ */
/* Sources & insights                                                  */
/* ------------------------------------------------------------------ */

export interface SourceRow {
  source: string;
  projects: number;
  projectValue: number;
  earnings: number;
  expenses: number;
  netEarnings: number;
  received: number;
  pending: number;
  share: number; // % of total earnings
}

export function sourceBreakdown(projects: ProjectView[]): SourceRow[] {
  const map = new Map<string, SourceRow>();
  for (const p of projects) {
    const source = p.project_source?.trim() || "Unspecified";
    const row =
      map.get(source) ??
      ({ source, projects: 0, projectValue: 0, earnings: 0, expenses: 0, netEarnings: 0, received: 0, pending: 0, share: 0 } as SourceRow);
    row.projects += 1;
    row.received += p.fin.received;
    row.pending += p.fin.pending;
    if (isCountable(p)) {
      row.projectValue += p.total_project_amount;
      row.earnings += p.my_earnings;
      row.expenses += p.additional_expenses;
      row.netEarnings += p.my_earnings - p.additional_expenses;
    }
    map.set(source, row);
  }
  const totalEarnings = sum([...map.values()].map((r) => r.earnings));
  return [...map.values()]
    .map((r) => ({
      ...r,
      projectValue: round2(r.projectValue),
      earnings: round2(r.earnings),
      expenses: round2(r.expenses),
      netEarnings: round2(r.netEarnings),
      received: round2(r.received),
      pending: round2(r.pending),
      share: totalEarnings > 0 ? (r.earnings / totalEarnings) * 100 : 0,
    }))
    .sort((a, b) => b.earnings - a.earnings);
}

export function insights(projects: ProjectView[], now = new Date()) {
  const first = earliestDate(projects);
  const months = first ? monthlySeries(projects, first, toISODate(now)) : [];
  const maxBy = <T,>(items: T[], f: (x: T) => number) =>
    items.reduce<T | null>((best, x) => (best === null || f(x) > f(best) ? x : best), null);

  const countable = projects.filter(isCountable);
  const bestRevenueMonth = maxBy(months.filter((m) => m.revenue > 0), (m) => m.revenue);
  const bestEarningMonth = maxBy(months.filter((m) => m.earnings > 0), (m) => m.earnings);
  const highestValueProject = maxBy(countable, (p) => p.total_project_amount);
  const highestEarningProject = maxBy(countable, (p) => p.my_earnings);

  const allPayments = projects.flatMap((p) => p.payments);
  const totalRevenue = round2(sum(allPayments.map((x) => x.amount)));
  const firstPayment = allPayments.map((x) => x.payment_date).sort()[0];
  const revenueMonths = firstPayment
    ? (now.getFullYear() - Number(firstPayment.slice(0, 4))) * 12 +
      (now.getMonth() + 1 - Number(firstPayment.slice(5, 7))) +
      1
    : 0;
  const yearPrefix = String(now.getFullYear());
  const revenueThisYear = round2(
    sum(allPayments.filter((x) => x.payment_date.startsWith(yearPrefix)).map((x) => x.amount)),
  );

  const sources = sourceBreakdown(projects).filter((s) => s.source !== "Unspecified");
  const mostFrequentSource = maxBy(sources, (s) => s.projects);
  const mostProfitableSource = maxBy(sources, (s) => s.netEarnings);

  return {
    bestRevenueMonth,
    bestEarningMonth,
    highestValueProject,
    highestEarningProject,
    averageMonthlyRevenue: revenueMonths > 0 ? Math.round(totalRevenue / revenueMonths) : 0,
    averageProjectValue: countable.length
      ? Math.round(sum(countable.map((p) => p.total_project_amount)) / countable.length)
      : 0,
    revenueThisYear,
    totalRevenue,
    mostFrequentSource,
    mostProfitableSource,
  };
}

/** Signed % change, or null when there is no baseline. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
